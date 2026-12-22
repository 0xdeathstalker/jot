// The per-user note list: one Y.Map "notes" in the index Y.Doc, one nested Y.Map per note.
// Nested maps (not plain objects) so concurrent edits to different fields both survive.
// Never remove a key: soft delete only, or an offline device resurrects the note.
import * as React from "react"
import { type Doc, Map as YMap } from "yjs"

import type { NoteText } from "@/features/notes/note-meta"

export type NoteMeta = {
  title: string // first line of the note
  preview: string // first ~200 chars after the title (search only, not shown)
  chars?: number // characters in the note, line breaks left out; absent until the note's next edit
  createdAt: number
  updatedAt: number
  // Last opened, on any device: orders the list (docs/plans/switcher-recently-opened.md). Absent on
  // notes not opened since it existed: they go by updatedAt until then.
  openedAt?: number
  pinned: boolean
  deleted: boolean
  deletedAt?: number // when it was soft-deleted (Recently Deleted); absent on notes deleted before it existed
  empty?: boolean // soft-deleted because it was left empty (blank-notes.md E4): hidden from Recently Deleted
  hidden?: boolean // kept out of the note list and its search (docs/plans/hidden-notes.md); not privacy
  // Sharing (Phase 6). UI hints only: the server decides access from D1.
  role?: SharedRole // set when someone else owns the note; absent means you own it
  shared?: boolean // you own it and have made a share link
  noAccess?: boolean // someone else owns it and has removed you (learned from the server)
}
export type SharedRole = "editor" | "viewer"
export type Note = NoteMeta & { id: string }

type NotesMap = YMap<YMap<unknown>>

const getNotes = (doc: Doc): NotesMap => doc.getMap("notes") as NotesMap

// `id`: a draft's id, so the note keeps the id it was opened with (docs/plans/blank-notes.md).
// Never overwrites an entry that already exists: that would drop its pin and sharing marks.
export function createNote(doc: Doc, id: string = crypto.randomUUID()): string {
  if (getNotes(doc).has(id)) return id
  const now = Date.now()
  const meta: NoteMeta = {
    title: "",
    preview: "",
    createdAt: now,
    updatedAt: now,
    openedAt: now, // a draft's first edit: it is the open note
    pinned: false,
    deleted: false,
  }
  const note = new YMap<unknown>(Object.entries(meta))
  getNotes(doc).set(id, note)
  return id
}

// A note someone else owns, added after opening their share link. The title is a placeholder until
// the note is opened and its first line is known. Brings back an entry left or deleted earlier.
export function addSharedNote(doc: Doc, id: string, role: SharedRole) {
  const existing = getNotes(doc).get(id)
  if (existing) {
    doc.transact(() => {
      // Coming back to the list, so show it there. A hidden note we still have stays hidden.
      if (existing.get("hidden") && (existing.get("deleted") || existing.get("noAccess")))
        existing.set("hidden", false)
      existing.set("deleted", false)
      existing.set("role", role)
      existing.set("noAccess", false)
    })
    return
  }
  const now = Date.now()
  const meta: NoteMeta = {
    title: "Shared note",
    preview: "",
    createdAt: now,
    updatedAt: now,
    pinned: false,
    deleted: false,
    role,
  }
  getNotes(doc).set(id, new YMap<unknown>(Object.entries(meta)))
}

// A note we own that is missing from the list (the server lost it, docs/plans/note-list-sync.md).
// `text`: read from the note itself, or null if it could not be read (filled in on the next edit).
// Never overwrites an existing entry.
export function restoreNote(doc: Doc, id: string, text: NoteText | null) {
  if (getNotes(doc).has(id)) return
  const now = Date.now()
  const meta: NoteMeta = {
    title: text?.title ?? "",
    preview: text?.preview ?? "",
    ...(text ? { chars: text.chars } : {}),
    createdAt: now,
    updatedAt: now,
    pinned: false,
    deleted: false,
  }
  getNotes(doc).set(id, new YMap<unknown>(Object.entries(meta)))
}

export const hasNote = (doc: Doc, id: string) => getNotes(doc).has(id)

