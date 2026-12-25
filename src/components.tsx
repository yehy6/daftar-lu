"use client"
import { useEffect, useRef, useState, type ReactNode } from "react"
import {
  ChevronDown,
  ArrowRight,
  Heart,
  FileText,
  GraduationCap,
  BookOpen,
  Download,
  Plus,
  CloudUpload,
  X,
  Files,
  Landmark,
  Globe2,
} from "lucide-react"
import {
  programs,
  universities,
  uniOther,
  faculty,
  faculties,
  grades,
  languages,
  kinds,
  covers,
  type Product,
  price,
} from "./catalog"
export const labels: Record<string, string> = {
  invited: "بانتظار الانضمام",
  pending: "قيد الانتظار",
  approved: "معتمد",
  suspended: "موقوف",
  denied: "مرفوض",
  review: "قيد المراجعة",
  declined: "مرفوض",
  published: "منشور",
  archived: "مؤرشف",
  paid: "مدفوع",
  demo: "تجربة",
  revoked: "ملغى",
  free: "مجاني",
  failed: "غير مكتمل",
}
export const fileUrl = (p: Product) => "/api/download?id=" + encodeURIComponent(p.id)
export function Brand() {
  return (
    <a className="brand" href="/" aria-label="دَفتر الرئيسية">
      <img alt="" width={42} src="/favicon.svg" />
      دَفتر
    </a>
  )
}
export function Art({ index }: { index: number }) {
  return (
    <div
      className="art"
      style={{
        backgroundPosition:
          (index % 2 ? "99.45" : "0.55") + "% " + [0.31, 33.435, 66.565, 99.69][Math.floor(index / 2)] + "%",
      }}
    />
  )
}
export function Select({
  value,
  options,
  onChange,
  label,
  name,
  icon,
  required = false,
}: {
  value?: string
  options: string[]
  onChange?: (s: string) => void
  label: string
  name?: string
  icon?: ReactNode
  required?: boolean
}) {
  return (
    <div className={"select" + (icon ? " withicon" : "")}>
      {icon}
      <select
        value={value}
        name={name}
        aria-label={label}
        required={required}
        onChange={(e) => onChange?.(e.target.value)}
      >
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      <ChevronDown size={16} />
    </div>
  )
}
export function Modal({
  title,
  children,
  close,
  wide = false,
  account = false,
  back,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
  account?: boolean
  back?: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    if (account || back) d.querySelector("h2")?.focus({ preventScroll: true })
    document.body.style.overflow = "hidden"
    return () => {
      d.close()
      document.body.style.overflow = ""
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? "wide" : account ? "accountDialog" : ""}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      aria-label={title}
    >
      <div className="modal">
        <div className="modalHead">
          {back && (
            <button type="button" className="disc backToAccount" aria-label="رجوع إلى حسابي" onClick={back}>
              <ArrowRight />
            </button>
          )}
          <h2 tabIndex={account || back ? -1 : undefined}>{title}</h2>
          <button className="disc" aria-label="إغلاق" onClick={close}>
            <X size={21} />
          </button>
        </div>
        <div className="content">{children}</div>
      </div>
    </dialog>
  )
}
export function Card({
  p,
  open,
  fav,
  toggle,
  owned,
  payment,
}: {
  p: Product
  open: () => void
  fav: boolean
  toggle: () => void
  owned: boolean
  payment: boolean
}) {
  return (
    <article className="card">
      <div className="thumb">
        <Art index={p.cover} />
        <button
          className={"disc fav" + (fav ? " liked" : "")}
          onClick={toggle}
          aria-label={fav ? "إزالة من المفضّلة" : "إضافة إلى المفضّلة"}
          aria-pressed={fav}
        >
          <Heart fill={fav ? "currentColor" : "none"} size={19} />
        </button>
        <span className="pdf">
          <FileText size={14} /> PDF
        </span>
      </div>
      <div className="details">
        <div className="category">
          <a className="kindLink" href={"/explore?kind=" + encodeURIComponent(p.kind)}>
            {p.kind}
          </a>
          <span className="middle" />
          <span>{p.major}</span>
        </div>
        <h3>
          {p.status === "published" ? (
            <a href={"/file/" + p.id}>{p.title}</a>
          ) : (
            <button onClick={open}>{p.title}</button>
          )}
        </h3>
        <div className="meta">
          <span>
            <GraduationCap />
            {grades[p.year]}
          </span>
          <span>
            <Files />
            {p.pages === 2 ? "صفحتان" : p.pages + " صفحة"}
          </span>
        </div>
        <div className="price">
          <strong dir="auto">{owned ? "في مكتبتي" : p.cents && !payment ? "قريبًا" : price(p.cents)}</strong>
          {p.status === "published" ? (
            <a className="previewLink" href={"/file/" + p.id + "#preview"}>
              <BookOpen size={17} />
              معاينة
            </a>
          ) : (
            <button className="previewLink" onClick={open}>
              تنزيل
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
export function Empty({ title, children, icon }: { title: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="empty">
      <div>{icon || <BookOpen />}</div>
      <h3>{title}</h3>
      {children}
    </div>
  )
}
export function Upload({
  submit,
  busy,
  admin,
}: {
  submit: (data: FormData) => void
  busy: boolean
  admin: boolean
}) {
  const [fac, setFac] = useState(faculties[0]),
    [uni, setUni] = useState(universities[0]),
    [cover, setCover] = useState(0),
    [file, setFile] = useState("")
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        data.set("action", "submit")
        data.set("cents", String(Math.round(Number(data.get("cost")) * 100)))
        data.set("year", String(grades.indexOf(String(data.get("year")))))
        data.set("cover", String(cover))
        submit(data)
      }}
    >
      <label>
        عنوان الملف
        <input required name="title" minLength={3} maxLength={100} placeholder="مثلًا، أسس التصميم المعماري" />
      </label>
      <div className="fields">
        <label>
          الجامعة
          <Select
            name={uni === uniOther ? undefined : "uni"}
            value={uni}
            onChange={setUni}
            label="الجامعة"
            options={[...universities, uniOther]}
          />
        </label>
        {uni === uniOther && (
          <label>
            اسم الجامعة
            <input name="uni" required minLength={2} maxLength={90} />
          </label>
        )}
        <label>
          الكلية
          <Select name="faculty" label="الكلية" options={faculties} value={fac} onChange={setFac} />
        </label>
        <label>
          الاختصاص
          <input
            key={fac}
            name="major"
            required
            list="majors"
            minLength={2}
            maxLength={70}
            placeholder="اختر أو اكتب الاختصاص"
          />
          <datalist id="majors">
            {programs[fac].map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </label>
        <label>
          نوع الملف
          <Select name="kind" label="النوع" options={kinds} />
        </label>
        <label>
          السنة الدراسية
          <Select name="year" label="السنة" options={grades.slice(1)} />
        </label>
        <label>
          اللغة
          <Select name="lang" label="لغة الملف" options={languages} />
        </label>
        <label>
          السعر بالدولار
          <input
            name="cost"
            type="number"
            required
            step=".01"
            min={0}
            max={500}
            placeholder="0 للملف المجاني"
          />
        </label>
      </div>
      <label>
        وصف الملف
        <textarea
          required
          minLength={15}
          maxLength={1600}
          name="description"
          placeholder="المحتوى، المادة، الفرع والفصل الدراسي (15 حرفًا على الأقل)"
        />
      </label>
      <label>
        مقتطف للمعاينة العامة
        <textarea
          required
          minLength={20}
          maxLength={1500}
          name="preview"
          placeholder="اختر فقرة من الملف من 20 حرفًا على الأقل"
        />
      </label>
      <div>
        اختر الغلاف
        <div className="covers">
          {covers.map((v, i) => (
            <button
              type="button"
              key={v}
              aria-label={v}
              aria-pressed={cover === i}
              onClick={() => setCover(i)}
            >
              <Art index={i} />
            </button>
          ))}
        </div>
      </div>
      <label className="drop">
        <CloudUpload />
        {file || "اختر ملف PDF بحجم أقصاه 15 ميغابايت"}
        <input
          type="file"
          required
          accept="application/pdf"
          name="file"
          onChange={(e) => setFile(e.currentTarget.files?.[0]?.name || "")}
        />
      </label>
      <small>
        يُحسب عدد الصفحات تلقائيًا. ستظهر معاينة مصوّرة للطلاب. للملفات المدفوعة نعرض جزءًا من الصفحة الوحيدة أو
        حتى ٣ صفحات من أصل الملف.
      </small>
      <label className="check">
        <input type="checkbox" name="rights" value="yes" required />
        أملك حقّ نشر هذا الملف، وهو خالٍ من البيانات الشخصية ومحتوى الامتحانات المسرّب.
      </label>
      <button className="primary" disabled={busy}>
        <Plus />
        {busy ? "جارٍ الرفع والفحص…" : admin ? "نشر الملف" : "إرسال للمراجعة"}
      </button>
    </form>
  )
}
export function FileInfo({
  p,
  payment = true,
  full = false,
}: {
  p: Product
  payment?: boolean
  full?: boolean
}) {
  return (
    <>
      <div className="focusArt">
        <Art index={p.cover} />
      </div>
      <div className="row">
        <b className="purple">{p.kind}</b>
        <strong dir="auto">{!payment && p.cents ? "قريبًا" : price(p.cents)}</strong>
      </div>
      {full ? <h1>{p.title}</h1> : <h2>{p.title}</h2>}
      <div className="meta wrap">
        <span>
          <Landmark />
          {p.major}
        </span>
        <span>
          <GraduationCap />
          {grades[p.year]}
        </span>
        <span>
          <Globe2 />
          {p.lang}
        </span>
        <span>
          <Files />
          PDF · {p.pages === 2 ? "صفحتان" : p.pages + " صفحة"}
        </span>
      </div>
      <small>
        {p.uni} · {faculty(p.faculty)}
      </small>
      <p>{p.description}</p>
      <div className="note">
        <b>مقتطف من الملف</b>
        <p>{p.preview}</p>
      </div>
      <small>
        الناشر {p.author}
        {p.rating != null ? " · ★ " + p.rating + " / 5" : ""}
      </small>
    </>
  )
}
export function DownloadLink({ p }: { p: Product }) {
  return (
    <a className="primary" href={fileUrl(p)} download>
      <Download />
      تنزيل الملف
    </a>
  )
}
