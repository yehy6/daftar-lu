import { accountRequest } from "./member"
import { useState, useEffect } from "react"
import {
  getSettings,
  login,
  signup,
  requestPasswordRecovery,
  updateUser,
  acceptInvite,
  oauthLogin,
  logout,
  type Settings,
  type CallbackResult,
} from "@netlify/identity"
export async function signout(local = false) {
  if (local) await accountRequest("logout")
  else {
    await accountRequest("logout")
    await logout()
  }
  sessionStorage.removeItem("daftar-return")
  location.replace("/")
}
import { Eye, EyeOff } from "lucide-react"
const reasons: Record<string, string> = {
  saved: "سجّل دخولك لتحفظ الملفات في المفضّلة وتعود إليها من أي جهاز.",
  library: "سجّل دخولك لتضيف الملفات إلى مكتبتك وتنزّلها متى شئت.",
  cart: "سجّل دخولك لحفظ السلّة ومتابعة الشراء.",
  team: "مساحة النشر مخصّصة للأعضاء الذين اعتمدهم المالك.",
  admin: "للدخول إلى الإدارة اختر حساب Google المعتمد للمالك.",
}
export function Auth({
  dest = "account",
  reset,
  privateOnly = false,
  close,
}: {
  dest?: string
  reset?: CallbackResult
  privateOnly?: boolean
  close?: () => void
}) {
  const [conf, set] = useState<Settings | null>(),
    [page, mode] = useState(reset ? "reset" : location.pathname === "/signup" ? "signup" : "login"),
    [msg, say] = useState(""),
    [pending, wait] = useState(false),
    [show, peek] = useState(false),
    [code, save] = useState("")
  useEffect(() => {
    getSettings().then(set, () => set(null))
  }, [])
  function change(p: string) {
    say("")
    mode(p)
    peek(false)
  }
  function remember() {
    sessionStorage.setItem("daftar-return", dest)
  }
  function google() {
    remember()
    try {
      oauthLogin("google")
    } catch (error) {
      if (error instanceof Error && error.message === "Redirecting to OAuth provider") return
      say("تعذّر الاتصال بـGoogle. أعد المحاولة.")
    }
  }
  if (conf === undefined) return <p role="status">جارٍ تحميل طرق الدخول…</p>
  if (!conf)
    return (
      <p role="alert">
        تعذّر الاتصال بخدمة الحسابات.{" "}
        <a className="text" href="/login">
          أعد المحاولة
        </a>
      </p>
    )
  const enter = page === "login",
    create = page === "signup",
    forgot = page === "forgot",
    renew = page === "reset",
    old = page === "old"
  const canCreate = !conf.disableSignup && !privateOnly && !conf.autoconfirm
  const finish = () => location.replace("/?welcome=1")
  if (code)
    return (
      <div className="stack">
        <b>تم تغيير كلمة السرّ. احفظ رمز الاستعادة الجديد قبل المتابعة.</b>
        <output dir="ltr" style={{ overflowWrap: "anywhere", userSelect: "all" }}>
          {code}
        </output>
        <button className="primary" onClick={finish}>
          حفظت الرمز، متابعة
        </button>
      </div>
    )
  return (
    <div className="stack">
      {reasons[dest] && <p className="note">{reasons[dest]}</p>}
      {(enter || create) && canCreate && (
        <div className="tabs">
          <button disabled={pending} aria-pressed={enter} onClick={() => change("login")}>
            تسجيل الدخول
          </button>
          <button disabled={pending} aria-pressed={create} onClick={() => change("signup")}>
            إنشاء حساب
          </button>
        </div>
      )}
      {(enter || create) && conf.providers.google && (
        <button className="secondary" disabled={pending} onClick={google}>
          <b style={{ color: "#2165cf", fontSize: 21 }}>G</b> المتابعة مع Google
        </button>
      )}
      {forgot && <p>أدخل بريدك المؤكّد لنرسل رابط تغيير كلمة السرّ. إذا سجّلت عبر Google، استخدم زرّ Google.</p>}
      {old && (
        <p>للحسابات القديمة فقط. إن كنت لا تزال مسجّلًا على جهاز آخر، يمكنك إصدار رمز جديد من «حسابي».</p>
      )}
      {(!conf.autoconfirm || renew || old || forgot) && (!create || canCreate) ? (
        <form
          className="stack authForm"
          key={page}
          method="post"
          onSubmit={async (ev) => {
            ev.preventDefault()
            if (pending) return
            const values = new FormData(ev.currentTarget),
              pwd = String(values.get("password") || ""),
              // Read the address from the submitted form, not from React state: browser
              // autofill and password managers set the field without firing onChange, and a
              // controlled input then posts an empty email and silently fails.
              mail = String(values.get("email") || "").trim().toLowerCase()
            wait(true)
            say("")
            remember()
            try {
              if (forgot) {
                await requestPasswordRecovery(mail)
                say("إذا كان البريد مسجّلًا، سيصلك رابط لتغيير كلمة السرّ. راجع البريد غير المرغوب فيه أيضًا.")
                return
              }
              if (create) {
                await signup(mail, pwd, { full_name: String(values.get("name")).trim() })
                change("login")
                say("افتح رابط التأكيد الذي أرسلناه إلى " + mail + " لتفعيل حسابك.")
                return
              }
              if (old) {
                const response = await accountRequest("recover", {
                  email: mail,
                  code: values.get("code"),
                  password: pwd,
                })
                if (response.recovery) save(response.recovery)
                return
              }
              if (renew) {
                if (reset?.type === "invite" && reset.token) await acceptInvite(reset.token, pwd)
                else await updateUser({ password: pwd })
              } else {
                try {
                  await login(mail, pwd)
                } catch (err) {
                  // Legacy accounts live in the members table, not in Identity, and
                  // Identity may reject them without a status code, so give the members
                  // endpoint a chance before reporting the failure.
                  if (privateOnly) throw err
                  await accountRequest("login", { email: mail, password: pwd })
                }
              }
              finish()
            } catch (err) {
              const status = (err as { status?: number } | null)?.status
              const generic = enter
                ? "تحقّق من البريد وكلمة السرّ وتأكيد الحساب. إن سجّلت عبر Google، استخدم زرّ Google."
                : forgot
                  ? "تعذّر إرسال الرابط الآن. أعد المحاولة لاحقًا."
                  : old
                    ? "تحقّق من البريد ورمز الاستعادة القديم."
                    : renew
                      ? "تعذّر تعيين كلمة السرّ. اطلب رابطًا جديدًا."
                      : "تعذّر إنشاء الحساب. حاول تسجيل الدخول أو استعادة كلمة السرّ."
              say(
                status === 422 && create
                  ? "هذا البريد مسجّل بالفعل. سجّل الدخول أو استعد كلمة السرّ."
                  : status === 422 && forgot
                    ? "تحقّق من البريد المكتوب ثم أعد المحاولة."
                    : generic,
              )
            } finally {
              wait(false)
            }
          }}
        >
          {create && (
            <label>
              الاسم
              <input name="name" required minLength={2} maxLength={60} autoComplete="name" />
            </label>
          )}
          {!renew && (
            <label>
              البريد الإلكتروني
              <input
                name="email"
                required
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                dir="ltr"
              />
            </label>
          )}
          {old && (
            <label>
              رمز الاستعادة
              <input name="code" required autoComplete="off" dir="ltr" />
            </label>
          )}
          {!forgot && (
            <label>
              {enter ? "كلمة السرّ" : "كلمة السرّ " + (create ? "" : "الجديدة")}
              <div className="pwdInput">
                <input
                  name="password"
                  type={show ? "text" : "password"}
                  required
                  autoComplete={enter ? "current-password" : "new-password"}
                  minLength={enter ? 1 : 10}
                  maxLength={128}
                  dir="ltr"
                />
                <button
                  type="button"
                  aria-label={show ? "إخفاء كلمة السرّ" : "عرض كلمة السرّ"}
                  onClick={() => peek(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </button>
              </div>
              {!enter && <small>عشرة أحرف على الأقل</small>}
            </label>
          )}
          {enter && (
            <button type="button" className="purple" disabled={pending} onClick={() => change("forgot")}>
              نسيت كلمة السرّ؟
            </button>
          )}
          {msg && (
            <p role="alert" className="note">
              {msg}
            </p>
          )}
          <button className="primary" disabled={pending}>
            {pending
              ? "لحظة…"
              : enter
                ? "دخول"
                : create
                  ? "إنشاء حساب"
                  : forgot
                    ? "إرسال رابط الاستعادة"
                    : "حفظ كلمة السرّ"}
          </button>
        </form>
      ) : (
        <p>التسجيل بالبريد غير متاح حاليًا.</p>
      )}
      {forgot && !privateOnly && (
        <button disabled={pending} onClick={() => change("old")}>
          لديّ رمز استعادة لحساب قديم
        </button>
      )}
      {!enter && !create && (
        <a
          className="text"
          href="/login"
          onClick={(e) => {
            if (!renew) {
              e.preventDefault()
              change("login")
            }
          }}
        >
          العودة لتسجيل الدخول
        </a>
      )}
      {close && (
        <button className="modalFoot" disabled={pending} onClick={close}>
          متابعة التصفّح
        </button>
      )}
    </div>
  )
}

