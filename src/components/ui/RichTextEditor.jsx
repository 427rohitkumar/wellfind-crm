import { useEffect, useRef } from 'react'
import { Bold, Eraser, Italic, List, ListOrdered, Underline } from 'lucide-react'

const SYMBOLS = ['²', '³', '√', 'π', '°', '×', '÷', '≤', '≥', '≠']

/**
 * Lightweight WordPress-style rich text editor for question prompts & paper instructions.
 * Uses native contentEditable with a clean formatting & math-symbol toolbar.
 */
export default function RichTextEditor({
  value = '',
  onChange,
  placeholder = 'Write here...',
  minHeight = 96,
  disabled = false,
}) {
  const editorRef = useRef(null)
  const lastHtmlRef = useRef(value || '')

  useEffect(() => {
    const el = editorRef.current
    if (!el) return
    const next = value || ''
    if (el.innerHTML !== next && next !== lastHtmlRef.current) {
      el.innerHTML = next
      lastHtmlRef.current = next
    }
  }, [value])

  const emit = () => {
    const el = editorRef.current
    if (!el) return
    const html = el.innerHTML === '<br>' ? '' : el.innerHTML
    lastHtmlRef.current = html
    onChange?.(html)
  }

  const exec = (cmd, arg = null) => {
    if (disabled) return
    editorRef.current?.focus()
    document.execCommand(cmd, false, arg)
    emit()
  }

  const insertText = (sym) => {
    if (disabled) return
    editorRef.current?.focus()
    document.execCommand('insertText', false, sym)
    emit()
  }

  const btnStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: 26,
    minWidth: 26,
    padding: '0 6px',
    borderRadius: 6,
    border: '1px solid transparent',
    background: 'transparent',
    color: '#334155',
    fontSize: 12,
    fontWeight: 600,
    cursor: disabled ? 'not-allowed' : 'pointer',
  }

  return (
    <div style={{ border: '1px solid #cbd5e1', borderRadius: 10, overflow: 'hidden', background: '#fff' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 3,
          padding: '5px 8px',
          background: '#f8fafc',
          borderBottom: '1px solid #e2e8f0',
        }}
      >
        <button type="button" style={btnStyle} title="Bold" onMouseDown={(e) => { e.preventDefault(); exec('bold') }}>
          <Bold size={13} />
        </button>
        <button type="button" style={btnStyle} title="Italic" onMouseDown={(e) => { e.preventDefault(); exec('italic') }}>
          <Italic size={13} />
        </button>
        <button type="button" style={btnStyle} title="Underline" onMouseDown={(e) => { e.preventDefault(); exec('underline') }}>
          <Underline size={13} />
        </button>
        <span style={{ width: 1, height: 16, background: '#cbd5e1', margin: '0 4px' }} />
        <button type="button" style={btnStyle} title="Bullet List" onMouseDown={(e) => { e.preventDefault(); exec('insertUnorderedList') }}>
          <List size={13} />
        </button>
        <button type="button" style={btnStyle} title="Numbered List" onMouseDown={(e) => { e.preventDefault(); exec('insertOrderedList') }}>
          <ListOrdered size={13} />
        </button>
        <span style={{ width: 1, height: 16, background: '#cbd5e1', margin: '0 4px' }} />
        {SYMBOLS.map((sym) => (
          <button
            key={sym}
            type="button"
            style={btnStyle}
            title={`Insert ${sym}`}
            onMouseDown={(e) => { e.preventDefault(); insertText(sym) }}
          >
            {sym}
          </button>
        ))}
        <span style={{ width: 1, height: 16, background: '#cbd5e1', margin: '0 4px' }} />
        <button type="button" style={btnStyle} title="Clear Formatting" onMouseDown={(e) => { e.preventDefault(); exec('removeFormat') }}>
          <Eraser size={13} />
        </button>
      </div>

      <div style={{ position: 'relative' }}>
        {(!value || value === '<br>') && (
          <div
            style={{
              position: 'absolute',
              top: 10,
              left: 12,
              color: '#94a3b8',
              fontSize: 13,
              pointerEvents: 'none',
            }}
          >
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable={!disabled}
          suppressContentEditableWarning
          onInput={emit}
          onBlur={emit}
          style={{
            minHeight,
            padding: '10px 12px',
            fontSize: 13.5,
            lineHeight: 1.55,
            color: '#0f172a',
            outline: 'none',
          }}
        />
      </div>
    </div>
  )
}
