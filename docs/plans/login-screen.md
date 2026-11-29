# Plan: Command-bar login screen

Status (2026-11-29): **done**. All phases; 5.4 to 5.7 checked by the owner on their devices.
Source: owner request, 2026-11-29. Two rounds of mockups; "B. Command bar + get the app" chosen,
with the install dialog for the Windows warning.

## Context

The login screen (`app/src/auth/login-screen.tsx`) is a centred "Jot", one line from `COPY`
(sign in / join link / share link), an error line when Better Auth returns `?error=`, and one
primary "Continue with Google" button. It says nothing about Jot and does not offer the apps. The
owner wants:

- a Raycast-style command bar,
- a way to get the app for the device (the Windows installer from GitHub Releases, or the PWA
  install on phones and other browsers),
- an explanation of the Windows SmartScreen warning, so nobody is scared off by it (the installer
  is not code-signed: a certificate costs money),
- the desktop app's default global hotkey changed to Alt+J.

## Final design (owner, 2026-11-29)

Mockups were in `mockup/` (deleted in 6.3; in git history at f87d82c). The chosen one was
`mockup/v2/b-command.html` (platform, state and theme switcher; `?platform=windows|mac|app|ios|android`).

**Web and desktop.** One centred card (`bg-card`, border, soft shadow, max ~36rem) on the page
background with a faint ink-blue glow at the top. Top to bottom:

1. **Input line** (not a text field): the Jot logo, the `COPY` lead for the state ("Sign in to
   open your notes." / "You've been invited to Jot." / "Sign in to open the shared note."). No caret
   (removed after review, see "Follow-up").
2. **"Sign in"**: the error line when there is one, then **one row: the Google "G" and
   "Continue with Google"**. No subtitle. A hint of the accent sets it apart, selected or not:
   `primary` tint background (10%, 20% when selected or hovered), `primary` text, semibold, no outline.
   **Focused on arrival**, so Enter signs in.
3. **"Get the app"**, by platform (hidden inside the desktop app, `isDesktop()`):
   - **Windows browser**: a row "Jot for Windows · opens over anything with Alt J", `.exe` on the
     right. It opens the **install dialog** (below); it does not download straight away.
   - **Other desktop browsers**: an information row, "Install · install icon in Chrome or Edge's
     address bar" (the desktop app is Windows only).
   - **iPhone (Safari)**: an information row, "Add to Home Screen · tap Share in Safari".
   - **Android**: a row "Install Jot · full screen, offline" that shows the browser's install
     prompt (`beforeinstallprompt`). Hidden when the prompt is not available.
   - Nothing when Jot is already installed (`isInstalled()`).
4. **"Jot"**: the three promises, **Instant** · typing never waits; **Everywhere** · Windows and
   iPhone in a second; **Private** · invite only. Not clickable: shown as plain information
   (below).
5. **Footer** (muted, `bg-background`): "Offline-first notes" on the left; on the right
   ↑ ↓ "move" and Enter "open".

**Keyboard.** The rows that do something (Google, the Windows download, Android install) are a
list: **Up / Down** move between them (wrapping), Home / End jump to the first / last, Enter runs
the selected one, Tab still works. The selected row gets the `accent` background (as in the Action Panel), no ring,
and only it shows the Enter keycap. Information rows are never selected.

**Install dialog (Windows).** Opens from the download row; on close, focus goes back to it.

- Title "Install Jot on Windows"; lead "Windows will ask once whether you trust Jot. Here's what
  to click."
- Three numbered steps: open **Jot-setup.exe** from your downloads; Windows says it protected
  your PC, choose **More info**; choose **Run anyway** (Jot installs and opens; Alt J anytime).
- A small sketch of the warning in Jot's own colours (not a copy of Windows' screen), with dashed
  outlines around **More info** and **Run anyway**.
- "Why: Jot isn't signed with a paid certificate, so Windows doesn't know it yet. Jot is free and
  its code is on GitHub."
- **Cancel** (outline) and **Download** (primary, focused). Download starts
  `https://github.com/0xdeathstalker/jot/releases/latest/download/Jot-setup.exe` and closes the
  dialog.

