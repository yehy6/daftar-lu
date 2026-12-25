export async function accountRequest(action: string, fields: Record<string, unknown> = {}) {
  const r = await fetch("/api/member", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Daftar": "1" },
    cache: "no-store",
    body: JSON.stringify({ ...fields, action }),
  })
  const b = await r.json().catch(() => null)
  if (!r.ok || !b?.ok) throw Error(b?.error || "تعذّر الاتصال. حاول مجددًا.")
  return b as { ok: true; recovery?: string }
}
import { useState } from "react"
export function OldRecovery() {
  const [code, set] = useState("")
  return (
    <details className="box">
      <summary>رمز استعادة الحساب القديم</summary>
      <p>إصدار رمز جديد يلغي الرمز السابق. احفظه بمكان آمن ولا تشاركه مع أحد.</p>
      {code ? (
        <output dir="ltr" style={{ overflowWrap: "anywhere", userSelect: "all" }}>
          {code}
        </output>
      ) : (
        <button
          className="secondary"
          onClick={async (e) => {
            const btn = e.currentTarget
            btn.disabled = true
            try {
              set((await accountRequest("rotate")).recovery!)
            } catch {
              set("تعذّر إصدار الرمز. أعد المحاولة لاحقًا.")
            }
          }}
        >
          إصدار رمز جديد
        </button>
      )}
    </details>
  )
}
