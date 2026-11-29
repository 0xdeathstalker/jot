import * as React from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { readPastedShareLink } from "@/features/sharing/invite-link"

// Action Panel > Open Shared Link… (docs/plans/open-share-link.md): for the desktop app and the
// installed phone app, which have no address bar. A valid link hands its token to `onOpen`, which
// runs the usual share flow. Mount it only while open, so each open starts empty.
export function OpenLinkDialog({
  onOpenChange,
  onOpen,
}: {
  onOpenChange: (open: boolean) => void
  onOpen: (token: string) => void
}) {
  const [text, setText] = React.useState("")
  const [invalid, setInvalid] = React.useState(false)

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const token = readPastedShareLink(text)
    if (!token) return setInvalid(true)
    onOpen(token)
    onOpenChange(false)
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Open a shared note</DialogTitle>
          <DialogDescription>Paste the link someone shared with you.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Input
              aria-label="Share link"
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? "open-link-message" : undefined}
              placeholder="https://jot.deathstalker.dev/share/…"
              autoComplete="off"
              spellCheck={false}
              value={text}
              onChange={(event) => {
                setText(event.target.value)
                setInvalid(false)
              }}
            />
            <Button type="submit" className="h-9" disabled={!text.trim()}>
              Open
            </Button>
          </div>
          {invalid && (
            <p id="open-link-message" role="alert" className="text-sm text-destructive">
              Paste the link to a shared note.
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  )
}
