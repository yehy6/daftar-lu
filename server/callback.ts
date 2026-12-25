import type { AppEnv } from "./types"
import { callbackOK, reconcile, mode, type Bill } from "./payments"
export async function callback(req: Request, e: AppEnv) {
  if (mode(e) === "off" || Number(req.headers.get("content-length")) > 65536)
    return new Response(null, { status: 403 })
  try {
    const raw = await req.text()
    if (raw.length > 65536) return new Response(null, { status: 413 })
    const fields = raw.trim().startsWith("{")
      ? JSON.parse(raw)
      : Object.fromEntries(new URLSearchParams(raw))
    if (typeof fields.order_number !== "string") return new Response(null, { status: 400 })
    const bill = await e.DB.prepare("SELECT * FROM orders WHERE id=?")
      .bind(fields.order_number)
      .first<Bill>()
    if (!bill || !callbackOK(e, bill, fields)) return new Response(null, { status: 403 })
    await reconcile(e, bill, fields.id)
    return new Response("OK")
  } catch {
    return new Response(null, { status: 503 })
  }
}
