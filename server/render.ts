import { PDFiumLibrary } from "@hyzyla/pdfium/inline"
import jpeg from "jpeg-js"
export async function renderPage(bytes: Uint8Array, page: number, paid: boolean) {
  const lib = await PDFiumLibrary.init({ disableBase64Warning: true })
  try {
    const doc = await lib.loadDocument(bytes)
    try {
      const count = doc.getPageCount()
      const total = Math.min(3, paid ? Math.max(1, count - 1) : count)
      if (!Number.isInteger(page) || page < 1 || page > total) return null
      const p = doc.getPage(page - 1)
      const { originalWidth: w, originalHeight: h } = p.getOriginalSize()
      if (!(w > 0 && h > 0 && Number.isFinite(w + h))) return null
      const img = await p.render({
        scale: Math.min(3, 1080 / w, 1350 / h),
        colorSpace: "RGBA",
        renderFormFields: false,
      })
      const partial = paid && count === 1
      const height = partial ? Math.floor(img.height * 0.56) : img.height
      const bytesOut = jpeg.encode(
        { data: Buffer.from(img.data.subarray(0, img.width * height * 4)), width: img.width, height },
        76,
      ).data
      return { image: Uint8Array.from(bytesOut), total, partial }
    } finally {
      doc.destroy()
    }
  } finally {
    lib.destroy()
  }
}
