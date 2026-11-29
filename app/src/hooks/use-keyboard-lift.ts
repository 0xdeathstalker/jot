import * as React from "react"

// Keeps a bottom-fixed bar above the on-screen keyboard (docs/plans/phone-toolbar-keyboard.md).
// Chrome on iOS and Android shrink the page for the keyboard, so the bar already sits above it.
// Safari (and the installed PWA) draws the keyboard over the page: only visualViewport shrinks.
// The hook measures where the bar is and lifts it only by how far it falls below the visible area.
// Chrome on iOS cannot be measured: it lifts fixed bars itself, yet its getBoundingClientRect and
// visualViewport read like Safari's, so the lift doubled (owner's iPhone test, 2026-11-29). It is
// recognised by "CriOS" in the user agent and skipped.
// ponytail: only Chrome is known to lift; if another iOS browser (Edge "EdgiOS", Firefox "FxiOS")
// double-lifts, add its token here.
const SELF_LIFTING = /CriOS/
const GAP = 8 // px between the bar and the keyboard, the bar's usual 0.5rem

export function useKeyboardLift(ref: React.RefObject<HTMLElement | null>, enabled: boolean) {
  React.useEffect(() => {
    const el = ref.current
    const vv = window.visualViewport
    if (!enabled || !el || !vv || SELF_LIFTING.test(navigator.userAgent)) return
    let lift = 0
    const update = () => {
      // Where the bar would be without the lift, in layout-viewport coordinates, like vv.offsetTop.
      const bottom = el.getBoundingClientRect().bottom + lift
      const next = Math.max(0, Math.round(bottom - (vv.offsetTop + vv.height - GAP)))
      if (next === lift) return
      lift = next
      el.style.transform = lift ? `translateY(-${lift}px)` : ""
    }
    update()
    vv.addEventListener("resize", update)
    vv.addEventListener("scroll", update)
    return () => {
      vv.removeEventListener("resize", update)
      vv.removeEventListener("scroll", update)
      el.style.transform = ""
    }
  }, [ref, enabled])
}
