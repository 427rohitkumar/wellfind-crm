/** Shared choices and labels of the study material screens. Nursery, LKG and UKG material is added later. */
/** Classes a Content Manager can be given (Users screen). */
export const CLASS_OPTIONS = ['Nursery', 'LKG', 'UKG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10']

export const STUDY_BOARDS = ['CBSE', 'ICSE', 'Bihar Board']

export const BOARD_TABS = [
  { key: '', label: 'All' },
  { key: 'CBSE', label: 'CBSE' },
  { key: 'Bihar Board', label: 'Bihar Board' },
  { key: 'ICSE', label: 'ICSE' },
  { key: 'State Boards', label: 'State Boards' },
]

export const MATRIX_BOARDS = [
  { key: 'CBSE', label: 'CBSE' },
  { key: 'Bihar Board', label: 'Bihar Board' },
  { key: 'ICSE', label: 'ICSE' },
  { key: 'State Boards', label: 'Other State Boards' },
]

const CORE_BOARDS = new Set(['cbse', 'bihar board', 'icse'])
export const isOtherStateBoard = (board) => Boolean(board) && !CORE_BOARDS.has(String(board).trim().toLowerCase())
export const matchesBoardTab = (board, tab) => {
  if (!tab) return true
  if (tab === 'State Boards') return isOtherStateBoard(board)
  return String(board || '').trim().toLowerCase() === tab.toLowerCase()
}

export const BLOG_COURSE_NAME = 'Public Blog'
export const isPublicBlogCourse = (name) => String(name || '').trim().toLowerCase() === BLOG_COURSE_NAME.toLowerCase()

export const STUDY_CLASSES = CLASS_OPTIONS.slice(3)

/** Strict Class 1 -> Class 10 order helper (unknown labels go last, alphabetically). */
export const classOrderIndex = (label) => {
  const s = String(label || '').trim()
  const idx = STUDY_CLASSES.findIndex((c) => c.toLowerCase() === s.toLowerCase())
  if (idx !== -1) return idx
  const m = s.match(/class\s*(\d+)/i)
  if (m) return Number(m[1]) - 1
  return 999
}

export const sortClassesStrict = (rows = [], getName = (r) => r.name) =>
  [...rows].sort((a, b) => {
    const ai = classOrderIndex(getName(a))
    const bi = classOrderIndex(getName(b))
    if (ai !== bi) return ai - bi
    return String(getName(a) || '').localeCompare(String(getName(b) || ''), undefined, { numeric: true })
  })

export const CONTENT_TYPES = ['Chapter Notes', 'Worksheet', 'Formula Sheet', 'Revision Guide', 'Activity Pack', 'Video Lesson']

export const ACCESS_LEVELS = [['public', 'Public (website)'], ['private', 'Private (Wellfind students)']]

export const COURSE_CATEGORIES = ['Coding', 'Video Editing', 'Graphic Design', 'Digital Skills', 'Spoken English']

export const STUDY_STATUS = {
  draft: { label: 'Draft', variant: 'neutral' },
  pending_review: { label: 'Pending review', variant: 'warning' },
  published: { label: 'Published', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'danger' },
}

export const statusOf = (status) => STUDY_STATUS[status] || { label: status, variant: 'neutral' }

export const placeLine = (doc) =>
  (doc.track === 'course'
    ? [doc.courseCategory, doc.courseName, doc.chapterNumber ? `Lesson ${doc.chapterNumber}` : null, doc.chapterTitle]
    : [doc.board, doc.studentClass, doc.subject, doc.chapterNumber ? `Ch ${doc.chapterNumber}: ${doc.chapterTitle}` : doc.chapterTitle]
  ).filter(Boolean).join(' · ')

/** The website hides Nursery to UKG material for now. */
export const isOnWebsite = (doc) => doc.status === 'published' && doc.access !== 'private' && (doc.track === 'course' || STUDY_CLASSES.includes(doc.studentClass))

export function classBadgeText(name) {
  const m = String(name || '').match(/(\d+)/)
  if (m) return String(m[1]).padStart(2, '0')
  return String(name || 'CL').slice(0, 2).toUpperCase()
}

export function boardBadgeText(name) {
  const parts = String(name || 'B').trim().split(/\s+/)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return parts[0].slice(0, 2).toUpperCase()
}
