import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { timeAgo } from "@/lib/time-ago"
import { lastOpened, type Note } from "@/sync/index-doc"

// Action Panel > Show Hidden Notes (docs/plans/hidden-notes.md). Opening a note does not unhide it.
// Unhide keeps the dialog open, to do several.
export function HiddenNotesDialog({
  notes,
  onOpenChange,
  onPick,
  onUnhide,
}: {
  notes: Note[] // the hidden ones
  onOpenChange: (open: boolean) => void
  onPick: (id: string) => void
  onUnhide: (id: string) => void
}) {
  // Last opened first: pins only order the main list.
  const sorted = notes.toSorted((a, b) => lastOpened(b) - lastOpened(a))
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Hidden notes</DialogTitle>
          <DialogDescription>Unhide a note to put it back in your list.</DialogDescription>
        </DialogHeader>
        {sorted.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">No hidden notes</p>
        ) : (
          <ul className="-mx-2 flex max-h-56 scroll-fade flex-col gap-0.5 overflow-y-auto desktop:max-h-48">
            {sorted.map((note) => (
              <li key={note.id} className="flex items-center gap-2 pr-2">
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false)
                    onPick(note.id)
                  }}
                  className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-3xl px-2 py-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                >
                  <span
                    className={
                      note.title
                        ? "w-full truncate font-medium"
                        : "w-full truncate text-muted-foreground"
                    }
                  >
                    {note.title || "Untitled"}
                  </span>
                  <span className="w-full truncate text-xs text-muted-foreground">
                    Opened {timeAgo(lastOpened(note))}
                  </span>
                </button>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`Unhide ${note.title || "Untitled"}`}
                  onClick={() => onUnhide(note.id)}
                >
                  Unhide
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
