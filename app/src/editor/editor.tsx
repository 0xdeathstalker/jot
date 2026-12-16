import { ViewIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import Collaboration, { isChangeOrigin } from "@tiptap/extension-collaboration"
import CollaborationCaret from "@tiptap/extension-collaboration-caret"
import { TaskList } from "@tiptap/extension-list"
import { Markdown } from "@tiptap/markdown"
import type { Node as PMNode } from "@tiptap/pm/model"
import { EditorContent, useEditor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import * as React from "react"
import { createPortal } from "react-dom"

import { Button } from "@/components/ui/button"
import { TooltipProvider } from "@/components/ui/tooltip"
import {
  NOTE_FULL,
  NoteImage,
  dropOversizedImages,
  fitsInNote,
  imageFiles,
  insertImageFiles,
  sliceImageBytes,
} from "@/editor/images"
import { MarkdownPaste } from "@/editor/markdown"
import { type Notice, NoticeToast } from "@/editor/notice"
import { TaskItem } from "@/editor/task-item"
import { PHONE_BAR_SLOT, Toolbar, TOOLBAR_ID } from "@/editor/toolbar"
import { TrailingNode } from "@/editor/trailing-node"
import { getTitleAndPreview, type NoteText } from "@/features/notes/note-meta"
import type { CaretUser } from "@/features/sharing/caret-user"
import { NoAccess } from "@/features/sharing/no-access"
import { useAccessLost } from "@/hooks/use-access-lost"
import { useLayout } from "@/hooks/use-layout"
import type { SharedRole } from "@/sync/index-doc"
import { stopSyncing, useNoteSession } from "@/sync/provider"

const META_DEBOUNCE_MS = 500

// Desktop app: the toolbar floats over the bottom of the note. ProseMirror keeps the caret above the
// window's bottom edge, behind the bar: count everything below the bar's top as off-screen, plus a
// gap, so the line being typed stays in view (docs/plans/caret-above-toolbar.md). Phone and web:
// the bar is not fixed (a row under the note, or in the top bar), the note box ends above it.
// Top: one line kept visible above the caret (a 24px body line + the 0.4em block gap, room for an
// h2), so Backspace up a note does not leave the caret line under the top bar
// (docs/plans/caret-line-above.md). The first line needs no case: the box stops at scrollTop 0.
const SCROLL_EDGE = {
  top: 44,
  left: 5,
  right: 5,
  get bottom() {
    const bar = document.getElementById(TOOLBAR_ID)
    if (!bar || getComputedStyle(bar).position !== "fixed") return 5
    return Math.max(0, document.documentElement.clientHeight - bar.getBoundingClientRect().top) + 16
  },
}

type Props = {
  noteId: string
  // Called (debounced) after the user's own edits with the note's first line, a preview and its
  // character count. Pass a stable function: a new one re-subscribes.
  onMetaChange?: (meta: NoteText) => void
  // Set when someone else owns the note. "viewer" makes the editor read-only (the server also
  // drops a viewer's edits, this is so the screen does not pretend otherwise).
  role?: SharedRole
  // The note is shared (by us, or with us): other people's edits change the title too, so refresh it
  // from them as well, not only from our own typing.
  followRemote?: boolean
  // After access was lost: remove the note from the list and from this device.
  onRemoveLost?: () => void
  // The owner changed our role: the caller reads the new one and updates the list.
  onRoleChanged?: () => void
  // The server said we are no longer a member (learned before opening: no socket is kept).
  noAccess?: boolean
  // Name and colour other people see on our cursor.
  caret: CaretUser
  // Called once, on the first local edit that leaves the note no longer blank (a draft joins the list).
  onEdited?: () => void
  // Called when this note is left blank after an edit made here (blank-notes.md E3).
  onLeftEmpty?: () => void
  // Focus the editor when set, and again each time it changes (New note pressed while in the draft).
  focusKey?: number
  // A new note made on a phone (action-panel.md phase 12): its first line starts as Heading 2.
  startWithHeading?: boolean
}

// Blank = no text (whitespace only) and no image, whatever the blocks: an empty checklist, heading
// or code block is blank too (docs/plans/blank-notes.md E1). Same rule as isBlankDocument
// (features/notes/note-meta.ts); change both together.
function isBlankDoc(node: PMNode) {
  if (node.textContent.trim()) return false
  let image = false
  node.descendants((child) => {
    if (child.type.name === "image") image = true
    return !image
  })
  return !image
}

// Content comes from the Y.Doc, never from Tiptap's `content` option.
// undoRedo is off: Collaboration brings its own undo/redo (same shortcuts).
// Keep the default Collaboration `field`; changing it later orphans existing notes.
export function Editor({
  noteId,
  onMetaChange,
  role,
  followRemote,
  onRemoveLost,
  onRoleChanged,
  noAccess,
  caret,
  onEdited,
  onLeftEmpty,
  focusKey,
  startWithHeading,
}: Props) {
  const { session, loaded } = useNoteSession(noteId)
  const { doc } = session
  const readOnly = role === "viewer"
  const lost = useAccessLost(session, noteId, role !== undefined, onRoleChanged) || !!noAccess
  React.useEffect(() => {
    if (noAccess) stopSyncing(session) // do not keep knocking on a door that is closed
  }, [noAccess, session])

  // The shared doc holds content this version's schema cannot show (a newer Jot added a block type).
  // Without enableContentCheck, y-tiptap deletes that content from the shared doc for everyone.
  const [outdated, setOutdated] = React.useState(false)
  const [notice, setNotice] = React.useState<Notice | null>(null)
  const clearNotice = React.useCallback(() => setNotice(null), [])

  const editor = useEditor({
    editable: !readOnly,
    enableContentCheck: true,
    editorProps: {
      scrollThreshold: SCROLL_EDGE,
      scrollMargin: SCROLL_EDGE,
      handleClick: (_view, _pos, event) => {
        if (!(event.metaKey || event.ctrlKey)) return false
        const link = (event.target as HTMLElement).closest("a[href]")
        if (!(link instanceof HTMLAnchorElement)) return false
        // The Link mark has already dropped unsafe hrefs (javascript: etc.) when rendering.
        window.open(link.href, "_blank", "noopener,noreferrer")
        return true
      },
      // Images are stored inside the note (docs/plans/editor-blocks.md, step E). Files are shrunk
      // first; HTML that already holds images is trimmed to the limits.
      transformPasted: (slice) => dropOversizedImages(slice, setNotice),
      handlePaste: (view, event, slice) => {
        const files = imageFiles(event.clipboardData?.files)
        if (files.length) {
          // "Copy image" in a browser also puts an <img> address on the clipboard: the file wins,
          // so the image never depends on another site.
          event.preventDefault()
          void insertImageFiles(view, doc, files, setNotice)
          return true
        }
        if (fitsInNote(doc, sliceImageBytes(slice))) return false
        setNotice(NOTE_FULL)
        return true
      },
      handleDrop: (view, event, slice, moved) => {
        if (moved) return false // dragging within the note
        const files = imageFiles(event.dataTransfer?.files)
        if (files.length) {
          event.preventDefault()
          const at = view.posAtCoords({ left: event.clientX, top: event.clientY })
          void insertImageFiles(view, doc, files, setNotice, at?.pos)
          return true
        }
        if (fitsInNote(doc, sliceImageBytes(slice))) return false
        setNotice(NOTE_FULL)
        return true
      },
    },
    onContentError: ({ disableCollaboration }) => {
      // Stop before anything is written back: no sync, no local edits, until the app is reloaded.
      stopSyncing(session)
      disableCollaboration()
      setOutdated(true)
    },
    extensions: [
      StarterKit.configure({
        undoRedo: false,
        trailingNode: false, // ours (trailing-node.ts) skips a new phone note's empty heading
        // Clicking a link while editing places the cursor; Ctrl/Cmd+click opens it (handleClick
        // below). Viewers' editor is not editable, so a plain click follows the link natively.
        // Ctrl/Cmd+L opens the link box (link-box.tsx). markdownLinks: typing or pasting
        // `[text](url)` makes a link (GitHub style); unsafe URLs stay plain text.
        link: { openOnClick: false, autolink: true, defaultProtocol: "https", markdownLinks: true },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TrailingNode,
      NoteImage,
      // Paste plain-text Markdown as formatted text.
      Markdown,
      MarkdownPaste.configure({ doc, notify: setNotice }),
      Collaboration.configure({ document: doc }),
      // Cursors live in Yjs awareness (in memory, never saved): they vanish when a socket closes.
      CollaborationCaret.configure({ provider: session.provider, user: caret }),
    ],
  })

  React.useEffect(() => {
    editor?.setEditable(!readOnly && !outdated)
  }, [editor, readOnly, outdated])

  React.useEffect(() => {
    if (!editor || !onMetaChange) return
    let timer: ReturnType<typeof setTimeout> | undefined

    const push = () => {
      timer = undefined
      if (!editor.isDestroyed) onMetaChange(getTitleAndPreview(editor.getText()))
    }
    // Skip changes that came from Yjs (other devices, IndexedDB load): only local edits write the
    // index, otherwise every device would rewrite the same value forever. Shared notes also follow
    // other people's edits: updateMeta skips unchanged values, so nothing loops.
    const handleUpdate = ({
      transaction,
    }: {
      transaction: Parameters<typeof isChangeOrigin>[0]
    }) => {
      if (!followRemote && isChangeOrigin(transaction)) return
      clearTimeout(timer)
      timer = setTimeout(push, META_DEBOUNCE_MS)
    }

    editor.on("update", handleUpdate)
    return () => {
      editor.off("update", handleUpdate)
      if (timer !== undefined) {
        clearTimeout(timer)
        push() // switching notes inside the debounce window: save the last edit anyway
      }
    }
  }, [editor, onMetaChange, followRemote])

  // The Editor is keyed by note, so "once" means once per opened note. Refs: callers need not
  // memoize.
  // onLeftEmpty (blank-notes.md E3): on leaving, the note is blank and was edited here. A note
  // that only looks empty because this device has not synced it yet was never edited here, so it
  // is never reported.
  const onEditedRef = React.useRef(onEdited)
  const onLeftEmptyRef = React.useRef(onLeftEmpty)
  React.useLayoutEffect(() => {
    onEditedRef.current = onEdited
    onLeftEmptyRef.current = onLeftEmpty
  })
  React.useEffect(() => {
    if (!editor) return
    let fired = false
    let editedHere = false
    let blank = isBlankDoc(editor.state.doc)
    const handleUpdate = ({
      editor: e,
      transaction,
    }: {
      editor: typeof editor
      transaction: Parameters<typeof isChangeOrigin>[0]
    }) => {
      blank = isBlankDoc(e.state.doc) // remote edits too: content arriving makes it non-blank
      if (isChangeOrigin(transaction)) return
      editedHere = true
      if (fired || blank) return
      fired = true
      onEditedRef.current?.()
    }
    editor.on("update", handleUpdate)
    return () => {
      editor.off("update", handleUpdate)
      if (editedHere && blank) onLeftEmptyRef.current?.()
    }
  }, [editor])

  // Touch screens skip it: iOS focuses the note without opening the keyboard when focus is not set
  // inside the tap itself, and the user's next tap then only moves the caret, so it took two taps
  // to start typing. One tap on the note focuses it properly.
  React.useEffect(() => {
    if (editor && focusKey !== undefined && !matchMedia("(pointer: coarse)").matches)
      editor.commands.focus()
  }, [editor, focusKey])

  // Phase 12: once this device's copy is in (a reloaded draft may already hold its heading; writing
  // one before that would merge into two), a still-blank new phone note gets an H2 first line. It
  // stays blank by E1 (blank-notes.md), so it joins the list only when typed in. Runs once per
  // opened note: changing the line back to a paragraph is kept.
  React.useEffect(() => {
    if (editor && startWithHeading && loaded && isBlankDoc(editor.state.doc))
      editor.commands.setNode("heading", { level: 2 })
  }, [editor, startWithHeading, loaded])

  // Web layout: the toolbar sits in the top bar's centre slot (features/notes/top-bar.tsx renders
  // it only then). Looked up after mount, when the bar is in the page; until it is found (or on a
  // page without the bar) the toolbar stays inline above the note.
  const layout = useLayout()
  const [barSlot, setBarSlot] = React.useState<HTMLElement | null>(null)
  // Phone: a row under the note (app.tsx), so it sits on the keyboard by layout.
  React.useEffect(() => {
    const slot = { web: "top-bar-centre", phone: PHONE_BAR_SLOT, desktop: null }[layout]
    // The slot is a DOM node another component commits: it can only be read after commit.
    // oxlint-disable-next-line react/set-state-in-effect
    setBarSlot(slot ? document.getElementById(slot) : null)
  }, [layout])

  // Phone: the keyboard opening shrinks the note box (hooks/use-visible-height.ts) after the caret
  // was placed: bring the caret back into view once the new height is laid out.
  React.useEffect(() => {
    const vv = window.visualViewport
    if (!editor || layout !== "phone" || !vv) return
    let frame = 0
    const onResize = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (editor.isFocused) editor.commands.scrollIntoView()
      })
    }
    vv.addEventListener("resize", onResize)
    return () => {
      cancelAnimationFrame(frame)
      vv.removeEventListener("resize", onResize)
    }
  }, [editor, layout])

  // Desktop: the bar is fixed to the bottom of the window, but rendered in <body>, outside the
  // note's scroll box, so it never scrolls with the note.
  const portalTo = barSlot ?? (layout === "desktop" ? document.body : null)

  if (lost) return <NoAccess onRemove={() => onRemoveLost?.()} />

  // The provider: once one toolbar tooltip shows, the next button's opens at once.
  const toolbar = (
    <TooltipProvider>
      <Toolbar
        editor={editor}
        disabled={readOnly || outdated}
        notify={setNotice}
        onPickImages={(files) => void insertImageFiles(editor.view, doc, files, setNotice)}
        inBar={layout === "web" && !!barSlot}
      />
    </TooltipProvider>
  )

  return (
    <>
      {outdated ? (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-md bg-muted px-3 py-1.5 text-sm text-muted-foreground">
          <span>This note uses a newer version of Jot. Reload to update.</span>
          <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
            Reload
          </Button>
        </div>
      ) : (
        readOnly && (
          // Same eye icon as "Can view" in the share dialog.
          <p className="mb-2 flex items-center gap-2 rounded-md bg-muted px-3 py-1.5 text-sm text-muted-foreground">
            <HugeiconsIcon icon={ViewIcon} className="size-4 shrink-0" />
            View only: you can read this note but not change it.
          </p>
        )
      )}
      {portalTo ? createPortal(toolbar, portalTo) : toolbar}
      <EditorContent editor={editor} />
      <NoticeToast notice={notice} onClose={clearNotice} />
    </>
  )
}
