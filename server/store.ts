import { validateDocument } from "./documents"
import { notifyOwner } from "./contact"
import type { AppEnv } from "./types"
import {
  faculties,
  kinds,
  languages,
  blank,
  type Preferences,
  type EventLog,
  empty,
  type Publisher,
  type Product,
  type Store,
  type Order,
  type Issue,
} from "../src/catalog"
import { mode, session, reconcile, type Bill } from "./payments"
type Env = AppEnv
export type Actor = {
  local?: boolean
  id: string
  email: string
  owner: boolean
  admin: boolean
  name: string
}
type Data = Record<string, unknown>
class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
export function reject(message: string, status = 400): never {
  throw new Problem(status, message)
}
export function failure(e: unknown) {
  if (e instanceof Problem) return e
  if ((e as { code?: string })?.code === "23505")
    return new Problem(409, "يوجد طلب قيد المعالجة. راجع سجلّ الطلبات في مكتبتك.")
  console.error("Daftar operation failed", e instanceof Error ? e.name : "error")
  return new Problem(500, "تعذّر إكمال العملية. أعد المحاولة لاحقًا.")
}
export async function actor(e: Env, id: string, email: string, name: string): Promise<Actor> {
  email = email.trim().toLowerCase()
  const owner = !!e.SHOP_OWNER && e.SHOP_OWNER.trim().toLowerCase() === email
  const profile = owner || !e.allowOtherAdmins ? null : await person(e, id)
  const admin =
    owner || (profile?.status === "approved" && profile.role === "admin" && profile.email === email)
  return { id, email, name, owner, admin }
}
function text(v: unknown, min = 1, max = 100) {
  if (
    typeof v !== "string" ||
    v.trim().length < min ||
    v.trim().length > max ||
    /[\u0000-\u0008\u202a-\u202e]/.test(v)
  )
    reject("تحقّق من طول الحقول المطلوبة ومحتواها.")
  return v.trim()
}
function pick(v: unknown, values: string[]) {
  const x = text(v)
  if (!values.includes(x)) reject("اختيار غير صالح")
  return x
}
function integer(v: unknown, min: number, max: number) {
  if (!/^\d+$/.test(String(v)) || Number(v) < min || Number(v) > max) reject("تحقّق من القيم الرقمية.")
  return Number(v)
}
const query = (e: Env, sql: string, ...args: unknown[]) => e.DB.prepare(sql).bind(...args)
async function rows<T>(e: Env, sql: string, ...args: unknown[]) {
  return (await query(e, sql, ...args).all<T>()).results
}
const publicFields =
  "id,featured,title,uni,major,faculty,year,lang,kind,pages,cents,description,preview,cover,author,created,status,downloads,(SELECT round(avg(stars),1)::float8 FROM file_ratings WHERE fid=files.id) as rating"
const audit = (e: Env, a: Actor, operation: string, subject: string, detail = "") =>
  query(
    e,
    "INSERT INTO activity(id,actor,operation,subject,detail,created) VALUES(?,?,?,?,?,?)",
    crypto.randomUUID(),
    a.email,
    operation,
    subject,
    detail,
    Date.now(),
  )
