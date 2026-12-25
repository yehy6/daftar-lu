"use client"
import { useEffect, useState } from "react"
import { FileDown, ChartColumn, Users, GraduationCap } from "lucide-react"
import { type Report, type Publisher } from "./catalog"
import { Empty } from "./components"
import type { Send } from "./manage"

const usd = (amount: number) => "$" + (amount / 100).toFixed(2)
const label = (period: string) =>
  new Intl.DateTimeFormat("ar-LB", { month: "long", timeZone: "UTC" }).format(
    new Date(period + "-01T12:00:00Z"),
  )
function csv(data: Report) {
  const lines: (string | number)[][] = [
    ["الشهر", "الطلبات", "الملفات المباعة", "الإيراد بالدولار"],
    ...data.months.map((m) => [m.month, m.orders, m.units, (m.gross / 100).toFixed(2)]),
    [],
    ["الاختصاص", "المبيعات", "الإيراد بالدولار"],
    ...data.majors.map((m) => [m.name, m.units, (m.gross / 100).toFixed(2)]),
    [],
    ["الناشر", "المبيعات", "الإيراد بالدولار", "المستحق المحسوب بالدولار", "مبيعات بلا نسبة"],
    ...data.publishers.map((p) => [
      p.name,
      p.units,
      (p.gross / 100).toFixed(2),
      (p.due / 100).toFixed(2),
      p.missing,
    ]),
  ]
  const escape = (x: string | number) =>
    '"' +
    String(x)
      .replace(/^[\s]*[+=@-]/, "'$&")
      .replaceAll('"', '""') +
    '"'
  const src = URL.createObjectURL(
    new Blob(["\ufeff", lines.map((row) => row.map(escape).join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    }),
  )
  const a = document.createElement("a")
  a.href = src
  a.download = "Daftar-" + data.months[0].month + "-" + data.months.at(-1)!.month + ".csv"
  a.click()
  setTimeout(() => URL.revokeObjectURL(src), 1500)
}
export default function Reports({ members, send }: { members: Publisher[]; send: Send }) {
  const [span, setSpan] = useState(6),
    [data, setData] = useState<Report>(),
    [fail, error] = useState(false),
    [index, choose] = useState(-1),
    [version, retry] = useState(0)
  useEffect(() => {
    const c = new AbortController()
    error(false)
    setData(undefined)
    choose(-1)
    fetch("/api/reports?months=" + span, { signal: c.signal, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw Error()
        const d = (await r.json()) as Report
        if (!c.signal.aborted) setData(d)
      })
      .catch(() => {
        if (!c.signal.aborted) error(true)
      })
    return () => c.abort()
  }, [span, version])
  if (fail)
    return (
      <button className="warning" onClick={() => retry(version + 1)}>
        تعذّر تحميل التقرير. اضغط لإعادة المحاولة.
      </button>
    )
  if (!data) return <p>جارٍ تحضير التقرير…</p>
  const sum = data.months.reduce(
    (s, x) => ({ gross: s.gross + x.gross, orders: s.orders + x.orders, units: s.units + x.units }),
    { gross: 0, orders: 0, units: 0 },
  )
  const peak = Math.max(...data.months.map((x) => x.gross), 1)
  const chosen = data.months[index < 0 ? span - 1 : index]
  const eligible = members.filter((p) => p.status === "approved")
  const authors = [
    ...data.publishers,
    ...eligible
      .filter((p) => !data.publishers.some((x) => x.uid === p.uid))
      .map((p) => ({ uid: p.uid, name: p.name, units: 0, orders: 0, gross: 0, due: 0, missing: 0 })),
  ]
  return (
    <div className="stack report">
      <div className="row wrap">
        <div className="range">
          {[3, 6, 12].map((n) => (
            <button key={n} aria-pressed={n === span} onClick={() => setSpan(n)}>
              {n === 12 ? "سنة" : n + " أشهر"}
            </button>
          ))}
        </div>
        <button className="secondary" onClick={() => csv(data)}>
          <FileDown />
          تصدير CSV
        </button>
      </div>
      <div className="stats">
        <div>
          إيراد المبيعات<b dir="ltr">{usd(sum.gross)}</b>
        </div>
        <div>
          طلبات مدفوعة<b>{sum.orders}</b>
        </div>
        <div>
          ملفات مباعة<b>{sum.units}</b>
        </div>
      </div>
      <div className="box">
        <h3 className="flex">
          <ChartColumn />
          المبيعات الشهرية
        </h3>
        <div className="row wrap">
          <span>
            {label(chosen.month)} {chosen.month.slice(0, 4)} · {chosen.orders} طلب · {chosen.units} ملف
          </span>
          <b dir="ltr" className="purple">
            {usd(chosen.gross)}
          </b>
        </div>
        <div className="bars" dir="ltr">
          {data.months.map((m, i) => (
            <button
              key={m.month}
              aria-label={label(m.month) + " " + usd(m.gross)}
              title={label(m.month) + " " + usd(m.gross)}
              aria-pressed={chosen === m}
              onClick={() => choose(i)}
            >
              <span>
                <i style={{ height: m.gross ? Math.max(2, (m.gross / peak) * 100) + "%" : "0%" }} />
              </span>
              <small>{span === 12 ? m.month.slice(5) : label(m.month)}</small>
            </button>
          ))}
        </div>
        <small>
          حسب تاريخ تأكيد الدفع بتوقيت بيروت. لا تشمل الأرقام الملفات المجانية والتجارب والطلبات الملغاة أو
          المستردّة.
        </small>
      </div>
      <div className="box">
        <h3 className="flex">
          <GraduationCap />
          الاختصاصات الأكثر طلبًا
        </h3>
        {data.majors.length ? (
          data.majors.map((m) => (
            <div key={m.name}>
              <div className="row">
                <b>{m.name}</b>
                <small>
                  {m.units} ملف · <bdi>{usd(m.gross)}</bdi>
                </small>
              </div>
              <div className="rank">
                <div style={{ width: (m.units / data.majors[0].units) * 100 + "%" }} />
              </div>
            </div>
          ))
        ) : (
          <p>يظهر الترتيب مع أول عملية بيع مؤكّدة.</p>
        )}
      </div>
      <h3 className="flex">
        <Users />
        مستحقّات الناشرين
      </h3>
      <small>
        حدّد حصة كل ناشر من سعر الملف حسب اتفاقكما. تسري على الطلبات الجديدة، وتُحسب قبل رسوم الدفع. لا يتم
        تحويل أموال تلقائيًا.
      </small>
      {authors.length ? (
        authors.map((p) => {
          const member = eligible.find((x) => x.uid === p.uid)
          return (
            <div className="box" key={p.uid}>
              <div className="row">
                <b>{member?.name || p.name}</b>
                <span className="tag">{p.units} ملف مباع</span>
              </div>
              {member && <small dir="ltr">{member.email}</small>}
              <div className="row wrap">
                <span>
                  الإيراد　<bdi>{usd(p.gross)}</bdi>
                </span>
                <span>
                  المستحق المحسوب　
                  <bdi className="purple">
                    {p.missing === p.units && p.units > 0 ? "غير محدّد" : usd(p.due)}
                  </bdi>
                </span>
              </div>
              {p.missing > 0 && (
                <small>لم تُحدَّد حصة عند إنشاء {p.missing} من المبيعات. تحتاج إلى تسوية منفصلة.</small>
              )}
              {member && (
                <form
                  className="share"
                  onSubmit={(ev) => {
                    ev.preventDefault()
                    const bps = Math.round(Number(new FormData(ev.currentTarget).get("ratio")) * 100)
                    send({ action: "share", id: p.uid, bps }, "حُفظت حصة الناشر للطلبات الجديدة")
                  }}
                >
                  <label>
                    نسبة الناشر (%)
                    <input
                      key={member.share_bps}
                      name="ratio"
                      type="number"
                      required
                      min={0}
                      max={100}
                      step="0.01"
                      defaultValue={member.share_bps === null ? "" : member.share_bps / 100}
                      placeholder="غير محدّدة"
                    />
                  </label>
                  <button className="secondary">حفظ النسبة</button>
                </form>
              )}
            </div>
          )
        })
      ) : (
        <Empty title="لا يوجد ناشرون معتمدون بعد" icon={<Users />} />
      )}
    </div>
  )
}
