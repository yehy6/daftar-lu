import { reject } from "./store"

const JSON_LIMIT = 32 * 1024
// The client sends larger PDFs separately in 3 MiB chunks. Allow space for
// multipart overhead while bounding memory used by the ordinary shop endpoint.
const MULTIPART_LIMIT = 4 * 1024 * 1024

async function readBounded(req: Request, maxBytes: number) {
  const declared = Number(req.headers.get("content-length"))
  if (declared > maxBytes) reject("طلب كبير جدًا.", 413)
  if (!req.body) reject("طلب غير صالح.")
  const reader = req.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read().catch(() => reject("تعذّر قراءة الطلب."))
      if (done) break
      size += value.byteLength
      if (size > maxBytes) {
        await reader.cancel().catch(() => {})
        reject("طلب كبير جدًا.", 413)
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

export async function shopPayload(req: Request): Promise<Record<string, unknown>> {
  const contentType = req.headers.get("content-type") || ""
  const type = contentType.split(";", 1)[0].trim().toLowerCase()
  const multipart = type === "multipart/form-data"
  if (!multipart && type !== "application/json") reject("نوع الطلب غير مدعوم.", 415)
  const bytes = await readBounded(req, multipart ? MULTIPART_LIMIT : JSON_LIMIT)
  let data: unknown
  try {
    if (multipart) {
      const form = await new Response(bytes, { headers: { "Content-Type": contentType } }).formData()
      if (new Set(form.keys()).size !== [...form.keys()].length) reject("تكررت بعض حقول الطلب.")
      data = Object.fromEntries(form)
    } else {
      data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes))
    }
  } catch {
    reject("طلب غير صالح. تحقّق من الحقول.")
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) reject("طلب غير صالح.")
  return data as Record<string, unknown>
}
