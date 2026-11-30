import {
  CheckmarkCircle02Icon,
  Clock01Icon,
  Download04Icon,
  FlashIcon,
  GithubIcon,
  LaptopPhoneSyncIcon,
  Shield01Icon,
  SmartPhone01Icon,
  SquareArrowUp01Icon,
  UserAdd01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import type { AccessRequestInfo } from "@shared/api"
import * as React from "react"

import { readAccessRequestId } from "@/auth/approve-access-page"
import { authClient } from "@/auth/client"
import { InstallDialogContent } from "@/auth/install-dialog"
import { Logo } from "@/components/logo"
import { Dialog, DialogTrigger } from "@/components/ui/dialog"
import { Kbd } from "@/components/ui/kbd"
import { type InviteLink, setJoinCookie } from "@/features/sharing/invite-link"
import { useInstallPrompt } from "@/hooks/use-install-prompt"
import { isAndroid, isDesktop, isInstalled, isIosBrowser, isWindows } from "@/lib/platform"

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
  return "You are not an active member of Jot yet."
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

// A selectable row (`data-action`): the accent background when selected, like the Action Panel.
const ACTION_ROW =
  "group flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[15px] outline-none hover:bg-accent focus:bg-accent phone:min-h-12"

// A row that only tells (how to install by hand): same shape, never selected.
const INFO_ROW = "flex items-center gap-3 px-2.5 py-2 text-[15px] phone:min-h-12"

// A Raycast-style command bar (docs/plans/login-screen.md): sign in, get the app, what Jot is.
// The rows that do something carry `data-action`.
// Phone (`phone:`): the name fills the quiet top half and the card becomes a bottom sheet in thumb
// reach, with only Sign in and Get the app (no promises, footer or keycaps).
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
    // Come back to the same link page afterwards, so the link is used (or reported) there. The
    // owner's approve link (/access/<id>) comes back too.
    const callbackURL = invite || readAccessRequestId() ? window.location.pathname : "/"
    // A refusal comes back to the same page with ?error=<code> (otherwise Better Auth shows its own
    // error page).
    void authClient.signIn.social({
      provider: "google",
      callbackURL,
      errorCallbackURL: callbackURL,
    })
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[radial-gradient(60rem_30rem_at_50%_0%,color-mix(in_oklab,var(--primary)_10%,transparent),transparent_70%)] p-4 pb-18 phone:flex-col phone:items-stretch phone:p-0">
      <div className="hidden flex-1 flex-col items-center justify-center gap-2.5 px-4 pt-[calc(env(safe-area-inset-top)+2rem)] pb-8 text-center phone:flex">
        <Logo className="size-14" />
        <p className="text-[28px] leading-none font-bold tracking-tight">Jot</p>
        <p className="text-muted-foreground">Quick notes on every device, a second later.</p>
      </div>
      <div
        ref={cardRef}
        className="w-full max-w-xl divide-y overflow-hidden rounded-4xl border bg-card shadow-[0_30px_60px_-30px_rgb(0_0_0/0.5)] phone:max-w-none phone:rounded-none phone:rounded-t-2xl phone:border-x-0 phone:border-b-0 phone:pb-[env(safe-area-inset-bottom)] phone:shadow-[0_-16px_40px_-24px_rgb(0_0_0/0.4)]"
      >
        {/* Reads like a launcher's input; it is a heading, not a field. */}
        <h1 className="flex items-center gap-3 px-4 py-3.5 text-[17px] font-normal phone:text-base phone:text-muted-foreground">
          <Logo className="size-6 phone:hidden" />
          {LEAD[invite?.kind ?? "none"]}
        </h1>

        <section aria-labelledby="sign-in-label" className="p-2">
          <SectionLabel id="sign-in-label">Sign in</SectionLabel>
          {error && (
            <p role="alert" className="px-2.5 pt-1 pb-2 text-sm text-destructive">
              {error}
            </p>
          )}
          {/* Focused on arrival, so Enter starts the sign-in. A hint of the accent sets it apart,
              selected or not; a stronger tint when it is the selected row. */}
          <button
            type="button"
            data-action
            // oxlint-disable-next-line jsx-a11y/no-autofocus -- the page's main action
            autoFocus
            onClick={signIn}
            className="group flex w-full items-center gap-3 rounded-lg bg-primary/10 px-2.5 py-2 text-left text-[15px] font-semibold text-primary outline-none hover:bg-primary/20 focus:bg-primary/20 phone:min-h-12"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-md border border-primary/45 bg-background">
              <GoogleIcon />
            </span>
            Continue with Google
            <span className="ml-auto">
              <EnterKey />
            </span>
          </button>
          {error && <RequestAccess />}
        </section>

        <GetTheApp />

        {/* Facts, not buttons: full-contrast text, no row box or hover, never selected. */}
        <section aria-labelledby="about-label" className="p-2 phone:hidden">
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

        <footer className="flex justify-between gap-4 bg-background px-4 py-2 text-xs text-muted-foreground phone:hidden">
          <span className="flex items-center gap-1.5">
            Offline-first notes
            <span aria-hidden>·</span>
            <a
              href="https://github.com/0xdeathstalker/jot"
              target="_blank"
              rel="noreferrer"
              title="Jot on GitHub"
              className="flex items-center gap-1 outline-none hover:text-foreground focus-visible:text-foreground"
            >
              <HugeiconsIcon icon={GithubIcon} className="size-3.5" />
              jot
            </a>
          </span>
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

// After a refused sign-in: ask the owner for access as the Google account that was just refused
// (docs/plans/request-access.md). The Worker knows who that was from a short-lived cookie; with
// no cookie (expired, or another kind of error) nothing shows.
function RequestAccess() {
  const [info, setInfo] = React.useState<AccessRequestInfo | null>(null)
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    fetch("/api/access-requests/me")
      .then((response) => (response.ok ? (response.json() as Promise<AccessRequestInfo>) : null))
      .then(setInfo)
      .catch(() => setInfo(null))
  }, [])

  const send = async () => {
    try {
      const response = await fetch("/api/access-requests", { method: "POST" })
      if (!response.ok) throw new Error(String(response.status))
      const { status } = (await response.json()) as Pick<AccessRequestInfo, "status">
      setInfo((current) => current && { ...current, status })
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }

  if (!info) return null
  if (info.status === "none") {
    return (
      <button
        type="button"
        data-action
        onClick={() => void send()}
        className={`${ACTION_ROW} mt-1`}
      >
        <RowIcon icon={UserAdd01Icon} />
        <span className="min-w-0 truncate">
          Request access{" "}
          <Detail>{failed ? "· couldn't send, try again" : `· as ${info.email}`}</Detail>
        </span>
        <span className="ml-auto">
          <EnterKey />
        </span>
      </button>
    )
  }
  return (
    <output className={`${INFO_ROW} mt-1`}>
      <RowIcon icon={info.status === "approved" ? CheckmarkCircle02Icon : Clock01Icon} />
      <span className="min-w-0">
        {info.status === "approved" ? (
          <>
            Approved <Detail>· continue with Google again</Detail>
          </>
        ) : (
          <>
            Requested <Detail>· you can sign in once it's approved</Detail>
          </>
        )}
      </span>
    </output>
  )
}

