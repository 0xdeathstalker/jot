import * as React from "react"

// Chrome and Edge fire `beforeinstallprompt` when Jot can be installed as an app (the login screen
// offers it on Android). It can fire before any component mounts, so the listener is added when
// this module loads and the event is kept. `preventDefault` swaps Chrome's own mini-infobar for
// our button; the browser menu's "Install app" still works.
type InstallPromptEvent = Event & { prompt: () => Promise<void> }

let deferred: InstallPromptEvent | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault()
  deferred = event as InstallPromptEvent
  notify()
})
window.addEventListener("appinstalled", () => {
  deferred = null
  notify()
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Shows the browser's install prompt; null while the browser does not offer one. Works once. */
export function useInstallPrompt(): (() => void) | null {
  const event = React.useSyncExternalStore(subscribe, () => deferred)
  if (!event) return null
  return () => {
    void event.prompt()
    deferred = null
    notify()
  }
}
