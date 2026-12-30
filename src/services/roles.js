/** Staff roles of the CRM (admin side) and what each one is for. Mirrors the API's lib/permissions.ts. */
export const STAFF_ROLES = [
  'assessment_manager',
  'course_manager',
  'content_manager',
  'operations_manager',
  'student_counselor',
  'teacher_coordinator',
  'finance_manager',
  'marketing_analyst',
  'support_executive',
]
export const ADMIN_ROLES = ['super_admin', ...STAFF_ROLES]
export const ALL_ROLES = [...ADMIN_ROLES, 'teacher', 'student']

/** Per-role module permissions — mirrors wellfind-api/src/lib/permissions.ts ROLE_DEFINITIONS. */
export const ROLE_GRANTS = {
  assessment_manager: { dashboard: 'write', question_papers: 'write', tests: 'read' },
  course_manager: { dashboard: 'write', courses: 'write' },
  content_manager: { dashboard: 'write', study_materials: 'write', question_papers: 'write' },
  operations_manager: { dashboard: 'write', student_inquiries: 'write', students: 'write', teacher_inquiries: 'write', teachers: 'write', tests: 'write', allocation: 'write', mail: 'write', analytics: 'read' },
  student_counselor: { dashboard: 'write', student_inquiries: 'write', students: 'write', tests: 'write', allocation: 'write', teachers: 'read' },
  teacher_coordinator: { dashboard: 'write', teacher_inquiries: 'write', teachers: 'write', allocation: 'read', mail: 'read' },
  finance_manager: { dashboard: 'write', payments: 'write', students: 'read', teachers: 'read', allocation: 'read' },
  marketing_analyst: { dashboard: 'write', analytics: 'read', student_inquiries: 'read' },
  support_executive: { dashboard: 'write', student_inquiries: 'read', students: 'read', teacher_inquiries: 'read', teachers: 'read', tests: 'read', allocation: 'read' },
}

/** Grants of the active role, given every role the user holds. Mirrors grantForRole in the API. */
export function grantsFor(role, assigned = []) {
  const grants = ROLE_GRANTS[role]
  // An Assessment Manager who is also a teacher may assign and schedule tests.
  if (role === 'assessment_manager' && assigned.includes('teacher')) return { ...grants, tests: 'write' }
  return grants
}

export const ROLE_LABELS = {
  super_admin: 'Super Admin',
  assessment_manager: 'Assessment Manager',
  course_manager: 'Course Manager',
  content_manager: 'Content Manager',
  operations_manager: 'Operations Manager',
  student_counselor: 'Student Counselor',
  teacher_coordinator: 'Teacher Coordinator',
  finance_manager: 'Finance Manager',
  marketing_analyst: 'Marketing Analyst',
  support_executive: 'Support Executive',
  teacher: 'Teacher',
  student: 'Student',
}

export const ROLE_SUMMARY = {
  super_admin: 'Full access to everything, including user management, payments, and system operations.',
  assessment_manager: 'Dedicated assessment studio: create & manage class-wise, code-wise question papers (Psychology, Interest, Creativity, Academic).',
  course_manager: 'Dedicated course studio: create & curate skill courses, categories, roadmaps, and sales analytics.',
  content_manager: 'Academic Content Manager: dedicated content studio to create & organize class-wise and board-wise study materials and notes.',
  operations_manager: 'Runs day-to-day operations: enquiries, students, teachers, tests, allocation and mail. Can view analytics. No payments or user management.',
  student_counselor: 'Handles parents and students: enquiries, students, tests and teacher allocation. Can see teachers. No payments, analytics or teacher onboarding.',
  teacher_coordinator: 'Recruits and verifies teachers: applications, evaluation, KYC, approval and accounts. Can see allocations. No student data or payments.',
  finance_manager: 'Owns money: payments, teacher fees, payouts and commission reports. Can view students, teachers and allocations (read-only).',
  marketing_analyst: 'Tracks the website and leads: Google Analytics and student enquiries (read-only).',
  support_executive: 'Read-only view of enquiries, students, teachers, tests and allocations. Cannot change anything.',
  teacher: 'Teacher: view allocated students, manage class sessions, track fees and monthly payouts.',
  student: 'Student: view enrolled online courses, track offline tuition classes, schedule, and learning progress.',
}

export const MODULE_LABELS = {
  student_inquiries: 'Student inquiries',
  students: 'Students',
  teacher_inquiries: 'Teacher applications',
  teachers: 'Teachers',
  tests: 'Tests',
  allocation: 'Allocation',
  mail: 'Mail',
  payments: 'Payments & payouts',
  business_finance: 'Business Finance',
  analytics: 'Google Analytics',
  users: 'User management',
  courses: 'Course Management',
  question_papers: 'Question Papers',
  study_materials: 'Study Materials',
}

/** Single source of truth for role -> home route. */
export const ROLE_HOME = {
  teacher: '/teacher',
  student: '/student',
  assessment_manager: '/admin/assessment-dashboard',
  course_manager: '/admin/course-dashboard',
  content_manager: '/admin/content-dashboard',
  ...Object.fromEntries(ADMIN_ROLES.map((r) => [r, r === 'course_manager' ? '/admin/course-dashboard' : r === 'assessment_manager' ? '/admin/assessment-dashboard' : r === 'content_manager' ? '/admin/content-dashboard' : '/admin'])),
}

export const homeForRole = (role) => ROLE_HOME[role] || null
export const roleLabel = (role) => ROLE_LABELS[role] || String(role || '').replace(/_/g, ' ')
