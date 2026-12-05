// The ONLY module that imports y-partyserver (docs/project-context.md §13 rule 5).
import * as React from "react"
import { IndexeddbPersistence } from "y-indexeddb"
import YProvider from "y-partyserver/provider"
import { Doc } from "yjs"

import { listedNoteIds } from "@/sync/index-doc"
import { carryOverLegacyIndex } from "@/sync/legacy-index"
import { listLocalDatabases, readLocalList } from "@/sync/local-data"

export type RoomSession = { doc: Doc; provider: YProvider }

// `party` is the kebab-case of the Durable Object binding (NoteRoom -> note-room).
// `room` is the Durable Object identity; `idbName` the local IndexedDB database.
// Renaming either orphans stored data (server copy / users' offline copy): treat them as permanent.
type RoomOptions = { party: string; room: string; idbName: string }

function createSession({ party, room }: RoomOptions): RoomSession {
  const doc = new Doc()
  // Not connected yet: the hook connects. The Y.Doc works locally before the socket opens.
  const provider = new YProvider(window.location.host, room, doc, { party, connect: false })
  return { doc, provider }
}

// Sync status (docs/plans/sync-status.md): every open room's socket, for the dot and "Syncing…".
// A room is catching up from its first connection, or a reconnection after being down
// CATCH_UP_AFTER_MS, until the server's state is merged (y-websocket "sync"). Shorter blips stay
// silent: while connected, other devices' edits stream in live and there is nothing to catch up.
const CATCH_UP_AFTER_MS = 30_000
type Tracked = { party: string; connected: boolean; catchingUp: boolean }
const tracked = new Set<Tracked>()
const statusListeners = new Set<() => void>()
// `online` null: not known yet (the first socket is still opening), so a start does not flash grey.
type SyncSnapshot = { online: boolean | null; syncing: boolean }
let syncSnapshot: SyncSnapshot = { online: null, syncing: false }
// Known once a socket opens, or OFFLINE_AFTER_MS after the first room started without one.
const OFFLINE_AFTER_MS = 2000
let known = false
let knownTimer: ReturnType<typeof setTimeout> | undefined

function publishSyncStatus() {
  const rooms = [...tracked]
  // Online: the note list's socket is open (it is connected for the whole session).
  const connected = rooms.some((room) => room.party === "index-room" && room.connected)
  if (connected) known = true
  const online = connected || (known ? false : null)
  const syncing = rooms.some((room) => room.connected && room.catchingUp)
  if (online === syncSnapshot.online && syncing === syncSnapshot.syncing) return
  syncSnapshot = { online, syncing }
  for (const listener of statusListeners) listener()
}

function trackRoom(party: string, provider: YProvider): () => void {
  const room: Tracked = { party, connected: false, catchingUp: true }
  let downSince = 0
  const onStatus = ({ status }: { status: string }) => {
    if (status === "connected") {
      if (downSince && Date.now() - downSince >= CATCH_UP_AFTER_MS) room.catchingUp = true
      room.connected = true
    } else if (room.connected) {
      room.connected = false
      // The last time the server was heard, not now: iOS closes a suspended app's socket only
      // when it comes back, hours later. (A live socket hears something every < 30 s, or
      // y-websocket closes it.)
      downSince = provider.wsLastMessageReceived || Date.now()
    }
    publishSyncStatus()
  }
  const onSync = (isSynced: boolean) => {
    if (!isSynced) return
    room.catchingUp = false
    publishSyncStatus()
  }
  provider.on("status", onStatus)
  provider.on("sync", onSync)
  tracked.add(room)
  knownTimer ??= setTimeout(() => {
    known = true
    publishSyncStatus()
  }, OFFLINE_AFTER_MS)
  return () => {
    provider.off("status", onStatus)
    provider.off("sync", onSync)
    tracked.delete(room)
    publishSyncStatus()
  }
}

const SHOW_AFTER_MS = 400 // a fast catch-up shows nothing
const SHOW_AT_LEAST_MS = 600 // once shown, no flash

// `online`: the dot. `syncing`: show "Syncing…" (already debounced for display).
export function useSyncStatus(): SyncSnapshot {
  const raw = React.useSyncExternalStore(
    (listener) => {
      statusListeners.add(listener)
      return () => statusListeners.delete(listener)
    },
    () => syncSnapshot,
  )
  const [shown, setShown] = React.useState(false)
  const shownAt = React.useRef(0)
  React.useEffect(() => {
    if (raw.syncing === shown) return
    const wait = raw.syncing
      ? SHOW_AFTER_MS
      : Math.max(0, SHOW_AT_LEAST_MS - (Date.now() - shownAt.current))
    const timer = setTimeout(() => {
      shownAt.current = Date.now()
      setShown(raw.syncing)
    }, wait)
    return () => clearTimeout(timer)
  }, [raw.syncing, shown])
  return { online: raw.online, syncing: shown }
}

