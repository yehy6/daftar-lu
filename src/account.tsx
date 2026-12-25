import { OldRecovery } from "./member"
import {
  ArrowLeft,
  CalendarDays,
  ChevronLeft,
  CloudUpload,
  GraduationCap,
  Heart,
  Landmark,
  LibraryBig,
  LogOut,
  MessageCircle,
  Pencil,
  ReceiptText,
  ShieldCheck,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react"
import { canOpenPanel, canPublish, grades, type Store } from "./catalog"
import "./account.css"

type Props = {
  d: Store
  team: boolean
  savedCount: number
  open: (view: string) => void
  myStudy: () => void
  logout: () => void
}

function Shortcut({
  icon: Icon,
  label,
  count,
  onClick,
}: {
  icon: LucideIcon
  label: string
  count: number
  onClick: () => void
}) {
  return (
    <button type="button" onClick={onClick}>
      <span>
        <Icon aria-hidden="true" />
      </span>
      {label}
      {count > 0 && <b dir="ltr">{count > 99 ? "99+" : count}</b>}
    </button>
  )
}

export function Account({ d, team, savedCount, open, myStudy, logout }: Props) {
  const { user, prefs } = d
  if (!user) return null
  // New accounts inherit a catalogue default university until they save a profile.
  const hasStudy = !!(prefs.nickname || prefs.major || prefs.year)
  const ready = !!prefs.major
  const title = prefs.major || "حدّد اختصاصك"
  const at = user.email.lastIndexOf("@")
  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, /\p{Script=Arabic}/u.test(user.name) ? 1 : 2)
    .map((word) => Array.from(word)[0])
    .join("")
  const actions: [string, LucideIcon, string][] = []
  if (user.admin) actions.push(["admin", ShieldCheck, user.owner ? "لوحة الإدارة والفريق" : "لوحة الإدارة"])
  if (canPublish(d)) actions.push(["team", CloudUpload, "انشر ملفاتك"])
  if (canOpenPanel(d, "invitation")) actions.push(["invitation", Users, "قبول دعوة الفريق"])
  if (team) actions.push(["auth", UserRound, "معاينة تسجيل الطلاب"])
  return (
    <div className="accountPanel">
      <div className="accountPerson">
        <span className="accountInitials" aria-hidden="true">
          {initials || <UserRound />}
        </span>
        <div>
          <bdi>{user.name}</bdi>
          {user.owner && <small className="purple">مالك الموقع</small>}
          <small dir="ltr">
            {user.email.slice(0, at)}
            <wbr />
            {user.email.slice(at)}
          </small>
        </div>
        <button type="button" aria-label="تعديل الملف الشخصي" onClick={() => open("profile")}>
          <Pencil aria-hidden="true" />
          تعديل
        </button>
      </div>
      {user.local && <OldRecovery />}
      <section className="studyCard" aria-label="بياناتي الدراسية">
        <div className="studyCampus" aria-hidden="true" />
        <div className="studyDetails">
          <div className="studyUni">
            {hasStudy ? (
              <>
                <Landmark aria-hidden="true" />
                <bdi>{prefs.uni}</bdi>
              </>
            ) : (
              <>
                <GraduationCap aria-hidden="true" />
                بياناتي الدراسية
              </>
            )}
          </div>
          <h3>
            <bdi>{title}</bdi>
          </h3>
          {prefs.year || ready ? (
            <div className="studyYear">
              <CalendarDays aria-hidden="true" />
              {grades[prefs.year]}
            </div>
          ) : (
            <div className="studyHint">{hasStudy ? "واختر سنتك الدراسية" : "واختر جامعتك وسنتك"}</div>
          )}
          <button type="button" onClick={ready ? myStudy : () => open("profile")}>
            {ready ? "ملفات اختصاصي" : "إضافة بياناتي"} <ArrowLeft aria-hidden="true" />
          </button>
        </div>
      </section>
      <div className="accountShortcuts" role="group" aria-label="ملفاتي وطلباتي">
        <Shortcut icon={LibraryBig} count={d.own.length} label="مكتبتي" onClick={() => open("library")} />
        <Shortcut icon={Heart} count={savedCount} label="المفضّلة" onClick={() => open("saved")} />
        <Shortcut icon={ReceiptText} count={d.orders.length} label="طلباتي" onClick={() => open("history")} />
      </div>
      {actions.length > 0 && (
        <div className="accountActions">
          {actions.map(([view, Icon, label]) => (
            <button key={view} type="button" onClick={() => open(view)}>
              <Icon aria-hidden="true" />
              {label}
              <ChevronLeft aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
      <div className="accountFooter">
        <button type="button" onClick={() => open("support")}>
          <MessageCircle aria-hidden="true" />
          تواصل معنا
        </button>
        {!team && (
          <button type="button" className="warn" onClick={logout}>
            <LogOut aria-hidden="true" />
            تسجيل الخروج
          </button>
        )}
      </div>
    </div>
  )
}
