// True in an ordinary iPhone/iPad browser tab, false in the installed Home Screen app and on every
// other platform. iPadOS pretends to be a Mac, so it is recognised by "Macintosh" plus a touch screen.
export function isIosBrowser(): boolean {
  const ua = navigator.userAgent
  const iosDevice =
    /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1)
  return iosDevice && !isInstalled()
}

// Running as an installed app (Home Screen on iOS, an installed PWA elsewhere), not a browser tab.
export function isInstalled(): boolean {
  return (
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches
  )
}

// A Windows browser (where the desktop app's installer runs). Also true inside the desktop app.
export function isWindows(): boolean {
  return navigator.userAgent.includes("Windows")
}

export function isAndroid(): boolean {
  return navigator.userAgent.includes("Android")
}

// Apple keyboards: shortcuts read ⌘ ⌥ ⇧ instead of Ctrl / Alt / Shift.
export function isApple(): boolean {
  return /Mac|iPhone|iPad|iPod/.test(navigator.userAgent)
}

const appleKeys: Record<string, string> = { Mod: "⌘", Alt: "⌥", Shift: "⇧" }

// ["Mod", "Shift", "S"] -> ["⌘", "⇧", "S"] on Apple, ["Ctrl", "Shift", "S"] elsewhere ("Mod" is
// Tiptap's name for it). One entry per keycap.
export function shortcutKeys(keys: string[]): string[] {
  return isApple()
    ? keys.map((k) => appleKeys[k] ?? k)
    : keys.map((k) => (k === "Mod" ? "Ctrl" : k))
}

// The same as one string: "⌘⇧S" on Apple, "Ctrl+Shift+S" elsewhere (for title attributes).
export function formatShortcut(keys: string[]): string {
  return shortcutKeys(keys).join(isApple() ? "" : "+")
}

// Does this key press match ["Mod", "Shift", "P"]? Modifiers must match exactly. Mod is Ctrl or ⌘
// (either, on every platform, as the app's shortcuts always took). A letter also matches by its
// physical key, because ⌥ on a Mac changes `event.key` (⌥D gives "∂").
export function matchesShortcut(event: KeyboardEvent, keys: string[]): boolean {
  const key = keys.at(-1)!.toLowerCase()
  // Windows: Ctrl+Alt is AltGr on layouts that have one, reported as AltGraph (and it types its
  // character, e.g. "ḍ" for Ctrl+Alt+D) rather than as Ctrl and Alt. Count it as both.
  const altGr = event.getModifierState?.("AltGraph") ?? false
  return (
    (event.ctrlKey || event.metaKey || altGr) === keys.includes("Mod") &&
    event.shiftKey === keys.includes("Shift") &&
    (event.altKey || altGr) === keys.includes("Alt") &&
    (event.key.toLowerCase() === key || event.code === `Key${key.toUpperCase()}`)
  )
}

// True inside the Windows desktop app (the Tauri shell injects this global before the page runs).
export function isDesktop(): boolean {
  return "__TAURI_INTERNALS__" in window
}

// New note's key, the one every hint shows: Ctrl/⌘+N in the desktop app, Ctrl/⌘+Shift+O on the web,
// where browsers keep Ctrl+N for a new window and never pass it to the page. The desktop app also
// takes Ctrl/⌘+Shift+O (the action's `altKeys` in app.tsx), so the web key works everywhere.
export const NEW_NOTE_KEYS = isDesktop() ? ["Mod", "N"] : ["Mod", "Shift", "O"]
