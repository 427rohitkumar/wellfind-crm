import { apiRequest } from '@/services/apiClient'
import { INITIAL_CATEGORIES, INITIAL_COURSES } from './coursesSampleData'

const COURSES_STORAGE_KEY = 'wellfind_admin_courses_v3'
const CATEGORIES_STORAGE_KEY = 'wellfind_admin_categories_v2'

export const MAIN_CATEGORIES = ['IT', 'Non-IT']

export const SUB_CATEGORIES_BY_MAIN = {
  IT: ['Coding & Programming', 'AI & Machine Learning', 'Web & App Development', 'Data & Cloud'],
  'Non-IT': ['AI & Video Editing', 'Design & UI/UX', 'Digital Marketing & Business', 'Vocational & Tech Skills'],
}

export function inferMainCategory(course) {
  if (course?.mainCategory === 'IT' || course?.mainCategory === 'Non-IT') return course.mainCategory
  return /video|design|marketing|vocational/i.test(String(course?.category || '')) ? 'Non-IT' : 'IT'
}

function normalizeLocalCourse(c) {
  const regularPrice = Number(c.regularPrice ?? c.pricing?.regularPrice ?? 0)
  const salePrice = Number(c.salePrice ?? c.pricing?.salePrice ?? 0)
  const validityDays = Number(c.validityDays ?? c.pricing?.validityDays ?? 90)
  return {
    ...c,
    instructorName: c.instructorName || c.instructor?.name || 'Wellfind Industry Faculty',
    instructorBio: c.instructorBio || c.instructor?.bio || '',
    planName: c.planName || (validityDays === 90 ? '3 Months Plan' : 'Standard Plan'),
    durationLabel: c.durationLabel || c.pricing?.duration || (validityDays > 0 ? `${validityDays} Days Access` : 'Lifetime Access'),
    validityDays,
    regularPrice,
    salePrice,
    discountPercent:
      c.discountPercent ??
      c.pricing?.discountPercent ??
      (regularPrice > salePrice && regularPrice > 0 ? Math.round(((regularPrice - salePrice) / regularPrice) * 100) : 0),
    razorpayEnabled: c.razorpayEnabled ?? true,
    analytics: {
      totalEnrolled: c.analytics?.totalEnrolled ?? 0,
      activeStudents: c.analytics?.activeStudents ?? c.analytics?.totalEnrolled ?? 0,
      expiredStudents: c.analytics?.expiredStudents ?? 0,
      totalRevenue: c.analytics?.totalRevenue ?? 0,
    },
  }
}

export async function fetchCourseAnalytics() {
  const res = await apiRequest('/api/courses/analytics')
  return res?.data || { summary: {}, courseBreakdown: [], recentEnrollments: [] }
}

export async function fetchCourses() {
  try {
    const res = await apiRequest('/api/courses')
    if (Array.isArray(res?.data?.docs) && res.data.docs.length > 0) {
      return res.data.docs
    }
  } catch {
    // Fallback to local sample data when backend migration/table is not yet applied
  }
  return getCourses().map(normalizeLocalCourse)
}

export async function fetchCourseDetail(courseId) {
  try {
    const res = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}`)
    if (res?.data?.course) return res.data
  } catch {
    // Fallback to local sample course detail
  }
  const found = getCourses().map(normalizeLocalCourse).find((c) => String(c.id) === String(courseId))
  if (!found) throw new Error('Course not found.')
  return {
    course: found,
    enrollments: found.sampleEnrollments || [],
  }
}

export async function fetchCourseMaterial(courseId) {
  try {
    const res = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}/material`)
    if (res?.data) return res.data
  } catch {
    // Fallback if backend is not yet migrated
  }
  const found = getCourses().map(normalizeLocalCourse).find((c) => String(c.id) === String(courseId))
  return {
    courseId,
    courseTitle: found?.title || '',
    studyCourseName: found?.studyCourseName || '',
    studyCourse: null,
    lessons: [],
  }
}

export async function saveSkillCourse(payload, courseId = null) {
  try {
    const url = courseId ? `/api/courses/${encodeURIComponent(courseId)}` : '/api/courses'
    const method = courseId ? 'PATCH' : 'POST'
    const res = await apiRequest(url, { method, body: JSON.stringify(payload) })
    if (res?.data?.course) return res.data.course
  } catch {
    // Fallback to localStorage if backend table is not yet migrated
  }
  const localCourse = normalizeLocalCourse({
    ...payload,
    id: courseId || `course-${Date.now()}`,
  })
  saveCourse(localCourse)
  return localCourse
}

