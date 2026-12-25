const inbox = "yehyaosman67@gmail.com"
const origin = "https://daftar-lu.netlify.app"
export type Delivery = "accepted" | "activation" | "failed"
export async function notifyOwner(email: string, content: string): Promise<Delivery> {
  // Only the submitted message and reply address leave the site. Never forward form control fields.
  if (
    !/^[^\s@?&\u0000-\u001f]+@[^\s@?&\u0000-\u001f]+\.[^\s@?&\u0000-\u001f]+$/.test(email) ||
    email.length > 254
  )
    return "failed"
  try {
    const result = await fetch("https://formsubmit.co/ajax/" + inbox, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(8500),
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Origin: origin,
        Referer: origin + "/",
      },
      body: JSON.stringify({
        _url: origin + "/",
        _subject: "دَفتر | رسالة جديدة من طالب",
        _template: "table",
        email,
        message: content,
      }),
    })
    if (!result.ok) return "failed"
    const body = await result.json()
    if (body?.success === true || body?.success === "true") return "accepted"
    if (/activat/i.test(String(body?.message))) return "activation"
  } catch {}
  return "failed"
}
