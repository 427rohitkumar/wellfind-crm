import { lazy, Suspense, useEffect, useState } from 'react'
import { Routes, Route, Navigate, Outlet, useParams } from 'react-router-dom'
import { PageLoader } from './components/ui/Loaders'
import { Layout, ErrorLayout } from './components/layout/Layout'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { RequireModule } from './components/auth/RequireModule'
import { ADMIN_ROLES } from './services/roles'
import { getMyApplication } from './services/teacherPortalService'

import { useAuth } from './hooks/useAuth'

// Main app pages
const Dashboard = lazy(() => import('./pages/dashboard/Dashboard'))
const Model2Dashboard = lazy(() => import('./pages/admin/Model2Dashboard'))
const Model2TeacherDetail = lazy(() => import('./pages/admin/Model2TeacherDetail'))
const Model2LearnerDetail = lazy(() => import('./pages/admin/Model2LearnerDetail'))
const DocumentApprovals = lazy(() => import('./pages/admin/DocumentApprovals'))
const TestSeriesOverview = lazy(() => import('./pages/admin/TestSeriesOverview'))
const LocationMap = lazy(() => import('./pages/admin/LocationMap'))
const SimulationLab = lazy(() => import('./pages/admin/SimulationLab'))
const TerritorySettings = lazy(() => import('./pages/admin/TerritorySettings'))
const CourseManagerDashboard = lazy(() => import('./pages/courses/CourseManagerDashboard'))
const WebsiteAnalytics = lazy(() => import('./pages/dashboard/WebsiteAnalytics'))
const Inquiries = lazy(() => import('./pages/inquiries/Inquiries'))
const StudentEnquiryDetail = lazy(() => import('./pages/inquiries/StudentEnquiryDetail'))
const TeacherEnquiryDetail = lazy(() => import('./pages/inquiries/TeacherEnquiryDetail'))
const TestDetail = lazy(() => import('./pages/tests/TestDetail'))
const AssignTest = lazy(() => import('./pages/tests/AssignTest'))
const AdminCourses = lazy(() => import('./pages/courses/AdminCourses'))
const AdminCreateCourse = lazy(() => import('./pages/courses/AdminCreateCourse'))
const AdminCourseAnalytics = lazy(() => import('./pages/courses/AdminCourseAnalytics'))
const AdminCourseStudents = lazy(() => import('./pages/courses/AdminCourseStudents'))
const AdminCourseCategories = lazy(() => import('./pages/courses/AdminCourseCategories'))
const AdminCertificates = lazy(() => import('./pages/courses/AdminCertificates'))
const Allocation = lazy(() => import('./pages/allocation/Allocation'))
const Allocations = lazy(() => import('./pages/admin/Allocations'))
const Users = lazy(() => import('./pages/admin/Users'))
const Mail = lazy(() => import('./pages/admin/Mail'))
const Model2TeacherPayouts = lazy(() => import('./pages/payouts/Model2TeacherPayouts'))
const Model2ExpensePayouts = lazy(() => import('./pages/payouts/Model2ExpensePayouts'))
const BusinessFinance = lazy(() => import('./pages/finance/BusinessFinance'))
const LogsAndAudits = lazy(() => import('./pages/admin/LogsAndAudits'))
const Profile = lazy(() => import('./pages/profile/Profile'))

// Teacher pages
const TeacherDashboard = lazy(() => import('./pages/teacher/TeacherDashboard'))
const TeacherApplication = lazy(() => import('./pages/teacher/TeacherApplication'))
const TeacherPayoutDetails = lazy(() => import('./pages/teacher/TeacherPayoutDetails'))
const TeacherRequirements = lazy(() => import('./pages/teacher/TeacherRequirements'))
const TeacherStudents = lazy(() => import('./pages/teacher/TeacherStudents'))
const TeacherStudentDetail = lazy(() => import('./pages/teacher/TeacherStudentDetail'))
const TeacherFees = lazy(() => import('./pages/teacher/TeacherFees'))
const TeacherHistory = lazy(() => import('./pages/teacher/TeacherHistory'))
const TeacherTests = lazy(() => import('./pages/teacher/TeacherTests'))
const TeacherTestPapers = lazy(() => import('./pages/teacher/TeacherTestPapers'))
const TeacherStudyMaterials = lazy(() => import('./pages/teacher/TeacherStudyMaterials'))
const TeacherProfile = lazy(() => import('./pages/teacher/TeacherProfile'))

// Student pages
const StudentDashboard = lazy(() => import('./pages/student/StudentDashboard'))
const StudentCourses = lazy(() => import('./pages/student/StudentCourses'))
const StudentTuition = lazy(() => import('./pages/student/StudentTuition'))
const StudentProfile = lazy(() => import('./pages/student/StudentProfile'))

