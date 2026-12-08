/** A course collection shaped like a book, so the same cover and card parts can show it. */
export const courseAsBook = (c) => ({ title: c.courseName, subject: c.courseName, board: c.courseCategory, studentClass: 'Online course', thumbnail: c.thumbnail, description: c.description })

export const manageUrl = (c) => `/admin/study-courses/manage?${new URLSearchParams({ courseName: c.courseName })}`
export const readUrl = (c, lessonId) => `/admin/study-courses/read?${new URLSearchParams({ courseName: c.courseName, ...(lessonId ? { lesson: lessonId } : {}) })}`