// One session per mount: key the calling component by room.
// Typing never waits on the network. `loaded`: this device's saved copy is in the doc.
function useRoomSession(options: RoomOptions): { session: RoomSession; loaded: boolean } {
  const [session] = React.useState(() => createSession(options))
  const [loaded, setLoaded] = React.useState(false)
  const { idbName, party } = options

  React.useEffect(() => {
    const { doc, provider } = session
    // Created here (not in createSession) so Strict Mode's cleanup + remount gets a live one.
    const persistence = new IndexeddbPersistence(idbName, doc)
    let live = true
    void persistence.whenSynced.then(() => live && setLoaded(true))
    const untrack = trackRoom(party, provider)
    void provider.connect()

    // iOS has no background sync: reconnect when the app returns or the network is back.
    const reconnect = () => {
      if (document.visibilityState === "visible" && !provider.wsconnected) void provider.connect()
    }
    document.addEventListener("visibilitychange", reconnect)
    window.addEventListener("online", reconnect)
    // iOS restores pages from the back/forward cache with a dead socket and may not fire
    // visibilitychange.
    window.addEventListener("pageshow", reconnect)

    return () => {
      document.removeEventListener("visibilitychange", reconnect)
      window.removeEventListener("online", reconnect)
      window.removeEventListener("pageshow", reconnect)
      // disconnect(), not destroy(): destroy leaks a reconnect timer (partykit #402),
      // and disconnect lets React Strict Mode remount reconnect the same provider.
      live = false
      untrack()
      provider.disconnect()
      void persistence.destroy()
    }
  }, [session, idbName, party])

  return { session, loaded }
}

// Calls `onClosed(code)` each time this room's socket closes: the server closes with 4403 when
// someone is removed from a note; a refused reconnect shows up as 1006 (browsers hide the HTTP status).
export function useConnectionClosed(session: RoomSession, onClosed: (code: number) => void) {
  React.useEffect(() => {
    const { provider } = session
    const handler = (event: CloseEvent) => onClosed(event.code)
    provider.on("connection-close", handler)
    return () => provider.off("connection-close", handler)
  }, [session, onClosed])
}

// Stops reconnecting (the provider retries forever by default): used once access is gone.
export function stopSyncing(session: RoomSession) {
  session.provider.disconnect()
}

// One Y.Doc per note: /parties/note-room/<noteId>. `loaded`: this device's saved copy is merged in.
export function useNoteSession(noteId: string): { session: RoomSession; loaded: boolean } {
  return useRoomSession({ party: "note-room", room: noteId, idbName: `jot-note-${noteId}` })
}

// One note list per user: /parties/index-room/index-<userId>, IndexedDB jot-index-<userId>.
// These names are permanent. The Phase 3 placeholder `index-default` is carried over once per
// device (legacy-index.ts) and the server no longer allows it (step D).
// `loaded`: the list saved on this device is in (a new device then fills in from the server).
// `synced`: the server's copy has been merged in too (stays true after a later disconnect).
export function useIndexSession(
  userId: string,
): RoomSession & { loaded: boolean; synced: boolean } {
  const { session, loaded } = useRoomSession({
    party: "index-room",
    room: `index-${userId}`,
    idbName: `jot-index-${userId}`,
  })
  const [synced, setSynced] = React.useState(false)

  React.useEffect(() => {
    void carryOverLegacyIndex(session.doc)
  }, [session.doc])

  React.useEffect(() => {
    // The socket opens asynchronously after mount, so its first "sync" always comes after this.
    const { provider } = session
    const handler = (isSynced: boolean) => isSynced && setSynced(true)
    provider.on("sync", handler)
    return () => provider.off("sync", handler)
  }, [session])

  return { ...session, loaded, synced }
}

const SYNC_TIMEOUT_MS = 6000

// Opens a throwaway connection to one room and waits until the server has exchanged state with us,
// then calls `read` on the doc. Null when it could not sync (offline, refused, or timed out).
// "synced" is y-websocket's flag: we received the server's state after our reply to its handshake,
// so edits made while offline have been sent. The short pause lets that reply leave the socket.
async function withSyncedRoom<T>(options: RoomOptions, read: (doc: Doc) => T): Promise<T | null> {
  const { doc, provider } = createSession(options)
  const persistence = new IndexeddbPersistence(options.idbName, doc)
  try {
    await persistence.whenSynced // local edits are in the doc first
    void provider.connect()
    const synced = await new Promise<boolean>((resolve) => {
      if (provider.synced) return resolve(true)
      const timer = setTimeout(() => resolve(false), SYNC_TIMEOUT_MS)
      provider.on("sync", (isSynced: boolean) => {
        if (!isSynced) return
        clearTimeout(timer)
        resolve(true)
      })
    })
    if (!synced) return null
    await new Promise((resolve) => setTimeout(resolve, 300))
    return read(doc)
  } finally {
    provider.disconnect() // not destroy(): partykit #402
    void persistence.destroy()
  }
}

const noteRoom = (noteId: string): RoomOptions => ({
  party: "note-room",
  room: noteId,
  idbName: `jot-note-${noteId}`,
})

// Reads one note without opening it in the editor (also leaves a copy on this device).
export const readNote = <T>(noteId: string, read: (doc: Doc) => T) =>
  withSyncedRoom(noteRoom(noteId), read)

// Before sign-out: push this user's list and every note in it that is on this device.
// Other databases (another account's notes, left when its session ended without signing out) are
// not ours to sync: the server refuses them, and they stay for that account (docs/plans/note-list-sync.md).
// Returns how many could not be synced (offline, refused, or timed out). They are all started at
// once: fine for tens of notes; add a concurrency limit if someone has hundreds.
export async function syncAllLocalData(userId: string): Promise<{ failed: number }> {
  const local = new Set(await listLocalDatabases())
  const targets: RoomOptions[] = (await readLocalList(userId, listedNoteIds))
    .map(noteRoom)
    .filter((room) => local.has(room.idbName))
  if (local.has(`jot-index-${userId}`)) {
    targets.push({ party: "index-room", room: `index-${userId}`, idbName: `jot-index-${userId}` })
  }
  const results = await Promise.all(targets.map((room) => withSyncedRoom(room, () => true)))
  return { failed: results.filter((ok) => !ok).length }
}
