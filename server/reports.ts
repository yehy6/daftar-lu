import type { AppEnv } from "./types"
import { reject, type Actor } from "./store"
import type { Report } from "../src/catalog"

const tz = "Asia/Beirut"
const dateParts = new Intl.DateTimeFormat("en-US", {
  timeZone: tz,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  hourCycle: "h23",
})
function localStamp(time: number) {
  const values = Object.fromEntries(dateParts.formatToParts(time).map((x) => [x.type, +x.value]))
  return Date.UTC(values.year, values.month - 1, values.day, values.hour)
}
export function calendar(n: number, now: number) {
  const current = new Date(localStamp(now))
  return Array.from({ length: n }, (_, j) => {
    const date = Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + j + 1 - n, 1)
    return {
      start: date + (date - localStamp(date)),
      month: new Date(date).toISOString().slice(0, 7),
      gross: 0,
      orders: 0,
      units: 0,
    }
  })
}
export async function report(
  env: AppEnv,
  a: Actor | null,
  span: number,
  now = Date.now(),
): Promise<Report> {
  if (!a?.owner) reject("هذا التقرير متاح للمالك فقط.", 403)
  if (![3, 6, 12].includes(span)) reject("الفترة غير صالحة.")
  const months = calendar(span, now)
  const period =
    " CASE " +
    months
      .map((m, i) => "WHEN o.changed >= " + m.start + " THEN " + i)
      .reverse()
      .join(" ") +
    " END "
  const source =
    " FROM orders o JOIN items i ON o.id=i.oid JOIN files f ON f.id=i.fid WHERE o.state='paid' AND o.mode='live' AND i.cents>0 AND o.changed>=? AND o.changed<=? "
  const metrics = "sum(i.cents) AS gross,count(*) AS units,count(DISTINCT o.id) AS orders"
  const select = (q: string) => env.DB.prepare(q).bind(months[0].start, now)
  const [byMonth, byMajor, byAuthor] = await env.DB.batch([
    select("SELECT " + period + " AS slot, " + metrics + source + "GROUP BY 1"),
    select(
      "SELECT f.major AS name, " +
        metrics +
        source +
        "GROUP BY f.major ORDER BY units DESC, gross DESC, name",
    ),
    select(
      "SELECT f.owner AS uid, max(f.author) AS name, " +
        metrics +
        ",coalesce(sum(i.publisher_cents),0) AS due,count(*)-count(i.publisher_cents) AS missing" +
        source +
        "GROUP BY f.owner ORDER BY gross DESC, name",
    ),
  ])
  for (const row of byMonth.results as { slot: number; gross: number; units: number; orders: number }[]) {
    const { slot, ...rest } = row
    Object.assign(months[slot], rest)
  }
  return {
    months,
    majors: byMajor.results as Report["majors"],
    publishers: byAuthor.results as Report["publishers"],
  }
}
