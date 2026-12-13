import { apiRequest, fetchPrivateDocumentBlob } from '@/services/apiClient'

const BASE = '/api/courses/certificates'
const data = (res) => res?.data

export const fetchCertificateReview = async () => data(await apiRequest(`${BASE}/review`))?.docs || []

export const fetchCertificates = async ({ q = '', status = '', page = 1 } = {}) => {
  const query = new URLSearchParams({ q, status, page: String(page) })
  return data(await apiRequest(`${BASE}?${query}`))
}

export const fetchCertificate = async (id) => data(await apiRequest(`${BASE}/${id}`))

export const approveCertificate = async (enrollmentId, studentName) =>
  data(await apiRequest(`${BASE}/enrollments/${enrollmentId}/approve`, { method: 'POST', body: JSON.stringify({ studentName }) }))

export const rejectCertificate = async (enrollmentId, reason) =>
  data(await apiRequest(`${BASE}/enrollments/${enrollmentId}/reject`, { method: 'POST', body: JSON.stringify({ reason }) }))

export const revokeCertificate = async (id, reason) =>
  data(await apiRequest(`${BASE}/${id}/revoke`, { method: 'POST', body: JSON.stringify({ reason }) }))

export const fetchCertificateSettings = async () => data(await apiRequest(`${BASE}/settings`))

export const saveCertificateSettings = async (settings) =>
  data(await apiRequest(`${BASE}/settings`, { method: 'PUT', body: JSON.stringify(settings) }))

export async function downloadCertificate(certificate) {
  const blob = await fetchPrivateDocumentBlob(`${BASE}/${certificate.id}/pdf`)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `Wellfind-Certificate-${certificate.certificateId}.pdf`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
