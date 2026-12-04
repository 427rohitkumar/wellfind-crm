import { apiRequest } from './apiClient'

export async function listStudyMaterials(params = {}) {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      sp.set(k, String(v))
    }
  }
  const qs = sp.toString()
  return apiRequest(`/api/study-materials${qs ? `?${qs}` : ''}`)
}

export async function createStudyMaterial(payload) {
  return apiRequest('/api/study-materials', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function updateStudyMaterial(id, payload) {
  return apiRequest(`/api/study-materials/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function deleteStudyMaterial(id) {
  return apiRequest(`/api/study-materials/${id}`, {
    method: 'DELETE',
  })
}
