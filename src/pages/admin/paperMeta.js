/**
 * Two kinds of paper that never mix:
 * Growth Check-up (paid admission assessment, four Wellfind areas) and Academic (class and subject tests).
 * A Growth Check-up paper's area follows from its sections: one area = that area, several = combined.
 */
export const CATEGORY_OPTIONS = [
  { value: 'psychology', label: 'Psychology Test' },
  { value: 'interest', label: 'Interest' },
  { value: 'creativity', label: 'Creativity' },
  { value: 'academic', label: 'Academic' },
]

export const PAPER_TYPES = [
  { value: 'combined', label: 'Combined', desc: 'Several areas in one paper', variant: 'info' },
  { value: 'psychology', label: 'Psychology', desc: 'Only IQ, memory, focus & mindset', variant: 'info' },
  { value: 'interest', label: 'Interest', desc: 'Only curiosity, hobbies & aptitude', variant: 'warning' },
  { value: 'creativity', label: 'Creativity', desc: 'Only problem solving & imagination', variant: 'success' },
  { value: 'academic', label: 'Academic', desc: 'Only subject or topic tests', variant: 'neutral' },
]

export const SUBJECT_SUGGESTIONS = ['Mathematics', 'Science', 'English', 'Hindi', 'Social Science', 'Computer', 'EVS', 'General Knowledge']

export const MODE_LABELS = { physical: 'Offline', digital: 'Online', both: 'Both' }

export const PAPER_STATUS = {
  draft: { label: 'Draft', variant: 'warning' },
  pending_review: { label: 'Waiting for approval', variant: 'info' },
  published: { label: 'Published', variant: 'success' },
  rejected: { label: 'Sent back', variant: 'danger' },
  archived: { label: 'Archived', variant: 'neutral' },
}

export const statusInfo = (value) => PAPER_STATUS[value] || PAPER_STATUS.draft

/** Half yearly and annual papers cover the whole syllabus: approval for teachers, no chapter needed. */
export const WHOLE_SYLLABUS = ['half_yearly', 'annual']

export const needsApproval = (paper) => paper.testCategory === 'academic' && WHOLE_SYLLABUS.includes(paper.testType)

export const BOARDS = ['CBSE', 'ICSE', 'Bihar Board']

/** Where a teacher paper stands with the shared library. */
export const LIBRARY_STATUS = {
  requested: { label: 'Sent to library', variant: 'info' },
  shared: { label: 'In library', variant: 'success' },
  declined: { label: 'Not kept in library', variant: 'warning' },
}

/** One key per school subject, matching the API (`lib/syllabus.ts`). */
export function subjectKey(raw) {
  const text = String(raw || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim()
  if (/social|\bsst\b/.test(text)) return 'social science'
  if (/math/.test(text)) return 'mathematics'
  if (/computer|coding/.test(text)) return 'computer'
  for (const name of ['english', 'hindi', 'sanskrit', 'physics', 'chemistry', 'biology', 'science']) if (text.includes(name)) return name
  return /\bevs\b|environment/.test(text) ? 'evs' : text
}

export const chapterLine = (doc) => (doc?.chapters || []).map((c) => c.name).filter(Boolean).join(', ')

const hasText = (q) => Boolean(String(q?.prompt || '').replace(/<[^>]*>/g, '').trim())

export const writtenSections = (sections = []) => sections.filter((s) => (s.questions || []).some(hasText))

export function paperType(doc) {
  const sections = doc?.sections || []
  const written = writtenSections(sections)
  const categories = new Set((written.length ? written : sections).map((s) => s.category))
  return categories.size === 1 ? [...categories][0] : 'combined'
}

export const typeInfo = (value) => PAPER_TYPES.find((t) => t.value === value) || PAPER_TYPES[0]

export const subjectLine = (doc) => [doc?.subject, doc?.topic].filter(Boolean).join(' · ')

export const TEST_CATEGORIES = [
  { value: 'growth_checkup', label: 'Growth Check-up', variant: 'info', desc: 'Wellfind admission assessment (₹49 online / ₹99 offline) to find the best-fit teacher' },
  { value: 'academic', label: 'Academic Test', variant: 'success', desc: 'Class, subject and topic tests for tuition students' },
]

export const TEST_TYPES = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'unit', label: 'Unit / Chapter' },
  { value: 'term', label: 'Term' },
  { value: 'half_yearly', label: 'Half Yearly' },
  { value: 'annual', label: 'Annual' },
  { value: 'practice', label: 'Practice' },
  { value: 'other', label: 'Other' },
]

export const ACADEMIC_CLASSES = ['UKG', ...Array.from({ length: 10 }, (_, i) => `Class ${i + 1}`)]

/** Academic session runs April to March. */
export function currentSession(now = new Date()) {
  const year = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1
  return `${year}-${String((year + 1) % 100).padStart(2, '0')}`
}

export function sessionOptions() {
  const year = Number(currentSession().slice(0, 4))
  return [year - 1, year, year + 1].map((y) => `${y}-${String((y + 1) % 100).padStart(2, '0')}`)
}

export const categoryOf = (doc) => (doc?.testCategory === 'academic' ? 'academic' : 'growth_checkup')

export const categoryInfo = (value) => TEST_CATEGORIES.find((c) => c.value === value) || TEST_CATEGORIES[0]

export const testTypeLabel = (value) => TEST_TYPES.find((t) => t.value === value)?.label || 'Other'

/** The finer label under the category: test type for academic papers, area for Growth Check-up papers. */
export const detailLabel = (doc) => (categoryOf(doc) === 'academic' ? testTypeLabel(doc.testType) : typeInfo(paperType(doc)).label)
