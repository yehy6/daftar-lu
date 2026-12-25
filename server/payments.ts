import type { AppEnv } from "./types"
import { createHash, timingSafeEqual } from "node:crypto"
type Env = AppEnv
export type Bill = {
  id: string
  uid: string
  mode: string
  state: string
  cents: number
  payment: string | null
  changed: number
}
const description = "Daftar study resources"
const amount = (n: number) => (n / 100).toFixed(2)
export function mode(e: Env) {
  return e.MONTY_KEY &&
    e.MONTY_PASSWORD &&
    e.MONTY_HOST &&
    /^https:\/\/[a-z0-9.-]+$/i.test(e.MONTY_HOST) &&
    e.PUBLIC_ORIGIN?.startsWith("https://") &&
    ["live", "test"].includes(e.PAY_MODE || "")
    ? e.PAY_MODE!
    : "off"
}
// MontyPay CHECKOUT signature. This code runs only on the server.
export function sign(e: Env, fields: string[], callback = false) {
  const text = fields.join("") + e.MONTY_PASSWORD
  const raw = callback ? text.replace(/[a-z]/g, (c) => c.toUpperCase()) : text.toUpperCase()
  const inner = createHash(e.MONTY_DIGEST === "sha256" ? "sha256" : "md5")
    .update(raw)
    .digest("hex")
  return createHash("sha1").update(inner).digest("hex")
}
async function api(e: Env, path: string, payload: Record<string, unknown>) {
  if (mode(e) === "off") throw new Error("unavailable")
  const r = await fetch(e.MONTY_HOST + "/api/v1/" + path, {
    method: "POST",
    redirect: "error",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ merchant_key: e.MONTY_KEY, ...payload }),
    signal: AbortSignal.timeout(10000),
  })
  if (!r.ok) throw new Error("gateway")
  return (await r.json()) as any
}
export async function session(e: Env, id: string, cents: number) {
  const order = { number: id, amount: amount(cents), currency: "USD", description }
  const back = e.PUBLIC_ORIGIN + "/?order=" + id
  const response = await api(e, "session", {
    operation: "purchase",
    methods: ["card"],
    order,
    callback_url: e.PUBLIC_ORIGIN + "/api/callback",
    success_url: back,
    cancel_url: back,
    hash: sign(e, Object.values(order)),
  })
  const target = new URL(response.redirect_url)
  if (target.protocol !== "https:" || target.username || target.password || target.origin !== e.MONTY_HOST)
    throw new Error("gateway-url")
  return target.href
}
function sameAmount(n: unknown, cents: number) {
  const match = /^(\d{1,9})(?:\.(\d{1,2})0*)?$/.exec(String(n))
  return !!match && Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0")) === cents
}
export function callbackOK(e: Env, b: Bill, data: Record<string, string>) {
  if (
    mode(e) === "off" ||
    b.mode !== mode(e) ||
    !/^[a-z0-9-]{8,80}$/i.test(data.id) ||
    data.order_number !== b.id ||
    !sameAmount(data.order_amount, b.cents) ||
    data.order_currency !== "USD" ||
    data.order_description !== description ||
    !/^[0-9a-f]{40}$/i.test(data.hash)
  )
    return false
  const expected = sign(e, [data.id, b.id, data.order_amount, "USD", description], true)
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(data.hash, "hex"))
}
export function decision(b: Bill, answer: any, attempt?: string) {
  const states = Array.isArray(answer) ? answer : [answer]
  const valid = states.filter(
    (x) =>
      x?.order?.number === b.id &&
      x.order.currency === "USD" &&
      sameAmount(x.order.amount, b.cents) &&
      typeof (x.payment_id || x.id) === "string" &&
      (x.payment_id || x.id).length >= 8,
  )
  if (!valid.length || valid.length !== states.length) return null
  const current =
    valid.find((x) => (x.payment_id || x.id) === (b.payment || attempt)) ||
    (!b.payment && !attempt && valid.find((x) => x.status === "settled")) ||
    (!b.payment && !attempt && valid[0])
  if (!current) return null
  const p = current.payment_id || current.id
  const reversed = ["refund", "reversal", "void", "chargeback"]
  if (
    reversed.includes(current.status) ||
    current.transactions?.some((t: any) => reversed.includes(t.type) && t.status === "success")
  ) {
    return { state: "revoked", payment: p }
  }
  if (
    current.status === "settled" &&
    (current.amount_received == null || sameAmount(current.amount_received, b.cents))
  )
    return { state: b.mode === "live" ? "paid" : "demo", payment: p }
  if (
    !b.payment &&
    !attempt &&
    valid.every((x) => ["decline", "declined", "expired", "cancelled"].includes(x.status))
  )
    return { state: "failed", payment: null }
  return null
}
export async function reconcile(e: Env, b: Bill, attempt?: string) {
  if (mode(e) === "off" || b.mode !== mode(e) || b.state === "revoked") return b.state
  const payment_id = b.payment || attempt
  const result = payment_id
    ? await api(e, "payment/status", { payment_id, hash: sign(e, [payment_id]) })
    : await api(e, "payment/status", { order_id: b.id, size: 25, hash: sign(e, [b.id]) })
  const d = decision(b, result, attempt)
  if (!d || d.state === b.state) return b.state
  const outcome = await e.DB.prepare(
    "UPDATE orders SET state=?,payment=?,url=NULL,changed=? WHERE id=? AND state=? AND (payment IS NULL OR payment=?)",
  )
    .bind(d.state, d.payment, Date.now(), b.id, b.state, d.payment)
    .run()
  if (outcome.meta.changes && (d.state === "paid" || d.state === "demo")) {
    await e.DB.prepare(
      "DELETE FROM selections WHERE uid=? AND list='cart' AND fid IN (SELECT fid FROM items WHERE oid=?)",
    )
      .bind(b.uid, b.id)
      .run()
  }
  return d.state
}
