# Plan: The web app looks like the desktop app and the PWA

Status (2026-12-22): **done in code**, checked headlessly. Waiting for the owner's check (web, desktop app, phone; an iPad if there is one).

Problem (owner, 2026-12-22): in a wide browser tab the formatting toolbar sat in the top bar, so there was no note title and the online dot was pushed to the left, after the buttons. The desktop app and the phone app show the dot and title top centre and the toolbar at the bottom.

## Decision (owner, 2026-12-22)

One editor layout everywhere: dot and title top centre, toolbar bottom centre. Replaces "web puts the formatting toolbar in the bar" (2026-11-28, `action-panel.md`).

## What follows from it

- "Syncing…" takes the title's place on the web too; its separate toast is gone.
- Toasts show under the top bar everywhere: the bottom belongs to the toolbar.
- The web gets Hide / Show Toolbar, in the bar and in the Action Panel. The choice is shared with the installed app in the same browser.
- Tablets use the web layout, so their on-screen keyboard would cover a bottom toolbar. The app now shrinks to the visible height there too, as on phones.

## Tasks

- [x] **1** `top-bar.tsx`: dot and title on every layout; the toolbar slot in the top bar is gone.
- [x] **2** `app.tsx`, `editor.tsx`, `toolbar.tsx`: one slot under the note (`BAR_SLOT`) for every layout. Phone: a row, as before. Web and desktop: the slot has no height and the bar floats up from it.
- [x] **3** `editor.tsx`: the typed line stays above the floating bar (`SCROLL_EDGE`); `index.css`: room under the last line.
- [x] **4** `notice.tsx`: one place for toasts. `use-visible-height.ts` runs on the web layout too.
- [x] **5** `docs/project-context.md`: §10, §12.

## Verification

- `pnpm check` passes.
- Headless Chrome, production build: web (1280×720), phone (390×800), the desktop app's layout at its smallest window (380×320, Tauri stubbed): bar and title positions, typed line above the bar in a long note, menus opening upward, hide and show, toasts, switching notes, resizing between web and phone, no bar on the welcome view.
- Tablet keyboard: simulated by setting the visible height; not checked on a real iPad.
