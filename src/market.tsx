import { FilePage } from "./file-page"
import { Auth, signout } from "./auth"
import { useState, useEffect, useRef } from "react"
import {
  House,
  ShoppingCart,
  Heart,
  Menu,
  UserRound,
  Search,
  BookOpen,
  LibraryBig,
  Compass,
  CloudUpload,
  GraduationCap,
  Landmark,
  Trash2,
  ShieldCheck,
  CreditCard,
  Mail,
  Phone,
  LayoutGrid,
  Files,
  BookOpenCheck,
  ArrowLeft,
  ArrowDownWideNarrow,
  FolderOpen,
} from "lucide-react"
import { Art, Brand, Select, Card, Modal, FileInfo, DownloadLink, Upload, Empty } from "./components"
import { Orders, Admin, Publisher, type Send } from "./manage"
import { Account } from "./account"
import { Profile } from "./profile"
import {
  canOpenPanel,
  canPublish,
  type Product,
  type Store,
  grades,
  universities,
  kinds,
  price,
  majorList,
  featured,
  artFor,
  faculties,
  college,
  languages,
} from "./catalog"
import { countFiles } from "./plural"
import { ActiveFilters, DiscoveryHero, type FilterChip } from "./discovery"
const titles: Record<string, string> = {
  auth: "حساب دَفتر",
  account: "حسابي",
  profile: "تعديل الملف الشخصي",
  library: "مكتبتي",
  history: "سجلّ الطلبات",
  admin: "لوحة الإدارة",
  team: "مساحة النشر",
  invitation: "دعوة الفريق",
  upload: "إضافة ملف جديد",
  saved: "المفضّلة",
  cart: "سلّة المشتريات",
  detail: "تفاصيل الملف",
  years: "السنة الدراسية",
  all: "جميع الاختصاصات",
  support: "تواصل معنا",
  terms: "الخصوصية والاستخدام",
  menu: "القائمة",
  filters: "تصفية الملفات",
  payment: "متابعة الدفع",
}
const normal = (x: string) =>
  x
    .trim()
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u064b-\u065fـ]/g, "")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
const anyUni = "كل الجامعات",
  anyMajor = "كل الاختصاصات",
  anyKind = "كل الأنواع",
  anyLang = "كل اللغات"
