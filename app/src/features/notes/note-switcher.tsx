import { Delete02Icon, PinIcon, PinOffIcon, ViewOffIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { cn } from "cn"
import * as React from "react"

import { ShortcutTooltip } from "@/components/shortcut-tooltip"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useNoteSearch } from "@/hooks/use-note-search"
import { focusInOtherDialog } from "@/lib/focus"
import { timeAgo } from "@/lib/time-ago"
import { lastOpened, type Note } from "@/sync/index-doc"

// Notes saved before `chars` existed: estimate from title + preview until their next edit.
function characters(note: Note) {
  const n = note.chars ?? note.title.length + note.preview.length
  return `${n} character${n === 1 ? "" : "s"}`
}

// A note's two lines: title (badge) and details (current or last opened, characters).
function NoteRowText({ note, current }: { note: Note; current: boolean }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span
        className={cn(
          "flex items-center gap-1.5 truncate text-sm font-medium",
          !note.title && "text-muted-foreground",
        )}
      >
        <span className="truncate">{note.title || "Untitled"}</span>
        {(note.shared || note.role || note.noAccess) && (
          <span className="shrink-0 rounded-full bg-muted px-1.5 text-[10px] font-normal text-muted-foreground">
            {note.noAccess ? "No access" : note.role === "viewer" ? "View only" : "Shared"}
          </span>
        )}
      </span>
      <span className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
        {current ? (
          <>
            <span className="size-1.5 shrink-0 rounded-full bg-primary" />
            Current
          </>
        ) : (
          `Opened ${timeAgo(lastOpened(note))}`
        )}
        {` • ${characters(note)}`}
      </span>
    </span>
  )
}

// Pin / Hide / Delete on the highlighted row. Never focusable, and a press keeps focus in the search
// input (`mousedown` default prevented): no second focus ring, no second highlighted row. Does not open
// the note (the row's click does).
function RowButton({
  label,
  icon,
  onClick,
}: {
  label: string
  icon: IconSvgElement
  onClick: () => void
}) {
  return (
    <ShortcutTooltip label={label}>
      <button
        type="button"
        tabIndex={-1}
        aria-label={label}
        onMouseDown={(event) => event.preventDefault()}
        onClick={(event) => {
          event.stopPropagation()
          onClick()
        }}
        className="grid size-7 place-items-center rounded-[7px] text-muted-foreground hover:bg-foreground/10 hover:text-foreground phone:size-8"
      >
        <HugeiconsIcon icon={icon} className="size-4 phone:size-[18px]" />
      </button>
    </ShortcutTooltip>
  )
}

