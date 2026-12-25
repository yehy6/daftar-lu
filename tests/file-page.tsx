import assert from "node:assert/strict"
import { renderToStaticMarkup } from "react-dom/server"
import { FilePage } from "../src/file-page"
import { empty, type Product } from "../src/catalog"

const product: Product = {
  id: "11111111-1111-4111-8111-111111111111", title: "ملف تجريبي",
  featured: 0, faculty: "الفنون الجميلة والعمارة", kind: "ملخّصات",
  year: 1, lang: "العربية", pages: 1, cover: 0, author: "ناشر تجريبي",
  description: "ملف اختبار محلي", preview: "مقتطف محلي", cents: 300,
  status: "published", created: 0, downloads: 0, rating: null,
  uni: "الجامعة اللبنانية", major: "الهندسة المعمارية",
}
const original = Object.getOwnPropertyDescriptor(globalThis, "location")
Object.defineProperty(globalThis, "location", { value: { origin: "https://example.test" }, configurable: true })
try {
  const html = renderToStaticMarkup(<FilePage id={product.id} d={{ ...empty, catalog: [product] }}
    send={async () => false} busy={false} open={() => {}} toggle={() => {}} tell={() => {}} />)
  assert.match(html, /href="#preview"[^>]*>معاينة الملف<\/a>/)
  assert.match(html, /href="#file-details"[^>]*>العودة إلى تفاصيل الملف<\/a>/)
  assert.match(html, /id="preview"/)
  assert.match(html, /id="file-details"/)
  assert.match(html, /لا تقييمات بعد/)
  assert.match(html, /عدد التنزيلات: 0/)
  assert.match(html, /السعر بالدولار الأميركي/)
} finally {
  if (original) Object.defineProperty(globalThis, "location", original)
  else Reflect.deleteProperty(globalThis, "location")
}
console.log("PASS public file page preview navigation and truthful price and rating details")
