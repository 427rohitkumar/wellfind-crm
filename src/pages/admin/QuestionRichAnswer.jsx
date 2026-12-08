import { ArrowDown, ArrowUp, Code2, FileText, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui'
import { inputCls } from '@/pages/admin/useLoad'
import { highlightCodeHtml } from './codeHighlight'
import CodeSyntaxEditor from './CodeSyntaxEditor'

const LANGUAGES = [
  ['c', 'C'],
  ['cpp', 'C++'],
  ['python', 'Python'],
  ['javascript', 'JavaScript'],
  ['html', 'HTML'],
  ['css', 'CSS'],
  ['sql', 'SQL'],
  ['text', 'Plain Code'],
]

const MAX_ANSWER_LEN = 1500
const CODE_FONT = "'Cascadia Code', 'Fira Code', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"

/** Parses markdown fenced code blocks (```lang ... ```) and text segments from an answer string. */
function parseAnswerBlocks(raw) {
  const src = String(raw ?? '')
  if (!src.trim()) return [{ kind: 'text', value: '' }]
  const blocks = []
  const re = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g
  let last = 0
  let m
  while ((m = re.exec(src)) !== null) {
    const before = src.slice(last, m.index).replace(/^\n+|\n+$/g, '')
    if (before) blocks.push({ kind: 'text', value: before })
    blocks.push({ kind: 'code', lang: (m[1] || 'c').toLowerCase(), value: m[2].replace(/\n$/, '') })
    last = re.lastIndex
  }
  const after = src.slice(last).replace(/^\n+|\n+$/g, '')
  if (after) blocks.push({ kind: 'text', value: after })
  return blocks.length ? blocks : [{ kind: 'text', value: '' }]
}

/** Serializes text + code blocks back into plainText-safe markdown fenced code format. */
function serializeAnswerBlocks(blocks) {
  return blocks
    .map((b) => {
      if (b.kind === 'code') {
        const lang = (b.lang || 'c').trim()
        return `\`\`\`${lang}\n${b.value}\n\`\`\``
      }
      return b.value
    })
    .filter((part, idx, arr) => part.trim() !== '' || arr.length === 1 && idx === 0)
    .join('\n\n')
    .slice(0, MAX_ANSWER_LEN)
}

const isInlineCode = (val) => {
  const s = String(val ?? '').trim()
  return s.length >= 2 && s.startsWith('`') && s.endsWith('`') && !s.slice(1, -1).includes('`')
}

const unwrapInlineCode = (val) => {
  const s = String(val ?? '').trim()
  return isInlineCode(s) ? s.slice(1, -1) : String(val ?? '')
}

/** Single-line MCQ option input with a </> single-line code toggle (`...`). */
export function McqOptionInput({ value, onChange, index, optionIndex, canRemove, onRemove }) {
  const codeActive = isInlineCode(value)
  const displayValue = codeActive ? unwrapInlineCode(value) : value

  const toggleCode = () => {
    const inner = unwrapInlineCode(value)
    onChange(codeActive ? inner : `\`${inner}\``)
  }

  const handleChange = (nextRaw) => {
    const cleaned = nextRaw.replace(/[\r\n]+/g, ' ')
    if (codeActive) {
      onChange(cleaned ? `\`${cleaned.replace(/`/g, '')}\`` : '``')
    } else {
      onChange(cleaned)
    }
  }

  return (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      <span className="wf-muted" style={{ width: 18 }}>{String.fromCharCode(97 + optionIndex)}.</span>
      <input
        className={inputCls}
        maxLength={300}
        aria-label={`Question ${index + 1} option ${optionIndex + 1}`}
        value={displayValue}
        onChange={(e) => handleChange(e.target.value)}
        placeholder={codeActive ? 'Single-line code option (e.g. printf("%d", x);)' : `Option ${optionIndex + 1}`}
        style={
          codeActive
            ? {
                fontFamily: CODE_FONT,
                fontSize: 12.5,
                background: '#1E1E1E',
                color: '#9CDCFE',
                borderColor: '#3E3E42',
              }
            : undefined
        }
      />
      <button
        type="button"
        title={codeActive ? 'Switch option to plain text' : 'Format option as single-line code'}
        aria-label={`Toggle code mode for question ${index + 1} option ${optionIndex + 1}`}
        aria-pressed={codeActive}
        onClick={toggleCode}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          height: 34,
          padding: '0 9px',
          borderRadius: 6,
          border: `1px solid ${codeActive ? '#2563eb' : 'var(--color-border-strong)'}`,
          background: codeActive ? '#1E1E1E' : 'var(--color-surface)',
          color: codeActive ? '#35D0BA' : 'var(--color-muted-foreground)',
          fontSize: 11.5,
          fontWeight: 600,
          cursor: 'pointer',
          flexShrink: 0,
        }}
      >
        <Code2 size={13} />
      </button>
      {canRemove && (
        <Button
          size="sm"
          variant="ghost"
          aria-label={`Remove option ${optionIndex + 1} of question ${index + 1}`}
          onClick={onRemove}
        >
          <Trash2 size={13} />
        </Button>
      )}
    </div>
  )
}

