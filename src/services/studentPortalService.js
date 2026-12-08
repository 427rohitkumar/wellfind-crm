import { apiRequest, getAuthUser } from './apiClient'
import { loadRazorpayCheckout } from './teacherPortalService'

const SAMPLE_STUDENT_TUITION = {
  hasAllocation: true,
  studentName: 'Aarav Sharma',
  studentClass: 'Class 10',
  locality: 'Salt Lake, Sector 2',
  teacher: {
    name: 'Priyanka Sen',
    subject: 'Mathematics & Science',
    phone: '+91 98300 45210',
    experience: '5+ Years in CBSE Coaching',
    qualification: 'M.Sc (Mathematics), B.Ed',
  },
  schedule: 'Mon, Wed, Fri (5:00 PM – 6:30 PM)',
  monthlyFee: 4500,
  feeStatus: 'paid',
  month: 'November 2026',
  totalScheduledClasses: 12,
  completedClasses: 9,
  missedClasses: 1,
  upcomingClasses: 2,
  classLogs: [
    { date: '2026-11-03', day: 'Monday', topic: 'Quadratic Equations & Roots derivation', status: 'conducted' },
    { date: '2026-11-05', day: 'Wednesday', topic: 'Nature of roots & Problem sets', status: 'conducted' },
    { date: '2026-11-07', day: 'Friday', topic: 'Light Reflection & Spherical mirrors', status: 'conducted' },
    { date: '2026-11-10', day: 'Monday', topic: 'Mirror formula & numerical problems', status: 'conducted' },
    { date: '2026-11-12', day: 'Wednesday', topic: 'Refraction of light & Snell’s law', status: 'conducted' },
    { date: '2026-11-14', day: 'Friday', topic: 'Lens formula & power of lenses', status: 'conducted' },
    { date: '2026-11-17', day: 'Monday', topic: 'Class missed by student (Informed sick)', status: 'missed' },
    { date: '2026-11-19', day: 'Wednesday', topic: 'Doubt clearing & Compensatory class', status: 'conducted' },
    { date: '2026-11-21', day: 'Friday', topic: 'Arithmetic Progressions introduction', status: 'conducted' },
    { date: '2026-11-24', day: 'Tuesday', topic: 'AP nth term & sum of terms', status: 'upcoming' },
  ],
}

export async function getStudentProfile() {
  const user = getAuthUser()
  try {
    const res = await apiRequest('/api/auth/me')
    if (res?.user) {
      return {
        id: res.user.id,
        email: res.user.email,
        name: res.user.name || res.user.fullName || (user?.email ? user.email.split('@')[0] : 'Student'),
        phone: res.user.phone || '',
        studentClass: res.user.studentClass || 'Skill Learner',
        school: res.user.school || '',
        locality: res.user.locality || '',
        role: res.user.role || 'student',
      }
    }
  } catch {
    // fallback gracefully
  }
  return {
    id: user?.id || 'student',
    email: user?.email || '',
    name: user?.name || (user?.email ? user.email.split('@')[0] : 'Student'),
    phone: '',
    studentClass: 'Skill Learner',
    school: '',
    locality: '',
    role: 'student',
  }
}

/**
 * Fetch student's purchased skill courses (with unlocked Content Manager lessons) + available catalog.
 */
export async function getStudentCoursesData() {
  const res = await apiRequest('/api/student/courses')
  return {
    enrolled: res?.data?.enrolled || [],
    catalog: res?.data?.catalog || [],
  }
}

export async function getStudentEnrolledCourses() {
  const { enrolled } = await getStudentCoursesData()
  return enrolled
}

/**
 * Initiate Razorpay checkout for a skill course and verify payment on completion.
 */
export async function buySkillCourseWithRazorpay(courseId, { onSuccess, onError, onDone }) {
  try {
    const orderRes = await apiRequest(`/api/student/courses/${encodeURIComponent(courseId)}/order`, {
      method: 'POST',
    })
    const order = orderRes?.data
    if (!order) throw new Error('Could not initialize checkout.')

    if (order.freeEnrolled) {
      onSuccess?.('Course activated! Content is now unlocked on your dashboard.')
      onDone?.()
      return
    }

    const Razorpay = await loadRazorpayCheckout()
    await new Promise((resolve) => {
      const rzp = new Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amountPaise,
        currency: order.currency,
        name: order.name,
        description: order.description,
        image: 'https://wellfindacademic.com/icon-logo-wellfind-blue.png',
        prefill: order.prefill,
        theme: { color: '#101D36', backdrop_color: '#35D0BA' },
        modal: { ondismiss: () => resolve() },
        handler: async (result) => {
          try {
            const verifyRes = await apiRequest(`/api/student/courses/${encodeURIComponent(courseId)}/verify`, {
              method: 'POST',
              body: JSON.stringify(result),
            })
            if (verifyRes?.data?.settled) {
              onSuccess?.('Payment verified! Your course content is now unlocked.')
            } else {
              onError?.('Payment confirmation is pending. Refresh shortly.')
            }
          } catch (err) {
            onError?.(err.message || 'Could not verify payment.')
          } finally {
            resolve()
          }
        },
      })
      rzp.on('payment.failed', (resp) => onError?.(resp?.error?.description || 'Payment failed. Please try again.'))
      rzp.open()
    })
  } catch (err) {
    onError?.(err.message || 'Could not start course checkout.')
  } finally {
    onDone?.()
  }
}

export async function getStudentTuitionDetails() {
  return SAMPLE_STUDENT_TUITION
}
