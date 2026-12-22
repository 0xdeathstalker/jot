import * as React from "react"

// Phone and tablet: sizes the app to the area the keyboard leaves visible (docs/plans/typing-page-shift.md).
// Android shrinks the page for the keyboard itself (`interactive-widget=resizes-content`). iOS
// (Safari, Chrome, home-screen app) draws the keyboard over the page: only visualViewport shrinks,
// so `100dvh` runs behind the keyboard. This sets `--app-height` (the shell's height) to the
// visible height, and `data-keyboard` on <html> while the keyboard covers part of the page (the
// home-bar inset is under the keyboard then). iOS also pans the window to show the caret: the
// window is put back at the top, the note box scrolls instead.
// Skipped while pinch-zoomed: visualViewport then shrinks for the zoom, not the keyboard.
const KEYBOARD_MIN = 80 // px covered before it counts as a keyboard, not a browser bar

export function useVisibleHeight(enabled: boolean) {
  React.useEffect(() => {
    const vv = window.visualViewport
    if (!enabled || !vv) return
    const root = document.documentElement
    const update = () => {
      if (vv.scale > 1.01) return
      root.style.setProperty("--app-height", `${vv.height}px`)
      root.toggleAttribute("data-keyboard", window.innerHeight - vv.height > KEYBOARD_MIN)
      if (window.scrollY) window.scrollTo(0, 0)
    }
    update()
    vv.addEventListener("resize", update)
    vv.addEventListener("scroll", update)
    return () => {
      vv.removeEventListener("resize", update)
      vv.removeEventListener("scroll", update)
      root.style.removeProperty("--app-height")
      root.removeAttribute("data-keyboard")
    }
  }, [enabled])
}