export async function browse(e: Env, p: URLSearchParams) {
  const args: (string | number)[] = [],
    clauses = ["status='published'"]
  if (p.get("file")) {
    clauses.push("id=?")
    args.push(text(p.get("file"), 1, 60))
  }
  for (const name of ["uni", "major", "year", "kind", "lang"]) {
    const value = p.get(name)
    if (name === "year" && !/^[1-8]$/.test(value || "")) continue
    if (value) {
      clauses.push(name + "=?")
      args.push(text(value, 1, 100))
    }
  }
  if (p.get("featured") === "1") clauses.push("featured=1")
  if (p.get("cost") === "free") clauses.push("cents=0")
  if (p.get("cost") === "paid") clauses.push("cents>0")
  const words = (p.get("q") || "").trim().slice(0, 100).split(/\s+/).filter(Boolean).slice(0, 8)
  let compound = "lower(title||' '||uni||' '||major||' '||faculty||' '||kind||' '||author||' '||description)"
  const normalization = [
    ["أ", "ا"],
    ["إ", "ا"],
    ["آ", "ا"],
    ["ة", "ه"],
    ["ى", "ي"],
    ...Array.from("ًٌٍَُِّْـ").map((v) => [v, ""]),
  ]
  if (words.length)
    for (const [a, b] of normalization) compound = "replace(" + compound + ",'" + a + "','" + b + "')"
  let normalizedTitle = "lower(title)"
  for (const [a, b] of normalization)
    normalizedTitle = "replace(" + normalizedTitle + ",'" + a + "','" + b + "')"
  const ranks: string[] = [],
    weights: string[] = []
  for (let w of words) {
    for (const [a, b] of normalization) w = w.split(a).join(b)
    clauses.push("strpos(" + compound + ",?)>0")
    args.push(w.toLowerCase())
    ranks.push(
      "CASE WHEN strpos(" +
        normalizedTitle +
        ",?)=1 THEN 5 WHEN strpos(" +
        normalizedTitle +
        ",?)>0 THEN 3 WHEN strpos(lower(major),?)>0 THEN 2 ELSE 0 END",
    )
    weights.push(w.toLowerCase(), w.toLowerCase(), w.toLowerCase())
  }
  const where = " FROM files WHERE " + clauses.join(" AND ")
  const options = new Map([
    ["asc", "cents ASC,"],
    ["desc", "cents DESC,"],
    ["popular", "downloads DESC,"],
    ["rating", "rating DESC NULLS LAST,"],
    ["name", "title ASC,"],
    ["latest", ""],
  ])
  const ordering = options.get(p.get("sort") || "")
  const sort = ordering ?? (ranks.length ? "(" + ranks.join("+") + ") DESC," : "")
  const offset = integer(p.get("offset") || 0, 0, 10000000)
  const results = await e.DB.batch([
    query(e, "SELECT count(*) AS total" + where, ...args),
    query(
      e,
      "SELECT " + publicFields + where + " ORDER BY " + sort + " created DESC,id LIMIT 16 OFFSET ?",
      ...args,
      ...(ordering === undefined ? weights : []),
      offset,
    ),
  ])
  return { items: results[1].results, total: (results[0].results[0] as { total: number }).total }
}
const sales =
  "SELECT f.*,count(o.id) AS sales,coalesce(sum(CASE WHEN o.state='paid' THEN i.cents ELSE 0 END),0) AS gross FROM files f LEFT JOIN items i ON f.id=i.fid LEFT JOIN orders o ON o.id=i.oid AND o.state='paid' "
const orderFields = "SELECT o.id,o.state,o.created,o.cents,o.mode,string_agg(f.title,'، ') AS titles"
const orderJoin = " FROM orders o JOIN items i ON o.id=i.oid JOIN files f ON f.id=i.fid "
const ordersEnd = " GROUP BY o.id ORDER BY o.created DESC"
const person = (e: Env, id: string) => query(e, "SELECT * FROM publishers WHERE uid=?", id).first<Publisher>()
const access =
  "SELECT i.fid FROM items i JOIN orders o ON o.id=i.oid WHERE o.uid=? AND (o.state IN ('paid','free') OR (o.state='demo' AND ?=1))"
