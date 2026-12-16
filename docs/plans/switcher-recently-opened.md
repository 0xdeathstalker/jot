# Plan: Search dialog ordered by last opened, with sections and row actions

Status: done in code (2026-12-16), checked headlessly (D1–D4, D7–D9). Waiting for the owner's phone and desktop check (D5 shared deletes, D6, D10).

Problem: the search dialog (Ctrl/⌘+P, `note-switcher.tsx`) orders notes by last **edit**. Opening a
note does not move it, so the current note can sit below a note edited earlier, and the highlight
(first row) is not the current note (owner's phone screenshot, 2026-12-16). Wanted, like Raycast
Notes (owner's reference screenshots):

- Notes ordered by last **opened**, synced across devices.
- Two sections, **Pinned** then **Notes**, each by last opened; also while searching.
- Rows: "• Current" for the open note, "Opened X ago" for the rest (no more "Edited X ago").
- The highlight starts on the current note, scrolled into view.
- Pin / Unpin and Delete buttons on the row. No Share button.

## Decisions (owner, 2026-12-16)

| Topic       | Choice                                                                               |
| ----------- | ------------------------------------------------------------------------------------ |
| Last opened | Stored in the note list (index Y.Doc), so it syncs across devices                    |
| Pinned      | Always on top, in their own section, also above the current note                     |
| Row text    | "Current" / "Opened X ago" + characters. "Edited" stays only in Recently Deleted     |
| Search      | Keeps the two sections: matching notes only, each section still by last opened       |
| Row actions | Pin / Unpin and Delete on the row. Replaces "no per-row actions" (owner, 2026-11-28) |
| Share       | Not on the row (Action Panel only)                                                   |
| Buttons     | Only on the highlighted row, every platform (mockup A)                               |
| Highlight   | Exactly one, shared by keyboard and mouse: never two rows lit or two sets of buttons |

## How it works

1. **Last opened.** New field `openedAt` on each note's entry (`NoteMeta`). `markOpened(doc, id)`
   writes it, only for a note already in the list (never creates an entry: the blank-notes.md trap).
   `app.tsx` calls it whenever the open note changes: picked here, start-up, link, back/forward. A
   draft gets it when its first edit adds it to the list (`createNote`). One small list write per
   switch.
2. **Order.** `readNotes`: pinned first, then `openedAt` newest first. Notes not opened since this
   change fall back to `updatedAt` (their "Opened" time reads as their last edit until opened once).
   Start-up with no note in the URL opens the note last opened, pinned or not (where you left off).
3. **Sections.** Headings "Pinned" and "Notes" (muted, small), a divider between them; a section
   with no rows is left out (no heading). Searching filters the rows and keeps the sections and
   their order (MiniSearch only decides what matches).
4. **Highlight.** On open (empty search) it starts on the current note and scrolls it into view
   with its section heading (scroll margin). Typing moves it to the first match. Arrows move it
   across sections; headings are skipped. With no note open: the first row.
5. **Row actions.** Pin / Unpin (`PinIcon` / `PinOffIcon`) and Delete (`Delete02Icon`), the
   Action Panel's icons, at the right of the row; the details line truncates before them.
   - Pin: `togglePin`. The row moves between sections; the highlight follows it.
   - Delete: the existing `handleDelete` (own note: soft delete + "Note deleted" toast; shared or
     shared-with-me: its confirm dialog, the switcher closes first). Deleting the open note opens
     the next one, as today. The dialog stays open otherwise.
   - Buttons do not open the note (the row click does). Each has an aria-label and a tooltip on
     desktop. Read-only notes (viewer) can still be pinned and left.
   - Only on the highlighted row, on every platform (owner: mockup A). On a phone that is the
     current note when the dialog opens; deleting another note means opening it first, or the
     Action Panel.
6. **One highlight, always.** Keyboard and mouse move the same single highlight; there is never a
   second highlighted row or a second row with buttons:
   - One state, `active` (an index). The row background and the buttons come only from it. No
     CSS `:hover` background on rows (that is what makes a second highlight).
   - The mouse sets `active` on `mousemove` only when the pointer really moved (compare its
     position with the last one). Arrow keys scroll rows under a still pointer, and browsers send
     `mouseover` / `mouseenter` (sometimes a synthetic `mousemove`) for that: those must not take
     the highlight from the keyboard. So no `mouseenter` / `mouseover` handlers.
   - Leaving the list with the mouse keeps the highlight where it is (no row without it, no jump).
   - The list changing under it (pin moves a row, delete removes one, typing filters) re-finds
     `active` by note id, not by index: Pin keeps the same note highlighted in its new section;
     Delete moves it to the next row (or the previous one at the end); typing goes to the first
     match.
   - The buttons are not focusable (`tabIndex={-1}`, `mousedown` default prevented): focus stays in
     the search input, so no focus ring appears on a second row. Keyboard users reach pin and
     delete through the Action Panel, as today. Hover and pressed colours only on the button itself.
   - Touch: a tap is a click on that row (opens it); a tap on a button of the highlighted row acts
     without opening.

## Steps (after approval)

Branch `feat/switcher-recently-opened` (from `main`). No new packages.

### A. Last opened (data)

- [x] **A1.** `app/src/sync/index-doc.ts`: `openedAt?: number` in `NoteMeta`, read in `readNote`.
- [x] **A2.** `markOpened(doc, id)`: sets `openedAt` to now, only if the entry exists and is not
      deleted. `createNote` sets `openedAt` too (a draft's first edit).
- [x] **A3.** `readNotes` order: pinned first, then `openedAt ?? updatedAt`, newest first.

### B. App (`app/src/app.tsx`)

- [x] **B1.** Effect on `noteId` (and the list having it): `markOpened(doc, noteId)`. Skips drafts
      (not listed yet) and a list still loading (the entry is missing, so nothing is written).
- [x] **B2.** Pass `onTogglePin` (`togglePin`) and `onDelete` (`handleDelete`, closing the
      switcher first when it asks for confirmation) to `NoteSwitcher`.

### C. Search dialog (`note-switcher.tsx`, `use-note-search.ts`)

- [x] **C1.** `useNoteSearch` filters instead of ranking: matches keep the list's order.
- [x] **C2.** Sections "Pinned" / "Notes" with a divider; empty sections left out. Same while
      searching. Arrow keys move across sections, skipping headings.
- [x] **C3.** Row text: "• Current" for the open note, "Opened X ago" (`openedAt ?? updatedAt`)
      for the rest, then characters.
- [x] **C4.** Start highlight on the current note (first row when none is open, or when typing);
      scroll it into view with its section heading (scroll margin).
- [x] **C5.** Row buttons Pin / Unpin and Delete (aria-labels, tooltips on desktop), on the
      highlighted row only, every platform. A button click does not open the note.
- [x] **C6.** One highlight (How it works, 6): `active` is the only source of the row background
      and the buttons; no row `:hover` style; mouse takes it on a real `mousemove` only (position
      changed), no `mouseenter` / `mouseover`; kept when the mouse leaves; re-found by note id when
      the list changes; buttons not focusable, focus stays in the input.

### D. Check

- [x] **D1.** Open note X, then Y, then the dialog: Y "Current" on top of Notes, X "Opened just
      now" under it.
- [x] **D2.** Pinned notes on top in every case; a current pinned note highlighted in Pinned.
- [x] **D3.** Several pinned notes, current not pinned (phone, 224px list): scrolled to the current
      note with the "Notes" heading visible.
- [x] **D4.** Search "jo": sections kept, first match highlighted.
- [ ] **D5.** Row Pin / Unpin: moves section, stays highlighted. Delete own, shared, shared-with-me.
- [ ] **D6.** Two devices (or two tabs): the order follows a switch on the other.
- [x] **D7.** Start-up with no note in the URL: opens the last opened note.
- [x] **D8.** One highlight: arrow down a few rows with the mouse resting over the list (the list
      scrolls under it): the highlight stays with the keys. Then move the mouse: the highlight
      jumps to the row under it, still only one row lit and one set of buttons. Mouse out of the
      list: highlight stays. Arrow keys again: moves from where it is.
- [x] **D9.** Pin from the row with the mouse, then arrow keys: one highlight, on the moved note.
      Delete from the row: the next row takes the highlight.
- [ ] **D10.** Phone home-screen app and desktop app: all of the above that applies (no keys on a
      phone).

**D1–D4, D7–D9 checked** (2026-12-16) in headless Chromium against `pnpm dev` (playwright-core in a
throwaway folder, not a project package): cached test user, `/api/*` and `/parties/*` blocked
(offline, local only), five notes made through the UI, web width then phone width (393 px). All
pass, no page errors. Two bugs found and fixed: on open, the current note was not scrolled into
view (the scroll ran before the dialog's list mounted; now a ref on the highlighted row), and
start-up opened the newest **pinned** note; it now opens the note last opened, pinned or not
(owner's "where you left off"). D5: pin / unpin and own-note delete checked; shared and
shared-with-me delete need the real server. **Not checked:** D5 shared deletes, D6 (two devices
through the server), D10 (iPhone home-screen app, desktop app).

### E. Close

- [x] **E1.** `pnpm check`. `docs/project-context.md` §7 (`openedAt`) and §12 (decision). This
      plan's status. `mockup/` is git-ignored (never committed): delete it locally once done.
