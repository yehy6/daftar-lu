import { reject, limit, type Actor } from "./store"
import type { AppEnv } from "./types"
function batchId(id: unknown) {
  if (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id)) reject("معرّف رفع غير صالح.")
  return id
}
export async function part(e: AppEnv, a: Actor, req: Request, p: URLSearchParams) {
  if (
    !a.admin &&
    !(await e.DB.prepare("SELECT uid FROM publishers WHERE uid=? AND email=? AND status='approved'")
      .bind(a.id, a.email)
      .first())
  )
    reject("لا تملك صلاحية النشر.", 403)
  await limit(e, a.id, "parts", 100, 3600)
  const batch = batchId(p.get("batch")),
    i = p.get("i")
  if (!i || !/^([0-4])$/.test(i)) reject("ترتيب غير صالح.")
  const data = Buffer.from(await req.arrayBuffer())
  if (!data.length || data.length > 3 * 1024 * 1024) reject("حجم غير صالح.", 413)
  if (i === "0") await e.DB.prepare("DELETE FROM upload_parts WHERE expires<=?").bind(Date.now()).run()
  await e.DB.prepare(
    "INSERT INTO upload_parts(uid,batch,part,data,expires) VALUES(?,?,?,?,?) ON CONFLICT(uid,batch,part) DO UPDATE SET data=excluded.data,expires=excluded.expires",
  )
    .bind(a.id, batch, +i, data, Date.now() + 1800000)
    .run()
  return { ok: true }
}
export async function assemble(e: AppEnv, a: Actor, b: Record<string, unknown>) {
  const id = batchId(b.batch)
  const { results } = await e.DB.prepare(
    "DELETE FROM upload_parts WHERE uid=? AND batch=? AND expires>? RETURNING part,data",
  )
    .bind(a.id, id, Date.now())
    .all<{ part: number; data: Uint8Array }>()
  if (
    !results.length ||
    results.length !== Number(b.count) ||
    results.sort((x, y) => x.part - y.part).some((x, i) => i !== x.part)
  )
    reject("لم يكتمل الرفع. أعد المحاولة.")
  return new File(
    results.map((x) => Uint8Array.from(x.data)),
    "document.pdf",
    { type: "application/pdf" },
  )
}
