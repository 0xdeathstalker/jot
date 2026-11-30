import type { Node as PMNode } from "@tiptap/pm/model"
import { Plugin } from "@tiptap/pm/state"
import { Extension } from "@tiptap/react"

// A new phone note is one empty Heading 2 (action-panel.md phase 12).
function isLoneEmptyHeading(doc: PMNode) {
  const first = doc.firstChild
  return doc.childCount === 1 && first?.type.name === "heading" && !first.content.size
}

// StarterKit's trailing node, except for a lone empty heading. Keeps an empty paragraph after
// the last block (so a tap below a code block, list or image can start a new line), but a new
// phone note must stay one line: with a second, empty line below it, a tap anywhere under the
// heading put the caret there instead. The paragraph is added once the heading gets text.
// StarterKit's own is turned off (`trailingNode: false`).
export const TrailingNode = Extension.create({
  name: "jotTrailingNode",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction: (transactions, _old, state) => {
          const { doc, schema } = state
          if (!transactions.some((tr) => tr.docChanged)) return null
          if (doc.lastChild?.type.name === "paragraph" || isLoneEmptyHeading(doc)) return null
          return state.tr.insert(doc.content.size, schema.nodes.paragraph.create())
        },
      }),
    ]
  },
})