/**
 * Rich Answer editor for Practice Questions:
 * - Short / Long answer: mix Text blocks + VS Code Dark+ colourful Code Blocks.
 * - MCQ answer: text input with a single-line code (`...`) toggle button.
 */
export function QuestionAnswerEditor({ value = '', onChange, questionType, index }) {
  if (questionType === 'mcq') {
    const codeActive = isInlineCode(value)
    const displayValue = codeActive ? unwrapInlineCode(value) : value

    const toggleCode = () => {
      const inner = unwrapInlineCode(value)
      onChange(codeActive ? inner : `\`${inner}\``)
    }

    const handleChange = (nextRaw) => {
      const cleaned = nextRaw.replace(/[\r\n]+/g, ' ')
      if (codeActive) {
        onChange(cleaned ? `\`${cleaned.replace(/`/g, '')}\`` : '``')
      } else {
        onChange(cleaned)
      }
    }

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="wf-muted" style={{ fontSize: 11.5, fontWeight: 600 }}>
            Answer (optional · text or single-line code)
          </span>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <input
            className={inputCls}
            maxLength={MAX_ANSWER_LEN}
            aria-label={`Question ${index + 1} answer`}
            value={displayValue}
            onChange={(e) => handleChange(e.target.value)}
            placeholder={codeActive ? 'Single-line code answer (e.g. int *ptr = &x;)' : 'Answer (optional)'}
            style={
              codeActive
                ? {
                    fontFamily: CODE_FONT,
                    fontSize: 12.5,
                    background: '#1E1E1E',
                    color: '#9CDCFE',
                    borderColor: '#3E3E42',
                  }
                : undefined
            }
          />
          <button
            type="button"
            title={codeActive ? 'Switch answer to plain text' : 'Format answer as single-line code'}
            aria-label={`Toggle single-line code answer for question ${index + 1}`}
            aria-pressed={codeActive}
            onClick={toggleCode}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              height: 36,
              padding: '0 10px',
              borderRadius: 6,
              border: `1px solid ${codeActive ? '#2563eb' : 'var(--color-border-strong)'}`,
              background: codeActive ? '#1E1E1E' : 'var(--color-surface)',
              color: codeActive ? '#35D0BA' : 'var(--color-muted-foreground)',
              fontSize: 11.5,
              fontWeight: 600,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Code2 size={13} /> Code
          </button>
        </div>
      </div>
    )
  }

  const blocks = parseAnswerBlocks(value)
  const charCount = String(value || '').length

  const updateBlocks = (nextBlocks) => {
    const safe = nextBlocks.length ? nextBlocks : [{ kind: 'text', value: '' }]
    onChange(serializeAnswerBlocks(safe))
  }

  const updateBlock = (bIdx, patch) => {
    updateBlocks(blocks.map((b, n) => (n === bIdx ? { ...b, ...patch } : b)))
  }

  const moveBlock = (bIdx, step) => {
    const next = [...blocks]
    const [item] = next.splice(bIdx, 1)
    next.splice(bIdx + step, 0, item)
    updateBlocks(next)
  }

  const addBlock = (kind) => {
    const hasOnlyEmptyText = blocks.length === 1 && blocks[0].kind === 'text' && !blocks[0].value.trim()
    const newBlock = kind === 'code' ? { kind: 'code', lang: 'c', value: '' } : { kind: 'text', value: '' }
    updateBlocks(hasOnlyEmptyText && kind === 'code' ? [newBlock] : [...blocks, newBlock])
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        padding: 10,
        borderRadius: 8,
        border: '1px solid var(--color-border-strong)',
        background: 'var(--color-surface-2)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-foreground)' }}>
          Answer (optional · Text + Code Blocks)
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="wf-muted" style={{ fontSize: 11 }}>{charCount}/{MAX_ANSWER_LEN}</span>
          <Button size="sm" variant="outline" onClick={() => addBlock('text')}>
            <Plus size={12} style={{ marginRight: 3 }} /> Text
          </Button>
          <Button size="sm" variant="outline" onClick={() => addBlock('code')}>
            <Code2 size={12} style={{ marginRight: 4 }} /> Code Block
          </Button>
        </div>
      </div>

      {blocks.map((b, bIdx) => (
        <div
          key={`${b.kind}-${bIdx}`}
          style={{
            borderRadius: 8,
            border: `1px solid ${b.kind === 'code' ? '#2D2D30' : 'var(--color-border)'}`,
            overflow: 'hidden',
            background: b.kind === 'code' ? '#1E1E1E' : 'var(--color-surface)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 8px',
              background: b.kind === 'code' ? '#252526' : 'var(--color-surface-3)',
              borderBottom: `1px solid ${b.kind === 'code' ? '#2D2D30' : 'var(--color-border)'}`,
              fontSize: 11.5,
            }}
          >
            {b.kind === 'code' ? (
              <>
                <Code2 size={13} style={{ color: '#35D0BA' }} />
                <span style={{ color: '#D4D4D4', fontWeight: 600 }}>Code Block</span>
                <select
                  aria-label={`Question ${index + 1} answer code block ${bIdx + 1} language`}
                  value={b.lang || 'c'}
                  onChange={(e) => updateBlock(bIdx, { lang: e.target.value })}
                  style={{
                    background: '#1E1E1E',
                    color: '#9CDCFE',
                    border: '1px solid #3E3E42',
                    borderRadius: 4,
                    padding: '2px 6px',
                    fontSize: 11.5,
                  }}
                >
                  {LANGUAGES.map(([k, lbl]) => (
                    <option key={k} value={k}>{lbl}</option>
                  ))}
                </select>
              </>
            ) : (
              <>
                <FileText size={13} className="wf-muted" />
                <span className="wf-muted" style={{ fontWeight: 600 }}>Text</span>
              </>
            )}
            <span style={{ flex: 1 }} />
            {blocks.length > 1 && (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={bIdx === 0}
                  aria-label="Move answer block up"
                  onClick={() => moveBlock(bIdx, -1)}
                  style={b.kind === 'code' ? { color: '#D4D4D4' } : undefined}
                >
                  <ArrowUp size={12} />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={bIdx === blocks.length - 1}
                  aria-label="Move answer block down"
                  onClick={() => moveBlock(bIdx, 1)}
                  style={b.kind === 'code' ? { color: '#D4D4D4' } : undefined}
                >
                  <ArrowDown size={12} />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Remove answer block"
                  onClick={() => updateBlocks(blocks.filter((_, n) => n !== bIdx))}
                  style={b.kind === 'code' ? { color: '#F48771' } : undefined}
                >
                  <Trash2 size={12} />
                </Button>
              </>
            )}
          </div>

          {b.kind === 'code' ? (
            <CodeSyntaxEditor
              value={b.value}
              language={b.lang || 'c'}
              minHeight={questionType === 'long' ? 140 : 105}
              maxHeight={320}
              ariaLabel={`Question ${index + 1} answer code block ${bIdx + 1}`}
              placeholder="// Write colourful syntax-highlighted code here..."
              onChange={(val) => updateBlock(bIdx, { value: val })}
            />
          ) : (
            <textarea
              className={inputCls}
              style={{
                border: 0,
                borderRadius: 0,
                minHeight: questionType === 'long' ? 76 : 52,
                resize: 'vertical',
              }}
              aria-label={`Question ${index + 1} answer text block ${bIdx + 1}`}
              value={b.value}
              onChange={(e) => updateBlock(bIdx, { value: e.target.value })}
              placeholder="Write answer explanation (optional)..."
            />
          )}
        </div>
      ))}
    </div>
  )
}

