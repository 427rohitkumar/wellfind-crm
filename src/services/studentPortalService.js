import { apiRequest, getAuthUser } from './apiClient'

/**
 * Initial sample data for Student Portal online courses and offline tuitions.
 * Can be fetched from backend API or updated in real-time.
 */
const SAMPLE_STUDENT_COURSES = [
  {
    id: 'course-ai-video-editing',
    title: 'AI Video Editing & Viral Content Masterclass',
    category: 'AI & Video Editing',
    skillLevel: 'Beginner to Intermediate',
    instructor: 'Aditya Verma & Creative Studio',
    platform: 'Sailvam AI',
    lmsUrl: 'http://sailvam.tech/',
    thumbnailUrl: '',
    duration: 'Lifetime Access',
    validityEnd: '2099-12-31',
    amountPaid: 1999,
    paymentStatus: 'paid',
    paymentMethod: 'Razorpay UPI',
    enrolledAt: '2026-11-01',
    progress: 74,
    totalLessons: 24,
    completedLessons: 18,
    status: 'active',
    toolsCovered: ['Premiere Pro', 'CapCut Desktop', 'Runway Gen-2', 'ElevenLabs'],
    syllabus: [
      { chapter: 'Module 1: Workspace Setup & Fast Cut Editing', status: 'completed' },
      { chapter: 'Module 2: 3-Second Viral Hook Architecture & Pacing', status: 'completed' },
      { chapter: 'Module 3: AI Footage Generation with Runway Gen-2', status: 'completed' },
      { chapter: 'Module 4: ElevenLabs Multilingual Voice Synthesis', status: 'in_progress' },
      { chapter: 'Module 5: Kinetic Typography & Auto-Captions', status: 'upcoming' },
      { chapter: 'Module 6: Freelance Client Pitching & Upwork Blueprint', status: 'upcoming' },
    ],
  },
  {
    id: 'course-c-programming',
    title: 'C Programming & Logic Building: From Scratch to Systems',
    category: 'Coding & Programming',
    skillLevel: 'Beginner (No Prior Coding)',
    instructor: 'Er. Rakesh Sharma',
    platform: 'Sailvam AI',
    lmsUrl: 'http://sailvam.tech/',
    thumbnailUrl: '',
    duration: 'Lifetime Access',
    validityEnd: '2099-12-31',
    amountPaid: 1299,
    paymentStatus: 'paid',
    paymentMethod: 'Razorpay NetBanking',
    enrolledAt: '2026-11-10',
    progress: 52,
    totalLessons: 28,
    completedLessons: 15,
    status: 'active',
    toolsCovered: ['VS Code', 'GCC Compiler', 'Terminal', 'GDB'],
    syllabus: [
      { chapter: 'Module 1: Setting up VS Code, GCC & Compiling C', status: 'completed' },
      { chapter: 'Module 2: Variables, Data Types & RAM Memory Storage', status: 'completed' },
      { chapter: 'Module 3: Conditionals, Loops & Pattern Building', status: 'in_progress' },
      { chapter: 'Module 4: Functions & Call Stack Architecture', status: 'upcoming' },
      { chapter: 'Module 5: Demystifying Pointers, Addresses & Dereferencing', status: 'upcoming' },
      { chapter: 'Module 6: Dynamic Memory Allocation (malloc, free)', status: 'upcoming' },
    ],
  },
]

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

/**
 * Fetch the logged-in student's profile & details
 */
export async function getStudentProfile() {
  const user = getAuthUser()
  try {
    const res = await apiRequest('/api/auth/me')
    if (res?.user) {
      return {
        id: res.user.id,
        email: res.user.email,
        name: res.user.name || res.user.fullName || (user?.email ? user.email.split('@')[0] : 'Student'),
        phone: res.user.phone || '+91 98765 43210',
        studentClass: 'Class 10',
        school: 'Delhi Public School',
        locality: 'Salt Lake, Sector 2',
        role: res.user.role || 'student',
      }
    }
  } catch {
    // fallback gracefully
  }
  return {
    id: user?.id || 'sample-student',
    email: user?.email || 'student@wellfind.academy',
    name: user?.name || (user?.email ? user.email.split('@')[0] : 'Student'),
    phone: '+91 98765 43210',
    studentClass: 'Class 10',
    school: 'Delhi Public School',
    locality: 'Salt Lake, Sector 2',
    role: 'student',
  }
}

/**
 * Fetch online courses purchased by the student
 */
export async function getStudentEnrolledCourses() {
  // Can be wired to Payload collection 'student-courses' or 'payments'
  return SAMPLE_STUDENT_COURSES
}

/**
 * Fetch offline 1-to-1 tuition details & attendance log
 */
export async function getStudentTuitionDetails() {
  return SAMPLE_STUDENT_TUITION
}
