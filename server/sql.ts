import type { Pool, PoolClient } from "pg"
class Statement {
  constructor(
    private db: Pool,
    private sql: string,
    private args: unknown[] = [],
  ) {}
  bind(...args: unknown[]) {
    return new Statement(this.db, this.sql, args)
  }
  async execute<T = unknown>(conn: Pool | PoolClient, changed = false) {
    let i = 0
    const sql = this.sql
      .replaceAll("PREVIOUS_CHANGE", changed ? "TRUE" : "FALSE")
      .replace(/\?/g, () => "$" + ++i)
    if (i !== this.args.length) throw new Error("SQL argument count")
    const r = await conn.query(sql, this.args)
    for (const row of r.rows)
      for (const k of Object.keys(row))
        if (
          /^(gross|orders|units|due|missing|total|sales|created|updated|changed|expires)$/.test(k) &&
          row[k] !== null
        )
          row[k] = Number(row[k])
    return {
      results: r.rows as T[],
      meta: { changes: r.rowCount ?? (r as unknown as { affectedRows: number }).affectedRows ?? 0 },
    }
  }
  all<T = unknown>() {
    return this.execute<T>(this.db)
  }
  run() {
    return this.execute(this.db)
  }
  async first<T = unknown>(column?: string): Promise<T | null> {
    const row = (await this.all<Record<string, unknown>>()).results[0]
    return ((column ? row?.[column] : row) ?? null) as T | null
  }
}
export class Database {
  constructor(private db: Pool) {}
  prepare(sql: string) {
    return new Statement(this.db, sql)
  }
  async batch(statements: Statement[]) {
    const c = await this.db.connect()
    try {
      await c.query("BEGIN")
      const out = []
      let changed = false
      for (const st of statements) {
        const r: { results: unknown[]; meta: { changes: number } } = await st.execute(c, changed)
        changed = r.meta.changes === 1
        out.push(r)
      }
      await c.query("COMMIT")
      return out
    } catch (err) {
      await c.query("ROLLBACK")
      throw err
    } finally {
      c.release()
    }
  }
}
