# Plan: Page shifts up on every keystroke (phone PWA)

Status: done in code, waiting for the owner's phone check

## Browsers

- iOS home-screen app: always WebKit standalone, whichever browser added it (Safari, Chrome, Edge).
  Keyboard covers the page, only `visualViewport` shrinks: the bug. Fixed here.
- iOS Safari tab: same engine, same bug. Fixed here. iOS Chrome tab: lifts fixed bars itself, may
  not show it, harmless either way.
- Android Chrome / Edge / Samsung (tab or installed): `interactive-widget=resizes-content` shrinks
  the page, no keyboard double count, so no window scroll. Unchanged.
- Any browser that ignores `interactive-widget` (keyboard over the page): same bug as iOS, same fix.
  The fix does not depend on the browser: the window is never scrolled.

Problem: in the installed PWA on a phone, with the keyboard open, each keystroke shifts the whole
page up (top bar included) and back, so the screen flickers. It happens when the line being typed
is near the top of the visible note: in a new note, or near the top of a long one.

## Cause

On each keystroke ProseMirror scrolls the caret into view (`scrollRectIntoView` in prosemirror-view).
It walks up every ancestor: first the note's scroll box (`app.tsx`), then the window itself.

`SCROLL_EDGE.bottom` (`editor.tsx`, from `caret-above-toolbar.md`) is everything below the
toolbar's top, measured from the bottom of the layout viewport. In Safari and the PWA the keyboard
covers the page without shrinking it, and `use-keyboard-lift.ts` lifts the bar above the keyboard,
so this margin is keyboard + bar + 16px. That is right for the scroll box, whose bottom edge is
behind the keyboard.

For the window, ProseMirror measures against `visualViewport.height`, which already excludes the
keyboard. The keyboard is counted twice, so the "safe" area ends roughly a keyboard height above the
bar, near the top of the screen. A caret near the top falls below that line:

- Lower in a long note: the scroll box absorbs it (the note scrolls), so nothing else moves.
- Near the top (new note, or top of a note): the box cannot scroll that far, so ProseMirror calls
  `window.scrollBy`. iOS pans the whole page up, the keyboard lift re-measures and moves the bar,
  then iOS settles back. Repeats on every keystroke: the flicker.

The window step is never wanted: the app is a fixed-height shell, and the note box is the only
scroll box (Android Chrome resizes the page for the keyboard, so the window has nothing to scroll).

## Change

- `app/src/app.tsx`: the note's scroll box goes from `relative` to `sticky`. With no `top` / `bottom`
  set, `sticky` lays out exactly like `relative` (and still anchors the empty state). ProseMirror
  stops its walk at the first `fixed` / `sticky` ancestor, after scrolling it, so the box still
  keeps the caret above the toolbar and the window is never scrolled. Comment says why.

No change to `SCROLL_EDGE` or the keyboard lift: both are correct for the box.

## Check (`pnpm dev` + `pnpm dev:tunnel`, added to the home screen from Safari)

- iPhone PWA and Safari: new note, type on the first lines with the keyboard open: no shift.
- Long note, type near the top: no shift. Type near the bottom / press Enter past the bar: the note
  scrolls, the line stays above the toolbar.
- Android Chrome / PWA: same.
- Desktop app, web layout: caret still kept in view when typing past the bottom.
- Empty state (no note open): still centred as before.

## Round 2 (owner's iPhone test, 2026-12-16): done in code, waiting for the owner's phone check

Result of `sticky`: no more shift, but the line being typed now sinks to the keyboard, below the
toolbar (Safari tab, Chrome tab).

Real cause: the app is `h-dvh`, and on iOS `dvh` ignores the keyboard. The note box runs behind the
keyboard, so a note shorter than the screen has nothing to scroll, and the box thinks a line behind
the keyboard is visible. The old window scroll was the only thing lifting that line: that was the
shift. Toolbar lift, `SCROLL_EDGE` and the `CriOS` skip are all patches around this one gap.

Fix: do on iOS what Android already does (`interactive-widget=resizes-content`): shrink the app to
the visible area.

- New `hooks/use-visible-height.ts` (replaces `use-keyboard-lift.ts`): on `visualViewport`
  `resize` / `scroll`, sets `--app-height` to `visualViewport.height` and scrolls the window back
  to 0 (iOS pans it when the keyboard opens). One `requestAnimationFrame`, no transitions.
- `app.tsx`: shell height `var(--app-height, 100dvh)`. Below the note box, a slot for the phone
  toolbar: it becomes a normal row at the bottom of the shell, not `fixed`. It then sits on the
  keyboard by layout, in every browser; no lift, no `CriOS` check.
- `editor.tsx`: phone portals the toolbar into that slot; `SCROLL_EDGE` back to a plain margin on
  phone (the box now ends at the toolbar). Desktop app unchanged (fixed bar, no keyboard).
- `index.css`: phone `.ProseMirror` bottom padding no longer needs to clear a floating bar.
- Keep `sticky` as a guard: the window must never scroll.

Expected: top bar always visible; toolbar right on the keyboard; typed line stays just above the
toolbar, short note or long, in Safari, Chrome and the home-screen app. Android unchanged in effect.

Test the home-screen app too: a tab adds Safari's address pill and Chrome's autofill bar over the
keyboard, which the home-screen app does not have.
