import assert from "node:assert/strict"
import { shopPayload } from "../server/shop-request"

const request = (body: BodyInit, type?: string, length?: string) =>
  new Request("https://example.test/api/shop", {
    method: "POST",
    body,
    headers: { ...(type ? { "Content-Type": type } : {}), ...(length ? { "Content-Length": length } : {}) },
  })
const refuse = (req: Request, status: number) =>
  assert.rejects(shopPayload(req), (error: unknown) => (error as { status: number }).status === status)

assert.deepEqual(await shopPayload(request('{"action":"issue","content":"مرحبا"}', "application/json; charset=utf-8")),
  { action: "issue", content: "مرحبا" })
await refuse(request("{", "application/json"), 400)
await refuse(request("[]", "application/json"), 400)
await refuse(request("null", "application/json"), 400)
await refuse(request("{}", "text/plain"), 415)
await refuse(request("{}", "application/json", "32769"), 413)
await refuse(request(JSON.stringify({ action: "issue", content: "x".repeat(32 * 1024) }), "application/json"), 413)

const form = new FormData()
form.set("action", "submit")
form.set("file", new File(["test"], "test.pdf", { type: "application/pdf" }))
const payload = await shopPayload(request(form))
assert.equal(payload.action, "submit")
assert(payload.file instanceof File)
assert.equal(await payload.file.text(), "test")
form.append("action", "checkout")
await refuse(request(form), 400)
await refuse(request("invalid", "multipart/form-data; boundary=broken"), 400)
const oversized = new FormData()
oversized.set("file", new File([new Uint8Array(4 * 1024 * 1024)], "test.pdf"))
await refuse(request(oversized), 413)
console.log("PASS bounded shop JSON and multipart handling, malformed and duplicate fields")
