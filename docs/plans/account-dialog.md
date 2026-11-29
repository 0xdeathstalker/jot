# Plan: Account dialog

Status: done in code, needs a check in the browser and the desktop app (2026-11-29)

Problem: the Action Panel signs out straight from a row, and nothing in the app shows who is
signed in (the sidebar footer that did was removed, `action-panel.md`, 2026-11-28).

## Changes

- [x] `auth/account-dialog.tsx` (new): the signed-in user's picture (Google), name and
      email, and a **Sign out** button (destructive). No picture, or it fails to load (offline):
      the first letter of the name in a circle.
- [x] `app.tsx`: the group 4 row **Sign Out** becomes **Account…** (`UserCircleIcon`, `dialog: true`,
      not destructive). The dialog is mounted only while open. Sign out closes it first, then runs
      the existing `handleSignOut` (the "Syncing…" notice and the "N notes are not synced" confirm
      are unchanged). The button is disabled while signing out.
- [x] `action-panel.md`: actions table updated.

## Check

- Action Panel → Account… shows picture, name, email. Offline: the letter, not a broken image.
- Sign out from the dialog: "Syncing…", then the login screen. With an unsynced note: the confirm.
- Desktop window width (340px): long emails truncate, nothing clipped.
