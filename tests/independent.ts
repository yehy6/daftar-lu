// @ts-nocheck
import "./arabic-counts"
import "./shop-request"
import "./file-page"
import "./discovery"
import { canOpenPanel, canPublish } from "../src/catalog"
import { part, assemble } from "../server/upload"
import handler from "../netlify/functions/api"
import { verifiedIdentity } from "../server/identity"
import assert from "node:assert/strict"
import { memberEndpoint, memberFromSession } from "../server/members"
import { readFileSync, readdirSync } from "node:fs"
import { PGlite } from "@electric-sql/pglite"
import { Database } from "../server/sql"
import { report, calendar } from "../server/reports"
import { actor, act, snapshot, browse, download } from "../server/store"
import { sign, decision, callbackOK, reconcile } from "../server/payments"
const pg = new PGlite()
for (const f of readdirSync("netlify/database/migrations")
  .filter((f) => f.endsWith(".sql"))
  .sort())
  await pg.exec(readFileSync("netlify/database/migrations/" + f, "utf8"))
const query = pg.query.bind(pg)
const DB = new Database({ query, connect: async () => ({ query, release() {} }) })
const files = new Map()
const BUCKET = {
  put: async (k, data) => files.set(k, new Blob([data])),
  get: async (k) => (files.has(k) ? { size: files.get(k).size, body: files.get(k).stream() } : null),
  delete: async (k) => files.delete(k),
}
const native = globalThis.fetch
try {
  const e = { DB, BUCKET, SHOP_OWNER: "owner@example.test" }
  const who = (id) => actor(e, id, id + "@example.test", id)
  const call = async (id, body) => act(e, id ? await who(id) : null, body)
  const state = async (id, admin = true) => snapshot(e, id ? await who(id) : null, admin)
  const read = async (id, file) => download(e, id ? await who(id) : null, file)
  const refuse = (promise, status) => assert.rejects(promise, (err) => err.status === status)
  assert.equal((await state()).catalog.length, 0)
  assert.equal((await state("owner")).user.owner, true)
  assert.equal((await state("student")).admin, undefined)
  await refuse(call(null, { action: "apply" }), 401)
  process.env.SHOP_OWNER = "owner@example.test"
  delete process.env.STORE_VISIBILITY
  const access = async (ctx, path = "/api/access") => handler(new Request("https://example.test" + path), ctx)
  assert.equal((await (await access({ user: { email: "owner@example.test" } })).json()).allowed, true)
  assert.equal((await (await access({ user: { email: "wrong@example.test" } })).json()).allowed, false)
  assert.equal((await access({}, "/api/shop")).status, 403)
  assert.equal((await access({}, "/api/callback")).status, 403)
  const priorURL = process.env.URL
  process.env.URL = "https://test-site.example"
  const context = { cookies: { get: (k) => (k === "nf_jwt" ? "test.visitor.session" : undefined) } }
  let account = {
    id: "google-student",
    email: "Student@Example.test",
    confirmed_at: new Date().toISOString(),
    app_metadata: { provider: "google" },
    user_metadata: { full_name: "Student", admin: true, email: "owner@example.test" },
  }
  let code = 200
  let requests = 0
  globalThis.fetch = async (url, options) => {
    requests++
    assert.equal(String(url), "https://test-site.example/.netlify/identity/user")
    assert.equal(options.headers.Authorization, "Bearer test.visitor.session")
    assert.equal(options.redirect, "error")
    assert.equal(options.cache, "no-store")
    return Response.json(account, { status: code })
  }
  try {
    assert.equal(await verifiedIdentity({}), null)
    assert.equal(requests, 0)
    const google = await verifiedIdentity(context)
    const visitor = await actor(e, google.id, google.email, google.name)
    assert.equal(google.id, "google-student")
    assert.equal(visitor.admin, false)
    assert.equal(visitor.owner, false)
    assert.equal((await snapshot(e, visitor, false)).user.email, "student@example.test")
    assert.equal((await (await access(context)).json()).allowed, false)
    process.env.STORE_VISIBILITY = "public"
    assert.deepEqual(await (await access(context)).json(), { allowed: true, team: false, verified: true })
    account.email = "owner@example.test"
    delete process.env.STORE_VISIBILITY
    assert.equal((await (await access(context)).json()).allowed, true)
    account.confirmed_at = null
    assert.equal((await (await access(context)).json()).allowed, false)
    account.confirmed_at = new Date().toISOString()
    for (code of [400, 401, 403]) assert.equal(await verifiedIdentity(context), null)
    code = 503
    await refuse(verifiedIdentity(context), 503)
    globalThis.fetch = async () => new Response("<invalid>", { status: 200, headers: { "Content-Type": "text/html" } })
    await refuse(verifiedIdentity(context), 503)
    console.log("PASS Google session, verified profile, metadata isolation, unconfirmed and expired sessions")
  } finally {
    globalThis.fetch = native
    delete process.env.STORE_VISIBILITY
    if (priorURL == null) delete process.env.URL
    else process.env.URL = priorURL
  }
  const userData = { name: "Student", email: "student2@example.test", password: crypto.randomUUID() }
  const authRequest = (action, body = {}, cookie = "", origin = "https://example.test") =>
    new Request("https://example.test/api/member", {
      method: "POST",
      headers: { "content-type": "application/json", "X-Daftar": "1", origin, cookie },
      body: JSON.stringify({ ...userData, ...body, action }),
    })
  const member = (...args) => memberEndpoint(e, authRequest(...args), "local")
  await refuse(member("signup"), 410)
  e.allowLegacySeed = true
  const cookieFor = (res) => res.headers.get("set-cookie").split(";")[0]
  const current = (cookie) => memberFromSession(e, authRequest("test", {}, cookie))
  await refuse(member("signup", {}, "", "https://elsewhere.test"), 403)
  await refuse(member("signup", { email: " OWNER@EXAMPLE.TEST " }), 403)
  const first = await member("signup", { role: "admin", owner: true })
  assert.match(first.headers.get("set-cookie"), /Secure; HttpOnly; SameSite=Lax/)
  const c1 = cookieFor(first),
    recovery = (await first.json()).recovery
  const student = await current(c1)
  assert.equal(student.email, userData.email)
  assert.equal(student.owner, false)
  assert.equal(student.admin, false)
  assert.equal((await snapshot(e, student, true)).admin, undefined)
  await refuse(act(e, student, { action: "addMember", role: "admin" }), 403)
  await refuse(report(e, student, 6), 403)
  await refuse(member("signup"), 409)
  await refuse(member("login", { password: crypto.randomUUID() }), 401)
  await call("owner", { action: "addMember", email: userData.email, name: "Candidate", role: "publisher" })
  assert.equal((await snapshot(e, student, true)).publisher, null)
  await refuse(act(e, student, { action: "accept" }), 403)
  const invite = (await state("owner")).admin.publishers.find((x) => x.email === userData.email)
  await call("owner", { action: "removeMember", id: invite.uid })
  const currentStudent = () => snapshot(e, student)
  assert.equal(canPublish(await state()), false)
  assert.equal(canPublish(await currentStudent()), false)
  assert.equal(canOpenPanel(await currentStudent(), "team"), false)
  assert.equal(canOpenPanel(await currentStudent(), "upload"), false)
  assert.equal(canPublish(await state("owner")), true)
  await refuse(act(e, student, { action: "apply", name: "Me" }), 403)
  const memberId = (await currentStudent()).user.memberId
  assert.equal(memberId, student.id)
  const promote = {
    action: "addMember",
    memberId,
    email: student.email,
    name: "Publisher",
    role: "publisher",
  }
  await refuse(act(e, student, promote), 403)
  await refuse(call("owner", { ...promote, email: "wrong@example.test" }), 409)
  await refuse(call("owner", { ...promote, role: "admin" }), 403)
  await call("owner", promote)
  assert.equal(canPublish(await currentStudent()), true)
  assert.equal(canOpenPanel(await currentStudent(), "upload"), true)
  assert.equal(canOpenPanel(await currentStudent(), "admin"), false)
  assert.equal(canPublish(await snapshot(e, { ...student, email: "changed@example.test" })), false)
  await call("owner", { action: "reviewPublisher", status: "suspended", id: memberId })
  assert.equal(canPublish(await currentStudent()), false)
  await call("owner", { action: "reviewPublisher", status: "approved", id: memberId })
  assert.equal(canPublish(await currentStudent()), true)
  await call("owner", { action: "removeMember", id: memberId })
  assert.equal(canPublish(await currentStudent()), false)
  console.log(
    "PASS owner grants by matching account, revocation, no student or anonymous publishing interface",
  )
  await member("logout", {}, c1)
  assert.equal(await current(c1), null)
  const c2 = cookieFor(await member("login", { email: userData.email.toUpperCase() }))
  assert.equal((await current(c2)).id, student.id)
  const resetPassword = crypto.randomUUID()
  const recovered = await member("recover", { code: recovery, password: resetPassword })
  assert.equal(await current(c2), null)
  await refuse(member("recover", { code: recovery }), 401)
  await refuse(member("login"), 401)
  const c3 = cookieFor(await member("login", { password: resetPassword }))
  await member("cancel", { password: resetPassword }, c3)
  assert.equal(await current(c3), null)
  console.log(
    "PASS registration, separate owner, session, logout, login, invitation protection, rotation and recovery",
  )
  const batch = crypto.randomUUID()
  const piece = (id, i, v) =>
    who(id).then((a) =>
      part(
        e,
        a,
        new Request("https://example.test", { method: "POST", body: v }),
        new URLSearchParams({ batch, i }),
      ),
    )
  await refuse(piece("student", "0", "no"), 403)
  await piece("owner", "1", "B")
  await piece("owner", "0", "A")
  await refuse(assemble(e, await who("student"), { batch, count: 2 }), 400)
  assert.equal(await (await assemble(e, await who("owner"), { batch, count: 2 })).text(), "AB")
  await refuse(assemble(e, await who("owner"), { batch, count: 2 }), 400)
  console.log("PASS owner-only preview, private endpoint gate and single-use segmented uploads")
  const { PDFDocument } = await import("pdf-lib")
  const testDoc = await PDFDocument.create()
  testDoc.addPage()
  testDoc.addPage()
  const upload = {
    action: "submit",
    file: new File([await testDoc.save()], "test.pdf", { type: "application/pdf" }),
    rights: "yes",
    title: "Example file",
    faculty: "العلوم",
    major: "الرياضيات",
    uni: "الجامعة اللبنانية",
    year: 1,
    kind: "ملخّصات",
    pages: 2,
    lang: "العربية",
    cover: 1,
    preview: "Example for internal testing only",
    description: "Isolated test document",
    cents: 500,
  }
  await refuse(call("student", upload), 403)
  e.contactEnabled = true
  let count = 0
  const msg = {
    action: "issue",
    forward: true,
    content: "Testing the student contact form",
    to: "someone@example.test",
    _cc: "someone@example.test",
  }
  globalThis.fetch = async (target, opts) => {
    count++
    assert.equal(target, "https://formsubmit.co/ajax/yehyaosman67@gmail.com")
    const post = JSON.parse(opts.body)
    assert.equal(post.email, "student@example.test")
    assert.equal(post.message, msg.content)
    assert.equal(post._cc, undefined)
    assert.equal(post.to, undefined)
    if (count === 3) throw new Error("offline")
    return Response.json(
      count === 1 ? { success: "true" } : { success: "false", message: "Needs activation" },
    )
  }
  await refuse(call(null, msg), 401)
  assert.equal((await call("student", msg)).delivery, "accepted")
  assert.equal((await call("student", msg)).delivery, "activation")
  assert.equal((await call("student", msg)).delivery, "failed")
  assert.equal((await call("student", { ...msg, forward: false })).delivery, "stored")
  assert.equal((await state("owner")).admin.issues.length, 4)
  assert.equal(count, 3)
  globalThis.fetch = native
  delete e.contactEnabled
  console.log("PASS simulated notification routing, fixed recipient, no field injection and durable fallback")
  await call("student", {
    action: "preferences",
    uni: upload.uni,
    faculty: upload.faculty,
    major: upload.major,
    nickname: "Ali",
    year: 2,
  })
  assert.equal((await state("student")).prefs.year, 2)
  assert.equal((await state("reader")).prefs.major, "")
  await refuse(
    call("owner", { action: "addMember", email: "other@example.test", role: "admin", name: "Editor" }),
    403,
  )
  assert.equal((await state("owner")).admin.allowOtherAdmins, false)
  await refuse(call("student", { action: "role", id: "student", role: "admin" }), 403)
  await refuse(report(e, await who("student"), 3), 403)
  e.allowOtherAdmins = true
  await call("owner", { action: "addMember", email: "editor@example.test", role: "admin", name: "Editor" })
  assert.equal((await state("editor")).publisher.status, "invited")
  await refuse(call("reader", { action: "accept" }), 403)
  await call("editor", { action: "accept" })
  assert.equal((await state("editor")).user.admin, true)
  e.allowOtherAdmins = false
  assert.equal((await state("editor")).user.admin, false)
  assert.equal((await state("editor")).admin, undefined)
  await refuse(call("editor", { action: "reviewFile", id: "unavailable", status: "published" }), 403)
  await refuse(call("owner", { action: "role", id: "editor", role: "admin" }), 403)
  console.log("PASS owner-only policy overrides existing admin role and disallows new grants")
  e.allowOtherAdmins = true
  await refuse(
    call("editor", { action: "addMember", email: "a@example.test", name: "name", role: "admin" }),
    403,
  )
  await refuse(call("editor", { action: "role", id: "editor", role: "admin" }), 403)
  await refuse(
    call("publisher", {
      action: "apply",
      name: "Publisher",
      faculty: "العلوم",
      bio: "A proposal for the site",
      role: "admin",
    }),
    403,
  )
  await call("owner", {
    action: "addMember",
    name: "Publisher",
    email: "publisher@example.test",
    role: "publisher",
  })
  assert.equal(canPublish(await state("publisher")), false)
  assert.equal(canOpenPanel(await state("publisher"), "invitation"), true)
  const approval = { action: "reviewPublisher", id: "publisher", status: "approved" }
  await refuse(call("publisher", approval), 403)
  await refuse(call("editor", approval), 403)
  await refuse(call("publisher", upload), 403)
  await call("publisher", { action: "accept" })
  assert.equal(canPublish(await state("publisher")), true)
  assert.equal((await state("publisher")).user.admin, false)
  console.log("PASS private accounts, invitations, owner-only delegation, publisher approval")
  await refuse(
    call("publisher", { ...upload, file: new File(["bad"], "fake.pdf", { type: "application/pdf" }) }),
    400,
  )
  const { validateDocument } = await import("../server/documents")
  const { renderPage } = await import("../server/render")
  const pdfFile = (bytes) => new File([bytes], "test.pdf", { type: "application/pdf" })
  const doc = await PDFDocument.create()
  doc.addPage([500, 640])
  const one = await doc.save()
  const sample = await renderPage(one, 1, true)
  assert.equal(sample.partial, true)
  assert.equal(sample.total, 1)
  assert.equal(sample.image[0], 255)
  assert.equal(await renderPage(one, 2, true), null)
  assert.equal((await renderPage(await testDoc.save(), 1, true)).total, 1)
  assert.equal((await renderPage(one, 1, false)).partial, false)
  await doc.attach(new Uint8Array([1, 2, 3]), "sample.txt")
  await refuse(validateDocument(pdfFile(await doc.save())), 400)
  const active = await PDFDocument.create()
  active.addPage()
  active.addJavaScript("test", "void(0)")
  await refuse(validateDocument(pdfFile(await active.save())), 400)
  if (process.env.DAFTAR_SAMPLE) {
    const original = readFileSync(process.env.DAFTAR_SAMPLE)
    const fid = (await call("publisher", { ...upload, file: pdfFile(original), pages: 990 })).id
    const back = await read("publisher", fid)
    assert.ok(original.equals(Buffer.from(await back.arrayBuffer())))
    const draft = (await state("publisher")).mine.find((x) => x.id === fid)
    assert.equal(draft.pages, 1)
    const preview = await renderPage(original, 1, true)
    assert.equal(preview.partial, true)
    await call("publisher", { action: "deleteDraft", id: fid })
    console.log("PASS actual sample preserved through upload, download, one-page cropped preview")
  }
  const temp = (await call("publisher", upload)).id
  const edit = { ...upload, action: "editDraft", id: temp, title: "Revised file", cents: 700 }
  await refuse(call("student", edit), 403)
  await refuse(call("owner", edit), 403)
  await call("publisher", edit)
  assert.equal((await state("publisher")).mine[0].title, "Revised file")
  await call("publisher", { action: "withdraw", id: temp })
  await refuse(call("owner", { action: "reviewFile", id: temp, status: "published" }), 400)
  await call("publisher", { action: "resubmit", id: temp })
  assert.equal((await state("publisher")).mine[0].withdrawn, false)
  await call("publisher", { action: "deleteDraft", id: temp })
  assert.equal(files.has("pdf/" + temp), false)
  console.log(
    "PASS render limits, script and attachment rejection, draft ownership, editing, withdrawal, resubmission, deletion",
  )
  const file = (await call("publisher", upload)).id
  assert.equal((await state()).catalog.length, 0)
  await refuse(read("student", file), 403)
  const publish = { action: "reviewFile", status: "published", id: file }
  await refuse(call("publisher", publish), 403)
  await call("editor", publish)
  await call("editor", { action: "feature", id: file, on: true })
  await refuse(call("publisher", { action: "deleteDraft", id: file }), 403)
  await call("publisher", { action: "requestArchive", id: file })
  assert.equal((await state("owner")).admin.files[0].archive_requested, true)
  const listing = (await state()).catalog[0]
  assert.equal(listing.featured, 1)
  const filter = new URLSearchParams({
    uni: upload.uni,
    major: upload.major,
    year: "1",
    q: "example ملخصات",
    featured: "1",
  })
  assert.equal((await browse(e, filter)).total, 1)
  filter.set("year", "2")
  assert.equal((await browse(e, filter)).total, 0)
  assert.ok((await state("owner")).admin.events.length > 0)
  assert.equal((await state("editor")).admin.events.length, 0)
  console.log("PASS catalog filters and private activity log")
  assert.equal(listing.owner, undefined)
  await call("owner", { action: "role", id: "editor", role: "publisher" })
  await refuse(call("editor", publish), 403)
  await call("owner", { action: "role", id: "editor", role: "admin" })
  await call("owner", { action: "removeMember", id: "editor" })
  e.allowOtherAdmins = false
  await refuse(call("editor", publish), 403)
  await refuse(read("editor", file), 403)
  console.log("PASS file validation, review, public fields, role and access revocation")
  const cart = { action: "checkout", ids: [file], total: 500 }
  await refuse(read(null, file), 401)
  await refuse(read("student", file), 403)
  await refuse(call("student", { ...cart, total: 1 }), 409)
  await refuse(call("student", { ...cart, demo: true }), 403)
  await refuse(call("student", cart), 503)
  const demo = await call("owner", { ...cart, demo: true })
  assert.equal((await state("owner")).orders[0].state, "demo")
  assert.equal((await state("owner")).admin.files[0].gross, 0)
  await call("owner", { action: "clearDemo", id: demo.id })
  assert.equal((await state("owner")).own.length, 0)
  const free = (await call("owner", { ...upload, cents: 0 })).id
  await call("student", { action: "checkout", ids: [free], total: 0 })
  assert.equal((await read("student", free)).status, 200)
  await refuse(read("reader", free), 403)
  await refuse(call("reader", { action: "rate", id: free, stars: 5 }), 403)
  await call("student", { action: "rate", id: free, stars: 4 })
  await call("student", { action: "rate", id: free, stars: 5 })
  for (const sort of ["popular", "rating", "latest", "name", "asc", "desc", "relevance"]) {
    const sorted = await browse(
      e,
      new URLSearchParams({ sort, q: "example", year: "9999", kind: upload.kind, lang: upload.lang }),
    )
    assert.equal(sorted.total, 2)
    if (["popular", "rating"].includes(sort)) assert.equal(sorted.items[0].id, free)
    assert.equal(sorted.items.find((f) => f.id === free).rating, 5)
  }
  console.log("PASS archive request, buyer ratings and catalog sorting")
  await call("student", { action: "select", id: file, list: "cart", on: true })
  assert.equal((await state("student")).cart[0], file)
  console.log("PASS price verification, disabled gateway, owner demo and free order isolation")
  const billing = {
    ...e,
    PAY_MODE: "live",
    MONTY_KEY: "example",
    MONTY_PASSWORD: "m3rch4ntP4ss",
    PUBLIC_ORIGIN: "https://daftar.example.test",
    MONTY_HOST: "https://gateway.example.test",
  }
  assert.equal(
    sign(billing, ["order-1234", "10.00", "USD", "Important gift"]),
    "29478736ac36042734a48df28522e1ddb9255cf3",
  )
  let result, init
  globalThis.fetch = async (url, opts) => {
    if (!String(url).startsWith(billing.MONTY_HOST)) return native(url, opts)
    if (url.endsWith("/session")) {
      init = JSON.parse(opts.body)
      return Response.json({ redirect_url: billing.MONTY_HOST + "/test" })
    }
    return Response.json(result)
  }
  const user = await who("student")
  const share = { action: "share", id: "publisher", bps: 6500 }
  await refuse(call("student", share), 403)
  await refuse(report(e, user, 6), 403)
  await call("owner", share)
  assert.equal((await report(e, await who("owner"), 6)).publishers.length, 0)
  const { id } = await act(billing, user, cart)
  await call("owner", { ...share, bps: 5000 })
  assert.equal(init.order.amount, "5.00")
  const lookup = () => DB.prepare("SELECT * FROM orders WHERE id=?").bind(id).first()
  const bill = await lookup()
  await refuse(read("student", file), 403)
  result = { payment_id: "payment-test-123", order: init.order, status: "settled" }
  assert.equal(decision(bill, { ...result, amount_received: "4.99" }), null)
  assert.equal(decision(bill, { ...result, order: { ...init.order, currency: "GBP" } }), null)
  assert.equal(decision(bill, { ...result, status: "pending" }), null)
  assert.equal(decision(bill, { ...result, order: { ...init.order, number: "other" } }), null)
  const notice = {
    id: result.payment_id,
    order_number: id,
    order_amount: "5.00",
    order_currency: "USD",
    order_description: init.order.description,
    hash: sign(billing, [result.payment_id, id, "5.00", "USD", init.order.description], true),
  }
  assert.equal(callbackOK(billing, bill, notice), true)
  assert.equal(callbackOK(billing, bill, { ...notice, hash: "a".repeat(40) }), false)
  await reconcile(billing, bill, notice.id)
  await reconcile(billing, bill, notice.id)
  assert.equal((await lookup()).state, "paid")
  assert.equal((await state("owner")).admin.files.find((p) => p.id === file).gross, 500)
  assert.equal((await state("student")).cart.length, 0)
  const stats = await report(e, await who("owner"), 6)
  assert.equal(stats.months.at(-1).gross, 500)
  assert.equal(stats.publishers[0].due, 325)
  assert.equal(stats.majors[0].units, 1)
  assert.equal(calendar(3, Date.parse("2026-12-31T22:05:00Z")).at(-1).month, "2027-01")
  console.log("PASS publisher shares, Beirut month boundary and sales reports")
  const pdf = await read("student", file)
  assert.equal(pdf.headers.get("Cache-Control"), "private, no-store")
  assert.match(await pdf.text(), /^%PDF/)
  await refuse(read("reader", file), 403)
  await call("owner", { action: "reviewPublisher", id: "publisher", status: "suspended" })
  await refuse(call("publisher", upload), 403)
  assert.equal(
    (await state()).catalog.some((p) => p.id === file),
    false,
  )
  assert.equal((await read("student", file)).status, 200)
  result.status = "refund"
  await reconcile(billing, await lookup(), notice.id)
  await refuse(read("student", file), 403)
  assert.equal((await lookup()).state, "revoked")
  assert.equal((await report(e, await who("owner"), 12)).majors.length, 0)
  console.log(
    "PASS simulated settlement, replay, signed notification, refund and post-archive library rights",
  )
} catch (err) {
  console.error(err.message, err.status, err.stack?.replace(/data:text[^)\n]+/g, "bundle").slice(0, 900))
  process.exitCode = 1
} finally {
  globalThis.fetch = native
  await pg.close()
}
