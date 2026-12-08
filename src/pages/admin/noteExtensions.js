/**
 * What a study note may contain. Every format added here must also be allowed by the API
 * (`wellfind-api/src/lib/studyContent.ts`) and styled on the website, or it is lost on save.
 */
import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import StarterKit from '@tiptap/starter-kit'
import { findCodeTokens } from './codeHighlight'
import Highlight from '@tiptap/extension-highlight'
import Image from '@tiptap/extension-image'
import Subscript from '@tiptap/extension-subscript'
import Superscript from '@tiptap/extension-superscript'
import TextAlign from '@tiptap/extension-text-align'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { TableKit } from '@tiptap/extension-table'
import { Color, TextStyle } from '@tiptap/extension-text-style'
import { CharacterCount, Placeholder } from '@tiptap/extensions'

export const HIGHLIGHTS = [['Yellow', '#fef08a'], ['Green', '#bbf7d0'], ['Blue', '#bfdbfe'], ['Pink', '#fbcfe8'], ['Orange', '#fed7aa']]
export const TEXT_COLORS = [['Red', '#b91c1c'], ['Blue', '#1d4ed8'], ['Green', '#047857'], ['Purple', '#7e22ce'], ['Orange', '#c2410c']]
export const IMAGE_SIZES = [['Small', 'small'], ['Medium', 'medium'], ['Full width', null]]
export const SYMBOLS = ['²', '³', '½', '√', 'π', 'θ', 'α', 'β', 'Δ', '°', '×', '÷', '±', '≤', '≥', '≠', '≈', '∞', '∠', '⊥', '∥', '∴', '→', '⇌', '₹']

const dataAttr = (name) => ({
  default: null,
  parseHTML: (el) => el.getAttribute(`data-${name}`),
  renderHTML: (attrs) => (attrs[name] ? { [`data-${name}`]: attrs[name] } : {}),
})

/** A picture with a chosen width and side. */
const NoteImage = Image.extend({
  addAttributes() {
    return { ...this.parent?.(), size: dataAttr('size'), align: dataAttr('align') }
  },
})

function buildCodeDecorations(doc) {
  const decorations = []
  doc.descendants((node, pos) => {
    if (node.type.name !== 'codeBlock') return
    const base = pos + 1
    for (const { start, end, cls } of findCodeTokens(node.textContent)) {
      decorations.push(Decoration.inline(base + start, base + end, { class: cls }))
    }
  })
  return DecorationSet.create(doc, decorations)
}

const CodeHighlight = Extension.create({
  name: 'codeHighlight',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('codeHighlight'),
        state: {
          init: (_, { doc }) => buildCodeDecorations(doc),
          apply: (tr, set) => (tr.docChanged ? buildCodeDecorations(tr.doc) : set),
        },
        props: {
          decorations(state) {
            return this.getState(state)
          },
        },
      }),
    ]
  },
})

export const noteExtensions = [
  StarterKit.configure({
    heading: { levels: [2, 3, 4] },
    link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
  }),
  Highlight.configure({ multicolor: true }),
  TextStyle,
  Color,
  Subscript,
  Superscript,
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  TaskList,
  TaskItem.configure({ nested: true }),
  TableKit.configure({ table: { resizable: false } }),
  NoteImage,
  CodeHighlight,
  Placeholder.configure({ placeholder: 'Write the note here, or paste it from your document…' }),
  CharacterCount,
]
