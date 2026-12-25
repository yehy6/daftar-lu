import assert from "node:assert/strict"
import { renderToStaticMarkup } from "react-dom/server"
import { ActiveFilters, DiscoveryHero } from "../src/discovery"

const noop = () => {}
for (const payment of [true, false]) {
  const html = renderToStaticMarkup(<DiscoveryHero payment={payment} search={<form role="search" />}
    onBrowse={noop} onKind={noop} />)
  assert.match(html, /مكتبتك الجامعية في لبنان/)
  assert.match(html, /تصفّح كل الملفات/)
  assert.match(html, /نماذج امتحانات/)
  assert.match(html, /role="search"/)
  assert.match(html, /alt=""/)
  assert.equal(html.includes("مجانية ومدفوعة"), payment)
}
const chips = renderToStaticMarkup(<ActiveFilters clear={noop} chips={[
  { key: "uni", label: "الجامعة اللبنانية", onRemove: noop },
  { key: "kind", label: "ملخّصات", onRemove: noop },
]} />)
assert.match(chips, /aria-label="إزالة الفلتر: الجامعة اللبنانية"/)
assert.match(chips, /aria-label="إزالة الفلتر: ملخّصات"/)
assert.match(chips, /مسح الكل/)
assert.equal(renderToStaticMarkup(<ActiveFilters chips={[]} clear={noop} />), "")
console.log("PASS discovery hero, honest catalog messaging and individually removable filter chips")

// Render the entry point itself to catch navigation and ordering regressions.
import { registerHooks } from "node:module"
// Account imports a stylesheet; SSR assertions only need its DOM.
const ssrStyles = registerHooks({
  load(url, context, next) {
    return url.endsWith(".css")
      ? { format: "module", source: "", shortCircuit: true }
      : next(url, context)
  },
})
const { default: Market } = await import("../src/market")
ssrStyles.deregister()
import { empty } from "../src/catalog"
const originalLocation = Object.getOwnPropertyDescriptor(globalThis, "location")
try {
  for (const url of ["https://example.test/", "https://example.test/explore?kind=ملخّصات"]) {
    Object.defineProperty(globalThis, "location", { value: new URL(url), configurable: true })
    const markup = renderToStaticMarkup(<Market initial={empty} team={false} confirmed={false} />)
    assert.match(markup, /href="#main-content"/)
    assert.match(markup, /id="main-content"/)
    assert.match(markup, /aria-label="التنقّل الرئيسي"/)
    assert.match(markup, /aria-label="التنقّل السفلي"/)
    assert.match(markup, /aria-current="page"/)
    if (url.endsWith("/")) {
      assert.ok(markup.indexOf("أحدث الملفات") < markup.indexOf("تصفّح حسب الاختصاص"))
    } else {
      assert.match(markup, /إزالة الفلتر: ملخّصات/)
      assert.match(markup, /aria-live="polite"/)
    }
  }
} finally {
  if (originalLocation) Object.defineProperty(globalThis, "location", originalLocation)
  else Reflect.deleteProperty(globalThis, "location")
}
console.log("PASS market navigation landmarks, keyboard skip link and content order")
