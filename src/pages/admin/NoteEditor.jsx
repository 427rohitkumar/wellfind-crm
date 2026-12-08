import { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Code, Eraser, Eye, FileCode2, FileText, Highlighter, ImagePlus, IndentDecrease, IndentIncrease,
  Italic, Link2, List, ListChecks, ListOrdered, Maximize2, Minimize2, Minus, Omega, Palette, Quote, Redo2, SquareCode,
  Strikethrough, Subscript, Superscript, Table2, Underline, Undo2, Upload,
} from 'lucide-react'
import { Button } from '@/components/ui'
import { inputCls } from '@/pages/admin/useLoad'
import { uploadStudyImage } from '@/services/studyMaterialService'
import CodeSyntaxEditor from './CodeSyntaxEditor'
import { apiImageUrl, cleanPastedHtml, withApiImages, withoutApiImages } from './noteHtml'
import { HIGHLIGHTS, IMAGE_SIZES, SYMBOLS, TEXT_COLORS, noteExtensions } from './noteExtensions'

function Tool({ title, on = false, off = false, onUse, children }) {
  return (
    <button type="button" className={`wf-note-tool${on ? ' is-on' : ''}`} title={title} aria-label={title} aria-pressed={on} disabled={off} onMouseDown={(e) => e.preventDefault()} onClick={onUse}>
      {children}
    </button>
  )
}

const Gap = () => <span className="wf-note-gap" aria-hidden="true" />

const imageFiles = (list) => Array.from(list || []).filter((f) => f.type.startsWith('image/'))

