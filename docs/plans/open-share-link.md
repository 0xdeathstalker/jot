# Plan: Open a share link from inside the app

Status: done, all checks passed on desktop, web, iPhone and Android (owner, 2026-11-29)

## Problem

A share link (`/share/<token>`) only works when the page is loaded at that address
(`readInviteLink` in `features/sharing/invite-link.ts`, read once in `App`). The desktop app is a
window on the live site with no address bar, and the shell has no deep links, so a desktop-only
user cannot open a note shared with them. Today's workaround: open the link once in a browser
signed in to the same account; the note then reaches the desktop list through the synced index.

The installed phone app (PWA) has the same gap. On iOS, tapping a link opens Safari, never the
Home Screen app, and the two keep separate sign-ins and storage: the link works only after signing
in again in Safari. On Android, Chrome sometimes offers to open the link in the installed app, but
not reliably (it depends on the app that shows the link).

## Decision

An Action Panel row, **Open Shared Link…**, with a small dialog: paste the link, press Open. The app
then runs the existing share flow (`ShareLinkPage`: accept, add to the list, open the note) in place,
with no reload and no shell change.

Not chosen (2026-11-29, owner picked this one):

- `jot://` deep links (Tauri deep-link plugin): new plugin and shell code, and share links are
  `https://` so a click still opens the browser.
- Reading the clipboard when the window comes up: intrusive.

No Worker change: `/api/share/accept` already takes the token from the body.

## Phase 1: Read a pasted link

Goal: one parser for the address bar and for pasted text.

- [x] **1.1** `features/sharing/invite-link.ts`: move the regex into `parseInviteLink(path)`;
      `readInviteLink()` calls it with `window.location.pathname` (behaviour unchanged).
- [x] **1.2** `readPastedShareLink(text)`. Pasted text → path: `new URL(text.trim()).pathname`, so a full link from any Jot host
      works (`jot.deathstalker.dev`, `localhost:5173`, the tunnel). Text that is not a URL → null.
- [x] **1.3** Only `kind: "share"` counts. A join link or anything else is rejected (phase 2 shows
      the message).

Check: `pnpm check`; the share link still works when loaded in the address bar.

## Phase 2: Open-link dialog

Goal: a small dialog that takes a link and hands back the token.

- [x] **2.1** New `features/sharing/open-link-dialog.tsx`, same frame as `invite-friend.tsx`
      (`Dialog`, `DialogHeader`, `Input`, `Button`). Title "Open a shared note", description
      "Paste the link someone shared with you."
- [x] **2.2** One input (autofocused, `aria-label="Share link"`) and an **Open** button; a `<form>`
      so Enter submits. Open is disabled while the input is empty.
- [x] **2.3** On submit: parse (phase 1). Valid → `onOpen(token)` and close. Invalid → "Paste the
      link to a shared note." under the input (`aria-invalid` on it), dialog stays open; the message
      clears on the next keystroke.
- [x] **2.4** Input and message reset each time the dialog opens (mount only while open, like
      `HotkeyDialog`): the dialog is `<Dialog open>`; phase 3 renders it only while open.

Check (after phase 3, nothing shows it before): renders on desktop width (340px) and phone; focus ring
not clipped; Esc closes.

## Phase 3: Wire into the app

Goal: a valid token runs the existing share flow without a reload.

- [x] **3.1** `App` (`app.tsx`): `openShare(token)` sets `invite` to `{ kind: "share", token }`;
      passed to `NotesApp` as `onOpenShare`.
- [x] **3.2** `NotesApp`: `openLinkOpen` state; render the dialog (mounted while open) with
      `onOpen={onOpenShare}`. The existing `shareToken` path then shows `ShareLinkPage`, which ends in
      `openSharedNote` → `onShareDone` as today.
- [x] **3.3** Action row `open-link`: "Open Shared Link…", `Link01Icon`, group 1 after Browse Notes,
      `dialog: true`, every layout: desktop, web, and phones, where the installed app needs it as
      much as the desktop app. Phones reach it through the top-bar menu → Actions. No shortcut.
- [x] **3.4** Pasting while a note is open: the note's editor unmounts for the share page, then
      the shared note opens. Back (Ctrl+[) returns to the previous note. `openShare` first pushes
      `/share/<token>`: the share page's `openNote(id, { replace: true })` then swaps that entry,
      not the previous note's, and the token still leaves the history.

Check: `pnpm check` passes (2026-11-29). In the browser: phase 4.

## Phase 4: Test and document

- [x] **4.1** Desktop (`pnpm desktop:dev`), signed in as B: Action Panel → Open Shared Link…, paste
      A's link → "Opening shared note…", then the note opens, sits in the list with its badge, and
      syncs both ways (A edits, B sees it; B's edits only if "Can edit").
- [x] **4.2** Expired or turned-off link: the share page's existing error ("This link has
      expired…") with "Go to my notes".
- [x] **4.3** Garbage text or a join link: the dialog's message, dialog stays open.
- [x] **4.4** Owner pasting their own link: opens the note, no duplicate in the list.
- [x] **4.5** A note B already has: opens it, no duplicate.
- [x] **4.6** Web (`pnpm dev`): same flow from the panel.
- [x] **4.6a** iPhone, installed app (`pnpm dev:tunnel`, added to the Home Screen): copy the link in
      Messages, top-bar menu → Actions → Open Shared Link…, tap the box, paste, Open. The note opens.
      The input's 16px text keeps Safari from zooming (context §11); the dialog stays above the
      keyboard.
- [x] **4.6b** Android, installed app: same flow.
- [x] **4.7** `docs/plans/action-panel.md`: add the row to the actions table.
- [x] **4.8** `docs/project-context.md` §10: add a ticked line for this under Action Panel; status
      here → done.