/** Renders text + colourful VS Code Dark+ code blocks / inline code for QuestionsView. */
export function RichAnswerView({ text, inline = false }) {
  const src = String(text ?? '')
  if (!src) return null

  if (inline || !src.includes('```')) {
    if (isInlineCode(src)) {
      return (
        <code
          style={{
            fontFamily: CODE_FONT,
            fontSize: '0.9em',
            background: '#1E1E1E',
            color: '#9CDCFE',
            padding: '2px 6px',
            borderRadius: 4,
          }}
        >
          {unwrapInlineCode(src)}
        </code>
      )
    }
    return <span style={{ whiteSpace: 'pre-wrap' }}>{src}</span>
  }

  const blocks = parseAnswerBlocks(src)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
      {blocks.map((b, idx) =>
        b.kind === 'code' ? (
          <pre
            key={idx}
            className="wf-code-block"
            style={{
              margin: 0,
              padding: '10px 12px',
              borderRadius: 8,
              background: '#1E1E1E',
              color: '#D4D4D4',
              fontFamily: CODE_FONT,
              fontSize: 12.5,
              lineHeight: 1.55,
              overflowX: 'auto',
            }}
          >
            <code dangerouslySetInnerHTML={{ __html: highlightCodeHtml(b.value) }} />
          </pre>
        ) : (
          <div key={idx} style={{ whiteSpace: 'pre-wrap' }}>{b.value}</div>
        ),
      )}
    </div>
  )
}
