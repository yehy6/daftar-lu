"use client"
import { Copy, Check } from "lucide-react"
import { useState } from "react"
import { universities, grades, majorList, college, uniOther, type Store } from "./catalog"
import { Select } from "./components"
import type { Send } from "./manage"
export function Profile({ d, send, busy }: { d: Store; send: Send; busy: boolean }) {
  const [copied, copy] = useState(false)
  const [m, major] = useState(d.prefs.major)
  const [u, uni] = useState(universities.includes(d.prefs.uni) ? d.prefs.uni : uniOther)
  const [g, grade] = useState(grades[d.prefs.year])
  return (
    <form
      className="stack editProfile"
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        send(
          {
            action: "preferences",
            nickname: data.get("nickname"),
            uni: u === uniOther ? data.get("other") : u,
            faculty: m ? college(m) : "",
            year: grades.indexOf(g),
            major: m,
          },
          "تم حفظ ملفك الشخصي",
          "account",
        )
      }}
    >
      <label>
        اسم العرض
        <input name="nickname" defaultValue={d.user?.name} maxLength={60} required />
      </label>
      <label>
        جامعتي
        <Select label="الجامعة" value={u} onChange={uni} options={[...universities, uniOther]} />
      </label>
      {u === uniOther && (
        <label>
          اسم الجامعة
          <input
            name="other"
            required
            minLength={2}
            maxLength={90}
            defaultValue={universities.includes(d.prefs.uni) ? "" : d.prefs.uni}
          />
        </label>
      )}
      <label>
        اختصاصي
        <input
          value={m}
          onChange={(e) => major(e.target.value)}
          list="study"
          placeholder="اختر أو اكتب اختصاصك"
          maxLength={70}
        />
        <datalist id="study">
          {majorList.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </datalist>
      </label>
      <label>
        سنتي الدراسية
        <Select value={g} onChange={grade} options={grades} label="سنتي الدراسية" />
      </label>
      <button className="primary" disabled={busy}>
        {busy ? "جارٍ الحفظ…" : "حفظ التغييرات"}
      </button>
      {d.user?.memberId && (
        <div className="idLine">
          <span>معرّف الحساب</span>
          <button
            type="button"
            className="purple"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(d.user!.memberId!)
                copy(true)
              } catch {
                copy(false)
              }
            }}
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? "تم النسخ" : "نسخ"}
          </button>
          <code dir="ltr">{d.user.memberId}</code>
        </div>
      )}
    </form>
  )
}
