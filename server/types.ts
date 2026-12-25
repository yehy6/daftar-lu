import type { Database } from "./sql"
export type Bucket = {
  put(key: string, data: ArrayBuffer, opts?: unknown): Promise<unknown>
  delete(key: string): Promise<unknown>
  get(key: string): Promise<{ body: ReadableStream<Uint8Array>; size: number } | null>
}
export type AppEnv = {
  DB: Database
  BUCKET: Bucket
  SHOP_OWNER?: string
  contactEnabled?: boolean
  allowLegacySeed?: boolean
  allowOtherAdmins?: boolean
  PUBLIC_ORIGIN: string
  MONTY_KEY?: string
  MONTY_HOST?: string
  MONTY_PASSWORD?: string
  MONTY_DIGEST?: string
  PAY_MODE?: string
}
