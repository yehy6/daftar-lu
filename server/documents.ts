import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream } from "pdf-lib"
import { reject } from "./store"
const n = PDFName.of
const active = new Set([
  "JavaScript",
  "JS",
  "Launch",
  "RichMedia",
  "XFA",
  "AA",
  "SubmitForm",
  "ImportData",
  "GoToE",
  "GoToR",
  "Rendition",
  "Sound",
  "Movie",
  "3D",
  "FileAttachment",
  "Encrypt",
])
function manifest(stream: PDFRawStream) {
  if (stream.dict.lookup(n("Subtype"))?.toString() !== "/application#2Fc2pa" || stream.dict.has(n("Filter")))
    return false
  const b = Buffer.from(stream.getContents())
  return (
    b.length >= 38 &&
    b.length <= 4 * 1024 * 1024 &&
    b.readUInt32BE(0) === b.length &&
    b.toString("ascii", 4, 8) === "jumb" &&
    b.toString("ascii", 12, 20) === "jumdc2pa" &&
    b.subarray(20, 32).equals(Buffer.from("00110010800000aa00389b71", "hex"))
  )
}
export async function validateDocument(file: unknown) {
  if (
    !(file instanceof File) ||
    file.size < 64 ||
    file.size > 15 * 1024 * 1024 ||
    file.type !== "application/pdf"
  )
    reject("اختر ملف PDF صالحًا حتى 15 ميغابايت.")
  const bytes = await file.arrayBuffer()
  const b = Buffer.from(bytes)
  if (b.toString("latin1", 0, 5) !== "%PDF-" || !b.subarray(-2048).includes("%%EOF"))
    reject("ملف PDF غير مكتمل. أعد تصديره ثم ارفعه مجددًا.")
  const doc = await PDFDocument.load(bytes, {
    updateMetadata: false,
    ignoreEncryption: true,
    throwOnInvalidObject: true,
  }).catch(() => null)
  if (!doc) reject("تعذّرت قراءة بنية الملف. صدّر نسخة PDF جديدة وحاول مجددًا.")
  if (doc.isEncrypted) reject("الملف مشفّر. اختر نسخة غير محميّة بكلمة سرّ.")
  const attachments = "الملف يحتوي على مرفقات. صدّر نسخة PDF من دون مرفقات."
  const interactive = "يتضمّن الملف إجراءات تفاعلية. استخدم «طباعة» ثم «حفظ كملف PDF» لإنتاج نسخة ثابتة."
  const seen = new Set<unknown>(),
    embedded = new Set<PDFRawStream>(),
    permitted = new Set<PDFRawStream>()
  function visit(obj: unknown, depth = 0) {
    if (obj instanceof PDFName && active.has(obj.decodeText())) reject(interactive)
    if (!(obj instanceof PDFDict || obj instanceof PDFArray || obj instanceof PDFRawStream) || seen.has(obj))
      return
    if (depth > 85 || seen.size > 250000) reject("ملف PDF معقّد جدًا. أعد تصديره بحجم أصغر.")
    seen.add(obj)
    if (obj instanceof PDFArray) {
      for (const value of obj.asArray()) visit(value, depth + 1)
      return
    }
    if (obj instanceof PDFRawStream) {
      if (obj.dict.lookup(n("Type")) === n("EmbeddedFile")) embedded.add(obj)
      visit(obj.dict, depth + 1)
      return
    }
    for (const [key, v] of obj.entries()) {
      const k = key.decodeText()
      if (active.has(k)) reject(interactive)
      if (k === "OpenAction") {
        const dest = obj.lookup(key)
        if (!(dest instanceof PDFArray) && !(dest instanceof PDFDict && dest.lookup(n("S")) === n("GoTo")))
          reject(interactive)
      }
      if (k === "EF") {
        const ef = obj.lookup(key)
        if (obj.lookup(n("AFRelationship")) !== n("C2PA_Manifest") || !(ef instanceof PDFDict))
          reject(attachments)
        for (const entry of ef.keys()) {
          const stream = ef.lookup(entry)
          if (!(stream instanceof PDFRawStream) || !manifest(stream)) reject(attachments)
          permitted.add(stream)
        }
      }
      visit(v, depth + 1)
    }
  }
  try {
    for (const [, obj] of doc.context.enumerateIndirectObjects()) visit(obj)
    for (const stream of embedded) if (!permitted.has(stream)) reject(attachments)
    const pages = doc.getPageCount()
    if (!pages || pages > 3000) reject("اختر ملفًا من صفحة واحدة إلى 3000 صفحة.")
    return { bytes, pages }
  } catch (e) {
    if ((e as { status?: number }).status === 400) throw e
    reject("تعذّر قراءة صفحات PDF. صدّر نسخة جديدة ثم حاول مجددًا.")
  }
}
