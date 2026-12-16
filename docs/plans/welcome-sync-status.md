# Plan: Welcome view says when notes are still on their way

Status: done in code (2026-12-16), waiting for the owner's check on a new device. Mockup deleted (2026-12-16); the design is recorded here.

Problem: a returning user signing in on a new device (e.g. desktop user, first time on the phone
PWA) sees the welcome view, which reads as "you have no notes", then 0.5–2 s later jumps to their
newest note. The welcome view shows as soon as this device's list is loaded (`loaded`, local
IndexedDB, empty on a new device), before the server's list has arrived (`synced`).

Owner (2026-12-16): no blank screen in any case. Keep the welcome view as the default and add a
status for the note-list sync.

## Behaviour

One muted line in the welcome view, under the tagline. Only while this device's list is **empty**
and has **not synced** with the server yet; never on an ordinary start (the list is already here).

| State                                      | Line                                                                                 |
| ------------------------------------------ | ------------------------------------------------------------------------------------ |
| Empty, not synced, online or not known yet | "Looking for your notes…", pulsing (`animate-pulse`)                                 |
| Empty, not synced, offline                 | "Offline. Your notes will appear when" / "you're back online." (two lines, no pulse) |
| Synced, notes found                        | no line: the newest note opens (as today)                                            |
| Synced, really no notes (new user)         | no line: the welcome view as today                                                   |

Owner (2026-12-16): only this line is added; nothing else in the welcome view changes (no dot, no
reserved space, no other spacing, icon or alignment change).

- Same type as the tagline (15px on phone, muted), right under it in the same block.
- Shown only after 400 ms (same as "Syncing…", `SHOW_AFTER_MS`), so a fast sync shows nothing.
- New note, Search and the Action Panel bar stay usable the whole time.
- Not reserved: when the line goes, the centred view moves up by one line. Accepted, so the plain
  welcome view stays exactly as today.
- The top bar's "Syncing…" is not shown on the welcome view (no note open), so the status is not
  said twice. The dot is already hidden there (sync-status.md, item 6).

## Change (after approval)

- `app/src/features/notes/welcome.tsx`: optional `status?: "looking" | "offline"` prop, the line.
- `app/src/app.tsx`: `status` from `notes.length === 0`, `synced` (useIndexSession) and `online`
  (useSyncStatus); 400 ms delay. Top bar `syncing: noteId ? syncing : false`.
- `docs/plans/sync-status.md`: note the welcome-view case.

No new packages.

## Check

- New device, account with notes (`pnpm dev`, fresh browser profile): welcome view with "Looking
  for your notes…", then the newest note opens. Throttled network (Slow 3G) to see the line.
- New account, no notes: line for under ~1 s (or not at all), then the plain welcome view.
- New device, offline (DevTools offline after sign-in): the offline line; back online: notes appear.
- Ordinary start on a device with notes: no line, ever.
- Phone (iPhone home-screen app) and desktop app: same.
