// Link pages: /join/<token> (become a Jot user) and /share/<token> (open one note).
export type InviteLink = { kind: "join" | "share"; token: string }

// Tokens are 32 random bytes as base64url (43 characters).
const PATH = /^\/(join|share)\/([\w-]{20,100})\/?$/

// A link's path (`/share/<token>`) -> its kind and token.
export function parseInviteLink(path: string): InviteLink | null {
  const match = PATH.exec(path)
  return match ? { kind: match[1] as InviteLink["kind"], token: match[2] } : null
}

// The address the page was opened at.
export function readInviteLink(): InviteLink | null {
  return parseInviteLink(window.location.pathname)
}

// A link pasted into the app (docs/plans/open-share-link.md) -> the share token, or null when it is
// not a share link (not a URL, a join link, another page). Any host: the live site, localhost and
// the tunnel all work.
export function readPastedShareLink(text: string): string | null {
  let path: string
  try {
    path = new URL(text.trim()).pathname
  } catch {
    return null
  }
  const link = parseInviteLink(path)
  return link?.kind === "share" ? link.token : null
}

// A new person's sign-up is allowed by the join link's token. The login screen leaves it in this
// cookie for the Google round trip; the Worker reads it (worker/src/auth/auth.ts, JOIN_COOKIE).
const COOKIE = "jot-invite"

export function setJoinCookie(token: string) {
  const secure = window.location.protocol === "https:" ? "; Secure" : ""
  document.cookie = `${COOKIE}=${token}; Max-Age=900; Path=/; SameSite=Lax${secure}`
}

export function clearJoinCookie() {
  document.cookie = `${COOKIE}=; Max-Age=0; Path=/`
}
