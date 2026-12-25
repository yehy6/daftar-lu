import type { ReactNode } from "react"
import { ArrowLeft, Compass, FileText, X } from "lucide-react"

export function DiscoveryHero({
  payment, search, onBrowse, onKind,
}: {
  payment: boolean
  search: ReactNode
  onBrowse: () => void
  onKind: (kind: string) => void
}) {
  return (
    <section className="hero discoveryHero" aria-labelledby="discovery-title">
      <div className="copy">
        <span className="discoveryKicker"><Compass size={16} aria-hidden="true" /> مكتبتك الجامعية في لبنان</span>
        <h1 id="discovery-title">ملفّاتك الجامعيّة<br /><em>بمكان واحد.</em></h1>
        <p>{payment
          ? "ملخّصات، أبحاث ونماذج امتحانات مجانية ومدفوعة. عاين الملف قبل الطلب."
          : "ملخّصات وأبحاث ونماذج امتحانات من طلّاب جامعات لبنان. عاينها قبل الاختيار."}</p>
        {search}
        <div className="discoveryShortcuts" role="group" aria-label="روابط تصفّح سريعة">
          <button type="button" className="discoveryBrowse" onClick={onBrowse}>
            تصفّح كل الملفات <ArrowLeft size={16} aria-hidden="true" />
          </button>
          {["ملخّصات", "نماذج امتحانات"].map((kind) => (
            <button key={kind} type="button" className="discoveryShortcut" onClick={() => onKind(kind)}>
              <FileText size={14} aria-hidden="true" /> {kind}
            </button>
          ))}
        </div>
      </div>
      <img className="campus" src="/campus.webp" fetchPriority="high" alt="" />
    </section>
  )
}

export type FilterChip = { key: string; label: string; onRemove: () => void }

export function ActiveFilters({ chips, clear }: { chips: FilterChip[]; clear: () => void }) {
  if (!chips.length) return null
  return (
    <div className="discoveryFilters" role="group" aria-label="الفلاتر النشطة">
      <span className="discoveryFilterLabel">تصفية حسب:</span>
      {chips.map(({ key, label, onRemove }) => (
        <button type="button" className="discoveryFilterChip" key={key} onClick={onRemove}
          aria-label={"إزالة الفلتر: " + label}>
          <span>{label}</span><X size={15} aria-hidden="true" />
        </button>
      ))}
      <button type="button" className="text discoveryClear" onClick={clear}>مسح الكل</button>
    </div>
  )
}
