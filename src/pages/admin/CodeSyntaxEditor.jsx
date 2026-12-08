import { useMemo, useRef } from 'react'

const FONT_STACK = "'Cascadia Code', 'Fira Code', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"

// VS Code Dark+ palette
const C = {
  bg: '#1E1E1E',
  gutterBorder: '#2D2D30',
  lineNum: '#858585',
  text: '#D4D4D4',
  comment: '#6A9955',
  bracket: '#808080',
  tag: '#569CD6',
  attr: '#9CDCFE',
  string: '#CE9178',
  number: '#B5CEA8',
  keyword: '#C586C0',
  decl: '#569CD6',
  func: '#DCDCAA',
  cssSelector: '#D7BA7D',
  cssProp: '#9CDCFE',
}

function span(key, text, color, italic = false) {
  return (
    <span key={key} style={{ color, fontStyle: italic ? 'italic' : undefined }}>
      {text}
    </span>
  )
}

function tokenizeJs(code, keyPrefix) {
  const out = []
  const re = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:const|let|var|function|class|new|typeof|instanceof|in|of|this|super|true|false|null|undefined|void|delete)\b|\b(?:return|if|else|for|while|do|switch|case|default|break|continue|try|catch|finally|throw|async|await|import|export|from|as)\b|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][\w$]*(?=\s*\())/g
  let last = 0
  let m
  let idx = 0
  while ((m = re.exec(code)) !== null) {
    if (m.index > last) out.push(code.slice(last, m.index))
    const tok = m[0]
    const k = `${keyPrefix}-js-${idx++}`
    if (tok.startsWith('/*') || tok.startsWith('//')) {
      out.push(span(k, tok, C.comment, true))
    } else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`')) {
      out.push(span(k, tok, C.string))
    } else if (/^\d/.test(tok)) {
      out.push(span(k, tok, C.number))
    } else if (/^(?:const|let|var|function|class|new|typeof|instanceof|in|of|this|super|true|false|null|undefined|void|delete)$/.test(tok)) {
      out.push(span(k, tok, C.decl))
    } else if (/^(?:return|if|else|for|while|do|switch|case|default|break|continue|try|catch|finally|throw|async|await|import|export|from|as)$/.test(tok)) {
      out.push(span(k, tok, C.keyword))
    } else {
      out.push(span(k, tok, C.func))
    }
    last = re.lastIndex
  }
  if (last < code.length) out.push(code.slice(last))
  return out
}

function tokenizeCss(code, keyPrefix) {
  const out = []
  const re = /(\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|@[A-Za-z-]+|[a-zA-Z-]+(?=\s*:)|#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|em|vh|vw|%|s|ms|deg|fr)?\b|[.#]?[A-Za-z_-][\w-]*(?=[^{};]*\{))/g
  let last = 0
  let m
  let idx = 0
  while ((m = re.exec(code)) !== null) {
    if (m.index > last) out.push(code.slice(last, m.index))
    const tok = m[0]
    const k = `${keyPrefix}-css-${idx++}`
    if (tok.startsWith('/*')) {
      out.push(span(k, tok, C.comment, true))
    } else if (tok.startsWith('"') || tok.startsWith("'")) {
      out.push(span(k, tok, C.string))
    } else if (tok.startsWith('@')) {
      out.push(span(k, tok, C.keyword))
    } else if (/^#[0-9a-fA-F]{3,8}$/.test(tok) || /^\d/.test(tok)) {
      out.push(span(k, tok, C.number))
    } else if (code.slice(re.lastIndex).match(/^\s*:/)) {
      out.push(span(k, tok, C.cssProp))
    } else {
      out.push(span(k, tok, C.cssSelector))
    }
    last = re.lastIndex
  }
  if (last < code.length) out.push(code.slice(last))
  return out
}

function tokenizeTag(tagText, keyPrefix) {
  const out = []
  const m = tagText.match(/^(<\/?|<!)([A-Za-z0-9:-]+)?([\s\S]*?)(\/?>)$/)
  if (!m) return [tagText]
  const [, open, name = '', attrs = '', close] = m
  out.push(span(`${keyPrefix}-o`, open, C.bracket))
  if (name) out.push(span(`${keyPrefix}-n`, name, C.tag))

  if (attrs) {
    const attrRe = /(\s+|[A-Za-z_:][\w:.-]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|=)/g
    let last = 0
    let am
    let i = 0
    while ((am = attrRe.exec(attrs)) !== null) {
      if (am.index > last) out.push(attrs.slice(last, am.index))
      const tok = am[0]
      const ak = `${keyPrefix}-a-${i++}`
      if (/^\s+$/.test(tok) || tok === '=') {
        out.push(tok)
      } else if (tok.startsWith('"') || tok.startsWith("'")) {
        out.push(span(ak, tok, C.string))
      } else {
        out.push(span(ak, tok, C.attr))
      }
      last = attrRe.lastIndex
    }
    if (last < attrs.length) out.push(attrs.slice(last))
  }

  out.push(span(`${keyPrefix}-c`, close, C.bracket))
  return out
}

function tokenizeHtmlCssJs(source) {
  if (!source) return []
  const out = []
  const re = /(<!--[\s\S]*?-->|<style\b[^>]*>[\s\S]*?<\/style>|<script\b[^>]*>[\s\S]*?<\/script>|<\/?[A-Za-z!][^>]*>)/gi
  let last = 0
  let m
  let idx = 0

  while ((m = re.exec(source)) !== null) {
    if (m.index > last) out.push(source.slice(last, m.index))
    const tok = m[0]
    const k = `tok-${idx++}`

    if (tok.startsWith('<!--')) {
      out.push(span(k, tok, C.comment, true))
    } else if (/^<style\b/i.test(tok)) {
      const innerMatch = tok.match(/^(<style\b[^>]*>)([\s\S]*?)(<\/style>)$/i)
      if (innerMatch) {
        out.push(...tokenizeTag(innerMatch[1], `${k}-open`))
        out.push(...tokenizeCss(innerMatch[2], `${k}-body`))
        out.push(...tokenizeTag(innerMatch[3], `${k}-close`))
      } else {
        out.push(...tokenizeTag(tok, k))
      }
    } else if (/^<script\b/i.test(tok)) {
      const innerMatch = tok.match(/^(<script\b[^>]*>)([\s\S]*?)(<\/script>)$/i)
      if (innerMatch) {
        out.push(...tokenizeTag(innerMatch[1], `${k}-open`))
        out.push(...tokenizeJs(innerMatch[2], `${k}-body`))
        out.push(...tokenizeTag(innerMatch[3], `${k}-close`))
      } else {
        out.push(...tokenizeTag(tok, k))
      }
    } else {
      out.push(...tokenizeTag(tok, k))
    }
    last = re.lastIndex
  }

  if (last < source.length) out.push(source.slice(last))
  return out
}

function tokenizeProgramming(code, keyPrefix = 'prog') {
  const out = []
  const re = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:auto|break|case|char|const|continue|default|do|double|else|enum|extern|float|for|goto|if|inline|int|long|register|restrict|return|short|signed|sizeof|static|struct|switch|typedef|union|unsigned|void|volatile|while|bool|true|false|null|nullptr|None|True|False|def|class|import|from|as|elif|pass|raise|try|except|finally|with|lambda|yield|async|await|let|var|function|new|typeof|instanceof|export|SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|JOIN|ON|GROUP|BY|ORDER|LIMIT)\b|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][\w]*(?=\s*\())/g
  let last = 0
  let m
  let idx = 0
  while ((m = re.exec(code)) !== null) {
    if (m.index > last) out.push(code.slice(last, m.index))
    const tok = m[0]
    const k = `${keyPrefix}-${idx++}`
    if (tok.startsWith('/*') || tok.startsWith('//') || (tok.startsWith('#') && !/^#\s*(?:include|define|ifdef|ifndef|endif|pragma)\b/.test(tok))) {
      out.push(span(k, tok, C.comment, true))
    } else if (tok.startsWith('#')) {
      out.push(span(k, tok, C.keyword))
    } else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`')) {
      out.push(span(k, tok, C.string))
    } else if (/^\d/.test(tok)) {
      out.push(span(k, tok, C.number))
    } else if (/^(?:auto|char|const|double|enum|extern|float|inline|int|long|register|restrict|short|signed|sizeof|static|struct|typedef|union|unsigned|void|volatile|bool|true|false|null|nullptr|None|True|False|let|var|function|class|def)$/.test(tok)) {
      out.push(span(k, tok, C.decl))
    } else if (/^(?:break|case|continue|default|do|else|for|goto|if|return|switch|while|import|from|as|elif|pass|raise|try|except|finally|with|lambda|yield|async|await|new|typeof|instanceof|export|SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|JOIN|ON|GROUP|BY|ORDER|LIMIT)$/.test(tok)) {
      out.push(span(k, tok, C.keyword))
    } else {
      out.push(span(k, tok, C.func))
    }
    last = re.lastIndex
  }
  if (last < code.length) out.push(code.slice(last))
  return out
}