const options = [anyKind, ...kinds]
const unique = (a: string[]) => Array.from(new Set(a.filter(Boolean)))
const state0 = {
  uni: anyUni,
  major: anyMajor,
  year: 0,
  q: "",
  kind: anyKind,
  lang: anyLang,
  cost: "كل الأسعار",
  sort: "الأحدث",
}
type Filters = typeof state0
const sorts = new Map([
  ["الأكثر صلة", "relevance"],
  ["الأحدث", "latest"],
  ["الأكثر تحميلًا", "popular"],
  ["الأعلى تقييمًا", "rating"],
  ["الاسم", "name"],
  ["السعر الأقل", "asc"],
  ["السعر الأعلى", "desc"],
])
const panels = new Map([
  ["/account", "account"],
  ["/profile", "profile"],
  ["/publish", "team"],
  ["/orders", "history"],
  ["/saved", "saved"],
  ["/admin", "admin"],
  ["/library", "library"],
  ["/contact", "support"],
  ["/cart", "cart"],
  ["/login", "auth"],
  ["/signup", "auth"],
])
const defaultSort = (q: string) => (q ? "الأكثر صلة" : "الأحدث")
function sortList(q: string, pay: boolean) {
  return Array.from(sorts.keys()).filter((v) => (q || v !== "الأكثر صلة") && (pay || !v.startsWith("السعر")))
}
function readView(d: Store) {
  const params = new URLSearchParams(location.search)
  const accept = (key: string, values: string[], fallback: string) =>
    values.find((v) => v && v === params.get(key)) || fallback
  const q = (params.get("q") || "").trim().slice(0, 100),
    pay = d.payment !== "off"
  const year = params.get("year") || ""
  return {
    uni: accept("uni", [...universities, ...d.universityList, d.prefs.uni], anyUni),
    major: accept("major", [...majorList, ...d.majorOptions, d.prefs.major], anyMajor),
    year: /^[1-8]$/.test(year) ? Number(year) : 0,
    q,
    kind: accept("kind", kinds, anyKind),
    lang: accept("lang", languages, anyLang),
    cost:
      pay && params.get("cost") === "paid" ? "مدفوع" : params.get("cost") === "free" ? "مجاني" : state0.cost,
    sort: sortList(q, pay).find((v) => sorts.get(v) === params.get("sort")) || defaultSort(q),
  }
}
function queryFor(filter: Filters, featuredOnly: boolean) {
  const params = new URLSearchParams()
  for (const key of ["q", "uni", "major", "year", "kind", "lang"] as const)
    if (filter[key] !== state0[key]) params.set(key, String(filter[key]))
  if (featuredOnly) params.set("featured", "1")
  if (filter.cost !== state0.cost) params.set("cost", filter.cost === "مجاني" ? "free" : "paid")
  if (filter.sort !== defaultSort(filter.q)) params.set("sort", sorts.get(filter.sort)!)
  return params
}
function exploreURL(filter: Filters, featured: boolean) {
  const qs = queryFor(filter, featured).toString()
  return "/explore" + (qs ? "?" + qs : "")
}
async function api<T = { url?: string; delivery?: string }>(path: string, params?: RequestInit): Promise<T> {
  const r = await fetch("/api/shop" + path, { cache: "no-store", ...params })
  const response = (await r.json()) as T & { error?: string }
  if (!r.ok) throw new Error(response.error || "تعذّر إكمال الطلب")
  return response
}
export default function Market({
  team,
  initial,
  confirmed,
}: {
  team: boolean
  initial: Store
  confirmed: boolean
}) {
  const [d, data] = useState<Store>(initial),
    [error, err] = useState(false)
  const [popup, show] = useState(""),
    [notice, msg] = useState(""),
    [busy, setBusy] = useState(false),
    [picked, choose] = useState<Product>()
  const [uni, university] = useState(anyUni),
    [major, selectMajor] = useState(""),
    [search, term] = useState(""),
    [finder, find] = useState("")
  const [fileId, setID] = useState(() => location.pathname.match(/^\/file\/([a-f0-9-]{36})$/)?.[1] || "")
  const [explore, changePage] = useState(location.pathname === "/explore"),
    [filter, change] = useState<Filters>(() => readView(initial)),
    [featuredOnly, only] = useState(new URLSearchParams(location.search).get("featured") === "1")
  const [need, setNeed] = useState(""),
    [limit, more] = useState(16)
  const mutex = useRef(false),
    timeout = useRef(0)
  const signed = d.user
  const payment = d.payment !== "off"
  const allowedToPublish = canPublish(d)
  useEffect(() => {
    if (!canOpenPanel(d, popup)) show(d.user ? "account" : "")
  }, [d, popup])
  useEffect(() => {
    if (!signed || signed.admin) return
    let closed = false
    async function refresh() {
      if (document.visibilityState === "visible" && !mutex.current) {
        try {
          const next = await api<Store>("")
          if (!closed && !mutex.current) data(next)
        } catch {}
      }
    }
    window.addEventListener("focus", refresh)
    return () => {
      closed = true
      window.removeEventListener("focus", refresh)
    }
  }, [signed?.email, signed?.admin])
  function tell(t: string) {
    msg(t)
    clearTimeout(timeout.current)
    timeout.current = window.setTimeout(() => msg(""), 4000)
  }
  async function load(admin = false) {
    const x: Store = await api<Store>(admin ? "?admin=1" : "")
    data(x)
    err(false)
    return x
  }
  const send: Send = async (b, message, next) => {
    if (mutex.current) return false
    mutex.current = true
    setBusy(true)
    msg("")
    try {
      const isForm = b instanceof FormData
      if (isForm) {
        const file = b.get("file"),
          size = 3 * 1024 * 1024
        if (file instanceof File && file.size > size) {
          if (file.size > 5 * size || file.type !== "application/pdf")
            throw Error("اختر ملف PDF حتى 15 ميغابايت.")
          const batch = crypto.randomUUID(),
            count = Math.ceil(file.size / size)
          for (let i = 0; i < count; i++) {
            const r = await fetch("/api/upload?batch=" + batch + "&i=" + i, {
              method: "POST",
              headers: { "X-Daftar": "1", "Content-Type": "application/octet-stream" },
              body: file.slice(i * size, (i + 1) * size),
            })
            if (!r.ok) throw Error("توقّف رفع الملف. أعد المحاولة.")
          }
          b.delete("file")
          b.set("batch", batch)
          b.set("count", String(count))
        }
      }
      const res = await api("", {
        method: "POST",
        headers: isForm ? { "X-Daftar": "1" } : { "X-Daftar": "1", "Content-Type": "application/json" },
        body: isForm ? b : JSON.stringify(b),
      })
      if (res.url) {
        window.location.assign(res.url)
        return true
      }
      if (!isForm && b.action === "issue") {
        show("")
        tell(
          res.delivery === "accepted"
            ? "حُفظت رسالتك وقبلتها خدمة البريد."
            : "حُفظت رسالتك في لوحة الإدارة. لم يتأكّد تسليم البريد.",
        )
        return true
      }
      const x = await load((next ?? popup) === "admin")
      if (next !== undefined) show(next)
      if (message) tell(message)
      return true
    } catch (ex) {
      tell(ex instanceof Error ? ex.message : "تعذّرت العملية")
      return false
    } finally {
      mutex.current = false
      setBusy(false)
    }
  }
  useEffect(() => {
    function sync() {
      const f = readView(initial),
        browse = location.pathname === "/explore",
        featured = browse && new URLSearchParams(location.search).get("featured") === "1"
      changePage(browse)
      setID(location.pathname.match(/^\/file\/([a-f0-9-]{36})$/)?.[1] || "")
      change(f)
      term(f.q)
      show("")
      only(featured)
      more(16)
      university(anyUni)
      if (browse) history.replaceState({}, "", exploreURL(f, featured))
      const panel = panels.get(location.pathname)
      if (panel) {
        if (panel === "auth") {
          setNeed("account")
          show(initial.user ? "account" : "auth")
        } else if (panel === "cart" && initial.payment === "off") {
          history.replaceState({}, "", "/")
          tell("الشراء غير متاح حاليًا. يمكنك معاينة الملفات.")
        } else if (!initial.user && panel !== "support") {
          setNeed(panel)
          show("auth")
        } else if (!canOpenPanel(initial, panel)) {
          show("account")
          tell("هذه المساحة مخصّصة للحسابات المعتمدة فقط.")
        } else open(panel)
      }
    }
    sync()
    window.addEventListener("popstate", sync)
    Promise.resolve(initial)
      .then(async (x) => {
        const params = new URLSearchParams(location.search)

        if (panels.has(location.pathname)) return
        else if (!x.user && params.has("welcome")) {
          history.replaceState({}, "", "/")
          show("auth")
          tell("لم يكتمل تسجيل الدخول. أعد المحاولة.")
        } else if (x.user && params.get("order")) {
          show("history")
          void send(
            { action: "verify", id: params.get("order") },
            "راجِع حالة الطلب قبل إعادة الدفع.",
            "history",
          )
          history.replaceState({}, "", "/")
        } else if (x.user && params.has("welcome")) {
          const dest = sessionStorage.getItem("daftar-return") || "account"
          sessionStorage.removeItem("daftar-return")
          history.replaceState({}, "", "/")
          const fid = sessionStorage.getItem("daftar-file")
          sessionStorage.removeItem("daftar-file")
          if (fid && /^[0-9a-f-]{36}$/.test(fid)) {
            history.replaceState({}, "", "/file/" + fid)
            setID(fid)
            if (confirmed) tell("تأكّد بريدك وسُجّل دخولك")
            return
          }
          if (Object.hasOwn(titles, dest) && canOpenPanel(x, dest) && (dest !== "cart" || payment)) open(dest)
          else show("account")
          if (confirmed) tell("تأكّد بريدك وسُجّل دخولك")
        }
      })
      .catch(() => err(true))
    return () => {
      window.removeEventListener("popstate", sync)
      clearTimeout(timeout.current)
    }
  }, [])
  useEffect(() => {
    if (fileId) return
    const headline = popup
      ? titles[popup]
      : explore
        ? filter.q
          ? "البحث عن «" + filter.q + "»"
          : "استكشف الملفات"
        : ""
    document.title = headline ? headline + " | دَفتر" : "دَفتر | مكتبتك الجامعيّة"
    const canonical = "https://daftar-lu.netlify.app" + location.pathname
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", canonical)
    document.querySelector('meta[property="og:url"]')?.setAttribute("content", canonical)
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", document.title)
    document
      .querySelector('meta[name="robots"]')
      ?.setAttribute(
        "content",
        ["/", "/explore", "/contact"].includes(location.pathname) || /^\/file\/[a-f0-9-]{36}$/.test(location.pathname)
          ? "index,follow"
          : "noindex,nofollow",
      )
  }, [fileId, explore, popup, filter])
  function go(f?: Partial<Filters>, featured = false) {
    const v = { ...state0, ...f }
    v.q = v.q.trim()
    v.sort = f?.sort || defaultSort(v.q)
    history.pushState({}, "", f ? exploreURL(v, featured) : "/")
    show("")
    setID("")
    university(anyUni)
    term(v.q)
    change(v)
    changePage(!!f)
    only(featured)
    more(16)
    window.scrollTo({ top: 0 })
  }
  function open(name: string) {
    msg("")
    if (!canOpenPanel(d, name)) return
    if (name === "cart" && !payment) return tell("الشراء غير متاح حاليًا.")
    if (!signed && ["account", "profile", "library", "history", "cart", "saved"].includes(name)) {
      if (fileId) sessionStorage.setItem("daftar-file", fileId)
      else if (popup === "detail" && picked) sessionStorage.setItem("daftar-file", picked.id)
      else if (popup !== "detail" && name !== "saved") sessionStorage.removeItem("daftar-file")
      setNeed(name)
      show("auth")
      return
    }
    if (name === "admin") load(true).catch(() => tell("تعذّر تحميل لوحة الإدارة"))
    if (name === "all") find("")
    show(name)
  }
  const close = () => {
    if (panels.has(location.pathname)) history.replaceState({}, "", "/")
    if (popup === "auth") sessionStorage.removeItem("daftar-file")
    if (popup === "auth" && signed && !team) {
      sessionStorage.removeItem("daftar-return")
      show("account")
      return
    }
    show("")
    msg("")
  }
  const available = unique([anyUni, ...universities, ...d.universityList, uni, d.prefs.uni])
  const majors = unique([...majorList, ...d.majorOptions, d.prefs.major])
  const own = d.own.map((p) => p.id)
  const cart = d.catalog.filter((p) => d.cart.includes(p.id) && !own.includes(p.id))
  const saved = d.catalog.filter((p) => d.saved.includes(p.id))
  const total = cart.reduce((s, p) => s + p.cents, 0)
  function toggle(p: Product, list: "cart" | "saved") {
    if (!signed) {
      sessionStorage.setItem("daftar-file", p.id)
      open(list)
      return
    }
    const on = !d[list].includes(p.id)
    send(
      { action: "select", id: p.id, list, on },
      on ? (list === "cart" ? "أُضيف إلى السلّة" : "حُفظ في المفضّلة") : "أُزيل",
      list === "cart" && on ? "cart" : undefined,
    )
  }
  function view(p: Product) {
    if (p.status === "published") return location.assign("/file/" + p.id)
    choose(p)
    open("detail")
  }
  function years(m: string) {
    selectMajor(m)
    open("years")
  }
  function degree(m: string, y: number) {
    go({ uni, major: m, year: y })
  }
  function myStudy() {
    const p = d.prefs
    if (p.major) go({ uni: p.uni, major: p.major, year: p.year })
    else open("profile")
  }
  function patch(p: Partial<Filters>, feature = featuredOnly) {
    const next = { ...filter, ...p }
    if (p.q !== undefined) {
      next.q = next.q.trim()
      term(next.q)
      next.sort = defaultSort(next.q)
    }
    const target = exploreURL(next, feature)
    if (target !== location.pathname + location.search) history.pushState({}, "", target)
    change(next)
    only(feature)
    more(16)
  }
  const [result, results] = useState<{ items: Product[]; total: number }>({ items: [], total: 0 })
  const [waiting, setWaiting] = useState(false),
    [failed, setFailed] = useState(false)
  const matches = result.items
  const pending = useRef("")
  useEffect(() => {
    if (!explore) return
    const params = queryFor(filter, featuredOnly)
    const key = params.toString()
    const offset = pending.current === key ? limit - 16 : 0
    if (!offset) more(16)
    pending.current = key
    params.set("offset", String(offset))
    setWaiting(true)
    setFailed(false)
    const controller = new AbortController()
    fetch("/api/catalog?" + params.toString(), { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error()
        const value = (await r.json()) as { items: Product[]; total: number }
        if (!controller.signal.aborted)
          results((old) => ({
            total: value.total,
            items: offset
              ? Array.from(new Map([...old.items, ...value.items].map((v) => [v.id, v])).values())
              : value.items,
          }))
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
      .finally(() => {
        if (!controller.signal.aborted) setWaiting(false)
      })
    return () => controller.abort()
  }, [filter, featuredOnly, limit, explore, d])
  const featuredFiles = d.catalog.filter((p) => p.featured)
  const groups = unique([d.prefs.major, ...featured, ...d.majorOptions]).slice(0, 8)
  const cards = (list: Product[]) => (
    <div className="grid">
      {list.map((p) => (
        <Card
          key={p.id}
          p={p}
          payment={payment}
          open={() => view(p)}
          fav={d.saved.includes(p.id)}
          toggle={() => toggle(p, "saved")}
          owned={own.includes(p.id)}
        />
      ))}
    </div>
  )
  const links = (
    <>
      <button className={!explore && !fileId ? "active" : ""} aria-current={!explore && !fileId ? "page" : undefined} onClick={() => go()}>
        الرئيسية
      </button>
      <button className={explore ? "active" : ""} aria-current={explore ? "page" : undefined} onClick={() => go({})}>
        <Compass />
        استكشف
      </button>
      <button onClick={() => open("library")}>
        <LibraryBig />
        مكتبتي
      </button>
      {allowedToPublish && (
        <button onClick={() => open("team")}>
          <CloudUpload />
          انشر ملفاتك
        </button>
      )}
    </>
  )
  const filters = (
    <>
      <Select
        label="الجامعة"
        value={filter.uni}
        options={available}
        onChange={(uni) => patch({ uni })}
        icon={<Landmark />}
      />
      <Select
        label="الاختصاص"
        value={filter.major}
        options={[anyMajor, ...majors]}
        onChange={(major) => patch({ major })}
        icon={<GraduationCap />}
      />
      <Select
        label="السنة الدراسية"
        value={grades[filter.year]}
        options={grades}
        onChange={(g) => patch({ year: grades.indexOf(g) })}
        icon={<BookOpen />}
      />
    </>
  )
  const searchBar = (
    <form
      className="search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        if (explore) {
          patch({ q: search }, false)
        } else go({ q: search })
      }}
    >
      <Search />
      <input
        type="search"
        aria-label="بحث"
        maxLength={100}
        placeholder="ابحث عن ملف، مادة أو اختصاص..."
        value={search}
        onChange={(e) => term(e.target.value)}
      />
      <button className="primary">بحث</button>
    </form>
  )
  const activeFilters: FilterChip[] = [
    ...(filter.q ? [{ key: "q", label: filter.q, onRemove: () => patch({ q: "" }) }] : []),
    ...(filter.uni !== anyUni ? [{ key: "uni", label: filter.uni, onRemove: () => patch({ uni: anyUni }) }] : []),
    ...(filter.major !== anyMajor ? [{ key: "major", label: filter.major, onRemove: () => patch({ major: anyMajor }) }] : []),
    ...(filter.year ? [{ key: "year", label: grades[filter.year], onRemove: () => patch({ year: 0 }) }] : []),
    ...(filter.kind !== anyKind ? [{ key: "kind", label: filter.kind, onRemove: () => patch({ kind: anyKind }) }] : []),
    ...(filter.lang !== anyLang ? [{ key: "lang", label: filter.lang, onRemove: () => patch({ lang: anyLang }) }] : []),
    ...(payment && filter.cost !== state0.cost ? [{ key: "cost", label: filter.cost, onRemove: () => patch({ cost: state0.cost }) }] : []),
  ]
  const detail = picked
  return (
    <>
      <a className="skipToContent" href="#main-content" onClick={(e) => {
        e.preventDefault()
        const main = document.getElementById("main-content")
        main?.focus({ preventScroll: true })
        main?.scrollIntoView()
      }}>انتقل إلى المحتوى</a>
      <header>
        <div className="shell head">
          <button onClick={() => open("menu")} className="icon mobile" aria-label="القائمة">
            <Menu />
          </button>
          <Brand />
          <nav aria-label="التنقّل الرئيسي">{links}</nav>
          <div className="headTools">
            <button className="icon" aria-label="المفضّلة" onClick={() => open("saved")}>
              <Heart />
              {saved.length > 0 && <i>{saved.length}</i>}
            </button>
            {payment && (
              <button className="icon" aria-label="سلّة المشتريات" onClick={() => open("cart")}>
                <ShoppingCart />
                {!!cart.length && <i>{cart.length}</i>}
              </button>
            )}
            <span className="divide" />
            <button
              className="primary login"
              aria-label={signed ? "حسابي" : "تسجيل الدخول"}
              onClick={() => open("account")}
            >
              <UserRound />
              <span>{signed ? "حسابي" : "تسجيل الدخول"}</span>
            </button>
          </div>
        </div>
      </header>
      <main className="shell" id="main-content" tabIndex={-1}>
        {error && (
          <button className="warning" onClick={() => load().catch(() => err(true))}>
            تعذّر تحميل البيانات. اضغط لإعادة المحاولة.
          </button>
        )}
        {fileId ? (
          <FilePage
            key={fileId}
            id={fileId}
            d={d}
            send={send}
            busy={busy}
            open={open}
            toggle={toggle}
            tell={tell}
          />
        ) : !explore ? (
          <>
            <DiscoveryHero
              payment={payment}
              search={searchBar}
              onBrowse={() => go({})}
              onKind={(kind) => go({ kind })}
            />
            {!!featuredFiles.length && (
              <section>
                <div className="sectionTitle">
                  <h2>ملفات مميّزة</h2>
                  <button className="text" onClick={() => go({}, true)}>
                    عرض الكل
                  </button>
                </div>
                {cards(featuredFiles.slice(0, 4))}
              </section>
            )}
            <section className="homeLatest">
              <div className="sectionTitle">
                <div className="discoveryHeading">
                  <h2>أحدث الملفات</h2>
                  <p>اطّلع على التفاصيل والمعاينة قبل اختيار الملف.</p>
                </div>
                <button className="text flex" onClick={() => go({})}>
                  <Compass />
                  استكشف الكل
                </button>
              </div>
              {d.catalog.length ? (
                cards(d.catalog.slice(0, 4))
              ) : (
                <Empty title="لا توجد ملفات منشورة بعد" icon={<FolderOpen />}>
                  <p>ستظهر هنا أحدث الملفات من مختلف الاختصاصات.</p>
                </Empty>
              )}
            </section>
            <section className="majors">
              <div className="sectionTitle">
                <div className="discoveryHeading">
                  <h2>تصفّح حسب الاختصاص</h2>
                  <p>اختر المجال والسنة الدراسية للوصول إلى الملفات المناسبة.</p>
                </div>
                <div className="actions">
                  <Select
                    label="اختر جامعتك"
                    options={available}
                    value={uni}
                    onChange={(uni) => go({ uni })}
                    icon={<Landmark />}
                  />
                  <button className="secondary all" onClick={() => open("all")}>
                    <LayoutGrid />
                    كل الاختصاصات
                  </button>
                </div>
              </div>
              <div className="grid degrees">
                {groups.map((m) => (
                  <button className="degree" key={m} onClick={() => years(m)}>
                    <div className="visual">
                      <Art index={artFor(m)} />
                    </div>
                    <div className="degreeName">
                      <strong>{m}</strong>
                      <span>
                        <ArrowLeft size={18} />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
            {d.prefs.major && (
              <section className="note row">
                <div>
                  <b>ملفات اختصاصي</b>
                  <p>
                    {d.prefs.uni} · {d.prefs.major} · {grades[d.prefs.year]}
                  </p>
                </div>
                <button className="primary" onClick={myStudy}>
                  تصفّح
                </button>
              </section>
            )}
          </>
        ) : (
          <>
            <section className="browse">
              <div className="sectionTitle">
                <h1>استكشف الملفات</h1>
                {searchBar}
              </div>
              <div className="tabs">
                <button aria-pressed={!featuredOnly} onClick={() => patch({}, false)}>
                  كل الملفات
                </button>
                <button aria-pressed={featuredOnly} onClick={() => patch({}, true)}>
                  المميّزة
                </button>
                {signed && <button onClick={myStudy}>لاختصاصي</button>}
              </div>
              <div className="filterbar">
                {filters}
                <Select
                  label="نوع الملف"
                  value={filter.kind}
                  options={options}
                  onChange={(kind) => patch({ kind })}
                />
                <Select
                  label="لغة الملف"
                  value={filter.lang}
                  options={[anyLang, ...languages]}
                  onChange={(lang) => patch({ lang })}
                />
                {payment && (
                  <Select
                    label="السعر"
                    options={[state0.cost, "مجاني", "مدفوع"]}
                    value={filter.cost}
                    onChange={(cost) => patch({ cost })}
                  />
                )}
              </div>
              <div className="row results">
                <strong aria-live="polite">{waiting ? "جارٍ تحديث النتائج…" : countFiles(result.total)}</strong>
                <Select
                  label="ترتيب"
                  icon={<ArrowDownWideNarrow />}
                  value={filter.sort}
                  options={sortList(filter.q, payment)}
                  onChange={(sort) => patch({ sort })}
                />
              </div>
              <ActiveFilters chips={activeFilters} clear={() => go({}, featuredOnly)} />
              {failed ? (
                <button className="warning" onClick={() => patch({})}>
                  تعذّر تحميل الملفات. إعادة المحاولة
                </button>
              ) : waiting && limit === 16 ? (
                <p role="status">جارٍ البحث…</p>
              ) : matches.length ? (
                cards(matches)
              ) : (
                <Empty
                  icon={<Files />}
                  title={
                    filter.q
                      ? "لا توجد ملفات تطابق بحثك"
                      : featuredOnly
                        ? "لا توجد ملفات مميّزة حاليًا"
                        : !d.catalog.length
                          ? "لا توجد ملفات منشورة بعد"
                          : "لا توجد ملفات مطابقة حاليًا"
                  }
                >
                  <p>
                    {filter.q
                      ? "جرّب كلمات أقل أو امسح البحث."
                      : featuredOnly
                        ? "تصفّح كل الملفات لرؤية المزيد."
                        : !d.catalog.length
                          ? "ستجد أحدث الملفات هنا عند نشرها."
                          : "لم تُنشر ملفات ضمن هذه الفلاتر بعد. جرّب تغيير الجامعة أو الاختصاص أو السنة."}
                  </p>
                  <div className="actions">
                    {filter.q && (
                      <button className="text" onClick={() => patch({ q: "" })}>
                        امسح البحث
                      </button>
                    )}
                    <button className="primary" onClick={() => featuredOnly ? patch({}, false) : go({})}>
                      {featuredOnly ? "تصفّح كل الملفات" : "عرض كل الملفات"}
                    </button>
                  </div>
                </Empty>
              )}
              {limit < result.total && !failed && (
                <button disabled={waiting} className="secondary" onClick={() => more(limit + 16)}>
                  عرض المزيد
                </button>
              )}
            </section>
          </>
        )}
      </main>
      <div className="mobileBar" role="navigation" aria-label="التنقّل السفلي">
        <button aria-current={!explore && !fileId ? "page" : undefined} onClick={() => go()}>
          <House />
          الرئيسية
        </button>
        <button aria-current={explore ? "page" : undefined} onClick={() => go({})}>
          <Compass />
          استكشف
        </button>
        <button onClick={() => open("library")}>
          <LibraryBig />
          مكتبتي
        </button>
        <button onClick={() => open("account")}>
          <UserRound />
          حسابي
        </button>
      </div>
      <footer>
        <div className="shell">
          <Brand />
          <p>منصّة طلّابية مستقلّة عن الجامعات.</p>
          <button onClick={() => open("support")}>تواصل معنا</button>
          <button onClick={() => open("terms")}>الخصوصية والاستخدام</button>
        </div>
      </footer>
      {popup && (
        <Modal
          key={popup}
          title={titles[popup]}
          account={popup === "account"}
          back={
            signed &&
            ["profile", "library", "saved", "history", "support", "team", "invitation", "admin"].includes(
              popup,
            )
              ? () => open("account")
              : undefined
          }
          close={close}
          wide={["admin", "upload", "all", "library", "saved"].includes(popup)}
        >
          {notice && (
            <div className="notice" role="status">
              {notice}
            </div>
          )}
          {popup === "menu" && (
            <div className="menu">
              {links}
              <button onClick={() => open("all")}>
                <LayoutGrid />
                الاختصاصات
              </button>
              <button onClick={() => open("support")}>
                <Mail />
                تواصل معنا
              </button>
              {signed?.admin && (
                <button onClick={() => open("admin")}>
                  <ShieldCheck />
                  لوحة الإدارة
                </button>
              )}
            </div>
          )}
          {popup === "auth" && (
            <div className="stack">
              <Auth dest={need || "account"} close={close} />
            </div>
          )}
          {popup === "account" && signed && (
            <Account
              d={d}
              team={team}
              savedCount={saved.length}
              open={open}
              myStudy={myStudy}
              logout={() => signout(!!signed.local).catch(() => tell("تعذّر تسجيل الخروج. أعد المحاولة."))}
            />
          )}
          {popup === "profile" && <Profile d={d} send={send} busy={busy} />}
          {popup === "admin" && signed?.admin && <Admin d={d} send={send} open={open} />}
          {((popup === "team" && allowedToPublish) ||
            (popup === "invitation" && canOpenPanel(d, "invitation"))) && (
            <Publisher d={d} open={open} send={send} />
          )}
          {popup === "upload" && allowedToPublish && (
            <Upload
              submit={(b) =>
                send(b, signed?.admin ? "نُشر الملف" : "أُرسل الملف للمراجعة", signed?.admin ? "admin" : "team")
              }
              busy={busy}
              admin={!!signed?.admin}
            />
          )}
          {popup === "all" && (
            <div className="stack">
              <input
                placeholder="ابحث عن اختصاصك"
                type="search"
                value={finder}
                onChange={(e) => find(e.target.value)}
              />
              {faculties.map((f) => {
                const ls = majors.filter(
                  (m) => college(m) === f && normal(m + " " + f).includes(normal(finder)),
                )
                return ls.length ? (
                  <div className="majorList" key={f}>
                    <b>{f}</b>
                    <div className="actions">
                      {ls.map((m) => (
                        <button className="secondary" key={m} onClick={() => years(m)}>
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null
              })}
              {!majors.some((m) => normal(m + " " + college(m)).includes(normal(finder))) && (
                <p>لم نجد هذا الاختصاص. جرّب تسمية أخرى.</p>
              )}
            </div>
          )}
          {popup === "years" && (
            <div className="stack">
              <h3 className="purple flex">
                <GraduationCap />
                {major}
              </h3>
              <label>
                جامعتك
                <Select
                  label="الجامعة"
                  options={available}
                  onChange={university}
                  value={uni}
                  icon={<Landmark />}
                />
              </label>
              <b>اختر سنتك لعرض الملفات</b>
              <div className="fields years">
                {grades.slice(1).map((g, i) => (
                  <button key={g} className="secondary" onClick={() => degree(major, i + 1)}>
                    {g}
                  </button>
                ))}
              </div>
              <button className="text" onClick={() => degree(major, 0)}>
                عرض جميع السنوات
              </button>
            </div>
          )}
          {popup === "history" && <Orders orders={d.orders} send={send} />}
          {popup === "library" && (
            <>
              <div className="row">
                <b>ملفاتي</b>
                <button className="text" onClick={() => open("history")}>
                  سجلّ الطلبات
                </button>
              </div>
              {d.own.length ? (
                cards(d.own)
              ) : (
                <Empty title="مكتبتك فارغة" icon={<LibraryBig />}>
                  <button className="primary" onClick={() => go({})}>
                    استكشف الملفات
                  </button>
                </Empty>
              )}
            </>
          )}
          {popup === "saved" &&
            (saved.length ? (
              cards(saved)
            ) : (
              <Empty title="ما حفظت أي ملف بعد" icon={<Heart />}>
                <button className="secondary" onClick={() => go({})}>
                  استكشف الملفات
                </button>
              </Empty>
            ))}
          {popup === "detail" && detail && (
            <div className="stack">
              <FileInfo p={detail} payment={payment} />
              {own.includes(detail.id) || signed?.admin ? (
                <DownloadLink p={detail} />
              ) : (
                <>
                  {!detail.cents ? (
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() =>
                        signed
                          ? send(
                              { action: "checkout", ids: [detail.id], total: 0 },
                              "أُضيف الملف إلى مكتبتك",
                              "library",
                            )
                          : open("library")
                      }
                    >
                      <BookOpenCheck />
                      أضف إلى مكتبتي مجانًا
                    </button>
                  ) : !payment ? (
                    <p>الشراء متاح قريبًا</p>
                  ) : (
                    <button
                      className="primary"
                      onClick={() => (d.cart.includes(detail.id) ? open("cart") : toggle(detail, "cart"))}
                    >
                      <ShoppingCart />
                      {d.cart.includes(detail.id) ? "عرض السلّة" : "أضف إلى السلّة"}
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          {popup === "cart" &&
            payment &&
            (cart.length ? (
              <div className="stack">
                {cart.map((p) => (
                  <div className="row basket" key={p.id}>
                    <button onClick={() => view(p)}>{p.title}</button>
                    <strong dir="ltr">{price(p.cents)}</strong>
                    <button aria-label="إزالة" className="icon" onClick={() => toggle(p, "cart")}>
                      <Trash2 />
                    </button>
                  </div>
                ))}
                <div className="row">
                  <b>المجموع</b>
                  <b dir="ltr">{price(total)}</b>
                </div>
                {d.payment === "off" && total > 0 ? (
                  <p className="note">الدفع ببطاقة Visa غير مفعّل حاليًا. ستبقى الملفات محفوظة في سلّتك.</p>
                ) : (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() =>
                      send(
                        { action: "checkout", ids: cart.map((p) => p.id), total },
                        "تم حفظ الطلب",
                        "library",
                      )
                    }
                  >
                    <CreditCard />
                    {!total
                      ? "إتمام الطلب"
                      : d.payment === "test"
                        ? "اختبار بوابة الدفع"
                        : "الدفع ببطاقة Visa"}
                  </button>
                )}
                {signed?.owner && total > 0 && (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      send(
                        { action: "checkout", demo: true, ids: cart.map((p) => p.id), total },
                        "تمّت التجربة دون خصم",
                        "library",
                      )
                    }
                  >
                    تجربة الشراء من دون دفع
                  </button>
                )}
                <button className="text" onClick={() => open("history")}>
                  مراجعة طلباتي
                </button>
              </div>
            ) : (
              <Empty title="السلّة فارغة" icon={<ShoppingCart />}>
                <button className="secondary" onClick={() => go({})}>
                  استكشف الملفات
                </button>
              </Empty>
            ))}
          {popup === "support" && (
            <div className="stack">
              <a className="supportCall" href="tel:+96170652944">
                <Phone size={22} />
                <span>اتصل بنا</span>
                <bdi dir="ltr">+961 70 652 944</bdi>
              </a>
              {signed ? (
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault()
                    send({
                      action: "issue",
                      forward: true,
                      content: new FormData(e.currentTarget).get("content"),
                    })
                  }}
                >
                  <label>
                    رسالة للإدارة
                    <textarea
                      name="content"
                      placeholder="كيف فينا نساعدك؟ اذكر اسم الملف أو رقم الطلب عند الحاجة."
                      required
                      minLength={10}
                      maxLength={1200}
                    />
                  </label>
                  <small>
                    سنحفظ رسالتك في الموقع ونرسلها مع بريد حسابك <bdi>{signed.email}</bdi> إلى الإدارة عبر
                    FormSubmit للردّ عليك. لا ترسل كلمات سرّ أو معلومات دفع.
                  </small>
                  <button className="primary" disabled={busy}>
                    <Mail />
                    {busy ? "جارٍ الإرسال…" : "إرسال الرسالة"}
                  </button>
                </form>
              ) : (
                <>
                  <a className="primary" href="mailto:yehyaosman67@gmail.com">
                    <Mail />
                    راسل الإدارة بالبريد
                  </a>
                  <small dir="ltr">yehyaosman67@gmail.com</small>
                </>
              )}
            </div>
          )}
          {popup === "terms" && (
            <div className="stack">
              <h3>حسابك وبياناتك</h3>
              <p>
                يمكنك الدخول بالبريد وكلمة السرّ أو بحساب Google عند تفعيله. نحفظ بريدك واسمك ومعرّف حسابك
                وتفضيلات الدراسة والمفضّلة وسجل الطلبات. تظهر رسالتك وبريد حسابك للإدارة، وتُنقل نسخة منهما عبر
                FormSubmit الذي يحتفظ بالرسائل لمدة 30 يومًا. يظهر اسم الناشر مع ملفاته. نستخدم ملفات تعريف
                الارتباط لتسجيل الدخول. تُستعاد الحسابات المؤكّدة عبر البريد. للحسابات المحليّة القديمة رمز
                استعادة يمكن تجديده من «حسابي».
              </p>
              <h3>الشراء وحقوق النشر</h3>
              <p>
                الملفات للاستخدام الدراسي الشخصي. يُمنع إعادة بيعها أو تسليمها كعمل شخصي. يجب امتلاك حقوق
                المحتوى، ويُمنع نشر مواد مسرّبة أو بيانات خاصة.
              </p>
              <p>
                الأسعار بالدولار الأميركي. عند طلب ملف عبر واتساب، يُنسَّق الدفع المحلي عبر Whish ويُرسل الملف
                بعد تأكيد الدفع. عند تفعيل الدفع بالبطاقة تُدخَل بيانات البطاقة في صفحة البوابة. لتقديم طلب استرداد
                أو الإبلاغ عن انتهاك أو طلب حذف بياناتك، تواصل مع الإدارة.
              </p>
              <button className="secondary" onClick={() => open("support")}>
                تواصل معنا
              </button>
            </div>
          )}
        </Modal>
      )}
      {!popup && notice && (
        <div className="notice toast" role="status">
          {notice}
        </div>
      )}
    </>
  )
}

