import type { AccessRequestInfo } from "@shared/api"
import * as React from "react"

import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"

// /access/<id>: the link in the owner's "someone asked for access" email
// (docs/plans/request-access.md). Only the owner can see or approve the request; the Worker checks.
const PATH = /^\/access\/([\w-]{20,100})\/?$/

export function readAccessRequestId(): string | null {
  return PATH.exec(window.location.pathname)?.[1] ?? null
}

type State =
  | { kind: "loading" }
  | { kind: "ready"; request: AccessRequestInfo }
  | { kind: "error"; message: string }

const MESSAGES: Record<number, string> = {
  403: "Only the owner can approve access requests.",
  404: "This access request does not exist.",
}

async function call(method: "GET" | "POST", path: string): Promise<State> {
  try {
    const response = await fetch(path, { method })
    if (!response.ok) {
      return {
        kind: "error",
        message: MESSAGES[response.status] ?? "Could not load the request. Try again later.",
      }
    }
    return { kind: "ready", request: (await response.json()) as AccessRequestInfo }
  } catch {
    return { kind: "error", message: "Connect to the internet to approve requests." }
  }
}

export function ApproveAccessPage({ id }: { id: string }) {
  const [state, setState] = React.useState<State>({ kind: "loading" })
  const [busy, setBusy] = React.useState(false)
  const path = `/api/access-requests/${encodeURIComponent(id)}`

  React.useEffect(() => {
    let cancelled = false
    void call("GET", path).then((next) => !cancelled && setState(next))
    return () => {
      cancelled = true
    }
  }, [path])

  const approve = async () => {
    setBusy(true)
    setState(await call("POST", `${path}/approve`))
    setBusy(false)
  }

  const home = () => window.location.replace("/")

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-4 text-center">
      <Logo className="size-10" />
      <h1 className="text-xl font-semibold">Access request</h1>
      {state.kind === "loading" && <p className="text-muted-foreground">Loading…</p>}
      {state.kind === "error" && (
        <>
          <p role="alert" className="text-sm text-destructive">
            {state.message}
          </p>
          <Button variant="outline" onClick={home}>
            Go to my notes
          </Button>
        </>
      )}
      {state.kind === "ready" && (
        <>
          <p>
            {state.request.name}{" "}
            <span className="text-muted-foreground">· {state.request.email}</span>
          </p>
          {state.request.status === "approved" ? (
            <>
              <p className="text-sm text-muted-foreground">
                Approved. They can sign in with Google now.
              </p>
              <Button variant="outline" onClick={home}>
                Go to my notes
              </Button>
            </>
          ) : (
            <div className="flex gap-2">
              <Button variant="outline" onClick={home}>
                Not now
              </Button>
              <Button disabled={busy} onClick={() => void approve()}>
                Approve
              </Button>
            </div>
          )}
        </>
      )}
    </main>
  )
}
