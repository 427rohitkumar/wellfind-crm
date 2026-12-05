export const WEB_BASE = (
  import.meta.env.VITE_PUBLIC_WEB_URL ||
  (typeof window !== 'undefined' && window.location.hostname === 'localhost' ? 'http://localhost:3000' : 'https://wellfindacademic.com')
).replace(/\/+$/, '')

const bareHost = (url) => new URL(url).hostname.replace(/^www\./, '')

/** The paper as a student receives it: no correct options or answer keys. */
function studentPaper(doc) {
  return {
    code: doc.code,
    title: doc.title,
    studentClass: doc.studentClass,
    durationMinutes: Number(doc.durationMinutes || 45),
    totalMarks: Number(doc.totalMarks || 100),
    instructions: doc.instructions || '',
    sections: (doc.sections || []).map((s) => ({
      category: s.category,
      title: s.title,
      instructions: s.instructions || '',
      questions: (s.questions || []).map((q) => ({
        prompt: q.prompt,
        marks: Number(q.marks ?? 1),
        questionType: q.questionType || 'objective',
        subType: q.subType || q.pattern || 'mcq',
        options: Array.isArray(q.options) ? q.options : [],
        answerLines: Number(q.answerLines || 4),
      })),
    })),
  }
}

let stopListening = null

/** Opens the website's demo preview in a new tab and hands it the paper once the tab asks for it. */
export function openWebPreview(doc) {
  stopListening?.()
  let tab = null
  const onMessage = (event) => {
    if (!tab || event.source !== tab || event.data?.type !== 'wf-preview-ready') return
    if (bareHost(event.origin) !== bareHost(WEB_BASE)) return
    tab.postMessage({ type: 'wf-preview-paper', paper: studentPaper(doc) }, event.origin)
  }
  window.addEventListener('message', onMessage)
  stopListening = () => window.removeEventListener('message', onMessage)
  tab = window.open(`${WEB_BASE}/test/preview`, '_blank')
  return Boolean(tab)
}
