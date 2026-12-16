# Plan: Phone toolbar above the keyboard in Safari

Status: done, checked on the owner's iPhone in Safari and Chrome (2026-11-29)
Superseded (2026-12-16) by docs/plans/typing-page-shift.md, Round 2: the lift hook is gone.

Problem: on iPhone, Chrome keeps the bottom-fixed toolbar just above the keyboard, Safari does not
(it stays behind the keyboard). Both use WebKit, but Chrome shrinks the page for the keyboard and
Safari draws the keyboard over it: only `window.visualViewport` shrinks. `interactive-widget` in
`index.html` is Chromium/Firefox-only. The installed PWA behaves like Safari.

Phase 9.2 (`docs/plans/action-panel.md`) tried `innerHeight - visualViewport.height - offsetTop`
and doubled the lift in a browser that already lifts the bar.

## Changes

- `app/src/hooks/use-keyboard-lift.ts`: on `visualViewport` `resize` / `scroll`, measures the bar's
  bottom (without its own lift) against the visible bottom and sets `translateY(-overflow - 8px gap)`
  only when the bar is covered. Chrome: overflow 0, nothing moves. Safari: lifts by the covered part.
- `app/src/editor/toolbar.tsx`: phone layout only.

No transition: the bar would be measured mid-animation.

Owner's iPhone test (2026-11-29): Chrome still lifted the bar too high. Chrome on iOS moves fixed
elements above the keyboard itself, but `getBoundingClientRect` and `visualViewport` read as if
it did not, so measuring cannot tell it from Safari. The hook now skips user agents with `CriOS`.

## Check (`pnpm dev:tunnel`)

- iPhone Safari: tap into a note, the bar sits just above the keyboard; scroll the note, it stays.
- iPhone Chrome: unchanged, no double lift.
- Installed PWA on iPhone: same as Safari.
- Keyboard closed: bar back at the bottom, above the home bar.
- Collapsed bar (toolbar hidden): same behaviour.
