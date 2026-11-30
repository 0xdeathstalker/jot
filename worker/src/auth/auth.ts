import { betterAuth } from "better-auth"

import { isOriginalUser } from "./allowlist.ts"
import { canJoin, isActiveUser, JOIN_COOKIE, recordJoin } from "./invites.ts"

// Built per request: bindings and secrets only exist on `env`. `origin` is the request's own
// origin, so localhost, workers.dev and the custom domain all work with no code change.
// Passing the D1 binding as `database` makes Better Auth pick its built-in D1 dialect.
// `onRefused` hears about a refused sign-up, so index.ts can offer that person "Request access".
export function createAuth(
  env: Env,
  origin: string,
  onRefused?: (refused: { email: string; name: string }) => void,
) {
  return betterAuth({
    baseURL: origin,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [origin],
    database: env.DB,
    socialProviders: {
      google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
    },
    databaseHooks: {
      user: {
        create: {
          // Returning false aborts the sign-up: only original users (ALLOWED_EMAILS or an approved
          // access request), or a live join link (its token is in a cookie the login screen set).
          before: async (user, ctx) => {
            if (await isOriginalUser(env, user.email)) return true
            const token = ctx?.getCookie(JOIN_COOKIE)
            if (token && (await canJoin(env, token))) return true
            onRefused?.({ email: user.email, name: user.name })
            return false
          },
          // Record who invited them (and use up one of the inviter's places).
          after: async (user, ctx) => {
            if (await isOriginalUser(env, user.email)) return
            const token = ctx?.getCookie(JOIN_COOKIE)
            if (token) await recordJoin(env, user.id, token)
          },
        },
      },
      session: {
        create: {
          // Every sign-in, so an existing account that is no longer active (taken off the list,
          // approval deleted) is refused too and can request access again. Open sessions are still
          // re-checked on each connection (gate.ts). The join cookie lets a brand-new invited
          // person in: their `invited_users` row may be written only after this hook runs.
          before: async (session, ctx) => {
            const user = await env.DB.prepare("SELECT id, email, name FROM user WHERE id = ?")
              .bind(session.userId)
              .first<{ id: string; email: string; name: string }>()
            if (!user) return false
            if (await isActiveUser(env, user)) return true
            const token = ctx?.getCookie(JOIN_COOKIE)
            if (token && (await canJoin(env, token))) return true
            onRefused?.({ email: user.email, name: user.name })
            return false
          },
        },
      },
    },
  })
}
