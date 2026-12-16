# Plan: Keep one line visible above the caret

Status: done in code, waiting for the owner's phone and desktop check. Top edge only (owner,
2026-12-16): the bottom margin stays as it is.

Problem: deleting lines (Backspace up through a note) moves the caret up, and ProseMirror scrolls
the note only until the caret's line touches the top of the note box (5px margin). The line being
edited sits right under the top bar, with nothing above it for context. Wanted: always one line
visible above the caret line, except on the note's first line.

## Cause

`SCROLL_EDGE.top` in `editor.tsx` is 5px, used as both `scrollThreshold` and `scrollMargin`.
ProseMirror scrolls only when the caret comes within the threshold of the box's top edge, and then
puts it exactly the margin below that edge.

## Why not the gap under the top bar

The gap is the note's own top padding (`p-4` in `app.tsx`), inside the scroll box: it scrolls
away with the note, so once the note has scrolled at all it is gone. It cannot hold the line
above. It does cover the first-line case by itself: at the top, scrollTop stops at 0, so the first
line always sits below the gap, with no line above it, as asked.

## Change

- `app/src/editor/editor.tsx`: `SCROLL_EDGE.top` from 5 to 44px: one body line (16px x 1.5 = 24px)
  plus the gap between blocks (0.4em), with room for a heading line (h2 ~31px). ProseMirror then
  scrolls as soon as the caret is within 44px of the top, and leaves one line above it.
- Applies to every layout (phone, web, desktop app): same behaviour everywhere.
- No special case for the first line: the box cannot scroll above 0.

Ceiling: a fixed px value, not the real height of the line above. An h1 above the caret
(~37px + margins) shows almost whole, not entirely. Measure the previous block if that matters.

## Check (`pnpm dev`, phone via `pnpm dev:tunnel`)

- Long note, scrolled down: hold Backspace (and press Arrow Up) through lines: the caret line stays
  one line below the top edge, the line above it visible.
- Reach the first line: note scrolled to the very top, the first line under the gap as now.
- Typing near the bottom: unchanged, still kept above the toolbar / keyboard.
- Phone (iOS home-screen app): no page shift or flicker returns (typing-page-shift.md).
