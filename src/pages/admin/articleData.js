/** Choices and helpers of the article parts of a study note. */
export const QUESTION_TYPES = [['mcq', 'Multiple choice'], ['short', 'Short answer'], ['long', 'Long answer']]
export const MAX_QUESTIONS = 60
export const MAX_SECTIONS = 40

export const blankQuestion = (type = 'mcq') => ({
  type,
  mcqMode: type === 'mcq' ? 'dynamic' : undefined,
  minWords: type === 'long' ? 50 : type === 'short' ? 15 : undefined,
  text: '',
  options: type === 'mcq' ? ['', '', '', ''] : [],
  answer: '',
  hint: '',
})

export const SECTION_FORMATS = [
  { key: 'english', field: 'body', label: 'English', shortLabel: 'English', hint: 'Standard English explanation' },
  { key: 'hinglish', field: 'hinglishBody', label: 'Hinglish', shortLabel: 'Hinglish', hint: 'Hindi written in English script' },
  { key: 'summary', field: 'summaryBody', label: 'Quick Summary', shortLabel: 'Quick Summary', hint: 'Bullet points for fast revision' },
]

export function hasSectionFormatContent(section, field = 'body') {
  const raw = String(section?.[field] || '')
  return raw.replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').trim().length > 0
}

export function getSectionFormatHtml(section, formatKey = 'english') {
  if (!section) return ''
  const meta = SECTION_FORMATS.find((f) => f.key === formatKey) || SECTION_FORMATS[0]
  return String(section[meta.field] || '')
}

export const blankSection = (index = 1) => ({
  id: `sec-${Date.now()}-${index}`,
  title: '',
  body: '',
  hinglishBody: '',
  summaryBody: '',
  audioUrl: '',
  audioSrtName: '',
  audioSync: [],
  playerUrl: '',
  playerName: '',
})

function parseSrtTimestamp(raw) {
  const m = String(raw || '').trim().match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/)
  if (!m) return null
  const hh = Number(m[1])
  const mm = Number(m[2])
  const ss = Number(m[3])
  const ms = Number(m[4].padEnd(3, '0'))
  return Math.round((hh * 3600 + mm * 60 + ss + ms / 1000) * 1000) / 1000
}

/** Parses standard .srt subtitle text into [{ start, end, text }] cues sorted by start time. */
export function parseSrt(srtText) {
  const normalized = String(srtText || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim()
  if (!normalized) return []
  const blocks = normalized.split(/\n{2,}/)
  const cues = []
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean)
    if (lines.length < 2) continue
    const timeIdx = lines.findIndex((l) => l.includes('-->'))
    if (timeIdx === -1) continue
    const [rawStart, rawEnd] = lines[timeIdx].split('-->').map((s) => s.trim().split(/\s+/)[0])
    const start = parseSrtTimestamp(rawStart)
    const end = parseSrtTimestamp(rawEnd)
    if (start === null || end === null) continue
    const text = lines
      .slice(timeIdx + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (!text) continue
    cues.push({ start, end: Math.max(start, end), text })
  }
  return cues.sort((a, b) => a.start - b.start)
}

export function formatCueTime(sec) {
  const total = Math.max(0, Number(sec) || 0)
  const mins = Math.floor(total / 60)
  const secs = Math.floor(total % 60)
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

/** One point on each line. */
export const toLines = (text) => String(text || '').split('\n').map((l) => l.trim()).filter(Boolean)

/**
 * Splits a single HTML body into topic sections (slides) using <h2>, <h3>, or <hr> boundaries.
 * Used both by the CRM Reader/Editor and as a 1-click converter for existing single-page modules.
 */
export function splitHtmlIntoSections(html, fallbackTitle = 'Overview') {
  const raw = String(html || '').trim()
  if (!raw) return []

  if (typeof DOMParser !== 'undefined') {
    try {
      const doc = new DOMParser().parseFromString(`<div>${raw}</div>`, 'text/html')
      const root = doc.body.firstElementChild
      if (root) {
        const children = Array.from(root.childNodes)
        const h2Count = children.filter((n) => n.nodeName === 'H2').length
        const h3Count = children.filter((n) => n.nodeName === 'H3').length
        const splitTag = h2Count >= 2 ? 'H2' : h3Count >= 2 ? 'H3' : null

        if (splitTag) {
          const sections = []
          let currentTitle = fallbackTitle
          let currentNodes = []

          const flush = () => {
            const body = currentNodes
              .map((n) => (n.nodeType === 1 ? n.outerHTML : n.textContent || ''))
              .join('')
              .trim()
            if (body) {
              sections.push({
                id: `sec-${sections.length + 1}`,
                title: currentTitle || `Section ${sections.length + 1}`,
                body,
                hinglishBody: '',
                summaryBody: '',
              })
            }
          }

          for (const node of children) {
            if (node.nodeName === splitTag) {
              flush()
              currentTitle = (node.textContent || '').trim() || `Section ${sections.length + 1}`
              currentNodes = []
            } else {
              currentNodes.push(node)
            }
          }
          flush()
          if (sections.length > 0) return sections
        }
      }
    } catch {
      // Fallback below if DOMParser fails
    }
  }

  return [{ id: 'sec-1', title: fallbackTitle, body: raw, hinglishBody: '', summaryBody: '' }]
}

/** Returns explicit sections when present, or auto-split sections from body HTML, with a dedicated final Practice Questions section when questions exist. */
export function getLessonSections(doc) {
  if (!doc) return []
  const base =
    Array.isArray(doc.sections) && doc.sections.length > 0
      ? [...doc.sections]
      : splitHtmlIntoSections(doc.body, doc.title || 'Overview')

  if (Array.isArray(doc.questions) && doc.questions.length > 0) {
    base.push({
      id: 'sec-practice-questions',
      title: 'Practice Questions',
      body: '',
      isQuestionsSection: true,
    })
  }
  return base
}
