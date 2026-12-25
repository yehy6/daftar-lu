import { useEffect, useState } from "react"
import { ArrowRight, BookOpenCheck, Heart, Link2, MessageCircle, Star, ShoppingCart } from "lucide-react"
import { FileInfo, DownloadLink, Empty } from "./components"
import { price, type Store, type Product } from "./catalog"
import type { Send } from "./manage"

function Preview({ p }: { p: Product }) {
  const [page, setPage] = useState(1),
    [state, display] = useState<{ src: string; total: number; partial: boolean } | null>(),
    [attempt, retry] = useState(0)
  useEffect(() => {
    const abort = new AbortController()
    let url = ""
    display(undefined)
    fetch("/preview/" + p.id + "/" + page, { signal: abort.signal })
      .then(async (r) => {
        if (!r.ok || !r.headers.get("content-type")?.startsWith("image/jpeg")) throw Error()
        const body = await r.blob()
        if (abort.signal.aborted) return
        url = URL.createObjectURL(body)
        display({
          src: url,
          total: Number(r.headers.get("x-sample-count")) || 1,
          partial: r.headers.get("x-sample-cropped") === "1",
        })
      })
      .catch(() => {
        if (!abort.signal.aborted) display(null)
      })
    return () => {
      abort.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [p.id, page, attempt])
  useEffect(() => {
    if (location.hash === "#preview") document.getElementById("preview")?.scrollIntoView()
  }, [])
  return (
    <section className="paper stack" id="preview" tabIndex={-1}>
      <div className="row">
        <h2>معاينة الملف</h2>
        <small>
          {state?.partial
            ? "جزء من الصفحة الأولى"
            : state
              ? "صفحة " + page + " من " + state.total + " للمعاينة"
              : "PDF"}
        </small>
      </div>
      {state === null ? (
        <div role="status">
          <p>تعذّر عرض صورة الصفحة. المقتطف النصّي متاح ضمن تفاصيل الملف.</p>
          <button className="text" onClick={() => retry((x) => x + 1)}>
            إعادة المحاولة
          </button>
        </div>
      ) : !state ? (
        <p role="status">جارٍ تجهيز المعاينة…</p>
      ) : (
        <>
          <img
            src={state.src}
            onError={() => display(null)}
            alt={"معاينة الصفحة " + page + " من " + p.title}
          />
          {state.total > 1 && (
            <div className="row">
              <button className="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                السابقة
              </button>
              <button className="secondary" disabled={page >= state.total} onClick={() => setPage(page + 1)}>
                التالية
              </button>
            </div>
          )}
        </>
      )}
      <small>للاستخدام الدراسي الشخصي فقط. يُمنع إعادة البيع أو التوزيع.</small>
      <a className="text" href="#file-details">العودة إلى تفاصيل الملف</a>
    </section>
  )
}
export function FilePage({
  id,
  d,
  send,
  busy,
  open,
  toggle,
  tell,
}: {
  id: string
  d: Store
  send: Send
  busy: boolean
  open: (s: string) => void
  toggle: (p: Product, l: "saved" | "cart") => void
  tell: (s: string) => void
}) {
  const found = d.catalog.find((item) => item.id === id)
  const [extra, set] = useState<Product | null>(),
    [failed, fail] = useState(false),
    [copied, setCopied] = useState(false)
  useEffect(() => {
    if (found) return
    const c = new AbortController()
    set(undefined)
    fetch("/api/catalog?file=" + encodeURIComponent(id), { signal: c.signal })
      .then(async (r) => {
        if (!r.ok) throw Error()
        const data = await r.json()
        if (!c.signal.aborted) set(data.items?.[0] || null)
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true)
      })
    return () => c.abort()
  }, [id, found])
  useEffect(() => {
    if (!copied) return
    const timeout = window.setTimeout(() => setCopied(false), 4000)
    return () => window.clearTimeout(timeout)
  }, [copied])
  const p = found || extra
  useEffect(() => {
    if (p) document.title = p.title + " | دَفتر"
  }, [p])
  if (!p)
    return failed ? (
      <a className="primary" href={location.pathname}>
        تعذّر الاتصال. أعد المحاولة
      </a>
    ) : p === null ? (
      <Empty title="الملف غير متاح">
        <a className="text" href="/explore">
          استكشف الملفات
        </a>
      </Empty>
    ) : (
      <p role="status">جارٍ تحميل الملف…</p>
    )
  const author = d.mine.some((item) => item.id === id),
    owned = d.own.some((item) => item.id === id),
    saved = d.saved.includes(id)
  const link = location.origin + "/file/" + id
  const paid = d.payment !== "off"
  return (
    <article className="filePage">
      <div className="row">
        <a className="flex text" href="/explore">
          <ArrowRight size={19} />
          استكشف الملفات
        </a>
        <button
          className="secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link)
              setCopied(true)
              tell("نُسخ رابط الملف")
            } catch {
              window.prompt("انسخ رابط الملف", link)
            }
          }}
        >
          <Link2 size={18} />
          {copied ? "نُسخ الرابط" : "نسخ الرابط"}
        </button>
      </div>
      <div className="fileCols">
        <section className="stack infoPane" id="file-details" tabIndex={-1}>
          <FileInfo p={p} payment={paid} full />
          <div className="actions">
            {owned || author || d.user?.admin ? (
              <DownloadLink p={p} />
            ) : !p.cents ? (
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  d.user
                    ? send({ action: "checkout", ids: [id], total: 0 }, "أُضيف الملف إلى مكتبتك")
                    : open("library")
                }
              >
                <BookOpenCheck />
                أضف إلى مكتبتي مجانًا
              </button>
            ) : paid ? (
              <button
                className="primary"
                onClick={() => (d.cart.includes(id) ? open("cart") : toggle(p, "cart"))}
              >
                <ShoppingCart />
                {d.cart.includes(id) ? "عرض السلّة" : "أضف إلى السلّة"}
              </button>
            ) : (
              <a
                className="primary"
                href={
                  "https://wa.me/96170652944?text=" +
                  encodeURIComponent(
                    "مرحبًا، أريد طلب «" +
                      p.title +
                      "» من دَفتر.\nالسعر: " +
                      price(p.cents) +
                      "\n" +
                      location.origin +
                      "/file/" +
                      p.id,
                  )
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle />
                اطلب عبر واتساب
              </a>
            )}
            <button className="secondary" aria-pressed={saved} onClick={() => toggle(p, "saved")}>
              <Heart fill={saved ? "currentColor" : "none"} />
              {saved ? "محفوظ" : "حفظ"}
            </button>
            <a className="secondary previewAction" href="#preview">
              معاينة الملف
            </a>
          </div>
          {!!p.cents && !paid && !owned && !author && !d.user?.admin && (
            <small>
              الدفع عبر Whish على الرقم <bdi dir="ltr">70 652 944</bdi>، والسعر بالدولار الأميركي، ويُرسل الملف بعد تأكيد الدفع.
            </small>
          )}
          {owned && !author && (
            <div className="actions">
              قيّم الملف
              {[1, 2, 3, 4, 5].map((stars) => (
                <button
                  disabled={busy}
                  key={stars}
                  className="flex text"
                  aria-label={"تقييم " + stars}
                  onClick={() => send({ action: "rate", id, stars }, "شكرًا لتقييمك")}
                >
                  {stars}
                  <Star size={15} />
                </button>
              ))}
            </div>
          )}
        </section>
        <Preview p={p} />
      </div>
    </article>
  )
}