// Ctrl/⌘+P: the note list (docs/plans/switcher-recently-opened.md). Pinned, then Notes, each by last
// opened; searching filters them and keeps the sections. Opens on the current note. Jump to a note
// by typing (app.tsx opens it); arrows move, Enter opens. The highlighted row has Pin, Hide and
// Delete; hidden notes are not listed (app.tsx leaves them out).
// A combobox: focus stays in the input, the list follows aria-activedescendant.
//
// One highlight, always: `active` is the only source of the row background and the buttons (rows
// have no :hover style). It holds the note's id, so a pin (the row moves section) keeps it on the
// same note; the index is the fallback when that note is gone (deleted, hidden: the next row takes
// it).
// The mouse takes it only when the pointer really moves: arrow keys scroll rows under a still
// pointer, and the hover events that causes must not steal it from the keyboard.
export function NoteSwitcher({
  notes,
  activeId,
  open,
  onOpenChange,
  onPick,
  onTogglePin,
  onHide,
  onDelete,
}: {
  notes: Note[]
  activeId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (id: string) => void
  // Row buttons. Delete may ask first (shared notes).
  onTogglePin: (id: string) => void
  onHide: (id: string) => void
  onDelete: (id: string) => void
}) {
  const [query, setQuery] = React.useState("")
  const [active, setActive] = React.useState<{ id: string | null; index: number }>({
    id: activeId,
    index: 0,
  })
  const results = useNoteSearch(notes, query)
  const listId = React.useId()
  const optionId = (i: number) => `${listId}-${i}`

  const found = results.findIndex((note) => note.id === active.id)
  const activeIndex =
    results.length === 0 ? -1 : found !== -1 ? found : Math.min(active.index, results.length - 1)
  const select = (i: number) => setActive({ id: results[i]?.id ?? null, index: i })

  // Start on each open with an empty search and the current note highlighted (the first row when
  // none is open), however it was closed: app.tsx closes it too, when Ctrl/⌘+K swaps it for the
  // Action Panel.
  const [wasOpen, setWasOpen] = React.useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    setQuery("")
    setActive({ id: activeId, index: 0 })
  }

  // Last pointer position over the list. Null on open: the first move only records it, so a
  // dialog opening under a resting mouse keeps the current note highlighted.
  const pointer = React.useRef<{ x: number; y: number } | null>(null)
  React.useEffect(() => {
    if (open) pointer.current = null
  }, [open])
  const handleMouseMove = (event: React.MouseEvent, i: number) => {
    const last = pointer.current
    if (last && last.x === event.clientX && last.y === event.clientY) return
    pointer.current = { x: event.clientX, y: event.clientY }
    if (last && i !== activeIndex) select(i)
  }

  // Focus on close. After a pick the new note's editor focuses itself once mounted (app.tsx): the
  // switcher must not move it (the editor it would find is about to be replaced). Same when another
  // dialog opened in its place and already has focus (Ctrl/⌘+K). Closed with Esc or a click
  // outside: back to the open note's editor.
  const skipFocus = React.useRef(false)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const finalFocus = () => {
    const skip = skipFocus.current
    skipFocus.current = false
    if (skip || focusInOtherDialog(inputRef.current)) return false
    return document.querySelector<HTMLElement>(".ProseMirror") ?? false
  }

  const pick = (note: Note | undefined) => {
    if (!note) return
    skipFocus.current = true
    onOpenChange(false)
    onPick(note.id)
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") select(Math.min(activeIndex + 1, results.length - 1))
    else if (event.key === "ArrowUp") select(Math.max(activeIndex - 1, 0))
    else if (event.key === "Enter") pick(results[activeIndex])
    else return
    event.preventDefault()
  }

  // `results` keep the list's order, pinned first: the sections are two slices of it, and an
  // option's index is its place in `results` (arrow keys cross sections, skipping headings).
  const pinnedCount = results.filter((note) => note.pinned).length
  const sections = (
    [
      ["Pinned", 0, results.slice(0, pinnedCount)],
      ["Notes", pinnedCount, results.slice(pinnedCount)],
    ] as const
  ).filter(([, , rows]) => rows.length > 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Blur, no darkening (owner, 2026-11-22; every dialog, components/ui). Desktop: every
          dialog is 340px wide so it fits the smallest window (380×320, tauri/src/lib.rs; set in
          components/ui/dialog.tsx). This one is 48px down with a 40px input + 212px list. The
          Action Panel uses the same sizes. */}
      <DialogContent
        showCloseButton={false}
        className="top-[15%] bottom-auto gap-0 p-0 desktop:top-14 desktop:gap-0 desktop:p-0"
        finalFocus={finalFocus}
      >
        <DialogTitle className="sr-only">Go to note</DialogTitle>
        {/* The dialog focuses this on open (first focusable element). */}
        <input
          ref={inputRef}
          role="combobox"
          aria-label="Search notes"
          aria-expanded
          aria-controls={listId}
          aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
          placeholder="Go to note…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActive({ id: null, index: 0 }) // the first match
          }}
          onKeyDown={handleKeyDown}
          className="h-12 w-full border-b bg-transparent px-4 text-sm outline-none desktop:h-10"
        />
        {/* ARIA combobox: a native <select> cannot filter as you type. Keys are handled on the
            input above, so the options need no key handlers of their own. */}
        <TooltipProvider>
          <div
            id={listId}
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
            role="listbox"
            aria-label="Notes"
            className="max-h-56 scroll-fade overflow-y-auto p-1 desktop:max-h-[212px]"
          >
            {results.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">No notes found</p>
            ) : (
              sections.map(([label, start, rows], s) => (
                <div
                  key={label}
                  // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                  role="group"
                  aria-label={label}
                  // Divider between the sections, edge to edge of the list.
                  className={cn(s > 0 && "-mx-1 mt-1 border-t px-1 pt-1")}
                >
                  <div aria-hidden className="px-3 pt-1.5 pb-1 text-xs text-muted-foreground">
                    {label}
                  </div>
                  {rows.map((note, r) => {
                    const i = start + r
                    const highlighted = i === activeIndex
                    return (
                      // oxlint-disable-next-line jsx-a11y/click-events-have-key-events
                      <div
                        key={note.id}
                        id={optionId(i)}
                        // Keep the highlighted row in view. A ref, not an effect: on open the list
                        // mounts after the switcher's own render (dialog portal), so an effect
                        // found no row and the current note stayed out of view below the pinned ones.
                        ref={
                          highlighted
                            ? (row) => row?.scrollIntoView({ block: "nearest" })
                            : undefined
                        }
                        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                        role="option"
                        aria-selected={highlighted}
                        aria-current={note.id === activeId ? "page" : undefined}
                        tabIndex={-1}
                        onMouseMove={(event) => handleMouseMove(event, i)}
                        onClick={() => pick(note)}
                        className={cn(
                          "flex min-w-0 cursor-default items-center gap-2 rounded-3xl py-2 pr-2 pl-3",
                          // Scrolled into view with its section's heading above it.
                          r === 0 && "scroll-mt-9",
                          highlighted && "bg-accent",
                        )}
                      >
                        <NoteRowText note={note} current={note.id === activeId} />
                        {highlighted && (
                          <span className="flex shrink-0 gap-0.5">
                            <RowButton
                              label={note.pinned ? "Unpin" : "Pin"}
                              icon={note.pinned ? PinOffIcon : PinIcon}
                              onClick={() => onTogglePin(note.id)}
                            />
                            <RowButton
                              label="Hide"
                              icon={ViewOffIcon}
                              onClick={() => onHide(note.id)}
                            />
                            <RowButton
                              label={note.noAccess ? "Remove" : note.role ? "Leave" : "Delete"}
                              icon={Delete02Icon}
                              onClick={() => onDelete(note.id)}
                            />
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              ))
            )}
          </div>
        </TooltipProvider>
      </DialogContent>
    </Dialog>
  )
}
