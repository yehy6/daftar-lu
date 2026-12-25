import type { Context } from "@netlify/functions"
import { getDatabase } from "@netlify/database"
import { getStore } from "@netlify/blobs"
import type { Pool } from "pg"
import { Database } from "./sql"
import type { AppEnv } from "./types"
export function resources(context: Context): AppEnv {
  const prod = context.deploy.context === "production"
  const bucket = getStore({ name: prod ? "daftar-documents" : "daftar-preview", consistency: "strong" })
  const { SHOP_OWNER, MONTY_KEY, MONTY_PASSWORD, MONTY_HOST, MONTY_DIGEST, PAY_MODE } = process.env
  return {
    SHOP_OWNER,
    contactEnabled: prod,
    allowOtherAdmins: process.env.ALLOW_ADDITIONAL_ADMINS === "true",
    DB: new Database(getDatabase().pool as Pool),
    PUBLIC_ORIGIN: process.env.PUBLIC_ORIGIN || context.site.url || "https://daftar-lu.netlify.app",
    ...(prod ? { MONTY_KEY, MONTY_PASSWORD, MONTY_HOST, MONTY_DIGEST, PAY_MODE } : {}),
    BUCKET: {
      put: (key, data) => bucket.set(key, data),
      delete: (key) => bucket.delete(key),
      async get(key) {
        const bytes = await bucket.get(key, { type: "arrayBuffer" })
        return bytes ? { body: new Blob([bytes]).stream(), size: bytes.byteLength } : null
      },
    },
  }
}
