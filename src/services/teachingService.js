import { apiRequest } from './apiClient'

const unwrap = (res) => (res && typeof res === 'object' && 'success' in res && 'data' in res ? res.data : res)
const json = (method, body) => ({ method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) })
const base = (id) => `/api/teacher-allocations/${id}`

/** "My Students": one allocation = one student the signed-in teacher teaches. */
export const getStudentDetail = async (id) => unwrap(await apiRequest(`${base(id)}/detail`))
export const saveTimetable = async (id, slots) => unwrap(await apiRequest(`${base(id)}/timetable`, json('PUT', { slots })))

export const listSessions = async (id, month) => unwrap(await apiRequest(`${base(id)}/sessions${month ? `?month=${month}` : ''}`))
export const createSession = async (id, body) => unwrap(await apiRequest(`${base(id)}/sessions`, json('POST', body)))
export const updateSession = async (id, sid, body) => unwrap(await apiRequest(`${base(id)}/sessions/${sid}`, json('PATCH', body)))
export const deleteSession = async (id, sid) => unwrap(await apiRequest(`${base(id)}/sessions/${sid}`, { method: 'DELETE' }))

export const listWork = async (id) => unwrap(await apiRequest(`${base(id)}/work`))
export const createWork = async (id, body) => unwrap(await apiRequest(`${base(id)}/work`, json('POST', body)))
export const updateWork = async (id, wid, body) => unwrap(await apiRequest(`${base(id)}/work/${wid}`, json('PATCH', body)))
export const deleteWork = async (id, wid) => unwrap(await apiRequest(`${base(id)}/work/${wid}`, { method: 'DELETE' }))
export const updateStudentAddress = async (id, body) => unwrap(await apiRequest(`${base(id)}/address`, json('PATCH', body)))
export const saveLearningTargets = async (id, targets) => unwrap(await apiRequest(`${base(id)}/targets`, json('PUT', { targets })))
export const createProgressReportLink = async (id) => unwrap(await apiRequest(`${base(id)}/report-link`, json('POST')))
export const createFeedbackLink = async (id) => unwrap(await apiRequest(`${base(id)}/feedback-link`, json('POST')))
export const listAllocationFeedbacks = async (id) => unwrap(await apiRequest(`${base(id)}/feedbacks`))

/** Entry (capability) tests allocated to the signed-in teacher. */
export const listMyTests = async () => unwrap(await apiRequest('/api/teachers/me/tests'))
export const saveMyTestResult = async (testId, body) => {
  const res = unwrap(await apiRequest(`/api/teachers/me/tests/${testId}`, json('PATCH', body)))
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('wf:teacher-tests'))
  return res
}
export const generateOnlineTestLink = async (testId) => {
  const res = unwrap(await apiRequest(`/api/teachers/me/tests/${testId}/online-link`, json('POST')))
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('wf:teacher-tests'))
  return res
}
export const evaluateOnlineTest = async (testId, body) => {
  const res = unwrap(await apiRequest(`/api/teachers/me/tests/${testId}/evaluate`, json('POST', body)))
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('wf:teacher-tests'))
  return res
}

export const TEST_PERIODS = [['weekly', 'Weekly'], ['monthly', 'Monthly'], ['other', 'Other']]

export const DAYS = [
  ['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday'],
]
export const DAY_LABEL = Object.fromEntries(DAYS)
export const SESSION_STATUS = { scheduled: 'Scheduled', taught: 'Taught', missed: 'Missed', cancelled: 'Cancelled' }
export const WORK_STATUS = { assigned: 'Assigned', submitted: 'Submitted', graded: 'Graded', missed: 'Missed' }

export const fmtTime = (t) => {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}