function highlightCodeSnippet(code, language = 'html') {
  if (!code) return null
  const lang = String(language || 'html').toLowerCase()
  if (lang === 'html' || lang === 'xml' || lang === 'css' || lang === 'js' || lang === 'javascript') {
    return lang === 'js' || lang === 'javascript' ? tokenizeJs(code, 'code') : tokenizeHtmlCssJs(code)
  }
  return tokenizeProgramming(code, 'code')
}

/**
 * VS Code Dark+ style syntax-highlighted code editor
 * using a synchronized pre/code backdrop under a transparent textarea.
 */
export default function CodeSyntaxEditor({
  value,
  onChange,
  placeholder,
  ariaLabel,
  language = 'html',
  minHeight = 360,
  maxHeight = 560,
}) {
  const preRef = useRef(null)
  const gutterRef = useRef(null)

  const highlighted = useMemo(() => highlightCodeSnippet(value || '', language), [value, language])
  const lineCount = useMemo(() => Math.max(1, (value || '').split('\n').length), [value])

  const syncScroll = (e) => {
    const { scrollTop, scrollLeft } = e.target
    if (preRef.current) {
      preRef.current.scrollTop = scrollTop
      preRef.current.scrollLeft = scrollLeft
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = scrollTop
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault()
      const el = e.target
      const start = el.selectionStart
      const end = el.selectionEnd
      const next = `${value.slice(0, start)}  ${value.slice(end)}`
      onChange(next)
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 2
      })
    }
  }

  const sharedTypography = {
    fontFamily: FONT_STACK,
    fontSize: 13,
    lineHeight: 1.6,
    letterSpacing: 'normal',
    tabSize: 2,
    padding: '14px 16px',
    margin: 0,
    border: 0,
    boxSizing: 'border-box',
    whiteSpace: 'pre-wrap',
    wordWrap: 'break-word',
    overflowWrap: 'break-word',
  }

  return (
    <div
      style={{
        display: 'flex',
        position: 'relative',
        background: C.bg,
        minHeight,
        maxHeight,
        overflow: 'hidden',
      }}
    >
      {/* Line numbers gutter */}
      <div
        ref={gutterRef}
        aria-hidden="true"
        style={{
          width: 44,
          flexShrink: 0,
          padding: '14px 8px 14px 4px',
          background: C.bg,
          borderRight: `1px solid ${C.gutterBorder}`,
          color: C.lineNum,
          fontFamily: FONT_STACK,
          fontSize: 12,
          lineHeight: '20.8px',
          textAlign: 'right',
          userSelect: 'none',
          overflow: 'hidden',
        }}
      >
        {Array.from({ length: lineCount }, (_, i) => (
          <div key={i}>{i + 1}</div>
        ))}
      </div>

      {/* Synchronized Highlight Backdrop + Transparent Textarea */}
      <div style={{ position: 'relative', flex: 1, minWidth: 0, minHeight }}>
        <pre
          ref={preRef}
          aria-hidden="true"
          style={{
            ...sharedTypography,
            position: 'absolute',
            inset: 0,
            color: C.text,
            background: 'transparent',
            pointerEvents: 'none',
            overflow: 'hidden',
            zIndex: 1,
          }}
        >
          {value ? (
            <>
              {highlighted}
              {value.endsWith('\n') ? '\n' : ''}
            </>
          ) : (
            <span style={{ color: '#6A737D' }}>{placeholder}</span>
          )}
        </pre>

        <textarea
          aria-label={ariaLabel}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onScroll={syncScroll}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          style={{
            ...sharedTypography,
            position: 'relative',
            width: '100%',
            height: '100%',
            minHeight,
            color: 'transparent',
            caretColor: '#AEAFAD',
            background: 'transparent',
            outline: 'none',
            resize: 'vertical',
            overflow: 'auto',
            zIndex: 2,
          }}
        />
      </div>
    </div>
  )
}
