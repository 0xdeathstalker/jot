import type { AccessRequestInfo } from "@shared/api.ts"
import { EmailMessage } from "cloudflare:email"

import { isOriginalUser } from "./auth/allowlist.ts"
import { getSignedInUser } from "./auth/gate.ts"
import { fail, json, newToken, writeAllowed } from "./http.ts"

// "Request access" (docs/plans/request-access.md). A refused sign-up leaves a short-lived signed
// cookie with the verified Google email and name; the login screen offers to send a request with
// it, and the owner gets an email with a link to approve it. Nobody types an email in, so nobody
// can ask in someone else's name.

export type Refused = { email: string; name: string }

const COOKIE = "jot-refused"
const COOKIE_PATH = "/api/access-requests"
const COOKIE_MAX_AGE = 15 * 60 // seconds
const REPEAT_AFTER = 24 * 60 * 60 * 1000 // a pending request emails the owner again after this
// The sender must be on the domain with Email Routing enabled.
const FROM = "jot@deathstalker.dev"

// ---- Signed cookie: base64url(JSON) + "." + base64url(HMAC-SHA256). -------------------------

const encoder = new TextEncoder()

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "")

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"))
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}

// Its own key, derived from the auth secret by a fixed label, so it never signs anything else.
const signingKey = (env: Env) =>
  crypto.subtle.importKey(
    "raw",
    encoder.encode(`${env.BETTER_AUTH_SECRET}:jot-refused`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  )

// Adds the cookie to Better Auth's response to a refused sign-up (index.ts).
export async function withRefusedCookie(
  response: Response,
  refused: Refused,
  env: Env,
  origin: string,
): Promise<Response> {
  const payload = encoder.encode(
    JSON.stringify({ ...refused, exp: Date.now() + COOKIE_MAX_AGE * 1000 }),
  )
  const signature = await crypto.subtle.sign("HMAC", await signingKey(env), payload)
  const value = `${toBase64Url(payload)}.${toBase64Url(new Uint8Array(signature))}`
  const secure = origin.startsWith("https:") ? "; Secure" : ""
  const copy = new Response(response.body, response)
  copy.headers.append(
    "Set-Cookie",
    `${COOKIE}=${value}; Max-Age=${COOKIE_MAX_AGE}; Path=${COOKIE_PATH}; HttpOnly; SameSite=Lax${secure}`,
  )
  return copy
}

// The refused person from the cookie, or null when it is missing, forged or expired.
async function readRefused(request: Request, env: Env): Promise<Refused | null> {
  const cookie = request.headers
    .get("Cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE}=`))
  const [payload, signature] = cookie?.slice(COOKIE.length + 1).split(".") ?? []
  if (!payload || !signature) return null
  try {
    const bytes = fromBase64Url(payload)
    const valid = await crypto.subtle.verify(
      "HMAC",
      await signingKey(env),
      fromBase64Url(signature),
      bytes,
    )
    if (!valid) return null
    const data = JSON.parse(new TextDecoder().decode(bytes)) as Refused & { exp: number }
    if (typeof data.exp !== "number" || data.exp < Date.now()) return null
    return { email: data.email.trim().toLowerCase(), name: data.name }
  } catch {
    return null
  }
}

// ---- Routes ---------------------------------------------------------------------------------

type Row = { id: string; status: "pending" | "approved"; requested_at: number }

const findRequest = (env: Env, email: string) =>
  env.DB.prepare("SELECT id, status, requested_at FROM access_requests WHERE email = ?")
    .bind(email)
    .first<Row>()

// GET /api/access-requests/me: who the login screen may ask for, and how far it got.
// POST /api/access-requests: send the request (and email the owner).
// GET /api/access-requests/<id>, POST /api/access-requests/<id>/approve: the owner's approve page.
export async function handleAccess(request: Request, env: Env): Promise<Response> {
  if (!writeAllowed(request)) return fail(403, "bad_origin")
  const path = new URL(request.url).pathname.replace(/\/$/, "")
  const refused = await readRefused(request, env)

  if (path === "/api/access-requests/me" && request.method === "GET") {
    if (!refused) return fail(404, "none")
    const info: AccessRequestInfo = { ...refused, status: await statusOf(env, refused.email) }
    return json(info)
  }

  if (path === "/api/access-requests" && request.method === "POST") {
    if (!refused) return fail(403, "no_refusal")
    if (await isOriginalUser(env, refused.email)) return json({ status: "approved" })
    const existing = await findRequest(env, refused.email)
    if (existing?.status === "pending" && Date.now() - existing.requested_at < REPEAT_AFTER) {
      return json({ status: "pending" })
    }
    const now = Date.now()
    // A new row, or a fresh time on a stale pending one (its id, and so the owner's link, stays).
    await env.DB.prepare(
      `INSERT INTO access_requests (id, email, name, requested_at, status)
       VALUES (?, ?, ?, ?, 'pending')
       ON CONFLICT (email) DO UPDATE SET name = excluded.name, requested_at = excluded.requested_at
       WHERE access_requests.status = 'pending'`,
    )
      .bind(newToken(), refused.email, refused.name, now)
      .run()
    const saved = await findRequest(env, refused.email)
    if (saved) await emailOwner(env, refused, `${new URL(request.url).origin}/access/${saved.id}`)
    return json({ status: "pending" })
  }

  const match = /^\/api\/access-requests\/([\w-]{20,100})(\/approve)?$/.exec(path)
  if (match) return handleApprove(request, env, match[1], Boolean(match[2]))

  return fail(404, "not_found")
}

// Only the owner (OWNER_EMAIL, signed in) sees or approves a request. Approving makes the email an
// original user (`isOriginalUser`): the person signs in again and gets in, with a join link.
async function handleApprove(request: Request, env: Env, id: string, approve: boolean) {
  const user = await getSignedInUser(request, env)
  if (!user) return fail(401, "unauthorized")
  const owner = env.OWNER_EMAIL?.trim().toLowerCase()
  if (!owner || user.email.trim().toLowerCase() !== owner) return fail(403, "forbidden")

  if (approve && request.method === "POST") {
    await env.DB.prepare(
      "UPDATE access_requests SET status = 'approved', approved_at = ? WHERE id = ? AND status = 'pending'",
    )
      .bind(Date.now(), id)
      .run()
  } else if (approve || request.method !== "GET") {
    return fail(405, "method_not_allowed")
  }
  const row = await env.DB.prepare("SELECT email, name, status FROM access_requests WHERE id = ?")
    .bind(id)
    .first<AccessRequestInfo>()
  return row ? json(row) : fail(404, "not_found")
}

async function statusOf(env: Env, email: string): Promise<AccessRequestInfo["status"]> {
  if (await isOriginalUser(env, email)) return "approved"
  return (await findRequest(env, email)) ? "pending" : "none"
}

// One plain-text email to the owner. The name and email go only in the body, never in a header.
// A failure is logged, not shown: the request is saved either way.
async function emailOwner(env: Env, refused: Refused, link: string) {
  const to = env.OWNER_EMAIL?.trim()
  if (!to) {
    console.warn("access request: OWNER_EMAIL is not set, no email sent")
    return
  }
  const raw = [
    `From: Jot <${FROM}>`,
    `To: ${to}`,
    "Subject: Jot: someone asked for access",
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@deathstalker.dev>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    `${refused.name} (${refused.email}) asked to use Jot.`,
    "",
    `Approve: ${link}`,
    "",
    "Open the link signed in to Jot as yourself. Ignore this email to leave them out.",
    "",
  ].join("\r\n")
  try {
    await env.EMAIL.send(new EmailMessage(FROM, to, raw))
  } catch (error) {
    console.error("access request: email failed", error)
  }
}