// Every note the list has ever held, whatever its state (what sign-out deletes from this device).
export const allNoteIds = (doc: Doc): string[] => [...getNotes(doc).keys()]

// Every note in the list we may still open (deleted ones too: they are still ours).
export function listedNoteIds(doc: Doc): string[] {
  const ids: string[] = []
  getNotes(doc).forEach((note, id) => {
    if (!note.get("noAccess")) ids.push(id)
  })
  return ids
}

// Brings our list in line with what the server says we may open (`mine`: the notes shared with us,
// with our current role). Notes we own are never touched. A shared note missing from `mine` is
// marked noAccess; one that is back, or whose role changed, is corrected.
export function reconcileShared(doc: Doc, mine: { noteId: string; role: SharedRole }[]) {
  const roles = new Map(mine.map((entry) => [entry.noteId, entry.role]))
  doc.transact(() => {
    getNotes(doc).forEach((note, id) => {
      if (note.get("deleted") || !note.get("role")) return
      const role = roles.get(id)
      if (!role) {
        if (!note.get("noAccess")) note.set("noAccess", true)
        return
      }
      if (note.get("role") !== role) note.set("role", role)
      if (note.get("noAccess")) note.set("noAccess", false)
    })
  })
}

// The owner made a share link for this note.
export function markShared(doc: Doc, id: string) {
  const note = getNotes(doc).get(id)
  if (note && !note.get("shared")) note.set("shared", true)
}

// Ignores ids missing from the index (e.g. a note opened by URL): the list is the source of truth.
// Writes only what changed, so an unchanged edit costs no sync traffic.
export function updateMeta(doc: Doc, id: string, next: NoteText) {
  const note = getNotes(doc).get(id)
  if (!note) return
  if (
    note.get("title") === next.title &&
    note.get("preview") === next.preview &&
    note.get("chars") === next.chars
  )
    return
  doc.transact(() => {
    note.set("title", next.title)
    note.set("preview", next.preview)
    note.set("chars", next.chars)
    note.set("updatedAt", Date.now())
  })
}

// The note was opened (here or on another device: the list syncs). Only for an entry that exists
// and is not deleted: never creates one, which could replace the real entry while the list is still
// loading (blank-notes.md).
export function markOpened(doc: Doc, id: string) {
  const note = getNotes(doc).get(id)
  if (note && !note.get("deleted")) note.set("openedAt", Date.now())
}

export function togglePin(doc: Doc, id: string) {
  const note = getNotes(doc).get(id)
  if (note) note.set("pinned", !note.get("pinned"))
}

// Hide from the note list, or show again (docs/plans/hidden-notes.md). `pinned` is kept, so the note
// comes back to its section. Only our own list: never anyone's access to a shared note.
export function toggleHidden(doc: Doc, id: string) {
  const note = getNotes(doc).get(id)
  if (note) note.set("hidden", !note.get("hidden"))
}

// `empty`: the note was left empty (blank-notes.md E4), so Recently Deleted leaves it out.
export function softDelete(doc: Doc, id: string, { empty = false } = {}) {
  const note = getNotes(doc).get(id)
  if (!note) return
  doc.transact(() => {
    note.set("deleted", true)
    note.set("deletedAt", Date.now())
    if (empty) note.set("empty", true)
  })
}

// Action Panel > Delete All Notes: one transaction, so other devices get one update.
export function softDeleteAll(doc: Doc, ids: string[]) {
  doc.transact(() => {
    for (const id of ids) softDelete(doc, id)
  })
}

// Recently Deleted > Restore. The content was never removed (soft delete). Deleting a shared note
// took everyone's access away first, so it comes back unshared. Back in the list means not hidden.
export function undelete(doc: Doc, id: string) {
  const note = getNotes(doc).get(id)
  if (!note) return
  doc.transact(() => {
    note.set("deleted", false)
    if (note.get("shared")) note.set("shared", false)
    if (note.get("hidden")) note.set("hidden", false)
    if (note.get("empty")) note.delete("empty")
  })
}

