# Plan: Show "Syncing…" when catching up after time away

Status (2026-12-05): **implemented**, browser checks pending. Owner approved the recommended
options (2026-12-05) and added a status dot: green online, grey offline (pulses while syncing).

## How sync works today (read before deciding)

- **Two kinds of room, both live WebSockets** (`app/src/sync/provider.ts`):
  - **Note list** (`index-room`, one per user): opened when the app starts, stays connected the
    whole session. Titles, previews, pin/delete marks of _every_ note arrive here.
  - **Note content** (`note-room`, one per note): only the **open** note is connected
    (`useNoteSession` in `editor/editor.tsx`). Switching notes closes the old socket and opens
    the new one. Notes never opened on this device are fetched when first opened.
- So it is **per note when opened**, plus **the whole list all the time**. Not "everything at once"
  (only sign-out's `syncAllLocalData` touches every note).
- **While connected, nothing to catch up:** other devices' edits stream in within a second.
- **Catching up happens after the socket was down:** phone PWA backgrounded (iOS kills sockets),
  laptop slept, offline, desktop window hidden for a long time (to verify: whether WebView2 keeps
  the socket while the Tauri window is hidden). `provider.ts` reconnects on `visibilitychange`,
  `online`, `pageshow`; y-websocket then exchanges state and fires `sync(true)`.
- Local-first: the local copy shows at once; the catch-up merges into it. Nothing waits on it.

## What to build

A status that says the app is catching up with other devices, shown only when it can matter:

1. **When:** a room's socket (list or open note) comes back after being down **≥ 30 s**, or the
   page comes back visible after being hidden ≥ 30 s. Short blips stay silent.
2. **What:** "Syncing…" until both the list and the open note report `sync(true)`, then gone.
   No flash: show only if catching up takes > 400 ms; once shown, keep it ≥ 600 ms.
   Offline: no "Syncing…" (it would never end); optional "Offline" instead (decision C).
3. **Never blocks typing**, never on local saves (context §4: no spinner while saving). This is
   about _receiving_, which is allowed to be visible.
4. **Code:** one hook `useSyncStatus()` in `provider.ts` (rule 3: sync hooks live there),
   listening to each provider's `status` / `sync` events. The UI reads `"idle" | "syncing"`.

## Decisions (owner, 2026-12-05: all recommended, plus the dot)

| #   | Topic        | Options                                                                                                                                                                                                                                                                                              | Recommended            |
| --- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| A   | Where        | **A1** In place of the note title (desktop app, phone, installed PWA) + toast in a wide browser tab, whose top bar holds the toolbar instead of a title. **A2** Toast everywhere (existing `NoticeToast`, but it must stay up until done, not 4 s). **A3** Title slot only, nothing in a browser tab | **A1**                 |
| B   | Threshold    | 30 s away / disconnected, or always on any reconnect                                                                                                                                                                                                                                                 | 30 s                   |
| C   | Offline      | Show nothing / show "Offline" in the same place                                                                                                                                                                                                                                                      | Nothing (out of scope) |
| D   | Done message | Just disappear / brief "Up to date"                                                                                                                                                                                                                                                                  | Just disappear         |

## Tasks (after approval)

- [x] 1 `useSyncStatus` in `provider.ts`: track down-time per provider, syncing until all synced.
- [x] 2 Title slot: `top-bar.tsx` shows "Syncing…" (muted, same place) instead of the title.
- [x] 3 Browser tab (A1): the toast variant that stays until done.
- [x] 6 Status dot (owner addition): before the title (desktop, phone), after the buttons in a
      browser tab. Online = the note list's socket is open. A start counts as time away too.
      Hidden when no note is open (welcome view): alone in the empty title slot it looked stray
      (owner, 2026-12-16; `app.tsx` passes `online: null`). "Syncing…" too: on a device with no
      notes yet the welcome view says it instead (docs/plans/welcome-sync-status.md).
- [ ] 4 Verify WebView2 hidden window: socket kept or dropped (decides if the desktop ever shows it).
- [x] 5 Docs: `project-context.md` §12 row.

## Check

- [x] Two tabs, one offline ≥ 30 s: edit in the online tab; bring the other online: "Syncing…"
      shows, then the edit appears and the status goes. 2026-12-05: two isolated headless Edge
      contexts over CDP against `pnpm dev`, temporary local user (removed afterwards). "Offline" =
      B's `/parties/` sockets closed and blocked by a page hook (DevTools offline mode does not close
      an open WebSocket); B's messages lagged 1 s on return, since local dev answers in ms. Browser
      tab (1200 px): toast 0.3 s after reconnecting, edit arrived, toast gone 0.8 s after showing.
      Phone width (390 px): same, in the title slot. Dot Offline/Online followed the sockets.
- [ ] Phone PWA backgrounded ≥ 30 s while editing on desktop: status on return.
- [x] Short blip (5 s offline) and a live edit while both online: no status (both widths).
- [x] `pnpm check`.

Fixed (2026-12-05): the dot was grey for ~0.7 s on every start until the first connection
opened. Now it is invisible (keeps its space) until a socket opens, or grey 2 s after the first
room started without one. Re-run: start goes hidden -> Online, no grey; other results unchanged.
