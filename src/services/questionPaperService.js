import { apiRequest } from './apiClient'

const unwrap = (res) => (res && typeof res === 'object' && 'data' in res ? res.data : res)

export async function listQuestionPapers(params = {}) {
  const sp = new URLSearchParams()
  if (params.studentClass && params.studentClass !== 'all') sp.set('studentClass', params.studentClass)
  if (params.category && params.category !== 'all') sp.set('category', params.category)
  if (params.status && params.status !== 'all') sp.set('status', params.status)
  if (params.testCategory && params.testCategory !== 'all') sp.set('testCategory', params.testCategory)
  if (params.q?.trim()) sp.set('q', params.q.trim())
  const qs = sp.toString()
  return unwrap(await apiRequest(`/api/admin/question-papers${qs ? `?${qs}` : ''}`))
}

export async function getQuestionPaper(id) {
  return unwrap(await apiRequest(`/api/admin/question-papers/${id}`))
}

export async function createQuestionPaper(body) {
  return unwrap(
    await apiRequest('/api/admin/question-papers', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  )
}

export async function updateQuestionPaper(id, body) {
  return unwrap(
    await apiRequest(`/api/admin/question-papers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  )
}

export async function deleteQuestionPaper(id) {
  return unwrap(
    await apiRequest(`/api/admin/question-papers/${id}`, {
      method: 'DELETE',
    }),
  )
}

export async function listPaperTeachers() {
  return unwrap(await apiRequest('/api/admin/question-papers/teachers'))
}

export async function setPaperTeachers(id, teacherIds) {
  return unwrap(await apiRequest(`/api/admin/question-papers/${id}/teachers`, { method: 'PUT', body: JSON.stringify({ teacherIds }) }))
}

export async function listMyPapers() {
  return unwrap(await apiRequest('/api/teachers/me/papers'))
}

export async function createMyPaper(body) {
  return unwrap(await apiRequest('/api/teachers/me/papers', { method: 'POST', body: JSON.stringify(body) }))
}

export async function updateMyPaper(id, body) {
  return unwrap(await apiRequest(`/api/teachers/me/papers/${id}`, { method: 'PATCH', body: JSON.stringify(body) }))
}

export async function deleteMyPaper(id) {
  return unwrap(await apiRequest(`/api/teachers/me/papers/${id}`, { method: 'DELETE' }))
}

export async function reviewPaper(id, body) {
  return unwrap(await apiRequest(`/api/admin/question-papers/${id}/review`, { method: 'PUT', body: JSON.stringify(body) }))
}

const send = async (url, method, body) => unwrap(await apiRequest(url, { method, ...(body ? { body: JSON.stringify(body) } : {}) }))

const chapterQuery = ({ board, studentClass, subject } = {}) => {
  const sp = new URLSearchParams()
  if (board) sp.set('board', board)
  if (studentClass) sp.set('studentClass', studentClass)
  if (subject) sp.set('subject', subject)
  return sp.toString() ? `?${sp}` : ''
}

export const listChapters = async (place) => unwrap(await apiRequest(`/api/admin/question-papers/chapters${chapterQuery(place)}`))
export const listMyChapters = async (place) => unwrap(await apiRequest(`/api/teachers/me/syllabus-chapters${chapterQuery(place)}`))
export const addChapters = (body) => send('/api/admin/question-papers/chapters', 'POST', body)
export const renameChapter = (id, name) => send(`/api/admin/question-papers/chapters/${id}`, 'PATCH', { name })
export const deleteChapter = (id) => send(`/api/admin/question-papers/chapters/${id}`, 'DELETE')

export const reviewLibrary = (id, body) => send(`/api/admin/question-papers/${id}/library`, 'PUT', body)
export const listSimilarPapers = async (id) => unwrap(await apiRequest(`/api/admin/question-papers/${id}/similar`))
export const sendToLibrary = (id) => send(`/api/teachers/me/papers/${id}/library`, 'POST')
export const setStudentBoard = (allocationId, board) => send('/api/teachers/me/student-board', 'POST', { allocationId, board })

export async function getTestRecord(workId) {
  return unwrap(await apiRequest(`/api/teachers/me/test-records/${workId}`))
}

export async function markTestRecord(workId, body) {
  return unwrap(await apiRequest(`/api/teachers/me/test-records/${workId}`, { method: 'POST', body: JSON.stringify(body) }))
}

export async function getTestHistory({ allocationId, subject } = {}) {
  const sp = new URLSearchParams()
  if (allocationId) sp.set('allocationId', allocationId)
  if (subject) sp.set('subject', subject)
  const qs = sp.toString()
  return unwrap(await apiRequest(`/api/teachers/me/test-history${qs ? `?${qs}` : ''}`))
}

export async function conductPaper(id, body) {
  return unwrap(await apiRequest(`/api/teachers/me/papers/${id}/conduct`, { method: 'POST', body: JSON.stringify(body) }))
}

export async function gradePaperRecord(allocationId, workId, marks) {
  return unwrap(await apiRequest(`/api/teacher-allocations/${allocationId}/work/${workId}`, { method: 'PATCH', body: JSON.stringify({ marks, status: 'graded' }) }))
}
