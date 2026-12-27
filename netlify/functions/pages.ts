import type { Config, Context } from "@netlify/functions"
import { readFile } from "node:fs/promises"
import { resources } from "../../server/resources"
export const config: Config = { path: ["/file/:id", "/sitemap.xml"] }
const site = "https://daftar-lu.netlify.app"
const valid = (v: string) => /^[0-9a-f-]{36}$/.test(v)
const escape = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
export default async function handler(req: Request, ctx: Context) {
  const page = (body: string, status = 200) =>
    new Response(body, {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; img-src 'self' data: blob:; form-action 'self'",
      },
    })
  const missing = async () => page(await readFile("dist/404.html", "utf8"), 404)
  if (process.env.STORE_VISIBILITY !== "public") return missing()
  const db = resources(ctx).DB
  if (new URL(req.url).pathname === "/sitemap.xml") {
    const { results } = await db
      .prepare("SELECT id FROM files WHERE status='published' ORDER BY created DESC LIMIT 49996")
      .all<{ id: string }>()
    const links = [
      "/",
      "/explore",
      "/contact",
      "/privacy",
      ...results.filter((f) => valid(f.id)).map((f) => "/file/" + f.id),
    ]
    return new Response(
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        links.map((path) => "<url><loc>" + site + path + "</loc></url>").join("") +
        "</urlset>",
      { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public,max-age=60" } },
    )
  }
  const id = ctx.params.id
  if (!valid(id)) return missing()
  const f = await db
    .prepare("SELECT title,description,major,uni FROM files WHERE id=? AND status='published'")
    .bind(id)
    .first<{ title: string; description: string; major: string; uni: string }>()
  if (!f) return missing()
  const title = escape(f.title) + " | دَفتر"
  const description = escape([f.uni, f.major, f.description].join(" · ").slice(0, 185))
  const html = (await readFile("dist/index.html", "utf8"))
    .replaceAll(site + '/"', site + "/file/" + id + '"')
    .replaceAll(/مكتبة جامعية للطلّاب[^"]*\./g, () => description)
    .replaceAll("دَفتر | مكتبتك الجامعيّة", () => title)
    .replaceAll(site + "/campus.webp", () => site + "/preview/" + id + "/1")
    .replace(
      "<span>جارٍ تحميل دَفتر…</span>",
      () => "<h1>" + escape(f.title) + "</h1><p>" + description + "</p>",
    )
  return page(html)
}

