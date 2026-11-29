import { Download04Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import * as React from "react"

import { Button } from "@/components/ui/button"
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Kbd } from "@/components/ui/kbd"

// Always the latest desktop release (README, "Desktop releases").
export const WINDOWS_INSTALLER_URL =
  "https://github.com/0xdeathstalker/jot/releases/latest/download/Jot-setup.exe"

// Opened by the login screen's "Jot for Windows" row, before the download starts: the installer is
// not code-signed, so Windows SmartScreen warns on first run. Explaining it first keeps people from
// giving up there (docs/plans/login-screen.md, "Install dialog").
export function InstallDialogContent() {
  const downloadRef = React.useRef<HTMLButtonElement>(null)

  return (
    <DialogContent initialFocus={downloadRef}>
      <DialogHeader>
        <DialogTitle>Install Jot on Windows</DialogTitle>
        <DialogDescription>
          Windows will ask once whether you trust Jot. Here's what to click.
        </DialogDescription>
      </DialogHeader>

      <ol className="grid gap-2 text-sm">
        <Step n={1}>
          Open <b className="font-semibold">Jot-setup.exe</b> from your downloads.
        </Step>
        <Step n={2}>
          Windows says it protected your PC. Choose <b className="font-semibold">More info</b>.
        </Step>
        <Step n={3}>
          Choose <b className="font-semibold">Run anyway</b>. Jot installs and opens; press{" "}
          <Kbd>Alt</Kbd> <Kbd>J</Kbd> anytime.
        </Step>
      </ol>

      {/* A rough sketch of the warning in Jot's colours: what to look for, not a copy of it. */}
      <div aria-hidden="true" className="rounded-md border bg-background p-3 text-xs leading-snug">
        <p className="mb-1 text-sm font-semibold">Windows protected your PC</p>
        <p className="text-muted-foreground">
          Microsoft Defender SmartScreen prevented an unrecognised app from starting…
        </p>
        <span className="mt-1.5 inline-block rounded-sm text-primary underline outline-2 outline-offset-2 outline-primary/60 outline-dashed">
          More info
        </span>
        <div className="mt-2 flex justify-end gap-1.5">
          <span className="rounded-sm border bg-card px-2 py-0.5 outline-2 outline-offset-2 outline-primary/60 outline-dashed">
            Run anyway
          </span>
          <span className="rounded-sm border bg-card px-2 py-0.5 text-muted-foreground">
            Don't run
          </span>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Why: Jot isn't signed with a paid certificate, so Windows doesn't know it yet. Jot is free
        and its code is on GitHub.
      </p>

      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <DialogClose
          ref={downloadRef}
          // The file comes as an attachment, so the page stays where it is.
          onClick={() => window.location.assign(WINDOWS_INSTALLER_URL)}
          render={<Button />}
        >
          <HugeiconsIcon icon={Download04Icon} />
          Download
        </DialogClose>
      </DialogFooter>
    </DialogContent>
  )
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <span className="grid size-5 shrink-0 place-items-center rounded-full border text-[11px] font-semibold text-primary">
        {n}
      </span>
      <span>{children}</span>
    </li>
  )
}