export async function snapshot(e: Env, a: Actor | null, admin = false, homeUni = ""): Promise<Store> {
  const [catalog, facets] = await Promise.all([
    rows<Product>(
      e,
      "SELECT " +
        publicFields +
        " FROM files WHERE status='published' AND (id IN (SELECT id FROM files WHERE status='published' AND (?='' OR uni=?) ORDER BY created DESC LIMIT 8) OR id IN (SELECT id FROM files WHERE status='published' AND featured=1 AND (?='' OR uni=?) ORDER BY created DESC LIMIT 4) OR id IN (SELECT fid FROM selections WHERE uid=?)) ORDER BY created DESC",
      homeUni,
      homeUni,
      homeUni,
      homeUni,
      a?.id || "",
    ),
    rows<{ uni: string; major: string }>(e, "SELECT DISTINCT uni,major FROM files WHERE status='published'"),
  ])
  const payment = mode(e)
  const data = {
    ...empty,
    universityList: [...new Set(facets.map((x) => x.uni))],
    majorOptions: [...new Set(facets.map((x) => x.major))],
    catalog,
    payment: payment === "test" && !a?.admin ? "off" : payment,
  }
  if (!a) return data
  const [publisher, owned, orders, selections, prefs] = await Promise.all([
    query(
      e,
      "SELECT * FROM publishers WHERE (uid=? AND email=? AND status='approved') OR (email=? AND status='invited')",
      a.id,
      a.email,
      a.local ? "" : a.email,
    ).first<Publisher>(),
    rows<Product>(
      e,
      "SELECT " + publicFields + " FROM files WHERE id IN (" + access + ") ORDER BY created DESC",
      a.id,
      +a.admin,
    ),
    rows<Order>(e, orderFields + ",o.url" + orderJoin + "WHERE o.uid=?" + ordersEnd, a.id),
    rows<{ fid: string; list: string }>(e, "SELECT fid,list FROM selections WHERE uid=?", a.id),
    query(
      e,
      "SELECT nickname,uni,faculty,major,year FROM preferences WHERE uid=?",
      a.id,
    ).first<Preferences>(),
  ])
  const group = (kind: string) => selections.filter((s) => s.list === kind).map((s) => s.fid)
  data.user = {
    local: !!a.local,
    memberId: a.local ? a.id : undefined,
    owner: a.owner,
    name: prefs?.nickname || a.name,
    email: a.email,
    admin: a.admin,
  }
  data.saved = group("saved")
  data.prefs = prefs || blank
  data.cart = group("cart")
  data.publisher = publisher
  data.own = owned
  data.orders = orders
  if (a.admin || publisher?.status === "approved")
    data.mine = await rows<Product>(e, sales + "WHERE f.owner=? GROUP BY f.id ORDER BY f.created DESC", a.id)
  if (a.admin && admin) {
    const [publishers, files, issues, history, events] = await Promise.all([
      a.owner ? rows<Publisher>(e, "SELECT * FROM publishers ORDER BY updated DESC") : [],
      rows<Product>(e, sales + " GROUP BY f.id ORDER BY f.created DESC"),
      rows<Issue>(e, "SELECT * FROM issues ORDER BY resolved,created DESC LIMIT 200"),
      rows<Order>(e, orderFields + orderJoin + ordersEnd + " LIMIT 250"),
      a.owner ? rows<EventLog>(e, "SELECT * FROM activity ORDER BY created DESC LIMIT 150") : [],
    ])
    data.admin = {
      events,
      publishers,
      files,
      issues,
      orders: history,
      allowOtherAdmins: !!e.allowOtherAdmins && a.owner,
    }
  }
  return data
}
export async function limit(e: Env, uid: string, tag: string, max: number, seconds: number) {
  const time = Math.floor(Date.now() / 1000)
  const k = tag + "-" + uid + "-" + Math.floor(time / seconds)
  const counter = await query(
    e,
    "INSERT INTO throttles(k,n,expires) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=throttles.n+1 RETURNING n",
    k,
    time + seconds * 2,
  ).first<number>("n")
  if (!counter || counter > max) reject("طلبات كثيرة. انتظر قليلًا ثم حاول من جديد.", 429)
  if (counter === 1) await query(e, "DELETE FROM throttles WHERE expires<?", time).run()
}
async function submit(e: Env, a: Actor, b: Data) {
  const profile = await person(e, a.id)
  if (!a.admin && (profile?.status !== "approved" || profile.email !== a.email))
    reject("رفع الملفات متاح للناشرين المعتمدين فقط.", 403)
  await limit(e, a.id, "upload", 20, 3600)
  if (b.rights !== "yes") reject("أكّد حقّك بنشر المحتوى.")
  const id = crypto.randomUUID(),
    key = "pdf/" + id
  const name = a.owner ? "دَفتر" : profile?.name || a.name
  const { bytes, pages } = await validateDocument(b.file)
  const params = [
    id,
    a.id,
    name,
    text(b.title, 3, 100),
    text(b.uni, 2, 90),
    text(b.major, 2, 70),
    pick(b.faculty, faculties),
    pick(b.kind, kinds),
    integer(b.year, 1, 8),
    pick(b.lang, languages),
    pages,
    integer(b.cents, 0, 50000),
    integer(b.cover, 0, 7),
    text(b.description, 15, 1600),
    text(b.preview, 20, 1500),
    Date.now(),
    a.admin ? "published" : "review",
  ]
  await e.BUCKET.put(key, bytes, { httpMetadata: { contentType: "application/pdf" } })
  try {
    await e.DB.batch([
      query(
        e,
        "INSERT INTO files(id,owner,author,title,uni,major,faculty,kind,year,lang,pages,cents,cover,description,preview,created,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        ...params,
      ),
      audit(e, a, "submit", String(b.title), a.admin ? "published" : "review"),
    ])
  } catch (e1) {
    await e.BUCKET.delete(key)
    throw e1
  }
  return { id }
}
async function checkout(e: Env, a: Actor, b: Data) {
  await limit(e, a.id, "order", 15, 300)
  if (!Array.isArray(b.ids) || !b.ids.length || b.ids.length > 25) reject("اختر ما بين ملف واحد و25 ملفًا.")
  const ids = [...new Set(b.ids.map((v) => text(v, 1, 60)))]
  const products = await rows<Product & { share_bps: number | null }>(
    e,
    "SELECT id,cents,(SELECT share_bps FROM publishers p WHERE p.uid=files.owner AND p.status='approved') AS share_bps FROM files WHERE status='published' AND id IN (" +
      ids.map(() => "?").join(",") +
      ") AND id NOT IN (" +
      access +
      ")",
    ...ids,
    a.id,
    +a.admin,
  )
  if (products.length !== ids.length) reject("ملف غير متاح أو موجود مسبقًا في مكتبتك.", 409)
  const cents = products.reduce((s, p) => s + p.cents, 0)
  if (cents !== b.total) reject("تغيّر السعر. تحقّق من السلّة.", 409)
  const gateway = mode(e)
  const demo = b.demo === true
  if (demo && !a.owner) reject("التجربة للمسؤول فقط.", 403)
  if (cents && !demo && (gateway === "off" || (gateway === "test" && !a.admin)))
    reject("الدفع بالبطاقة غير مفعّل حاليًا.", 503)
  const state = !cents ? "free" : demo ? "demo" : "pending"
  const id = crypto.randomUUID(),
    now = Date.now()
  const statements = [
    query(
      e,
      "INSERT INTO orders(id,uid,cents,state,created,changed,mode) VALUES(?,?,?,?,?,?,?)",
      id,
      a.id,
      cents,
      state,
      now,
      now,
      !cents ? "free" : demo ? "demo" : gateway,
    ),
    ...products.map((p) =>
      query(
        e,
        "INSERT INTO items(oid,fid,cents,publisher_cents) VALUES(?,?,?,?)",
        id,
        p.id,
        p.cents,
        p.share_bps == null ? null : Math.round((p.cents * p.share_bps) / 10000),
      ),
    ),
  ]
  if (state !== "pending")
    statements.push(
      query(
        e,
        "DELETE FROM selections WHERE uid=? AND list='cart' AND fid IN (SELECT fid FROM items WHERE oid=?)",
        a.id,
        id,
      ),
    )
  await e.DB.batch(statements)
  if (state === "pending") {
    try {
      const url = await session(e, id, cents)
      await query(e, "UPDATE orders SET url=? WHERE id=? AND state='pending'", url, id).run()
      return { id, url }
    } catch {
      // No redirect was returned to the buyer. Do not reuse the order number.
      await query(e, "UPDATE orders SET state='failed' WHERE id=? AND state='pending'", id).run()
      reject("تعذّر فتح صفحة الدفع. راجع الطلب في مكتبتك.", 502)
    }
  }
  return { id }
}
export async function act(e: Env, a: Actor | null, b: Data) {
  if (!a) reject("سجّل الدخول للمتابعة.", 401)
  const action = text(b.action)
  await limit(e, a.id, "change", 100, 60)
  if (action === "submit") return submit(e, a, b)
  if (action === "rate") {
    const fid = text(b.id, 1, 60)
    const r = await query(
      e,
      "INSERT INTO file_ratings(fid,uid,stars) SELECT id,?,? FROM files WHERE id=? AND status='published' AND owner<>? AND id IN (SELECT i.fid FROM items i JOIN orders o ON i.oid=o.id WHERE o.uid=? AND o.state IN ('paid','free')) ON CONFLICT(fid,uid) DO UPDATE SET stars=excluded.stars",
      a.id,
      integer(b.stars, 1, 5),
      fid,
      a.id,
      a.id,
    ).run()
    if (!r.meta.changes) reject("التقييم متاح لمن حصل على الملف فقط.", 403)
    return {}
  }
  if (["editDraft", "deleteDraft", "withdraw", "resubmit", "requestArchive"].includes(action)) {
    const fid = text(b.id, 1, 60)
    const profile = await person(e, a.id)
    if (!a.admin && !(profile?.status === "approved" && profile.email === a.email))
      reject("لا تملك صلاحية النشر.", 403)
    const guard = " WHERE id=? AND owner=? AND status='review'"
    const change =
      action === "editDraft"
        ? query(
            e,
            "UPDATE files SET title=?,cents=?,description=?,preview=? WHERE id=? AND owner=? AND status IN ('review','published')",
            text(b.title, 3, 100),
            integer(b.cents, 0, 50000),
            text(b.description, 15, 1600),
            text(b.preview, 20, 1500),
            fid,
            a.id,
          )
        : action === "deleteDraft"
          ? query(
              e,
              "DELETE FROM files" + guard + " AND NOT EXISTS (SELECT 1 FROM items WHERE fid=files.id)",
              fid,
              a.id,
            )
          : action === "requestArchive"
            ? query(
                e,
                "UPDATE files SET archive_requested=true WHERE id=? AND owner=? AND status='published' AND NOT archive_requested",
                fid,
                a.id,
              )
            : query(
                e,
                "UPDATE files SET withdrawn=?" + guard + " AND withdrawn=?",
                action === "withdraw",
                fid,
                a.id,
                action === "resubmit",
              )
    const [r] = await e.DB.batch([
      change,
      query(
        e,
        "INSERT INTO activity(id,actor,operation,subject,detail,created) SELECT ?,?,?,?,?,? WHERE PREVIOUS_CHANGE",
        crypto.randomUUID(),
        a.email,
        action,
        fid,
        "",
        Date.now(),
      ),
    ])
    if (!r.meta.changes) reject("تحقّق من ملكيّة الملف وحالة المراجعة.", 403)
    if (action === "deleteDraft") await e.BUCKET.delete("pdf/" + fid)
    return {}
  }
  if (action === "preferences") {
    const fac = b.faculty ? pick(b.faculty, faculties) : ""
    await query(
      e,
      "INSERT INTO preferences(uid,nickname,uni,faculty,major,year) VALUES(?,?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET nickname=excluded.nickname,uni=excluded.uni,faculty=excluded.faculty,major=excluded.major,year=excluded.year",
      a.id,
      text(b.nickname, 1, 60),
      text(b.uni, 2, 90),
      fac,
      fac ? text(b.major, 0, 70) : "",
      integer(b.year, 0, 8),
    ).run()
    return {}
  }
  if (action === "accept") {
    if (a.local) reject("استخدم حسابًا ببريد مؤكّد لقبول الدعوة.", 403)
    const r = await query(
      e,
      "UPDATE publishers SET status='approved',uid=?,updated=? WHERE email=? AND status='invited'",
      a.id,
      Date.now(),
      a.email,
    ).run()
    if (!r.meta.changes) reject("الدعوة غير متاحة.", 403)
    return {}
  }
  if (action === "apply") reject("منح صلاحية النشر محصور بمالك الموقع.", 403)
  if (action === "select") {
    const list = pick(b.list, ["saved", "cart"]),
      fid = text(b.id)
    if (b.on === true) {
      if (!(await query(e, "SELECT id FROM files WHERE id=? AND status='published'", fid).first()))
        reject("الملف غير متاح.", 404)
      await query(
        e,
        "INSERT INTO selections(uid,fid,list) VALUES(?,?,?) ON CONFLICT DO NOTHING",
        a.id,
        fid,
        list,
      ).run()
    } else await query(e, "DELETE FROM selections WHERE uid=? AND fid=? AND list=?", a.id, fid, list).run()
    return {}
  }
  if (action === "issue") {
    await limit(e, a.id, "help", 5, 3600)
    const content = text(b.content, 10, 1200)
    const id = crypto.randomUUID()
    await query(
      e,
      "INSERT INTO issues(id,uid,email,content,created) VALUES(?,?,?,?,?)",
      id,
      a.id,
      a.email,
      content,
      Date.now(),
    ).run()
    const delivery = e.contactEnabled && b.forward === true ? await notifyOwner(a.email, content) : "stored"
    if (delivery !== "stored")
      await query(e, "UPDATE issues SET delivery=? WHERE id=?", delivery, id)
        .run()
        .catch(() => {})
    return { delivery }
  }
  if (action === "checkout") return checkout(e, a, b)
  if (action === "verify") {
    await limit(e, a.id, "verify", 10, 60)
    const bill = await query(
      e,
      "SELECT * FROM orders WHERE id=? AND (uid=? OR ?=1)",
      text(b.id),
      a.id,
      +a.admin,
    ).first<Bill>()
    if (!bill) reject("طلب غير موجود", 404)
    try {
      return { state: await reconcile(e, bill) }
    } catch {
      reject("لم يكتمل التحقّق بعد. أعد المحاولة من سجلّ الطلبات.", 502)
    }
  }
  if (!a.admin) reject("هذه العملية متاحة للمسؤول فقط.", 403)
  if (["addMember", "reviewPublisher", "removeMember", "role", "clearDemo"].includes(action) && !a.owner)
    reject("إدارة الفريق محصورة بمالك الموقع.", 403)
  if (!e.allowOtherAdmins && (action === "role" || action === "addMember") && b.role !== "publisher")
    reject("الإدارة محصورة بمالك الموقع.", 403)
  if (action === "addMember") {
    const email = text(b.email, 5, 254).toLowerCase()
    if (!/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(email) || email === a.email)
      reject("أدخل بريدًا صالحًا لعضو آخر.")
    const role = pick(b.role, ["publisher", "admin"])
    if (b.memberId) {
      if (role !== "publisher" || !a.owner) reject("صلاحية الناشر فقط.", 403)
      const member = text(b.memberId, 1, 100)
      const [added] = await e.DB.batch([
        query(
          e,
          `INSERT INTO publishers(uid,email,role,name,faculty,bio,status,updated)
        SELECT id,email,'publisher',?,'','','approved',? FROM member_accounts WHERE id=? AND email=?
        ON CONFLICT(email) DO UPDATE SET role='publisher',name=excluded.name,status='approved',updated=excluded.updated
        WHERE publishers.uid=excluded.uid AND publishers.status IN ('suspended','denied','pending')`,
          text(b.name, 2, 50),
          Date.now(),
          member,
          email,
        ),
        query(
          e,
          "INSERT INTO activity(id,actor,operation,subject,detail,created) SELECT ?,?,?,?,?,? WHERE PREVIOUS_CHANGE",
          crypto.randomUUID(),
          a.email,
          action,
          email,
          "publisher",
          Date.now(),
        ),
      ])
      if (!added.meta.changes) reject("تحقّق من تطابق المعرّف والبريد ومن عدم وجود دعوة أو عضوية سابقة.", 409)
      return {}
    }
    const [r] = await e.DB.batch([
      query(
        e,
        "INSERT INTO publishers(uid,email,role,name,faculty,bio,status,updated) VALUES(?,?,?,?,'','','invited',?) ON CONFLICT(email) DO UPDATE SET role=excluded.role,name=excluded.name,status='invited',updated=excluded.updated WHERE publishers.status IN ('denied','suspended')",
        "invite-" + crypto.randomUUID(),
        email,
        role,
        text(b.name, 2, 50),
        Date.now(),
      ),
      query(
        e,
        "INSERT INTO activity(id,actor,operation,subject,detail,created) SELECT ?,?,?,?,?,? WHERE PREVIOUS_CHANGE",
        crypto.randomUUID(),
        a.email,
        action,
        email,
        role,
        Date.now(),
      ),
    ])
    if (!r.meta.changes) reject("البريد مسجّل في الفريق.", 409)
    return {}
  }
  if (action === "share") {
    if (!a.owner) reject("هذه العملية للمالك فقط.", 403)
    const id = text(b.id, 1, 200)
    const account = await person(e, id)
    if (!account || account.status !== "approved") reject("العضوية غير معتمدة.")
    const bps = integer(b.bps, 0, 10000)
    await e.DB.batch([
      query(e, "UPDATE publishers SET share_bps=? WHERE uid=? AND status='approved'", bps, id),
      audit(e, a, "share", account.email, bps / 100 + "%"),
    ])
    return {}
  }
  const id = text(b.id, 1, 200)
  const subject = ["role", "reviewPublisher", "removeMember"].includes(action)
    ? await query(e, "SELECT email FROM publishers WHERE uid=?", id).first<string>("email")
    : ["reviewFile", "feature"].includes(action)
      ? await query(e, "SELECT title FROM files WHERE id=?", id).first<string>("title")
      : id
  if (!subject) reject("لم يعد العنصر متاحًا.", 404)
  if (action === "removeMember") {
    await e.DB.batch([
      query(e, "UPDATE files SET status='archived' WHERE owner=? AND status='published'", id),
      query(e, "DELETE FROM publishers WHERE uid=?", id),
      audit(e, a, action, subject),
    ])
    return {}
  }
  if (action === "role") {
    await e.DB.batch([
      query(
        e,
        "UPDATE publishers SET role=?,updated=? WHERE uid=? AND status IN ('approved','invited','pending')",
        pick(b.role, ["admin", "publisher"]),
        Date.now(),
        id,
      ),
      audit(e, a, action, subject, String(b.role)),
    ])
    return {}
  }
  if (action === "feature") {
    await e.DB.batch([
      query(e, "UPDATE files SET featured=? WHERE id=? AND status='published'", b.on === true ? 1 : 0, id),
      audit(e, a, action, subject, b.on === true ? "on" : "off"),
    ])
    return {}
  }
  if (action === "reviewPublisher") {
    const status = pick(b.status, ["approved", "denied", "suspended"])
    const ops = [
      query(
        e,
        "UPDATE publishers SET status=?,updated=? WHERE uid=? AND status<>'invited'",
        status,
        Date.now(),
        id,
      ),
    ]
    if (status !== "approved")
      ops.push(query(e, "UPDATE files SET status='archived' WHERE owner=? AND status='published'", id))
    ops.push(audit(e, a, action, subject, status))
    await e.DB.batch(ops)
  } else if (action === "reviewFile") {
    const status = pick(b.status, ["published", "declined", "archived"])
    const [r] = await e.DB.batch([
      query(
        e,
        "UPDATE files SET status=?,archive_requested=false WHERE id=? AND NOT withdrawn AND (?<>'published' OR owner=? OR owner IN (SELECT uid FROM publishers WHERE status='approved'))",
        status,
        id,
        status,
        a.id,
      ),
      query(
        e,
        "INSERT INTO activity(id,actor,operation,subject,detail,created) SELECT ?,?,?,?,?,? WHERE PREVIOUS_CHANGE",
        crypto.randomUUID(),
        a.email,
        action,
        subject,
        status,
        Date.now(),
      ),
    ])
    if (!r.meta.changes) reject("تحقّق من اعتماد الناشر قبل نشر الملف.")
  } else if (action === "resolve") await query(e, "UPDATE issues SET resolved=1 WHERE id=?", id).run()
  else if (action === "clearDemo")
    await query(e, "UPDATE orders SET state='revoked' WHERE id=? AND uid=? AND state='demo'", id, a.id).run()
  else reject("طلب غير صالح")
  return {}
}
export async function download(e: Env, a: Actor | null, id: string) {
  if (!a) reject("سجّل الدخول أولًا.", 401)
  await limit(e, a.id, "downloads", 50, 300)
  const file = await query(
    e,
    "SELECT id FROM files WHERE id=? AND (?=1 OR owner=? OR id IN (" + access + "))",
    text(id, 1, 60),
    +a.admin,
    a.id,
    a.id,
    +a.admin,
  ).first()
  if (!file) reject("الملف غير متاح في حسابك.", 403)
  const object = await e.BUCKET.get("pdf/" + id)
  if (!object) reject("الملف غير موجود.", 404)
  if (!a.admin)
    await query(e, "UPDATE files SET downloads=downloads+1 WHERE id=? AND owner<>?", id, a.id).run()
  return new Response(object.body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(object.size),
      "Content-Disposition": 'attachment; filename="Daftar-' + id + '.pdf"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  })
}

