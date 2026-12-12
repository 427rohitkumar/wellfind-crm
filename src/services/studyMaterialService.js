import { API_BASE_URL, apiRequest, getAuthToken } from './apiClient'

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

export const listBooks = () => get('/api/study-materials/books')
export const getBook = (place) => get(`/api/study-materials/books/detail${query(place)}`)
export const reorderBook = (body) => send('/api/study-materials/books/order', 'PATCH', body)

export const setBookInfo = (body) => send('/api/study-materials/books/info', 'PATCH', body)

export const listCourses = () => get('/api/study-materials/courses')
export const getCourse = (courseName) => get(`/api/study-materials/courses/detail${query({ courseName })}`)
export const createCourse = (body) => send('/api/study-materials/courses', 'POST', body)
export const setCourseInfo = (body) => send('/api/study-materials/courses', 'PATCH', body)
export const reorderCourse = (body) => send('/api/study-materials/courses/order', 'PATCH', body)
export const assignCourseToSkillCourses = (body) => send('/api/study-materials/courses/assign', 'PATCH', body)
export const deleteCourse = (courseName) => send(`/api/study-materials/courses${query({ courseName })}`, 'DELETE')

export async function uploadStudyImage(file) {
  const form = new FormData()
  form.set('purpose', 'study-image')
  form.set('file', file)
  return unwrap(await apiRequest('/api/uploads', { method: 'POST', body: form }))
}

export function uploadStudyAudio(file, onProgress) {
  const form = new FormData()
  form.set('purpose', 'study-audio')
  form.set('file', file)

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_BASE_URL}/api/uploads`)
    xhr.withCredentials = true
    const token = getAuthToken()
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && typeof onProgress === 'function') {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)))
      }
    }

    xhr.onload = () => {
      let json = null
      try {
        json = xhr.responseText ? JSON.parse(xhr.responseText) : null
      } catch {
        // ignore non-JSON response
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        if (typeof onProgress === 'function') onProgress(100)
        resolve(json?.data !== undefined ? json.data : json)
      } else {
        reject(new Error(json?.message || json?.error || 'Could not upload audio.'))
      }
    }

    xhr.onerror = () => reject(new Error('Network error while uploading audio.'))
    xhr.send(form)
  })
}

export async function deleteStudyAudio(url) {
  return unwrap(
    await apiRequest(`/api/uploads?purpose=study-audio&url=${encodeURIComponent(url)}`, {
      method: 'DELETE',
    }),
  )
}

export async function uploadStudyPlayer(file, onProgress) {
  const sign = unwrap(
    await apiRequest(
      `/api/uploads?action=sign&purpose=study-player&filename=${encodeURIComponent(file.name || 'module-player.player.js')}`,
    ),
  )

  const useDirectCloudinary = Boolean(sign?.configured && sign?.uploadUrl)
  const form = new FormData()
  if (useDirectCloudinary) {
    form.set('file', file)
    form.set('api_key', sign.apiKey)
    form.set('timestamp', String(sign.timestamp))
    form.set('signature', sign.signature)
    form.set('folder', sign.folder)
    form.set('public_id', sign.publicId)
  } else {
    form.set('purpose', 'study-player')
    form.set('file', file)
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', useDirectCloudinary ? sign.uploadUrl : `${API_BASE_URL}/api/uploads`)
    if (!useDirectCloudinary) {
      xhr.withCredentials = true
      const token = getAuthToken()
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && typeof onProgress === 'function') {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)))
      }
    }

    xhr.onload = () => {
      let json = null
      try {
        json = xhr.responseText ? JSON.parse(xhr.responseText) : null
      } catch {
        // ignore non-JSON response
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        if (typeof onProgress === 'function') onProgress(100)
        if (useDirectCloudinary) {
          resolve({
            url: json?.secure_url,
            name: file.name,
            size: json?.bytes || file.size,
          })
        } else {
          resolve(json?.data !== undefined ? json.data : json)
        }
      } else {
        const msg =
          json?.error?.message ||
          json?.message ||
          json?.error ||
          'Could not upload interactive video player.'
        reject(new Error(msg))
      }
    }

    xhr.onerror = () => reject(new Error('Network error while uploading interactive video player.'))
    xhr.send(form)
  })
}

export async function deleteStudyPlayer(url) {
  return unwrap(
    await apiRequest(`/api/uploads?purpose=study-player&url=${encodeURIComponent(url)}`, {
      method: 'DELETE',
    }),
  )
}
