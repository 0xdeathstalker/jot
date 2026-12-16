import MiniSearch from "minisearch"
import * as React from "react"

import type { Note } from "@/sync/index-doc"

// Local search over title + preview. The list is small, so the index is rebuilt whenever it
// changes instead of being updated incrementally, but only while searching: the editor rewrites
// the list every 500 ms while typing.
// Search decides only what matches: the results keep the list's order (pinned, then last opened),
// so the switcher's sections stay as they are (docs/plans/switcher-recently-opened.md).
export function useNoteSearch(notes: Note[], query: string): Note[] {
  const q = query.trim()
  const searching = q !== ""
  const index = React.useMemo(() => {
    if (!searching) return null
    const search = new MiniSearch<Note>({ fields: ["title", "preview"] })
    search.addAll(notes)
    return search
  }, [notes, searching])

  return React.useMemo(() => {
    if (!index) return notes
    const hits = new Set(index.search(q, { prefix: true, fuzzy: 0.2 }).map((hit) => hit.id))
    return notes.filter((note) => hits.has(note.id))
  }, [index, notes, q])
}
