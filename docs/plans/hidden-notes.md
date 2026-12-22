# Plan: Hidden notes

Status (2026-12-22): **phases 1–3 done**, checked by the owner on the web, the installed phone app (PWA) and the desktop app. Phase 4 (docs) left.

Wanted: hide a note from the note list, and find it again under "Hidden notes". This declutters the list; it is not privacy (no PIN, no encryption, content stays readable on the device).

## Decisions (owner, 2026-12-22)

- Delete All Notes skips hidden notes.
- The switcher and its search never show hidden notes.
- Restoring a deleted note also unhides it: Restore says "put it back in your list".
- Notes shared with me can be hidden too. Hiding changes only my list, never anyone's access.

## How it works

- New optional field `hidden` on the note's entry in the index Y.Doc. It syncs across devices and works offline. No migration, Worker, D1 or package change.
- `useNotes` keeps returning hidden notes. **Trap:** filtering them there would leave an open hidden note without its title, role and actions. `app.tsx` derives `visibleNotes` instead.
- Hiding the open note closes it and opens the last opened visible note, or the welcome view. Another device with it open keeps it open.
- A hidden note still opens from the hidden list, its URL and Back / Forward. Opening does not unhide it.
- Hiding keeps `pinned`, so an unhidden note returns to its old section.

## Tasks

### Phase 1: data (`sync/index-doc.ts`)

- [x] **1.1** Add `hidden?: boolean` to the note types and `readNote`; add `toggleHidden(doc, id)`, like `togglePin` (existing entries only).
- [x] **1.2** Clear `hidden` in `undelete`, and in `addSharedNote` when it brings back an entry that was deleted or had lost access.

Done as (2026-12-22): as planned. Checked with a throwaway script on a real Y.Doc: hide and unhide keep the pin, a missing id creates nothing, the flag reaches a second doc, restore unhides, and reopening a share link unhides only a note that was deleted or had lost access. Nothing uses it yet (phase 2), so the two-tab check waits for the UI.

### Phase 2: hide and unhide (`app.tsx`, `note-switcher.tsx`)

- [x] **2.1** Use `visibleNotes` for the switcher, the start-up note (`lastId`) and `deletableIds`. Keep all notes for `currentNote`, `sharedKey`, `waitingForList` and the delete handlers.
- [x] **2.2** `handleToggleHidden`: toggle, close the note if it was open and is now hidden, toast "Note hidden" / "Note unhidden".
- [x] **2.3** Action Panel: "Hide Note" / "Unhide Note" for the open note (not for drafts), no shortcut. Switcher: Hide button on the highlighted row, between Pin and Delete.

Done as (2026-12-22): as planned. Checked in headless Chrome against a production build and a local Worker with a throwaway database, as two devices, one cut off from the server: a note hidden offline leaves the other device's list only after reconnecting; the other device keeps an open note open; search, start-up, Delete All, unhide and a hidden view-only note behave as decided above.

### Phase 3: hidden list (new `features/notes/hidden-notes-dialog.tsx`)

- [x] **3.1** Action Panel row "Show Hidden Notes" opens a dialog styled like Recently Deleted, last opened first, with an empty state.
- [x] **3.2** Clicking a note opens it with the caret in it. Its Unhide button puts it back in the list and keeps the dialog open. Deleting is done from the opened note.

Done as (2026-12-22): as planned. Unhide in the dialog shows no toast: the row leaving is the feedback, and the toast covered the next rows. Checked in headless Chrome, same setup as phase 2, also with the desktop app's styles at its smallest window (380×320): order, opening with the caret in the note, unhide by keyboard, restore, the empty state.

### Phase 4: docs

- [ ] **4.1** `docs/project-context.md`: the `hidden` field, §10 checkbox, §11 trap (do not filter in `useNotes`), §12 decision. Tick this plan.

## Verification

- `pnpm check` passes.
- Two tabs, one offline: hide a note offline, reconnect, and it leaves the other tab's switcher. Repeat for unhide.
- Hide the open note: the next visible note opens. Hide every note: the welcome view shows, and a reload does not open a hidden note.
- Open a hidden note and reload: title, Pin, Share and Delete still work. A hidden view-only note stays read-only.
- Delete All with a hidden note open: it stays open and is not deleted.
- Delete a hidden note, then restore it: it is back in the switcher.
- Phone and small desktop window: three row buttons fit beside a long title, and the dialog scrolls.

## Accepted limits

- An app version from before this change ignores `hidden` and shows the note until it updates.
- If the server ever loses a list entry, `restoreNote` adds the note back unhidden.