// Auth pages
import Login from './pages/auth/Login'
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'))
const AssessmentManagerDashboard = lazy(() => import('./pages/admin/AssessmentManagerDashboard'))
const QuestionPapers = lazy(() => import('./pages/admin/QuestionPapers'))
const SyllabusChapters = lazy(() => import('./pages/admin/SyllabusChapters'))
const QuestionPaperEditor = lazy(() => import('./pages/admin/QuestionPaperEditor'))
const ContentManagerDashboard = lazy(() => import('./pages/admin/ContentManagerDashboard'))
const StudyBooks = lazy(() => import('./pages/admin/StudyBooks'))
const StudyBookManage = lazy(() => import('./pages/admin/StudyBookManage'))
const StudyBookReader = lazy(() => import('./pages/admin/StudyBookReader'))
const StudyCourses = lazy(() => import('./pages/admin/StudyCourses'))
const StudyCourseManage = lazy(() => import('./pages/admin/StudyCourseManage'))
const StudyCourseReader = lazy(() => import('./pages/admin/StudyCourseReader'))
const StudyMaterials = lazy(() => import('./pages/admin/StudyMaterials'))
const StudyMaterialEditor = lazy(() => import('./pages/admin/StudyMaterialEditor'))
const StudyMaterialView = lazy(() => import('./pages/admin/StudyMaterialView'))
const StudyQuestionBank = lazy(() => import('./pages/admin/StudyQuestionBank'))
const StudyChapters = lazy(() => import('./pages/admin/SyllabusChapters').then((m) => ({ default: m.StudyChapters })))
const PublicBlogs = lazy(() => import('./pages/admin/PublicBlogs'))
const BlogEditor = lazy(() => import('./pages/admin/BlogEditor'))

// Error pages
const Error403 = lazy(() => import('./pages/errors/Error403'))
const Error404 = lazy(() => import('./pages/errors/Error404'))
const Error500 = lazy(() => import('./pages/errors/Error500'))

/** Redirect that keeps the :id of the old URL. */
function Redirect({ to }) {
  const params = useParams()
  return <Navigate to={to.replace(/:(\w+)/g, (_, k) => params[k] ?? '')} replace />
}

function AdminHome() {
  const { user, activeRole } = useAuth()
  const currentRole = activeRole || user?.activeRole || user?.role
  if (currentRole === 'course_manager') {
    return <Navigate to="/admin/course-dashboard" replace />
  }
  if (currentRole === 'assessment_manager') {
    return <Navigate to="/admin/assessment-dashboard" replace />
  }
  return <Dashboard />
}

const G = (module, el, level = 'read') => <RequireModule module={module} level={level}>{el}</RequireModule>