export async function deleteSkillCourse(courseId) {
  try {
    const res = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}`, { method: 'DELETE' })
    return res?.data || { deleted: true }
  } catch {
    deleteCourse(courseId)
    return { deleted: true }
  }
}

export async function fetchStudyCollections() {
  try {
    const res = await apiRequest('/api/courses/study-collections')
    return res?.data?.docs || []
  } catch {
    return []
  }
}

export async function fetchPublishedCourseCatalog() {
  try {
    const res = await apiRequest('/api/courses/catalog')
    if (Array.isArray(res?.data?.docs)) return res.data.docs
  } catch {
    // fallback
  }
  return getCourses().map(normalizeLocalCourse).filter((c) => c.status !== 'draft')
}

export async function generateCoursePaymentLink(courseId, payload) {
  const res = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}/payment-link`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return res?.data || null
}

export async function confirmEnrollmentPayment(enrollmentId, payload) {
  const res = await apiRequest(`/api/courses/enrollments/${encodeURIComponent(enrollmentId)}/confirm-payment`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return res?.data?.enrollment || null
}

export async function generateStudentCredentials(enrollmentId) {
  const res = await apiRequest(`/api/courses/enrollments/${encodeURIComponent(enrollmentId)}/generate-credentials`, {
    method: 'POST',
  })
  return res?.data || null
}

export async function enrollStudentInCourse(courseId, payload) {
  try {
    const res = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}/enroll`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    if (res?.data?.enrollment) return res.data.enrollment
  } catch {
    // Fallback to local sample enrollment update
  }
  const current = getCourses().map(normalizeLocalCourse)
  const idx = current.findIndex((c) => String(c.id) === String(courseId))
  if (idx < 0) throw new Error('Course not found.')
  const course = current[idx]
  const purchaseDate = payload.paidAt ? new Date(payload.paidAt) : new Date()
  const days = Number(course.validityDays || 0)
  const expiresAt = days > 0 ? new Date(purchaseDate.getTime() + days * 24 * 60 * 60 * 1000).toISOString() : null
  const amountPaid = payload.amountPaid !== undefined && payload.amountPaid !== '' ? Number(payload.amountPaid) : (course.salePrice || 0)
  const enrollment = {
    id: `enr-${Date.now()}`,
    studentName: payload.studentName,
    studentEmail: payload.studentEmail,
    studentPhone: payload.studentPhone || '',
    planName: course.planName,
    durationLabel: course.durationLabel,
    amountPaid,
    paymentGateway: 'manual',
    razorpayPaymentId: [payload.paymentMethod, payload.paymentRef].filter(Boolean).join(' · '),
    purchasedAt: purchaseDate.toISOString(),
    expiresAt,
    status: 'active',
    isExpired: false,
    daysRemaining: days > 0 ? days : null,
  }
  course.sampleEnrollments = [enrollment, ...(course.sampleEnrollments || [])]
  course.analytics.totalEnrolled += 1
  course.analytics.activeStudents += 1
  course.analytics.totalRevenue += amountPaid
  saveCourse(course)
  return enrollment
}

export function getCourses() {
  try {
    const saved = localStorage.getItem(COURSES_STORAGE_KEY)
    if (saved) {
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {
    // ignore
  }
  return INITIAL_COURSES
}

export function saveCourse(newCourse) {
  const current = getCourses()
  const idx = current.findIndex((c) => c.id === newCourse.id)
  const updated = idx >= 0 ? current.map((c, i) => (i === idx ? newCourse : c)) : [newCourse, ...current]
  try {
    localStorage.setItem(COURSES_STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // ignore
  }
  return updated
}

export function deleteCourse(courseId) {
  const updated = getCourses().filter((c) => c.id !== courseId)
  try {
    localStorage.setItem(COURSES_STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // ignore
  }
  return updated
}

export async function fetchSkillMentors() {
  const res = await apiRequest('/api/courses/mentors')
  return res?.data?.mentors || res?.mentors || []
}

export async function generateCourseReviewLink(enrollmentId) {
  const res = await apiRequest(`/api/courses/enrollments/${enrollmentId}/review-link`, {
    method: 'POST',
  })
  return res?.data || res
}

export async function toggleEnrollmentTestMode(enrollmentId, isTestRecord) {
  const res = await apiRequest(`/api/courses/enrollments/${enrollmentId}/test-mode`, {
    method: 'PATCH',
    body: { isTestRecord },
  })
  return res?.data || res
}

export async function fetchStudentInsight({ enrollmentId, studentId }) {
  const params = new URLSearchParams()
  if (enrollmentId) params.set('enrollmentId', String(enrollmentId))
  if (studentId) params.set('studentId', String(studentId))
  const res = await apiRequest(`/api/courses/students/insight?${params.toString()}`)
  return res?.data || res
}

export function getCategories() {
  try {
    const saved = localStorage.getItem(CATEGORIES_STORAGE_KEY)
    if (saved) return JSON.parse(saved)
  } catch {
    // ignore
  }
  return INITIAL_CATEGORIES
}

export function saveCategory(newCat) {
  const current = getCategories()
  const updated = [...current, newCat]
  try {
    localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // ignore
  }
  return updated
}