// The app for this device: the Windows installer (after the install dialog), the browser's install
// prompt where it offers one, or how to install Jot by hand (iPhone, other desktop browsers).
// Nothing inside the desktop app or an installed app, nor on Android without a prompt.
function GetTheApp() {
  const install = useInstallPrompt()

  let row: React.ReactNode = null
  if (isDesktop() || isInstalled()) row = null
  else if (isIosBrowser()) {
    row = (
      <div className={INFO_ROW}>
        <RowIcon icon={SquareArrowUp01Icon} />
        <span>
          Add to Home Screen <Detail>· tap Share in Safari</Detail>
        </span>
      </div>
    )
  } else if (isWindows()) {
    row = (
      <Dialog>
        <DialogTrigger data-action className={ACTION_ROW}>
          <RowIcon icon={Download04Icon} />
          <span>
            Jot for Windows <Detail>· opens over anything with Alt J</Detail>
          </span>
          <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
            .exe
            <EnterKey />
          </span>
        </DialogTrigger>
        <InstallDialogContent />
      </Dialog>
    )
  } else if (install) {
    row = (
      <button type="button" data-action onClick={install} className={ACTION_ROW}>
        <RowIcon icon={SmartPhone01Icon} />
        <span>
          Install Jot{" "}
          <Detail>{isAndroid() ? "· full screen, offline" : "· its own window, offline"}</Detail>
        </span>
        <span className="ml-auto">
          <EnterKey />
        </span>
      </button>
    )
  } else if (!isAndroid()) {
    // Other desktop browsers (the desktop app is Windows only) when no install prompt came.
    row = (
      <div className={INFO_ROW}>
        <RowIcon icon={SmartPhone01Icon} />
        <span>
          Install <Detail>· install icon in Chrome or Edge's address bar</Detail>
        </span>
      </div>
    )
  }
  if (!row) return null

  return (
    <section aria-labelledby="app-label" className="p-2">
      <SectionLabel id="app-label">Get the app</SectionLabel>
      {row}
    </section>
  )
}

function RowIcon({ icon }: { icon: IconSvgElement }) {
  return (
    <span className="grid size-7 shrink-0 place-items-center rounded-md border bg-background text-primary">
      <HugeiconsIcon icon={icon} className="size-4" />
    </span>
  )
}

function Detail({ children }: { children: React.ReactNode }) {
  return <span className="text-[13px] text-muted-foreground">{children}</span>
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
    <Kbd size="sm" className="invisible group-focus:visible phone:hidden">
      Enter
    </Kbd>
  )
}

// Up / Down (wrapping) and Home / End between the visible `data-action` rows, like a launcher.
function moveBetweenActions(event: KeyboardEvent, card: HTMLElement) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
  if (step === undefined && event.key !== "Home" && event.key !== "End") return
  // Focus elsewhere (the install dialog is open): leave its keys alone.
  const focused = document.activeElement
  if (focused && focused !== document.body && !card.contains(focused)) return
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
