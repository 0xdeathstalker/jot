# Plan: Keep the line being typed above the bottom toolbar

Status: done in code, waiting for the owner's phone and desktop check

Problem: typing past the bottom of the visible note hid the line. ProseMirror does scroll the caret
into view, but only up to the bottom edge of the note's scroll box. On phone and in the desktop app
the toolbar is fixed over that edge (and in Safari it sits on the keyboard, which also covers the
box), so the caret counted as visible while it was behind the bar or the keyboard.

## Change

- `app/src/editor/editor.tsx`: `scrollThreshold` and `scrollMargin` editor props. Their bottom side
  is everything below the toolbar's top (measured on each scroll, so it follows the keyboard lift)
  plus 16px. Web layout: the toolbar sits in the top bar, so the default 5px.
- `app/src/editor/toolbar.tsx`: the bar gets an id (`note-toolbar`) so the editor can measure it.

## Check (`pnpm dev`, and `pnpm dev:tunnel` for the phone)

- Desktop app / narrow window: type and press Enter past the bottom; the line stays above the bar.
- iPhone Safari and Chrome, Android Chrome: same, with the keyboard open.
- Toolbar hidden (collapsed bar): same.
- Web layout (wide window): unchanged, caret kept just above the window's bottom edge.
