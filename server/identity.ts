import { getSettings } from "@netlify/identity"
import type { Context } from "@netlify/functions"
import { reject } from "./store"

// The Functions context also has an operator credential. It is not the
// visitor's session. Ask this site's Identity service for the cookie owner.
export async function verifiedIdentity(ctx: Context) {
  const session = ctx.cookies?.get("nf_jwt")
  if (!session || !/^[a-zA-Z0-9_.-]+$/.test(session)) return null
  // Use the deployment's canonical origin only, never a client-supplied host.
  const url = new URL("/.netlify/identity/user", process.env.URL || "https://daftar-lu.netlify.app")
  if (url.protocol !== "https:") reject("تعذّر التحقّق من الحساب.", 503)
  const response = await fetch(url, {
    headers: { Authorization: "Bearer " + session, Accept: "application/json" },
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  }).catch(() => null)
  if (response && [400, 401, 403].includes(response.status)) return null
  if (!response?.ok) reject("تعذّر التحقّق من الجلسة. أعد المحاولة.", 503)
  const profile = await response.json().catch(() => reject("تعذّر التحقّق من الجلسة. أعد المحاولة.", 503))
  if (
    typeof profile?.id !== "string" ||
    !profile.id ||
    typeof profile.email !== "string" ||
    !profile.email.trim() ||
    typeof profile.confirmed_at !== "string" ||
    !profile.confirmed_at
  )
    return null
  if (profile.app_metadata?.provider !== "google") {
    const settings = await getSettings().catch(() => reject("تعذّر التحقّق من الجلسة. أعد المحاولة.", 503))
    if (settings.autoconfirm !== false) return null
  }
  const display = profile.user_metadata?.full_name || profile.user_metadata?.name
  const email = profile.email.trim().toLowerCase()
  return {
    id: profile.id as string,
    email: email as string,
    name: typeof display === "string" && display.trim() ? display.trim() : email.split("@")[0],
  }
}
