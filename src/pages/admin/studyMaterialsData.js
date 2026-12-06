/** Shared choices and labels of the study material screens. Nursery, LKG and UKG material is added later. */
/** Classes a Content Manager can be given (Users screen). */
export const CLASS_OPTIONS = ['Nursery', 'LKG', 'UKG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10']

export const STUDY_BOARDS = ['CBSE', 'ICSE', 'Bihar Board']

export const STUDY_CLASSES = CLASS_OPTIONS.slice(3)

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
