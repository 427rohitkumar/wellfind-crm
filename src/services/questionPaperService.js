import { apiRequest } from './apiClient'

const unwrap = (res) => (res && typeof res === 'object' && 'data' in res ? res.data : res)

export async function listQuestionPapers(params = {}) {
  const sp = new URLSearchParams()
  if (params.studentClass && params.studentClass !== 'all') sp.set('studentClass', params.studentClass)
  if (params.category && params.category !== 'all') sp.set('category', params.category)
  if (params.status && params.status !== 'all') sp.set('status', params.status)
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
