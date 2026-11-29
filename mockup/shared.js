// Mockup helpers: icons, copy per state (mirrors app/src/auth/login-screen.tsx), and a
// theme / state switcher. Not app code.

const G = `<svg viewBox="0 0 48 48" aria-hidden="true" width="100%" height="100%"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`

const MARK = `<svg viewBox="0 0 512 512" aria-label="Jot" width="100%" height="100%"><rect width="512" height="512" rx="104" fill="var(--mark-bg)"/><path d="M222 140 H322 M322 140 V288 Q322 380 232 380 Q172 380 150 330" fill="none" stroke="var(--mark-fg)" stroke-width="68" stroke-linecap="round" stroke-linejoin="round"/></svg>`

const COPY = {
  none: { lead: "Sign in to open your notes." },
  join: { lead: "You've been invited to Jot." },
  share: { lead: "Sign in to open the shared note." },
}

const ERRORS = {
  none: "That Google account is not allowed to use Jot.",
  join: "This invite link has expired, was turned off, or has no places left. Ask for a new one.",
  share:
    "That Google account has no Jot account. Ask for a Jot join link first, then open this link again.",
}

document.querySelectorAll("[data-g]").forEach((el) => (el.innerHTML = G))
document.querySelectorAll("[data-mark]").forEach((el) => (el.innerHTML = MARK))

// Line icons (24px grid, currentColor): <span data-icon="download"></span>.
const ICON_PATHS = {
  download: '<path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M4 17v3h16v-3"/>',
  share: '<path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1"/>',
  plus: '<path d="M12 5v14M5 12h14"/><rect x="3" y="3" width="18" height="18" rx="3"/>',
  bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  devices:
    '<rect x="2" y="4" width="14" height="10" rx="1"/><rect x="16" y="9" width="6" height="11" rx="1"/><path d="M6 18h7"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="1.5"/><path d="M8 21h8M12 17v4"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  install: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 8v7m0 0-3-3m3 3 3-3"/>',
}
document.querySelectorAll("[data-icon]").forEach((el) => {
  el.innerHTML = `<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[el.dataset.icon]}</svg>`
})

const params = new URLSearchParams(location.search)
// platform: where the page is opened. windows = a Windows browser (offer the .exe), mac = any other
// desktop browser, app = inside the Tauri desktop app, ios / android = phone browsers.
const PLATFORMS = ["windows", "mac", "app", "ios", "android"]
const state = {
  theme: params.get("theme") || "auto",
  kind: params.get("kind") || "none",
  platform: params.get("platform") || (innerWidth < 640 ? "ios" : "windows"),
}
const error = params.has("error")
const media = matchMedia("(prefers-color-scheme: dark)")

function applyTheme() {
  const dark = state.theme === "dark" || (state.theme === "auto" && media.matches)
  document.documentElement.classList.toggle("dark", dark)
}

function applyState() {
  document.body.dataset.kind = state.kind
  document.querySelectorAll("[data-lead]").forEach((el) => {
    el.textContent = COPY[state.kind].lead
  })
  document.querySelectorAll("[data-error]").forEach((el) => {
    el.textContent = ERRORS[state.kind]
    el.hidden = !error
  })
  // Elements tagged data-show="join share" only appear in those states.
  document.querySelectorAll("[data-show]").forEach((el) => {
    el.hidden = !el.dataset.show.split(" ").includes(state.kind)
  })
  // Elements tagged data-platform="windows mac" only appear on those platforms.
  document.querySelectorAll("[data-platform]").forEach((el) => {
    el.hidden = !el.dataset.platform.split(" ").includes(state.platform)
  })
}

media.addEventListener("change", applyTheme)
applyTheme()
applyState()

// Switcher bar (left out with ?bare, e.g. inside the device frames).
if (!params.has("bare")) addBar()

function addBar() {
  const bar = document.createElement("div")
  bar.className = "mock-bar"
  const value = error ? `${state.kind}-error` : state.kind
  bar.innerHTML = `
  <a href="./index.html">All mockups</a>
  <select aria-label="State">
    ${["none", "join", "share", "none-error", "join-error", "share-error"]
      .map(
        (v) =>
          `<option ${v === value ? "selected" : ""} value="${v}">${v.replace("none", "sign in").replace("-", " + ")}</option>`,
      )
      .join("")}
  </select>
  <select aria-label="Platform">
    ${PLATFORMS.map((v) => `<option ${v === state.platform ? "selected" : ""}>${v}</option>`).join("")}
  </select>
  <select aria-label="Theme">
    ${["auto", "light", "dark"].map((v) => `<option ${v === state.theme ? "selected" : ""}>${v}</option>`).join("")}
  </select>`
  const [stateSel, platformSel, themeSel] = bar.querySelectorAll("select")
  stateSel.onchange = () => {
    const [kind, err] = stateSel.value.split("-")
    params.set("kind", kind)
    if (err) params.set("error", "1")
    else params.delete("error")
    location.search = params
  }
  platformSel.onchange = () => {
    state.platform = platformSel.value
    params.set("platform", state.platform)
    history.replaceState(null, "", `?${params}`)
    applyState()
  }
  themeSel.onchange = () => {
    state.theme = themeSel.value
    params.set("theme", state.theme)
    history.replaceState(null, "", `?${params}`)
    applyTheme()
  }
  document.body.append(bar)
}
