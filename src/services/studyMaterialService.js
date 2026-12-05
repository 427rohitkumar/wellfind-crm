import { apiRequest } from './apiClient'

const unwrap = (res) => (res && typeof res === 'object' && 'data' in res ? res.data : res)
const send = async (url, method, body) => unwrap(await apiRequest(url, { method, ...(body ? { body: JSON.stringify(body) } : {}) }))
const get = async (url) => unwrap(await apiRequest(url))

const query = (params = {}) => {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '' && v !== false) sp.set(k, String(v))
  }
  return sp.toString() ? `?${sp}` : ''
}

export const listStudyMaterials = (params) => get(`/api/study-materials${query(params)}`)
export const getStudySummary = () => get('/api/study-materials/summary')
export const getStudyMaterial = (id) => get(`/api/study-materials/${id}`)
export const createStudyMaterial = (body) => send('/api/study-materials', 'POST', body)
export const updateStudyMaterial = (id, body) => send(`/api/study-materials/${id}`, 'PATCH', body)
export const deleteStudyMaterial = (id) => send(`/api/study-materials/${id}`, 'DELETE')

export const listStudyChapters = (place) => get(`/api/study-materials/chapters${query(place)}`)
export const addStudyChapters = (body) => send('/api/study-materials/chapters', 'POST', body)
export const renameStudyChapter = (id, name) => send(`/api/study-materials/chapters/${id}`, 'PATCH', { name })
export const deleteStudyChapter = (id) => send(`/api/study-materials/chapters/${id}`, 'DELETE')

export async function uploadStudyImage(file) {
  const form = new FormData()
  form.set('purpose', 'study-image')
  form.set('file', file)
  return unwrap(await apiRequest('/api/uploads', { method: 'POST', body: form }))
}
