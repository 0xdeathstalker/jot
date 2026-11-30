// Fails closed: an empty or missing list lets nobody in, so forgetting the secret never opens the app.
export function isEmailAllowed(email: string | null | undefined, allowed: string | undefined) {
  if (!email || !allowed) return false
  const list = allowed.split(",").map((item) => item.trim().toLowerCase())
  return list.includes(email.trim().toLowerCase())
}

// An original user: an email on ALLOWED_EMAILS, or one whose access request the owner approved
// (docs/plans/request-access.md). Original users can sign up and make join links.
export async function isOriginalUser(env: Env, email: string | null | undefined) {
  if (isEmailAllowed(email, env.ALLOWED_EMAILS)) return true
  if (!email) return false
  const row = await env.DB.prepare(
    "SELECT 1 AS ok FROM access_requests WHERE email = ? AND status = 'approved'",
  )
    .bind(email.trim().toLowerCase())
    .first()
  return row !== null
}
