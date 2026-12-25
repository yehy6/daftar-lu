import type { Context, Config } from "@netlify/functions"
import { verifiedIdentity } from "../../server/identity"
import { resources } from "../../server/resources"
import { actor, act, limit, reject, failure, browse, snapshot, download } from "../../server/store"
import { callback } from "../../server/callback"
import { report } from "../../server/reports"
import { memberEndpoint, memberFromSession } from "../../server/members"
import { assemble, part } from "../../server/upload"
export const config: Config = { path: "/api/*" }
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  })
async function identity(ctx: Context) {
  const owner = process.env.SHOP_OWNER?.toLowerCase().trim()
  if (owner && ctx.user?.email?.toLowerCase() === owner)
    return { id: "store-owner", email: owner, name: "يحيى", team: true }
  const u = await verifiedIdentity(ctx)
  if (!u) return null
  return {
    id: owner === u.email.toLowerCase() ? "store-owner" : u.id,
    email: u.email,
    name: u.name || u.email.split("@")[0],
    team: false,
  }
}
export default async function handler(req: Request, ctx: Context) {
  try {
    const url = new URL(req.url),
      path = url.pathname,
      p = url.searchParams
    const review = process.env.STORE_VISIBILITY !== "public"
    if (path === "/api/callback" && req.method === "POST" && !review) return callback(req, resources(ctx))
    if (!review && path === "/api/member") return await memberEndpoint(resources(ctx), req, ctx.ip)
    if (!review && req.method === "GET" && path === "/api/catalog") {
      const result = json(await browse(resources(ctx), p))
      result.headers.set("Cache-Control", "public, max-age=0, must-revalidate")
      result.headers.set("Netlify-CDN-Cache-Control", "public, s-maxage=12")
      result.headers.set("Netlify-Vary", "query")
      return result
    }
    const user = await identity(ctx)
    const allowed = !review || (!!user && user.id === "store-owner")
    if (path === "/api/access") return json({ allowed, team: user?.team || false, verified: !!user })
    if (!allowed && path === "/api/shop" && p.has("start")) return json({ allowed: false })
    if (!allowed) reject("الموقع خاص بالمراجعة.", 403)
    const env = resources(ctx)
    if (req.method === "GET" && path === "/api/catalog") return json(await browse(env, p))
    const a = user ? await actor(env, user.id, user.email, user.name) : await memberFromSession(env, req)
    if (req.method === "GET") {
      if (path === "/api/shop" && p.has("admin") && !a?.admin) reject("هذه الصفحة خاصة بالإدارة.", 403)
      if (path === "/api/shop") {
        const data = await snapshot(env, a, p.has("admin"))
        return json({ ...data, allowed: true, verified: !!user, team: !!user?.team })
      }
      if (path === "/api/reports") return json(await report(env, a, Number(p.get("months") || 6)))
      if (path === "/api/download") return await download(env, a, p.get("id") || "")
    }
    if (req.method !== "POST" || !["/api/shop", "/api/upload"].includes(path)) reject("طلب غير متاح.", 404)
    if (req.headers.get("origin") !== url.origin || req.headers.get("X-Daftar") !== "1")
      reject("طلب غير مسموح.", 403)
    if (!a) reject("سجّل الدخول أولًا.", 401)
    if (path === "/api/upload") return json(await part(env, a, req, p))
    const b = req.headers.get("content-type")?.includes("multipart")
      ? Object.fromEntries((await req.formData()).entries())
      : await req.json()
    if (!b || typeof b !== "object" || Array.isArray(b)) reject("طلب غير صالح.")
    if (b.action === "issue" && b.forward === true) await limit(env, ctx.ip, "help.ip", 20, 3600)
    if (b.action === "submit" && b.batch) b.file = await assemble(env, a, b)
    return json(await act(env, a, b))
  } catch (err) {
    const problem = failure(err)
    return json({ error: problem.message }, problem.status)
  }
}
