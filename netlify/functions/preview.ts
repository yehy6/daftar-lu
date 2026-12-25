import type { Context, Config } from "@netlify/functions"
import { resources } from "../../server/resources"
import { renderPage } from "../../server/render"
import { limit } from "../../server/store"
export const config: Config = { path: "/preview/:id/:page" }
export default async function handler(req: Request, ctx: Context) {
  const { id, page } = ctx.params
  const miss = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } })
  if (
    req.method !== "GET" ||
    process.env.STORE_VISIBILITY !== "public" ||
    !/^[a-f0-9-]{36}$/.test(id) ||
    !/[123]/.test(page) ||
    page.length !== 1
  )
    return miss()
  try {
    const env = resources(ctx)
    const doc = await env.DB.prepare("SELECT cents FROM files WHERE id=? AND status='published'")
      .bind(id)
      .first<{ cents: number }>()
    if (!doc) return miss()
    const key = "samples/1/" + id + "/" + (doc.cents ? "paid" : "free") + "/" + page
    let bytes: Uint8Array
    const cached = await env.BUCKET.get(key)
    if (cached) bytes = new Uint8Array(await new Response(cached.body).arrayBuffer())
    else {
      await limit(env, ctx.ip, "preview", 40, 300)
      const obj = await env.BUCKET.get("pdf/" + id)
      if (!obj || obj.size > 15 * 1024 * 1024) return miss()
      const sample = await renderPage(
        new Uint8Array(await new Response(obj.body).arrayBuffer()),
        Number(page),
        doc.cents > 0,
      )
      if (!sample) return miss()
      bytes = new Uint8Array(sample.image.length + 2)
      bytes[0] = sample.total
      bytes[1] = Number(sample.partial)
      bytes.set(sample.image, 2)
      await env.BUCKET.put(key, bytes.buffer as ArrayBuffer).catch(() => {})
    }
    return new Response(bytes.slice(2), {
      headers: {
        "Content-Type": "image/jpeg",
        "X-Content-Type-Options": "nosniff",
        "Cross-Origin-Resource-Policy": "same-origin",
        "Cache-Control": "private, max-age=60",
        "X-Sample-Count": String(bytes[0]),
        "X-Sample-Cropped": String(bytes[1]),
      },
    })
  } catch (e) {
    return new Response(null, {
      status: (e as { status?: number }).status === 429 ? 429 : 503,
      headers: { "Cache-Control": "no-store" },
    })
  }
}