**Phone** (below 40rem, the app's `phone:` variant):

- The logo, "Jot" and one muted line ("Quick notes on every device, a second later.") centred in
  the top half.
- The card becomes a bottom sheet: full width, top corners rounded, padded by
  `env(safe-area-inset-bottom)`. The logo and caret leave the input line.
- Sign in, then Get the app. The promises and the footer are hidden; rows are 48px; no keycaps.

**Left out:** Privacy and Terms links, a subtitle under the Google button, the inviter's name or
the shared note's title (not known before sign-in), Alt J in the footer (it is in the Windows row).

**Promises look: plain information** (owner, 2026-11-29). Not a "disabled" look: a dimmed row
(`opacity` ~55%) reads as "switched off" or "not for you", the opposite of a promise. They keep
full-contrast text but plainly are not buttons: no row background or hover, icons without the
bordered square and in `muted-foreground`, tighter rows (~0.3rem vertical padding), default
cursor, never focusable or selected. (The mockup's `?points=dim` shows the rejected look.)

## Phase 1: hotkey default

- [x] **1.1** `DEFAULT_HOTKEY` in `tauri/src/lib.rs` from `"control+alt+KeyJ"` to `"alt+KeyJ"`.
      Only for people who never set one: a saved `hotkey.txt` keeps its own.
- [x] **1.2** Check Alt+J against the app's own shortcuts (`lib/platform.ts`, the action list in
      `app.tsx`) and the editor's: a global hotkey takes Alt+J from every app while Jot runs.
- [x] **1.3** `README.md` (desktop section, "Press Ctrl+Alt+J") and `docs/plans/desktop-app.md`
      (hotkey row and task 2.2) say Alt+J.
- [x] **1.4** `cargo check` in `tauri/`, then `pnpm desktop:dev`: Alt+J toggles the window with no
      saved hotkey; a saved one still wins.

Done as (2026-11-29): 1.2 found no Alt+J in the app's actions, the toolbar, the link box or
TipTap's keymaps (the app's Alt shortcuts all add Ctrl/⌘). The default is parsed with
`.expect("valid default")` at start, so a bad string would crash the shell; `alt+KeyJ` is the
same format the hotkey dialog saves (the owner's own `hotkey.txt` already holds it and loads).
`cargo check` passes; the owner checked `pnpm desktop:dev` with no saved hotkey (installed
app quit first: one instance only, and it shares `hotkey.txt`).

## Phase 2: the card (web and desktop)

- [x] **2.1** Rebuild `login-screen.tsx` as the card. Keep `getSignInError`, `COPY` (leads only:
      the button text is always "Continue with Google"), `signIn` and the join cookie as they are.
- [x] **2.2** Input line: the logo as inline SVG like `features/notes/welcome.tsx` (follows the
      theme); reuse it, or move it to a shared component if a second copy appears. Caret: CSS
      blink, off under `motion-reduce:`. Glow: one radial gradient on the page.
- [x] **2.3** "Sign in": the error (`role="alert"`, `text-destructive`) then the Google row as a
      real `<button>` with `autoFocus` (a lint exception, as it is the page's main action), the
      accent tint, and the Enter keycap (`Kbd size="sm"`, `components/ui/kbd.tsx`). The Google "G"
      as inline SVG.
- [x] **2.4** "Jot" promises as plain information (see "Promises look"): plain `<div>`s, icons
      (Hugeicons already in the app) unframed in `text-muted-foreground`, no hover; `aria-label`
      on the section, rows not focusable.
- [x] **2.5** Footer with `shortcutKeys` keycaps (↑ ↓ move, Enter open).
- [x] **2.6** Up / Down / Home / End between the action rows, wrapping, Enter runs (a small
      `onKeyDown` on the card; skips hidden rows). Selected = focus: muted background, focus ring,
      Enter keycap only there.
- [x] **2.7** Both themes: the Google tint, outline and text pass contrast (AA) on `--card`.

Done as (2026-11-29): `auth/login-screen.tsx` rebuilt; `COPY` became `LEAD` (the button text
never changed). The logo moved out of `welcome.tsx` into `components/logo.tsx` (sized by
`className`); both screens use it. The caret is `animate-caret` (a `@theme` keyframe in
`styles/index.css`), off under `motion-reduce:`. The input line is the page `<h1>`; section labels
are `<h2>`s the sections are labelled by; the promises are a `<ul>`. Footer keys are `Kbd`s
(arrows and Enter need no `shortcutKeys` mapping). Arrow keys: a `keydown` listener on the
document, not `onKeyDown` on the card (lint: no key handlers on a plain element; nothing else
on the page takes keys); rows are `[data-action]`, hidden ones skipped. The `autoFocus` keeps
its `jsx-a11y/no-autofocus` exception. Deviation from 2.6: the Google row does not change
background when selected or hovered, only its ring (2px `ring` when selected, darker on hover):
in dark mode a stronger tint drops its text to about 3.9:1. Contrast at rest: about 6.2:1 light,
4.7:1 dark. The later action rows (phase 3) get the muted background and the ring.

## Phase 3: get the app

- [x] **3.1** Platform checks in `lib/platform.ts` next to `isIosBrowser`: `isWindows()` (user
      agent, desktop only) and an Android check. No `@tauri-apps/*` here: `isDesktop()` is enough
      to hide the section in the app.
- [x] **3.2** Rows per platform as in the design; nothing when `isInstalled()`.
- [x] **3.3** Android: keep the `beforeinstallprompt` event (`preventDefault`, store it) and show
      the row only while it is available; the row calls `prompt()`. A hook in `app/src/hooks/`
      if it is more than a few lines.
- [x] **3.4** Install dialog with `components/ui/dialog.tsx`: steps, sketch, why line, Cancel and
      Download. Download navigates to the `releases/latest/download/Jot-setup.exe` URL (a plain
      link, no `fetch`), then closes. Focus returns to the row.

Done as (2026-11-29): `isWindows()` and `isAndroid()` in `lib/platform.ts` (user agent).
`hooks/use-install-prompt.ts` keeps the `beforeinstallprompt` event from module load (it can fire
before the screen mounts; `app.tsx` imports the login screen up front) and clears it on
`appinstalled`; its `preventDefault` also drops Chrome's own mini-infobar on Android, everywhere
in the app (the browser menu still installs). `GetTheApp` in `login-screen.tsx` picks one row:
nothing in the desktop app or an installed app; iPhone, Add to Home Screen; Windows, the dialog
row; any browser with a prompt, "Install Jot" (Android: "full screen, offline", desktop: "its
own window, offline", a small addition: Chrome or Edge on a Mac or Linux gets the button rather
than the hint); other desktop browsers, the hint row; Android without a prompt, nothing. The
dialog is `auth/install-dialog.tsx` (`InstallDialogContent`, opened by a `DialogTrigger` row, so
Base UI returns focus to it); Download is a `DialogClose` that calls `location.assign` on the
installer URL (sent as an attachment, so the page stays) and gets `initialFocus`. The
page-wide arrow keys ignore key presses while focus is outside the card (the open dialog).
Checked in headless Edge over the DevTools protocol: Down then Enter opens the dialog with
Download focused, arrows stay in it, Escape returns focus to the row; an iPhone user agent shows
Add to Home Screen, a Mac one the hint row, an Android one (no prompt there) nothing. The real
Android prompt is left for 5.6.

## Phase 4: phone

- [x] **4.1** `phone:` classes (CSS variant, as in the welcome view), not `useLayout`: top brand
      block, bottom sheet, 48px rows, keycaps, caret, promises and footer hidden.
- [x] **4.2** Safe areas: top block clears the status bar, sheet padded by
      `env(safe-area-inset-bottom)`.
- [x] **4.3** iPhone SE (375×667): the sheet fits with the error showing.

Done as (2026-11-29): `phone:` classes in `login-screen.tsx` only. A phone-only brand block (56px
logo, "Jot", one line) takes the free space above, its top padded by
`env(safe-area-inset-top)`; the card drops its side and bottom borders, rounds only the top, pads
its bottom by `env(safe-area-inset-bottom)` and casts its shadow upward. The input line loses the
logo and caret and turns muted; promises and footer are hidden; every row is at least 48px
(`ACTION_ROW`, the new `INFO_ROW`, the Google row); the Enter keycap is hidden. The desktop app's
narrow window keeps the card (the `phone:` variant skips it). Checked in headless Edge at
390×844 (iPhone, light and dark), 375×667 with the refused-account error (fits with room to
spare) and 412×892 (Android, no install prompt: Sign in only). Real phones are 5.6.

## Phase 5: check

- [x] **5.1** `pnpm check` passes.
- [x] **5.2** `pnpm dev`, signed out: each state (`/`, `/join/<token>`, `/share/<id>`) shows the
      right lead; Enter on arrival starts Google sign-in; Down then Enter opens the install dialog
      (Windows); Up / Down wrap; Tab still works; both themes.
- [x] **5.3** Errors: a refused account, an expired join link, a share link without an account,
      each shows its message above the Google row.
- [x] **5.4** Install dialog: Download fetches the latest `Jot-setup.exe`; installing on a clean
      Windows shows the warning as described (More info, Run anyway).
- [x] **5.5** `pnpm preview:worker` (`http://localhost:8787`): Google round trip works, a join link
      still admits a new person (the cookie path is unchanged).
- [x] **5.6** Phones via `pnpm dev:tunnel`: iPhone shows Add to Home Screen, Android shows Install
      (and it works), installed PWAs show neither; nothing clipped; both themes.
- [x] **5.7** `pnpm desktop:dev`: no "Get the app" section; the card fits the 380×320 window
      (scrolls, never clips).

Done so far (2026-11-29), in headless Edge over the DevTools protocol: 5.1 passes. 5.2: `/`,
`/join/<token>` and `/share/<token>` show their leads with the Google row focused; Enter on
arrival reaches `accounts.google.com`; Tab, Home and Up move as planned; light and dark checked on
phone sizes. 5.3: `?error=` on each state shows the refused-account, expired-link and no-account
messages above the Google row. Toward 5.4: the installer URL answers 200 with
`attachment; filename=Jot-setup.exe` (3.5 MB); the install itself is the owner's. Toward 5.5: on
`pnpm preview:worker` both leads render, the dialog opens, Enter reaches Google, and a click on
a join page sets the `jot-invite` cookie; the signed-in round trip is the owner's. Toward 5.7:
with `__TAURI_INTERNALS__` faked at 380×320, the page gets the `desktop` class, hides Get the app
and keeps the card layout, scrolling (446px tall), with the Google row in view; the real
`pnpm desktop:dev` window is the owner's. 5.6 is the owner's. The owner then checked 5.4 to 5.7.

## Phase 6: docs and clean-up

- [x] **6.1** `docs/project-context.md`: §12 rows "Login screen: Decided" (command bar, get the
      app, install dialog) and "Desktop hotkey default: Decided" (Alt+J, was Ctrl+Alt+J).
- [x] **6.2** This plan: tick, set status to done.
- [x] **6.3** Delete `mockup/` entirely (`index.html`, `shared.css`, `shared.js`, `01`–`05`,
      `03-command-bar-mobile.html`, and `v2/`). The chosen design is recorded above; it stays in
      git history only if the folder was committed first. Before the PR.

## Follow-up (owner, 2026-11-29)

After trying it: the blinking caret is gone (and its `animate-caret` keyframe in `index.css`), and
the blue focus outline is replaced by the app's own selection look. Action rows: `bg-accent` when
selected or hovered, like the Action Panel's selected row. Google row: `bg-primary/10` at rest,
`bg-primary/20` when selected or hovered, no ring (text contrast at 20% is the 4.7:1 dark / 6.2:1
light measured in 2.7). The notes in 2.7 and the phase 2 "Done as" about rings describe the earlier
version. Selected means `:focus`, not `:focus-visible`, so the Google row looks selected
on arrival in every browser (some do not treat `autoFocus` as keyboard focus).