/** Adds https:// when it is missing; only web addresses are kept. */
const webAddress = (raw) => {
  const text = raw.trim()
  const url = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`
  return /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(url) || /^https?:\/\/localhost\b\S*$/i.test(url) ? url : null
}

const readState = ({ editor }) => {
  if (!editor) return null
  const on = (name, attrs) => editor.isActive(name, attrs)
  return {
    style: [2, 3, 4].find((level) => on('heading', { level }))?.toString() || 'p',
    bold: on('bold'), italic: on('italic'), underline: on('underline'), strike: on('strike'), code: on('code'),
    sup: on('superscript'), sub: on('subscript'), highlight: on('highlight'), color: editor.getAttributes('textStyle').color || null,
    align: ['center', 'right', 'justify'].find((a) => editor.isActive({ textAlign: a })) || 'left',
    bullet: on('bulletList'), ordered: on('orderedList'), task: on('taskList'), quote: on('blockquote'), codeBlock: on('codeBlock'),
    link: on('link'), table: on('table'), image: on('image') ? editor.getAttributes('image') : null,
    undo: editor.can().undo(), redo: editor.can().redo(),
    canSink: editor.can().sinkListItem('listItem') || editor.can().sinkListItem('taskItem'),
    canLift: editor.can().liftListItem('listItem') || editor.can().liftListItem('taskItem'),
    words: editor.storage.characterCount.words(),
  }
}

const isHtmlCodeDocument = (raw) => /<style[\s>]|<script[\s>]|<!doctype\b|<html\b/i.test(String(raw || ''))

/** Web note editor (TipTap). Pictures are uploaded first; the note keeps only their address. */
export default function NoteEditor({ value = '', onChange }) {
  const last = useRef(value)
  const changed = useRef(onChange)
  const uploader = useRef(null)
  const fileInput = useRef(null)
  const htmlFileInput = useRef(null)
  const [mode, setMode] = useState(() => (isHtmlCodeDocument(value) ? 'code' : 'rich'))
  const [showCodePreview, setShowCodePreview] = useState(false)
  const [panel, setPanel] = useState(null)
  const [link, setLink] = useState('')
  const [full, setFull] = useState(false)
  const [busy, setBusy] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => { changed.current = onChange }, [onChange])

  const editor = useEditor({
    extensions: noteExtensions,
    content: isHtmlCodeDocument(value) ? '' : withApiImages(value),
    editorProps: {
      attributes: { class: 'wf-article wf-note-area', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Note text' },
      // Text copied inside the editor keeps its formatting; text from elsewhere is cleaned first.
      transformPastedHTML: (html) => (html.includes('data-pm-slice') ? html : cleanPastedHtml(html)),
      handlePaste: (view, event) => {
        const files = imageFiles(event.clipboardData?.files)
        // Word processors put a picture of the text on the clipboard too, so text wins.
        if (!files.length || event.clipboardData.getData('text/plain').trim()) return false
        uploader.current(files)
        return true
      },
      handleDrop: (view, event, slice, moved) => {
        const files = moved ? [] : imageFiles(event.dataTransfer?.files)
        if (!files.length) return false
        event.preventDefault()
        uploader.current(files, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos)
        return true
      },
    },
    onUpdate: ({ editor: current }) => {
      if (isHtmlCodeDocument(last.current)) return
      const next = current.isEmpty ? '' : withoutApiImages(current.getHTML())
      if (next === last.current) return
      last.current = next
      changed.current(next)
    },
  })

  // The saved note arrives after the editor is on screen, or section tabs switch.
  useEffect(() => {
    if (!editor || value === last.current) return
    last.current = value
    if (isHtmlCodeDocument(value)) {
      queueMicrotask(() => setMode('code'))
      return
    }
    editor.commands.setContent(withApiImages(value), { emitUpdate: false })
  }, [editor, value])

  const addImages = async (files, at) => {
    setError('')
    setBusy((n) => n + 1)
    let position = at
    try {
      for (const file of files) {
        const { url } = await uploadStudyImage(file)
        if (editor.isDestroyed) return
        const content = [{ type: 'image', attrs: { src: apiImageUrl(url), alt: file.name.replace(/\.[^.]*$/, '') } }, { type: 'paragraph' }]
        const chain = editor.chain().focus()
        if (position != null) chain.insertContentAt(Math.min(position, editor.state.doc.content.size), content).run()
        else chain.insertContent(content).run()
        position = undefined
      }
    } catch (e) {
      setError(e.message || 'Could not upload the picture.')
    } finally {
      setBusy((n) => n - 1)
    }
  }
  useEffect(() => { uploader.current = addImages })

  useEffect(() => {
    if (!full) return undefined
    const leave = (e) => { if (e.key === 'Escape') setFull(false) }
    window.addEventListener('keydown', leave)
    return () => window.removeEventListener('keydown', leave)
  }, [full])

  const state = useEditorState({ editor, selector: readState })
  if (!editor || !state) return null

  const run = (command) => command(editor.chain().focus()).run()
  const toggle = (name) => {
    setError('')
    if (name === 'link') setLink(editor.getAttributes('link').href || '')
    setPanel((open) => (open === name ? null : name))
  }

  const saveLink = () => {
    const href = webAddress(link)
    if (!href) {
      setError('Write a web address, for example https://wellfindacademic.com')
      return
    }
    if (editor.state.selection.empty && !editor.isActive('link')) run((c) => c.insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] }))
    else run((c) => c.extendMarkRange('link').setLink({ href }))
    setPanel(null)
    setError('')
  }

  const removeLink = () => {
    run((c) => c.extendMarkRange('link').unsetLink())
    setPanel(null)
  }

  const indent = (direction) => {
    const item = editor.isActive('taskItem') ? 'taskItem' : 'listItem'
    run((c) => (direction > 0 ? c.sinkListItem(item) : c.liftListItem(item)))
  }

  const swatches = (colors, apply, clear) => (
    <div className="wf-note-sub">
      {colors.map(([name, hex]) => (
        <button key={hex} type="button" className="wf-note-swatch" style={{ background: hex }} title={name} aria-label={name} onMouseDown={(e) => e.preventDefault()} onClick={() => { apply(hex); setPanel(null) }} />
      ))}
      <Tool title="Remove colour" onUse={() => { clear(); setPanel(null) }}>None</Tool>
    </div>
  )

  const switchMode = (nextMode) => {
    if (nextMode === mode) return
    if (nextMode === 'rich' && editor) {
      last.current = value
      editor.commands.setContent(withApiImages(value), { emitUpdate: false })
    }
    setShowCodePreview(false)
    setMode(nextMode)
  }

  const handleCodeChange = (nextCode) => {
    last.current = nextCode
    changed.current(nextCode)
  }

  const handleHtmlFileUpload = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const text = await file.text()
    handleCodeChange(text)
  }

  return (
    <div className={`wf-note-editor${full ? ' is-full' : ''}`}>
      {/* Mode Switcher Tabs: Rich Text vs HTML/CSS/JS Code */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
          padding: '8px 12px',
          borderBottom: '1px solid var(--color-border)',
          background: 'var(--color-surface-2)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} role="tablist" aria-label="Editor mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'rich'}
            onClick={() => switchMode('rich')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 8,
              fontSize: 12.5,
              fontWeight: 600,
              cursor: 'pointer',
              border: mode === 'rich' ? '1.5px solid var(--color-primary)' : '1px solid var(--color-border)',
              background: mode === 'rich' ? 'var(--color-surface, #fff)' : 'transparent',
              color: mode === 'rich' ? 'var(--color-primary)' : 'var(--color-muted-foreground)',
            }}
          >
            <FileText size={14} /> Rich Text (Normal)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'code'}
            onClick={() => switchMode('code')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 8,
              fontSize: 12.5,
              fontWeight: 600,
              cursor: 'pointer',
              border: mode === 'code' ? '1.5px solid var(--color-primary)' : '1px solid var(--color-border)',
              background: mode === 'code' ? 'var(--color-surface, #fff)' : 'transparent',
              color: mode === 'code' ? 'var(--color-primary)' : 'var(--color-muted-foreground)',
            }}
          >
            <FileCode2 size={14} /> HTML / CSS / JS Code
          </button>
        </div>

        {mode === 'code' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input ref={htmlFileInput} type="file" accept=".html,.htm,text/html" hidden onChange={handleHtmlFileUpload} />
            <Button type="button" size="xs" variant="outline" onClick={() => htmlFileInput.current?.click()}>
              <Upload size={13} style={{ marginRight: 5 }} /> Import .html File
            </Button>
            <Button
              type="button"
              size="xs"
              variant={showCodePreview ? 'primary' : 'outline'}
              onClick={() => setShowCodePreview((p) => !p)}
            >
              <Eye size={13} style={{ marginRight: 5 }} /> {showCodePreview ? 'Edit Code' : 'Live Preview'}
            </Button>
            <Tool title={full ? 'Leave full screen' : 'Full screen'} on={full} onUse={() => setFull(!full)}>
              {full ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </Tool>
          </div>
        )}
      </div>

      {mode === 'rich' ? (
        <>
          <div className="wf-note-head">
        <div className="wf-note-toolbar">
          <Tool title="Undo" off={!state.undo} onUse={() => run((c) => c.undo())}><Undo2 size={14} /></Tool>
          <Tool title="Redo" off={!state.redo} onUse={() => run((c) => c.redo())}><Redo2 size={14} /></Tool>
          <Gap />
          <select className="wf-note-tool" aria-label="Paragraph style" value={state.style} onChange={(e) => run((c) => (e.target.value === 'p' ? c.setParagraph() : c.setHeading({ level: Number(e.target.value) })))}>
            <option value="p">Normal text</option>
            <option value="2">Heading</option>
            <option value="3">Sub-heading</option>
            <option value="4">Small heading</option>
          </select>
          <Gap />
          <Tool title="Bold" on={state.bold} onUse={() => run((c) => c.toggleBold())}><Bold size={14} /></Tool>
          <Tool title="Italic" on={state.italic} onUse={() => run((c) => c.toggleItalic())}><Italic size={14} /></Tool>
          <Tool title="Underline" on={state.underline} onUse={() => run((c) => c.toggleUnderline())}><Underline size={14} /></Tool>
          <Tool title="Strikethrough" on={state.strike} onUse={() => run((c) => c.toggleStrike())}><Strikethrough size={14} /></Tool>
          <Tool title="Highlight" on={state.highlight || panel === 'highlight'} onUse={() => toggle('highlight')}><Highlighter size={14} /></Tool>
          <Tool title="Text colour" on={Boolean(state.color) || panel === 'color'} onUse={() => toggle('color')}><Palette size={14} /></Tool>
          <Tool title="Superscript" on={state.sup} onUse={() => run((c) => c.unsetSubscript().toggleSuperscript())}><Superscript size={14} /></Tool>
          <Tool title="Subscript" on={state.sub} onUse={() => run((c) => c.unsetSuperscript().toggleSubscript())}><Subscript size={14} /></Tool>
          <Gap />
          <Tool title="Align left" on={state.align === 'left'} onUse={() => run((c) => c.unsetTextAlign())}><AlignLeft size={14} /></Tool>
          <Tool title="Align centre" on={state.align === 'center'} onUse={() => run((c) => c.setTextAlign('center'))}><AlignCenter size={14} /></Tool>
          <Tool title="Align right" on={state.align === 'right'} onUse={() => run((c) => c.setTextAlign('right'))}><AlignRight size={14} /></Tool>
          <Tool title="Justify" on={state.align === 'justify'} onUse={() => run((c) => c.setTextAlign('justify'))}><AlignJustify size={14} /></Tool>
          <Gap />
          <Tool title="Bullet list" on={state.bullet} onUse={() => run((c) => c.toggleBulletList())}><List size={14} /></Tool>
          <Tool title="Numbered list" on={state.ordered} onUse={() => run((c) => c.toggleOrderedList())}><ListOrdered size={14} /></Tool>
          <Tool title="Checklist" on={state.task} onUse={() => run((c) => c.toggleTaskList())}><ListChecks size={14} /></Tool>
          <Tool title="Indent list item" off={!state.canSink} onUse={() => indent(1)}><IndentIncrease size={14} /></Tool>
          <Tool title="Outdent list item" off={!state.canLift} onUse={() => indent(-1)}><IndentDecrease size={14} /></Tool>
          <Gap />
          <Tool title="Highlight box" on={state.quote} onUse={() => run((c) => c.toggleBlockquote())}><Quote size={14} /></Tool>
          <Tool title="Code in a line" on={state.code} onUse={() => run((c) => c.toggleCode())}><Code size={14} /></Tool>
          <Tool title="Code block" on={state.codeBlock} onUse={() => run((c) => c.toggleCodeBlock())}><SquareCode size={14} /></Tool>
          <Tool title="Divider line" onUse={() => run((c) => c.setHorizontalRule())}><Minus size={14} /></Tool>
          <Tool title="Link" on={state.link || panel === 'link'} onUse={() => toggle('link')}><Link2 size={14} /></Tool>
          <Tool title="Add picture" off={busy > 0} onUse={() => fileInput.current.click()}><ImagePlus size={14} /></Tool>
          <Tool title="Insert table" off={state.table} onUse={() => run((c) => c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }))}><Table2 size={14} /></Tool>
          <Tool title="Maths and science symbols" on={panel === 'symbols'} onUse={() => toggle('symbols')}><Omega size={14} /></Tool>
          <Gap />
          <Tool title="Clear formatting" onUse={() => run((c) => c.unsetAllMarks().clearNodes().unsetTextAlign())}><Eraser size={14} /></Tool>
          <Tool title={full ? 'Leave full screen' : 'Full screen'} on={full} onUse={() => setFull(!full)}>{full ? <Minimize2 size={14} /> : <Maximize2 size={14} />}</Tool>
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { const files = Array.from(e.target.files); e.target.value = ''; if (files.length) addImages(files) }} />
        </div>

        {panel === 'highlight' && swatches(HIGHLIGHTS, (color) => run((c) => c.setHighlight({ color })), () => run((c) => c.unsetHighlight()))}
        {panel === 'color' && swatches(TEXT_COLORS, (color) => run((c) => c.setColor(color)), () => run((c) => c.unsetColor()))}
        {panel === 'symbols' && (
          <div className="wf-note-sub">{SYMBOLS.map((s) => <Tool key={s} title={`Insert ${s}`} onUse={() => run((c) => c.insertContent(s))}>{s}</Tool>)}</div>
        )}
        {panel === 'link' && (
          <div className="wf-note-sub">
            <input className={inputCls} style={{ flex: 1, minWidth: 200 }} aria-label="Link address" value={link} autoFocus onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); saveLink() } }} placeholder="Select words first, then paste the address" />
            <Button size="sm" onClick={saveLink}>{state.link ? 'Update link' : 'Add link'}</Button>
            {state.link && <Button size="sm" variant="secondary" onClick={removeLink}>Remove link</Button>}
          </div>
        )}
        {state.table && (
          <div className="wf-note-sub">
            <span className="wf-note-label">Table</span>
            <Tool title="Add row above" onUse={() => run((c) => c.addRowBefore())}>Row above</Tool>
            <Tool title="Add row below" onUse={() => run((c) => c.addRowAfter())}>Row below</Tool>
            <Tool title="Delete row" onUse={() => run((c) => c.deleteRow())}>Delete row</Tool>
            <Tool title="Add column left" onUse={() => run((c) => c.addColumnBefore())}>Column left</Tool>
            <Tool title="Add column right" onUse={() => run((c) => c.addColumnAfter())}>Column right</Tool>
            <Tool title="Delete column" onUse={() => run((c) => c.deleteColumn())}>Delete column</Tool>
            <Tool title="Merge or split cells" onUse={() => run((c) => c.mergeOrSplit())}>Merge / split</Tool>
            <Tool title="Header row on or off" onUse={() => run((c) => c.toggleHeaderRow())}>Header row</Tool>
            <Tool title="Delete table" onUse={() => run((c) => c.deleteTable())}>Delete table</Tool>
          </div>
        )}
        {state.image && (
          <div className="wf-note-sub">
            <span className="wf-note-label">Picture</span>
            {IMAGE_SIZES.map(([label, size]) => <Tool key={label} title={`${label} picture`} on={(state.image.size || null) === size} onUse={() => run((c) => c.updateAttributes('image', { size }))}>{label}</Tool>)}
            <Tool title="Picture on the left" on={!state.image.align} onUse={() => run((c) => c.updateAttributes('image', { align: null }))}><AlignLeft size={14} /></Tool>
            <Tool title="Picture in the centre" on={state.image.align === 'center'} onUse={() => run((c) => c.updateAttributes('image', { align: 'center' }))}><AlignCenter size={14} /></Tool>
            <Tool title="Picture on the right" on={state.image.align === 'right'} onUse={() => run((c) => c.updateAttributes('image', { align: 'right' }))}><AlignRight size={14} /></Tool>
            <input className={inputCls} style={{ flex: 1, minWidth: 180 }} aria-label="Picture description" value={state.image.alt || ''} onChange={(e) => editor.commands.updateAttributes('image', { alt: e.target.value })} placeholder="What the picture shows" />
            <Tool title="Remove picture" onUse={() => run((c) => c.deleteSelection())}>Remove</Tool>
          </div>
        )}
        {error && <p role="alert" className="wf-note-error">{error}</p>}
      </div>
          <EditorContent editor={editor} className="wf-note-body" />
          <div className="wf-note-foot">
            <span role="status">{busy > 0 ? 'Uploading picture…' : 'You can also paste or drop pictures into the note.'}</span>
            <span>{state.words} words</span>
          </div>
        </>
      ) : (
        <>
          {showCodePreview ? (
            <iframe
              title="HTML/CSS/JS Preview"
              sandbox="allow-scripts"
              srcDoc={value || '<p style="font-family:sans-serif;color:#64748b;padding:16px;">No HTML/CSS/JS code yet.</p>'}
              style={{ width: '100%', minHeight: 340, border: 0, background: '#fff' }}
            />
          ) : (
            <CodeSyntaxEditor
              ariaLabel="Combined HTML, CSS, and JS code"
              value={value}
              onChange={handleCodeChange}
              placeholder={'Paste combined HTML, <style>CSS</style>, and <script>JS</script> code here, or click "Import .html File"...'}
            />
          )}
          <div className="wf-note-foot">
            <span>Combined HTML + &lt;style&gt; CSS + &lt;script&gt; JS mode (saved directly without stripping tags).</span>
            <span>{value ? value.length.toLocaleString('en-IN') : 0} chars</span>
          </div>
        </>
      )}
    </div>
  )
}
