import { invoke } from "@tauri-apps/api/core"
import * as React from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Kbd } from "@/components/ui/kbd"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

// The shell stores hotkeys as "control+alt+KeyJ" (tauri/src/lib.rs, get_hotkey / set_hotkey).
const MODS = ["control", "alt", "shift", "super"]
const NAMES: Record<string, string> = { control: "Ctrl", alt: "Alt", shift: "Shift", super: "Win" }

// "shift+control+alt+KeyJ" -> ["Ctrl", "Alt", "Shift", "J"]. Also a partial one while recording
// ("control+alt" -> ["Ctrl", "Alt"]).
function hotkeyLabels(hotkey: string): string[] {
  const parts = hotkey.split("+").filter(Boolean)
  const key = parts.find((p) => !MODS.includes(p))
  const mods = MODS.filter((m) => parts.includes(m)).map((m) => NAMES[m])
  return key ? [...mods, key.replace(/^(Key|Digit)/, "")] : mods
}

// A key event -> "control+alt+KeyJ", or just the held modifiers ("control+alt") when the key is one.
// Windows: on layouts with AltGr, Ctrl+Alt arrives as AltGraph with ctrlKey and altKey false
// (lib/platform.ts, matchesShortcut). Count it as both, or Ctrl+Alt+N reads as plain N.
function readKeys(event: React.KeyboardEvent, withKey: boolean): string {
  const altGr = event.getModifierState("AltGraph")
  const mods = [
    (event.ctrlKey || altGr) && "control",
    (event.altKey || altGr) && "alt",
    event.shiftKey && "shift",
  ]
  const key = withKey && !/^(Control|Alt|Shift|Meta)/.test(event.code) ? event.code : ""
  return [...mods.filter(Boolean), key].filter(Boolean).join("+")
}

// A full combo the shell can take: a non-modifier key with Ctrl or Alt (Shift+letter alone would
// steal typing everywhere).
function isComplete(keys: string): boolean {
  const parts = keys.split("+")
  return !MODS.includes(parts.at(-1)!) && (parts.includes("control") || parts.includes("alt"))
}

const ERRORS: Record<string, string> = {
  taken: "Another app already uses that shortcut. Try another.",
  invalid: "That key cannot be used. Try a letter, number or F-key.",
}

const keycap =
  "h-8 min-w-8 rounded-md border-transparent bg-foreground/10 px-2.5 text-sm text-foreground"

// Gear menu / Action Panel > Global hotkey (desktop only). The box shows the current hotkey; a
// click starts recording (like Raycast): the held keys show live, Enter saves, Esc cancels.
export default function HotkeyDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [hotkey, setHotkey] = React.useState<string | null>(null)
  const [recording, setRecording] = React.useState(false)
  // What the box shows while recording, and the last full combo pressed (what Save sends).
  const [draft, setDraft] = React.useState("")
  const [candidate, setCandidate] = React.useState<string | null>(null)
  const [message, setMessage] = React.useState<string | null>(null)
  const [saved, setSaved] = React.useState(false)

  // Mounted fresh on each open (app.tsx renders it only while open).
  React.useEffect(() => {
    void invoke<string>("get_hotkey").then(setHotkey)
  }, [])

  const start = () => {
    setRecording(true)
    setSaved(false)
    setDraft("")
    setCandidate(null)
    setMessage(null)
  }

  const stop = () => {
    setRecording(false)
    setMessage(null)
  }

  const save = () => {
    if (!candidate) {
      setMessage("Hold Ctrl or Alt, then press a key.")
      return
    }
    invoke<string>("set_hotkey", { hotkey: candidate }).then(
      (next) => {
        setHotkey(next)
        setRecording(false)
        setMessage(null)
        setSaved(true) // the box's border turns green
      },
      (error: unknown) => setMessage(ERRORS[String(error)] ?? "That did not work. Try again."),
    )
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (!recording || event.key === "Tab") return
    const plain = readKeys(event, false) === ""
    if (plain && event.key === "Escape") {
      // Cancel recording only; the dialog stays open (a second Esc closes it).
      event.preventDefault()
      event.stopPropagation()
      stop()
      return
    }
    event.preventDefault()
    if (plain && event.key === "Enter") return save()
    const keys = readKeys(event, true)
    setDraft(keys)
    if (isComplete(keys)) {
      setCandidate(keys)
      setMessage(null)
    } else if (!/^(Control|Alt|Shift|Meta)/.test(event.code)) {
      setMessage("Hold Ctrl or Alt, then press a key.")
    }
  }

  // Letting go of the keys: show the last full combo again, or whatever is still held.
  const handleKeyUp = (event: React.KeyboardEvent) => {
    if (recording) setDraft(candidate ?? readKeys(event, false))
  }

  const shown = recording ? draft : (hotkey ?? "")
  const labels = hotkeyLabels(shown)

  return (
    <Dialog
      open={open}
      onOpenChange={(next, details) => {
        // Esc while recording cancels the recording (above), never the dialog.
        if (!next && recording && details.reason === "escape-key") return
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Global hotkey</DialogTitle>
          <DialogDescription>Brings Jot up from any app.</DialogDescription>
        </DialogHeader>
        <div
          className={cn(
            "overflow-hidden rounded-xl border bg-muted transition-colors duration-300",
            saved && "border-emerald-500",
          )}
        >
          <Tooltip disabled={recording}>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  onClick={() => !recording && start()}
                  onKeyDown={handleKeyDown}
                  onKeyUp={handleKeyUp}
                  // Leaving the box (Tab, a click elsewhere) cancels. Save and Cancel keep focus here.
                  onBlur={() => recording && stop()}
                  aria-label={recording ? "Press the new hotkey" : "Record new hotkey"}
                  aria-describedby="hotkey-message"
                  // The green border says it saved: no focus ring on top of it.
                  className={cn(
                    "flex h-16 w-full items-center justify-center gap-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                    saved && "focus-visible:ring-0",
                  )}
                />
              }
            >
              {labels.length > 0 ? (
                labels.map((label) => (
                  <Kbd key={label} className={keycap}>
                    {label}
                  </Kbd>
                ))
              ) : (
                <span className="text-sm text-muted-foreground">
                  {recording ? "Press a shortcut" : "…"}
                </span>
              )}
            </TooltipTrigger>
            <TooltipContent>Record new hotkey</TooltipContent>
          </Tooltip>
        </div>
        <output id="hotkey-message" className="block min-h-5 text-sm text-muted-foreground">
          {message ?? (recording ? "Recording…" : null)}
        </output>
        {recording ? (
          <DialogFooter
            className="grid grid-cols-2"
            // Keep focus in the box: a blur there would cancel before the click lands.
            onPointerDown={(event) => event.preventDefault()}
          >
            <Button variant="outline" onClick={stop}>
              Cancel <Kbd size="sm">Escape</Kbd>
            </Button>
            <Button onClick={save} disabled={!candidate}>
              Save{" "}
              <Kbd size="sm" className="border-current/40 bg-transparent text-current">
                Enter
              </Kbd>
            </Button>
          </DialogFooter>
        ) : (
          <DialogFooter showCloseButton />
        )}
      </DialogContent>
    </Dialog>
  )
}
