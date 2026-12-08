/**
 * Shared syntax-highlighting rules for code blocks across TipTap NoteEditor and all React course/article readers.
 */
export const CODE_TOKEN_RULES = [
  { cls: 'wf-tok-comment', re: /\/\/[^\n]*|\/\*[\s\S]*?\*\//g },
  { cls: 'wf-tok-pp', re: /#\s*(?:include|define|ifdef|ifndef|endif|pragma)\b[^\n]*/g },
  { cls: 'wf-tok-str', re: /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g },
  { cls: 'wf-tok-kw', re: /\b(?:return|if|else|switch|case|default|break|continue|while|do|for|const|struct|union|enum|typedef|static|sizeof|true|false|null|nullptr|undefined|function|let|var|import|export|from|class|def|async|await|try|catch|finally|throw|new|extends|super|this|typeof|instanceof)\b/g },
  { cls: 'wf-tok-type', re: /\b(?:int|float|double|char|void|bool|boolean|long|short|unsigned|signed|size_t|string|auto|JSX|React)\b/g },
  { cls: 'wf-tok-fn', re: /\b([a-zA-Z_]\w*)(?=\s*\()/g },
  { cls: 'wf-tok-num', re: /\b\d+(?:\.\d+)?\b/g },
]

export function findCodeTokens(text) {
  const spans = []
  for (const { cls, re } of CODE_TOKEN_RULES) {
    re.lastIndex = 0
    let m
    while ((m = re.exec(text)) !== null) {
      const start = m.index
      const end = start + m[0].length
      if (spans.some((s) => start < s.end && end > s.start)) continue
      spans.push({ start, end, cls })
    }
  }
  return spans.sort((a, b) => a.start - b.start)
}

const escHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const decodeEntities = (s) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')

export function highlightCodeText(text) {
  const spans = findCodeTokens(text)
  if (!spans.length) return escHtml(text)
  let out = ''
  let cursor = 0
  for (const { start, end, cls } of spans) {
    if (start > cursor) out += escHtml(text.slice(cursor, start))
    out += `<span class="${cls}">${escHtml(text.slice(start, end))}</span>`
    cursor = end
  }
  if (cursor < text.length) out += escHtml(text.slice(cursor))
  return out
}

/** Highlights every `<pre><code>...</code></pre>` or `<pre>...</pre>` block inside an HTML string. */
export function highlightCodeHtml(html) {
  if (!html || typeof html !== 'string') return html
  return html.replace(/<pre(?:\s[^>]*)?>([\s\S]*?)<\/pre>/gi, (full, inner) => {
    const codeMatch = inner.match(/^\s*<code(?:\s[^>]*)?>([\s\S]*?)<\/code>\s*$/i)
    const raw = codeMatch ? codeMatch[1] : inner
    // Skip if already containing custom spans
    if (/<span\s/i.test(raw)) return full
    const plain = decodeEntities(raw.replace(/<[^>]+>/g, ''))
    return `<pre><code>${highlightCodeText(plain)}</code></pre>`
  })
}
