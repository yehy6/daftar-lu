import { createRoot } from "react-dom/client"
import { handleAuthCallback, getUser, refreshSession } from "@netlify/identity"
import { Auth } from "./auth"
import { Brand } from "./components"
import Market from "./market"
import "./globals.css"
import "./discovery.css"
const root = createRoot(document.getElementById("root")!)
function notice(title: string, body: React.ReactNode) {
  root.render(
    <main className="authPage">
      <section className="stack">
        <Brand />
        <h2>{title}</h2>
        {body}
      </section>
    </main>,
  )
}
function signInFailed(link = false) {
  history.replaceState({}, "", "/login")
  notice(
    link ? "رابط غير صالح أو منتهي الصلاحية" : "لم يكتمل تسجيل الدخول",
    <>
      <p role="alert">{"افتح أحدث رسالة وصلتك أو حاول تسجيل الدخول مجددًا."}</p>
      <a className="primary" href="/login">
        إعادة تسجيل الدخول
      </a>
      <a href="/">العودة إلى الرئيسية</a>
    </>,
  )
}
async function start() {
  const query = new URLSearchParams(location.search)
  const keys = ["confirmation_token", "recovery_token", "invite_token", "email_change_token"]
  for (const key of keys)
    if (query.get(key)) {
      history.replaceState({}, "", location.pathname + "#" + new URLSearchParams({ [key]: query.get(key)! }))
      break
    }
  const fragment = new URLSearchParams(location.hash.slice(1))
  if (fragment.has("error") || fragment.has("error_description")) return signInFailed()
  const viaLink = keys.some((k) => fragment.has(k))
  let auth
  try {
    auth = await handleAuthCallback()
  } catch {
    return signInFailed(viaLink)
  }
  if (viaLink && !auth) return signInFailed(true)
  if (auth?.type === "invite" || auth?.type === "recovery") {
    notice("تعيين كلمة السرّ", <Auth reset={auth} />)
    return
  }
  if (auth?.user) history.replaceState({}, "", "/?welcome=1")
  if (!auth?.user && document.cookie.includes("nf_jwt=")) {
    const current = await getUser().catch(() => null)
    if (current) await refreshSession().catch(() => null)
  }
  const r = await fetch("/api/shop?start=1", { cache: "no-store" })
  if (!r.ok) throw Error()
  const access = await r.json()
  if (auth?.user && !access.verified) return signInFailed()
  if (!access.allowed) {
    notice(
      "الموقع قيد المراجعة",
      <>
        <p>الدخول متاح حاليًا للمالك فقط.</p>
        <Auth privateOnly />
      </>,
    )
    return
  }
  root.render(<Market initial={access} confirmed={auth?.type === "confirmation"} team={access.team} />)
}
start().catch(() =>
  notice(
    "تعذّر الاتصال بالموقع",
    <a className="primary" href="/">
      أعد المحاولة
    </a>,
  ),
)
