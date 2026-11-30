// Secrets are not in wrangler.jsonc, so `wrangler types` does not know them.
// Local: .dev.vars. Production: `wrangler secret put <NAME>` (docs/plans/phase-4-auth.md).
// Merged into both `Env` and `Cloudflare.Env`, the two shapes wrangler generates.
interface JotSecrets {
  BETTER_AUTH_SECRET: string
  GOOGLE_CLIENT_ID: string
  GOOGLE_CLIENT_SECRET: string
  // Comma-separated emails allowed to create an account. Empty or missing = nobody.
  ALLOWED_EMAILS?: string
  // The owner's address (verified in Email Routing): access requests are emailed here, and only
  // this account may approve them. A secret, so the address stays out of git.
  OWNER_EMAIL?: string
}

interface Env extends JotSecrets {}
declare namespace Cloudflare {
  interface Env extends JotSecrets {}
}
