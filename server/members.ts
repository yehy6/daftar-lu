import { randomBytes, randomUUID, createHash, scrypt, timingSafeEqual } from "node:crypto"
import { verifyRequestOrigin } from "@netlify/identity"
import type { AppEnv } from "./types"
import { limit, reject, type Actor } from "./store"
const cookie = "__Host-daftar"
const life = 14 * 24 * 3600
const hash = (s: string) => createHash("sha256").update(s).digest("hex")
const token = () => randomBytes(32).toString("base64url")
const read = (req: Request) =>
  req.headers.get("cookie")?.match(/(?:^|;\s*)__Host-daftar=([\w-]{43})(?:;|$)/)?.[1]
const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, fail) => {
    scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 }, (err, buf) =>
      err ? fail(err) : resolve(buf),
    )
  })
function response(value: string, recovery?: string) {
  return Response.json(
    { ok: true, recovery },
    {
      headers: {
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Set-Cookie":
          cookie + "=" + value + "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" + (value ? life : 0),
      },
    },
  )
}
type Member = { id: string; email: string; name: string; salt: string; verifier: string }
export async function memberFromSession(e: AppEnv, req: Request): Promise<Actor | null> {
  const value = read(req)
  if (!value) return null
  const m = await e.DB.prepare(
    "SELECT m.id,m.email,m.name FROM member_sessions s JOIN member_accounts m ON m.id=s.member_id WHERE s.digest=? AND s.expires>?",
  )
    .bind(hash(value), Date.now())
    .first<Member>()
  if (!m || !m.id.startsWith("member-") || m.email === e.SHOP_OWNER?.trim().toLowerCase()) return null
  // A local login never proves ownership of an email address or a staff invitation.
  return { id: m.id, email: m.email, name: m.name, local: true, owner: false, admin: false }
}
export async function memberEndpoint(e: AppEnv, req: Request, ip: string) {
  try {
    verifyRequestOrigin(req)
  } catch {
    reject("تعذّر التحقّق من المصدر.", 403)
  }
  if (
    req.method !== "POST" ||
    req.headers.get("X-Daftar") !== "1" ||
    req.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    reject("طلب غير صالح.", 403)
  if (Number(req.headers.get("content-length")) > 4096) reject("طلب كبير جدًا.", 413)
  const raw = await req.text()
  if (raw.length > 4096) reject("طلب كبير جدًا.", 413)
  let b
  try {
    b = JSON.parse(raw)
  } catch {
    reject("تحقّق من الحقول.")
  }
  const action = b?.action
  // Only pre-unification accounts use this endpoint. New registrations use Identity.
  if (action === "signup" && !e.allowLegacySeed) reject("استخدم إنشاء حساب بالبريد المؤكّد.", 410)
  const old = read(req)
  if (action === "rotate") {
    const member = await memberFromSession(e, req)
    if (!member || !old) reject("أعد تسجيل الدخول.", 401)
    await limit(e, member.id, "rotate", 5, 3600)
    const recovery = token()
    await e.DB.prepare("UPDATE member_accounts SET recovery_hash=? WHERE id=?")
      .bind(hash(recovery), member.id)
      .run()
    return Response.json({ ok: true, recovery }, { headers: { "Cache-Control": "private,no-store" } })
  }
  const db = e.DB
  if (action === "logout") {
    if (old) await db.prepare("DELETE FROM member_sessions WHERE digest=?").bind(hash(old)).run()
    return response("")
  }
  if (!["signup", "login", "recover", "cancel"].includes(action)) reject("طلب غير متاح.")
  await limit(e, hash(ip), "member.ip", 45, 600)
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : ""
  const password = typeof b.password === "string" ? b.password : ""
  if (
    !/^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email) ||
    email.length > 254
  )
    reject("أدخل بريدًا إلكترونيًا صالحًا.")
  if (password.length < 10 || password.length > 128 || !password.trim())
    reject("اختر كلمة سرّ من 10 إلى 128 حرفًا.")
  await limit(e, hash(email), "member." + action, action === "signup" ? 5 : 10, 600)
  if (!e.SHOP_OWNER) reject("التسجيل متوقف مؤقتًا.", 503)
  if (email === e.SHOP_OWNER.toLowerCase().trim())
    reject("هذا البريد محجوز لحساب موثّق. استخدم تسجيل الدخول بالبريد المؤكّد.", 403)
  const now = Date.now(),
    value = token(),
    expiry = now + life * 1000
  const clean = db
    .prepare("DELETE FROM member_sessions WHERE expires<=? OR digest=?")
    .bind(now, hash(old || ""))
  if (action === "signup") {
    await limit(e, hash(ip), "member.create", 12, 3600)
    const name = typeof b.name === "string" ? b.name.trim() : ""
    if (name.length < 2 || name.length > 60 || /[\x00-\x1f\u202a-\u202e]/.test(name))
      reject("اكتب اسمًا من حرفين على الأقل.")
    const id = "member-" + randomUUID(),
      salt = token(),
      recovery = token()
    const key = (await derive(password, salt)).toString("hex")
    const [, added] = await db.batch([
      clean,
      db
        .prepare(
          "INSERT INTO member_accounts(id,email,name,salt,verifier,recovery_hash,created) VALUES(?,?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING",
        )
        .bind(id, email, name, salt, key, hash(recovery), now),
      db
        .prepare("INSERT INTO member_sessions(digest,member_id,expires) SELECT ?,?,? WHERE PREVIOUS_CHANGE")
        .bind(hash(value), id, expiry),
    ])
    if (!added.meta.changes) reject("تعذّر إنشاء حساب بهذا البريد. جرّب تسجيل الدخول أو استعادة الحساب.", 409)
    return response(value, recovery)
  }
  if (action === "recover") {
    if (typeof b.code !== "string" || !/^[-\w]{43}$/.test(b.code.trim()))
      reject("رمز الاستعادة غير صالح.", 400)
    const salt = token(),
      recovery = token()
    const key = (await derive(password, salt)).toString("hex")
    const [changed] = await db.batch([
      db
        .prepare(
          "UPDATE member_accounts SET salt=?,verifier=?,recovery_hash=? WHERE email=? AND recovery_hash=?",
        )
        .bind(salt, key, hash(recovery), email, hash(b.code.trim())),
      db
        .prepare(
          "DELETE FROM member_sessions WHERE PREVIOUS_CHANGE AND member_id IN (SELECT id FROM member_accounts WHERE email=?)",
        )
        .bind(email),
      db
        .prepare(
          "INSERT INTO member_sessions(digest,member_id,expires) SELECT ?,id,? FROM member_accounts WHERE email=? AND recovery_hash=?",
        )
        .bind(hash(value), expiry, email, hash(recovery)),
    ])
    if (!changed.meta.changes) reject("البريد أو رمز الاستعادة غير صحيح.", 401)
    return response(value, recovery)
  }
  const m = await db
    .prepare("SELECT id,salt,verifier FROM member_accounts WHERE email=?")
    .bind(email)
    .first<Member>()
  const key = await derive(password, m?.salt ?? token())
  if (!m || !timingSafeEqual(key, Buffer.from(m.verifier, "hex")))
    reject("تحقّق من بريد حساب الطالب وكلمة السرّ.", 401)
  if (action === "cancel") {
    // A new, unused account can be cancelled by its signed-in creator.
    const result = await db
      .prepare(
        `DELETE FROM member_accounts m WHERE m.id=? AND m.verifier=? AND m.created>?
 AND EXISTS (SELECT 1 FROM member_sessions WHERE member_id=m.id AND digest=? AND expires>?)
 AND NOT EXISTS (SELECT 1 FROM orders WHERE uid=m.id) AND NOT EXISTS (SELECT 1 FROM preferences WHERE uid=m.id)
 AND NOT EXISTS (SELECT 1 FROM selections WHERE uid=m.id) AND NOT EXISTS (SELECT 1 FROM publishers WHERE uid=m.id)
 AND NOT EXISTS (SELECT 1 FROM issues WHERE uid=m.id) AND NOT EXISTS (SELECT 1 FROM files WHERE owner=m.id)`,
      )
      .bind(m.id, m.verifier, now - 3600000, hash(old || ""), now)
      .run()
    if (result.meta.changes !== 1) reject("يمكن إلغاء حساب جديد لم يُستخدم فقط.", 403)
    return response("")
  }
  const [, session] = await db.batch([
    clean,
    db
      .prepare(
        "INSERT INTO member_sessions(digest,member_id,expires) SELECT ?,id,? FROM member_accounts WHERE id=? AND verifier=?",
      )
      .bind(hash(value), expiry, m.id, m.verifier),
  ])
  if (!session.meta.changes) reject("أعد تسجيل الدخول.", 401)
  return response(value)
}