function App() {
  return (
    <Suspense fallback={<PageLoader label="Loading…" />}>
    <Routes>
      {/* Default login route */}
      <Route path="/" element={<Login />} />
      <Route path="login" element={<Navigate to="/" replace />} />
      <Route path="forgot-password" element={<ForgotPassword />} />

      {/* Protected Admin Routes (super admin + staff roles; each page also checks the role's module access). */}
      <Route element={<ProtectedRoute allowedRoles={ADMIN_ROLES} />}>
        <Route element={<Layout />}>
          <Route path="admin" element={<AdminHome />} />
          <Route path="admin/model-2" element={<Navigate to="/admin/teachers" replace />} />
          <Route path="admin/drop-offs" element={G('teachers', <Model2Dashboard defaultTab="dropoffs" />)} />
          <Route path="admin/locations" element={<RequireModule anyOf={['teachers', 'students']}><LocationMap /></RequireModule>} />
          <Route path="admin/simulation-lab" element={<SimulationLab />} />
          <Route path="admin/settings" element={<TerritorySettings />} />
          <Route path="admin/document-approvals" element={G('teachers', <DocumentApprovals />)} />
          <Route path="admin/assessment-dashboard" element={G('question_papers', <AssessmentManagerDashboard />)} />
          <Route path="admin/question-papers" element={G('question_papers', <QuestionPapers />)} />
          <Route path="admin/question-papers/create" element={G('question_papers', <QuestionPaperEditor />)} />
          <Route path="admin/question-papers/syllabus" element={G('question_papers', <SyllabusChapters />)} />
          <Route path="admin/question-papers/:id/edit" element={G('question_papers', <QuestionPaperEditor />)} />
          <Route path="admin/course-dashboard" element={G('courses', <CourseManagerDashboard />)} />
          <Route path="admin/content-dashboard" element={G('study_materials', <ContentManagerDashboard />)} />
          <Route path="admin/study-books" element={G('study_materials', <StudyBooks />)} />
          <Route path="admin/study-books/book" element={G('study_materials', <StudyBookManage />)} />
          <Route path="admin/study-books/read" element={G('study_materials', <StudyBookReader />)} />
          <Route path="admin/study-courses" element={G('study_materials', <StudyCourses />)} />
          <Route path="admin/study-courses/manage" element={G('study_materials', <StudyCourseManage />)} />
          <Route path="admin/study-courses/read" element={G('study_materials', <StudyCourseReader />)} />
          <Route path="admin/study-materials" element={G('study_materials', <StudyMaterials />)} />
          <Route path="admin/study-materials/chapters" element={G('study_materials', <StudyChapters />)} />
          <Route path="admin/study-materials/question-bank" element={G('study_materials', <StudyQuestionBank />)} />
          <Route path="admin/study-materials/new" element={G('study_materials', <StudyMaterialEditor key="new" />)} />
          <Route path="admin/study-materials/:id" element={G('study_materials', <StudyMaterialView />)} />
          <Route path="admin/study-materials/:id/edit" element={G('study_materials', <StudyMaterialEditor />)} />
          <Route path="admin/blogs" element={G('study_materials', <PublicBlogs />)} />
          <Route path="admin/blogs/new" element={G('study_materials', <BlogEditor key="new" />)} />
          <Route path="admin/blogs/:id" element={G('study_materials', <BlogEditor />)} />
          <Route path="admin/google-analytics" element={G('analytics', <WebsiteAnalytics />)} />

          <Route path="admin/inquiries" element={<RequireModule anyOf={['student_inquiries', 'teacher_inquiries']}><Inquiries /></RequireModule>} />
          <Route path="admin/student-enquiries/:id" element={G('student_inquiries', <StudentEnquiryDetail />)} />
          <Route path="admin/teacher-enquiries/:id" element={G('teacher_inquiries', <TeacherEnquiryDetail />)} />

          <Route path="admin/students" element={G('students', <Model2Dashboard defaultTab="learners" />)} />
          <Route path="admin/students/:id" element={G('students', <Model2LearnerDetail />)} />
          <Route path="admin/teachers" element={G('teachers', <Model2Dashboard defaultTab="teachers" />)} />
          <Route path="admin/teachers/:id" element={G('teachers', <Model2TeacherDetail />)} />
          <Route path="admin/courses" element={G('courses', <AdminCourses />)} />
          <Route path="admin/courses/create" element={G('courses', <AdminCreateCourse />)} />
          <Route path="admin/courses/analytics" element={G('courses', <AdminCourseAnalytics />)} />
          <Route path="admin/courses/students" element={G('courses', <AdminCourseStudents />)} />
          <Route path="admin/courses/categories" element={G('courses', <AdminCourseCategories />)} />
          <Route path="admin/courses/certificates" element={G('courses', <AdminCertificates />)} />
          <Route path="admin/tests" element={G('tests', <TestSeriesOverview />)} />
          <Route path="admin/tests/assign" element={G('tests', <AssignTest />)} />
          <Route path="admin/tests/:id" element={G('tests', <TestDetail />)} />
          <Route path="admin/allocation" element={G('allocation', <Allocations />)} />
          <Route path="admin/allocation-legacy" element={G('allocation', <Allocation />)} />
          <Route path="admin/student-records" element={<Navigate to="/admin/students" replace />} />
          <Route path="admin/student-records/:id" element={<Navigate to="/admin/students" replace />} />
          <Route path="admin/users" element={G('users', <Users />)} />
          <Route path="admin/mail" element={G('mail', <Mail />)} />

          {/* Payout section (Model 2: Teacher Payouts + Expense Payouts only) */}
          <Route path="admin/payouts" element={<Navigate to="/admin/payouts/teacher-payments" replace />} />
          <Route path="admin/payouts/student-payments" element={<Navigate to="/admin/payouts/teacher-payments" replace />} />
          <Route path="admin/payouts/teacher-payments" element={G('payments', <Model2TeacherPayouts />)} />
          <Route path="admin/payouts/reports" element={G('payments', <Model2ExpensePayouts />)} />

          {/* Business Finance Control Room */}
          <Route path="admin/business-finance" element={G('business_finance', <BusinessFinance />)} />
          <Route path="admin/business-finance/:tab" element={G('business_finance', <BusinessFinance />)} />
          <Route path="admin/logs-audits" element={<LogsAndAudits />} />
          <Route path="admin/logs-audits/:tab" element={<LogsAndAudits />} />

          <Route path="admin/profile" element={<Profile />} />

          {/* Old URLs keep working: they redirect into /admin. */}
          <Route path="inquiries" element={<Navigate to="/admin/inquiries" replace />} />
          <Route path="orders" element={<Navigate to="/admin/inquiries" replace />} />
          <Route path="students" element={<Navigate to="/admin/students" replace />} />
          <Route path="students/:id" element={<Redirect to="/admin/students/:id" />} />
          <Route path="products" element={<Navigate to="/admin/students" replace />} />
          <Route path="teachers" element={<Navigate to="/admin/teachers" replace />} />
          <Route path="teachers/:id" element={<Redirect to="/admin/teachers/:id" />} />
          <Route path="customers" element={<Navigate to="/admin/teachers" replace />} />
          <Route path="reports" element={<Navigate to="/admin/payouts/reports" replace />} />
          <Route path="profile" element={<Navigate to="/admin/profile" replace />} />
          <Route path="admin/payments" element={<Navigate to="/admin/payouts/teacher-payments" replace />} />
          <Route path="admin/student-payments" element={<Navigate to="/admin/payouts/teacher-payments" replace />} />
          <Route path="admin/teacher-payments" element={<Navigate to="/admin/payouts/teacher-payments" replace />} />
        </Route>
      </Route>

      {/* Protected Teacher Routes (teacher only) */}
      <Route element={<ProtectedRoute allowedRoles={['teacher']} />}>
        <Route element={<Layout />}>
          <Route path="teacher" element={<TeacherDashboard />} />
          <Route path="teacher/application" element={<TeacherApplication />} />
          <Route element={<RequireApprovedTeacher />}>
            <Route path="teacher/payouts" element={<TeacherPayoutDetails />} />
            <Route path="teacher/payment-details" element={<TeacherPayoutDetails />} />
            <Route path="teacher/payout-settings" element={<TeacherPayoutDetails />} />
            <Route path="teacher/requirements" element={<TeacherRequirements />} />
            <Route path="teacher/students" element={<TeacherStudents />} />
            <Route path="teacher/students/:id" element={<TeacherStudentDetail />} />
            <Route path="teacher/fees" element={<TeacherFees />} />
            <Route path="teacher/history" element={<TeacherHistory />} />
            <Route path="teacher/tests" element={<TeacherTests />} />
            <Route path="teacher/test-papers" element={<TeacherTestPapers />} />
            <Route path="teacher/test-papers/create" element={<QuestionPaperEditor key="teacher-new" teacher />} />
            <Route path="teacher/test-papers/:id/edit" element={<QuestionPaperEditor key="teacher-edit" teacher />} />
            <Route path="teacher/study-books" element={<StudyBooks teacher />} />
            <Route path="teacher/study-books/read" element={<StudyBookReader teacher />} />
            <Route path="teacher/study-materials" element={<TeacherStudyMaterials />} />
            <Route path="teacher/study-materials/new" element={<StudyMaterialEditor key="teacher-new" teacher />} />
            <Route path="teacher/study-materials/:id" element={<StudyMaterialView teacher />} />
            <Route path="teacher/study-materials/:id/edit" element={<StudyMaterialEditor key="teacher-edit" teacher />} />
            <Route path="teacher/profile" element={<TeacherProfile />} />
          </Route>
        </Route>
      </Route>

      {/* Protected Student Routes (student only) */}
      <Route element={<ProtectedRoute allowedRoles={['student']} />}>
        <Route element={<Layout />}>
          <Route path="student" element={<StudentDashboard />} />
          <Route path="student/courses" element={<StudentCourses />} />
          <Route path="student/tuition" element={<StudentTuition />} />
          <Route path="student/profile" element={<StudentProfile />} />
        </Route>
      </Route>

      {/* Error routes with error layout */}
      <Route element={<ErrorLayout />}>
        <Route path="403" element={<Error403 />} />
        <Route path="404" element={<Error404 />} />
        <Route path="500" element={<Error500 />} />
      </Route>

      {/* Redirect unknown routes to 404 */}
      <Route path="*" element={<Navigate to="/404" replace />} />
    </Routes>
    </Suspense>
  )
}

function RequireApprovedTeacher() {
  const [state, setState] = useState({ loading: true, approved: false })
  useEffect(() => {
    let alive = true
    const onApprovalEvent = (e) => {
      if (alive) setState({ loading: false, approved: Boolean(e?.detail?.approved) })
    }
    window.addEventListener('wf:teacher-approval', onApprovalEvent)
    getMyApplication()
      .then((app) => {
        if (alive) setState({ loading: false, approved: Boolean(app?.approved && app?.status === 'approved') })
      })
      .catch(() => { if (alive) setState({ loading: false, approved: false }) })
    return () => {
      alive = false
      window.removeEventListener('wf:teacher-approval', onApprovalEvent)
    }
  }, [])
  if (state.loading) return <PageLoader label="Checking application status" />
  if (!state.approved) return <Navigate to="/teacher/application" replace />
  return <Outlet />
}

export default App
