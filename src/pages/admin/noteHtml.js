/**
 * Helpers for note HTML in the CRM. The API rebuilds every saved note from its own allow list;
 * `cleanPastedHtml` applies the same idea to pasted text so the editor shows what will be saved.
 */
import { API_BASE_URL } from '@/services/apiClient'
import { highlightCodeHtml } from './codeHighlight'

const KEEP = new Set(['P', 'BR', 'HR', 'H2', 'H3', 'H4', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'SUP', 'SUB', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'CODE', 'DIV', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'FIGURE', 'FIGCAPTION', 'A', 'IMG', 'MARK'])
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'SVG', 'META', 'LINK', 'TITLE'])
const RENAME = { H1: 'H2', H5: 'H4', H6: 'H4' }

export function cleanPastedHtml(html) {
  const source = new DOMParser().parseFromString(html, 'text/html')
  const out = document.createElement('div')
  const walk = (from, to) => {
    for (const node of from.childNodes) {
      if (node.nodeType === 3) to.appendChild(document.createTextNode(node.textContent))
      if (node.nodeType !== 1) continue
      const tag = RENAME[node.tagName] || node.tagName
      if (DROP.has(tag)) continue
      if (!KEEP.has(tag)) {
        walk(node, to)
        continue
      }
      if (tag === 'IMG') {
        const src = node.getAttribute('src') || ''
        if (!/^https:\/\//i.test(src)) continue
        const img = document.createElement('img')
        img.setAttribute('src', src)
        img.setAttribute('alt', node.getAttribute('alt') || '')
        to.appendChild(img)
        continue
      }
      const el = document.createElement(tag)
      for (const name of tag === 'A' ? ['href'] : tag === 'TD' || tag === 'TH' ? ['colspan', 'rowspan'] : []) {
        const value = node.getAttribute(name)
        if (value && (name !== 'href' || /^https?:\/\//i.test(value))) el.setAttribute(name, value)
      }
      walk(node, el)
      to.appendChild(el)
    }
  }
  walk(source.body, out)
  return out.innerHTML
}

/** Images kept on the API's own disk have a relative address; show them from the API. */
export const apiImageUrl = (url) => (API_BASE_URL && url.startsWith('/api/media/') ? `${API_BASE_URL}${url}` : url)
export const withApiImages = (html) => (API_BASE_URL ? String(html || '').replaceAll('src="/api/media/', `src="${API_BASE_URL}/api/media/`) : String(html || ''))
export const withoutApiImages = (html) => (API_BASE_URL ? String(html || '').replaceAll(`src="${API_BASE_URL}/api/media/`, 'src="/api/media/') : String(html || ''))

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const list = (title, items) => (items?.length ? `<h3>${title}</h3><ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '')

/** Questions for the reader: answers and hints stay out of the printed page. */
const questionList = (questions) =>
  questions?.length
    ? `<h3>Practice questions</h3><ol>${questions
        .map((q) => `<li>${esc(q.text).replace(/\n/g, '<br>')}${q.type === 'mcq' ? `<ol type="a">${q.options.map((o) => `<li>${esc(o)}</li>`).join('')}</ol>` : ''}</li>`)
        .join('')}</ol>`
    : ''

/** Prints one note on clean A4 pages (the browser's "Save as PDF" works from the same dialog). */
export function printNote(doc, line) {
  const videos = (doc.videos || []).map((v) => `<li>${esc(v.title || 'Video')}: https://youtu.be/${esc(v.videoId)}</li>`).join('')
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(doc.title)}</title><style>
    @page { margin: 16mm 14mm }
    body { font: 12pt/1.55 Georgia, 'Noto Serif', serif; color: #111; margin: 0 }
    .brand { font: 600 9pt system-ui, sans-serif; color: #555; text-transform: uppercase; letter-spacing: .06em }
    h1 { font-size: 20pt; margin: 4px 0 } .meta { font: 9.5pt system-ui, sans-serif; color: #444; border-bottom: 1.5px solid #111; padding-bottom: 8px; margin-bottom: 14px }
    h2 { font-size: 15pt } h3 { font-size: 13pt } h2, h3, h4 { break-after: avoid }
    table { border-collapse: collapse; width: 100% } td, th { border: 1px solid #888; padding: 5px 7px; vertical-align: top }
    img { max-width: 100%; height: auto } img, tr, blockquote { break-inside: avoid }
    blockquote { margin: 10px 0; padding-left: 12px; border-left: 3px solid #999 }
    pre { white-space: pre-wrap; background: #f8fafc; color: #0f172a; border: 1px solid #cbd5e1; border-left: 3.5px solid #0284c7; border-radius: 6px; padding: 10px 12px; font-size: 9.8pt; line-height: 1.55; -webkit-print-color-adjust: exact; print-color-adjust: exact }
    pre *, code { font-family: Consolas, ui-monospace, monospace; -webkit-print-color-adjust: exact; print-color-adjust: exact }
    .wf-tok-comment { color: #64748b; font-style: italic }
    .wf-tok-pp { color: #be185d; font-weight: 600 }
    .wf-tok-str { color: #15803d }
    .wf-tok-kw { color: #7e22ce; font-weight: 600 }
    .wf-tok-type { color: #0369a1; font-weight: 600 }
    .wf-tok-fn { color: #b45309; font-weight: 600 }
    .wf-tok-num { color: #c2410c }
    p:empty::before { content: '\\00a0' } td p, th p { margin: 0 } li p { margin: 0 0 3px } hr { border: 0; border-top: 1px solid #999 }
    mark { color: inherit; -webkit-print-color-adjust: exact; print-color-adjust: exact }
    ul[data-type="taskList"] { list-style: none; padding-left: 4px } li[data-type="taskItem"] { display: flex; gap: 8px }
    li[data-type="taskItem"]::before { content: '\\2610' } li[data-type="taskItem"][data-checked="true"]::before { content: '\\2611' }
    img[data-size="small"] { width: 35% } img[data-size="medium"] { width: 60% }
    img[data-align="center"] { display: block; margin-left: auto; margin-right: auto } img[data-align="right"] { display: block; margin-left: auto }
  </style></head><body>
    <div class="brand">Wellfind Academic · ${esc(doc.contentType)}</div>
    <h1>${esc(doc.title)}</h1><div class="meta">${esc(line)}</div>
    ${doc.intro ? `<p><b>${esc(doc.intro)}</b></p>` : ''}
    ${list('What you will learn', doc.learnPoints)}
    ${highlightCodeHtml(withApiImages(doc.body))}
    ${list('Key points', doc.keyPoints)}
    ${videos ? `<h3>Videos</h3><ul>${videos}</ul>` : ''}
    ${questionList(doc.questions)}
  </body></html>`

  const frame = document.createElement('iframe')
  Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' })
  document.body.appendChild(frame)
  const win = frame.contentWindow
  win.document.open()
  win.document.write(html)
  win.document.close()
  const images = [...win.document.images].map((img) => (img.complete ? null : new Promise((done) => { img.onload = done; img.onerror = done })))
  Promise.race([Promise.all(images), new Promise((done) => setTimeout(done, 4000))]).then(() => {
    win.focus()
    win.print()
    setTimeout(() => frame.remove(), 1000)
  })
}
