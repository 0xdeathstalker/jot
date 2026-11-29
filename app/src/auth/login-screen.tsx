import { FlashIcon, LaptopPhoneSyncIcon, Shield01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import * as React from "react"

import { authClient } from "@/auth/client"
import { Logo } from "@/components/logo"
import { Kbd } from "@/components/ui/kbd"
import { type InviteLink, setJoinCookie } from "@/features/sharing/invite-link"

// Better Auth sends the browser back to the app with ?error=<code> when a sign-in is refused,
// e.g. the Google account is not on ALLOWED_EMAILS and has no valid join link.
function getSignInError(invite: InviteLink | null): string | null {
  if (!new URLSearchParams(window.location.search).get("error")) return null
  if (invite?.kind === "join") {
    return "This invite link has expired, was turned off, or has no places left. Ask for a new one."
  }
  if (invite?.kind === "share") {
    return "That Google account has no Jot account. Ask for a Jot join link first, then open this link again."
  }
  return "That Google account is not allowed to use Jot."
}

const LEAD = {
  join: "You've been invited to Jot.",
  share: "Sign in to open the shared note.",
  none: "Sign in to open your notes.",
}

const PROMISES: { icon: IconSvgElement; label: string; detail: string }[] = [
  { icon: FlashIcon, label: "Instant", detail: "typing never waits" },
  { icon: LaptopPhoneSyncIcon, label: "Everywhere", detail: "Windows and iPhone in a second" },
  { icon: Shield01Icon, label: "Private", detail: "invite only" },
]

// A Raycast-style command bar (docs/plans/login-screen.md): sign in first, then what Jot is.
// The rows that do something carry `data-action`.
export function LoginScreen({ invite = null }: { invite?: InviteLink | null }) {
  const error = getSignInError(invite)
  const cardRef = React.useRef<HTMLDivElement>(null)

  // Up / Down / Home / End anywhere on the page move between the action rows: nothing else here
  // takes keys.
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (cardRef.current) moveBetweenActions(event, cardRef.current)
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [])

  const signIn = () => {
    // A join link lets a brand-new person sign up: leave its token for the Worker to read.
    if (invite?.kind === "join") setJoinCookie(invite.token)
    // Come back to the same link page afterwards, so the link is used (or reported) there.
    const callbackURL = invite ? window.location.pathname : "/"
    void authClient.signIn.social({ provider: "google", callbackURL })
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[radial-gradient(60rem_30rem_at_50%_0%,color-mix(in_oklab,var(--primary)_10%,transparent),transparent_70%)] p-4 pb-18">
      <div
        ref={cardRef}
        className="w-full max-w-xl divide-y overflow-hidden rounded-4xl border bg-card shadow-[0_30px_60px_-30px_rgb(0_0_0/0.5)]"
      >
        {/* Reads like a launcher's input; it is a heading, not a field. */}
        <h1 className="flex items-center gap-3 px-4 py-3.5 text-[17px] font-normal">
          <Logo className="size-6" />
          {LEAD[invite?.kind ?? "none"]}
          <span
            aria-hidden="true"
            className="-ml-2.5 h-[1.2em] w-0.5 animate-caret bg-primary motion-reduce:animate-none"
          />
        </h1>

        <section aria-labelledby="sign-in-label" className="p-2">
          <SectionLabel id="sign-in-label">Sign in</SectionLabel>
          {error && (
            <p role="alert" className="px-2.5 pt-1 pb-2 text-sm text-destructive">
              {error}
            </p>
          )}
          {/* Focused on arrival, so Enter starts the sign-in. A hint of the accent sets it apart,
              selected or not; the ring shows when it is the selected row. */}
          <button
            type="button"
            data-action
            // oxlint-disable-next-line jsx-a11y/no-autofocus -- the page's main action
            autoFocus
            onClick={signIn}
            className="group flex w-full items-center gap-3 rounded-lg bg-primary/20 px-2.5 py-2 text-left text-[15px] font-semibold text-primary ring-1 ring-primary/45 outline-none ring-inset hover:ring-primary/70 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-md border border-primary/45 bg-background">
              <GoogleIcon />
            </span>
            Continue with Google
            <EnterKey />
          </button>
        </section>

        {/* Facts, not buttons: full-contrast text, no row box or hover, never selected. */}
        <section aria-labelledby="about-label" className="p-2">
          <SectionLabel id="about-label">Jot</SectionLabel>
          <ul>
            {PROMISES.map(({ icon, label, detail }) => (
              <li key={label} className="flex items-center gap-3 px-2.5 py-1.5 text-[15px]">
                <span className="grid size-7 shrink-0 place-items-center text-muted-foreground">
                  <HugeiconsIcon icon={icon} className="size-4" />
                </span>
                <span>
                  {label} <span className="text-[13px] text-muted-foreground">· {detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <footer className="flex justify-between gap-4 bg-background px-4 py-2 text-xs text-muted-foreground">
          <span>Offline-first notes</span>
          <span className="flex items-center gap-1">
            <Kbd size="sm">↑</Kbd>
            <Kbd size="sm">↓</Kbd>
            <span className="mr-1.5">move</span>
            <Kbd size="sm">Enter</Kbd>
            open
          </span>
        </footer>
      </div>
    </main>
  )
}

function SectionLabel({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="px-2.5 pt-1.5 pb-1 text-xs font-semibold text-muted-foreground">
      {children}
    </h2>
  )
}

// Shown only on the selected row: Enter runs that one.
function EnterKey() {
  return (
    <Kbd size="sm" className="invisible ml-auto group-focus-visible:visible">
      Enter
    </Kbd>
  )
}

// Up / Down (wrapping) and Home / End between the visible `data-action` rows, like a launcher.
function moveBetweenActions(event: KeyboardEvent, card: HTMLElement) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
  if (step === undefined && event.key !== "Home" && event.key !== "End") return
  const rows = [...card.querySelectorAll<HTMLElement>("[data-action]")].filter(
    (row) => row.offsetParent !== null,
  )
  if (rows.length === 0) return
  const at = rows.indexOf(document.activeElement as HTMLElement)
  const next =
    step === undefined
      ? event.key === "Home"
        ? 0
        : rows.length - 1
      : (at + step + rows.length) % rows.length
  event.preventDefault()
  rows[next].focus()
}

// Google's "G", in its own colours (Google's sign-in branding asks for it unchanged).
function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="size-4">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  )
}