function readNote(note: YMap<unknown>, id: string): Note {
  return {
    id,
    title: (note.get("title") as string) ?? "",
    preview: (note.get("preview") as string) ?? "",
    chars: note.get("chars") as number | undefined,
    createdAt: (note.get("createdAt") as number) ?? 0,
    updatedAt: (note.get("updatedAt") as number) ?? 0,
    openedAt: note.get("openedAt") as number | undefined,
    pinned: !!note.get("pinned"),
    deleted: !!note.get("deleted"),
    deletedAt: note.get("deletedAt") as number | undefined,
    hidden: !!note.get("hidden") || undefined,
    role: (note.get("role") as SharedRole | undefined) ?? undefined,
    shared: !!note.get("shared") || undefined,
    noAccess: !!note.get("noAccess") || undefined,
  }
}

// When a note was last opened, or its last edit if not opened since `openedAt` existed.
export const lastOpened = (note: Note) => note.openedAt ?? note.updatedAt

// Pinned first, then last opened. Soft-deleted notes are left out. Hidden ones are not: the open note
// is looked up here, and without its entry it would lose its title, role and actions.
function readNotes(notes: NotesMap): Note[] {
  const list: Note[] = []
  notes.forEach((note, id) => {
    if (!note.get("deleted")) list.push(readNote(note, id))
  })
  return list.sort((a, b) => Number(b.pinned) - Number(a.pinned) || lastOpened(b) - lastOpened(a))
}

// Recently Deleted: our own deleted notes, last deleted first (notes deleted before `deletedAt`
// existed go by their last edit). Shared notes we left are not ours to bring back, and their local
// copy is gone. Notes removed for being left empty are not listed either.
function readDeletedNotes(notes: NotesMap): Note[] {
  const list: Note[] = []
  notes.forEach((note, id) => {
    if (note.get("deleted") && !note.get("role") && !note.get("noAccess") && !note.get("empty"))
      list.push(readNote(note, id))
  })
  const when = (note: Note) => note.deletedAt ?? note.updatedAt
  return list.sort((a, b) => when(b) - when(a))
}

// React.useSyncExternalStore needs a stable snapshot: rebuild the array only when the Y.Map changes,
// never inside getSnapshot (a new array per call re-renders forever).
function createStore(doc: Doc, read: (notes: NotesMap) => Note[]) {
  const notes = getNotes(doc)
  let snapshot = read(notes)
  return {
    subscribe(onChange: () => void) {
      snapshot = read(notes) // catch changes that landed before subscribing
      const handler = () => {
        snapshot = read(notes)
        onChange()
      }
      notes.observeDeep(handler)
      return () => notes.unobserveDeep(handler)
    },
    getSnapshot: () => snapshot,
  }
}

export function useNotes(doc: Doc): Note[] {
  const store = React.useMemo(() => createStore(doc, readNotes), [doc])
  return React.useSyncExternalStore(store.subscribe, store.getSnapshot)
}

// Is the open note deleted (docs/plans/deleted-note-elsewhere.md)? Read from its own entry, since
// useNotes leaves deleted notes out. A missing entry is "no": a draft, a note opened by link, or a
// list not synced yet is not deleted. "empty": removed for being left empty (E4), not by a person.
// The snapshot is a string, so reading it fresh each time is stable (no cached store needed).
export type NoteDeleted = "no" | "deleted" | "empty"
export function noteDeleted(doc: Doc, id: string | null): NoteDeleted {
  const note = id ? getNotes(doc).get(id) : undefined
  if (!note?.get("deleted")) return "no"
  return note.get("empty") ? "empty" : "deleted"
}
export function useNoteDeleted(doc: Doc, id: string | null): NoteDeleted {
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      const notes = getNotes(doc)
      notes.observeDeep(onChange)
      return () => notes.unobserveDeep(onChange)
    },
    [doc],
  )
  return React.useSyncExternalStore(subscribe, () => noteDeleted(doc, id))
}

export function useDeletedNotes(doc: Doc): Note[] {
  const store = React.useMemo(() => createStore(doc, readDeletedNotes), [doc])
  return React.useSyncExternalStore(store.subscribe, store.getSnapshot)
}
