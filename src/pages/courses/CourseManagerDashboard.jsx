import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  BookOpen,
  Plus,
  TrendingUp,
  Layers,
  Users,
  IndianRupee,
  Sparkles,
  ArrowRight,
  Eye,
  BarChart3,
  ExternalLink,
  UserPlus,
} from 'lucide-react'
import { Card, CardHeader, CardBody, Button, Badge } from '@/components/ui'
import { fetchCourses, getCategories } from './coursesService'
import { CourseDetailModal } from './CourseDetailModal'
import { CourseEnrollmentModal } from './CourseEnrollmentModal'
import { CourseLandingModal } from './CourseLandingModal'
import { useAuth } from '@/hooks/useAuth'

export default function CourseManagerDashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [courses, setCourses] = useState([])
  const [categories] = useState(() => getCategories())
  const [previewCourse, setPreviewCourse] = useState(null)
  const [materialCourseId, setMaterialCourseId] = useState(null)
  const [showEnrollModal, setShowEnrollModal] = useState(false)

  useEffect(() => {
    let active = true
    fetchCourses()
      .then((docs) => { if (active) setCourses(docs || []) })
      .catch(() => {})
    return () => { active = false }
  }, [])

  // Calculations
  const totalCourses = courses.length
  const publishedCourses = courses.filter((c) => c.status === 'published').length
  const draftCourses = courses.filter((c) => c.status === 'draft').length
  const totalStudentsEnrolled = courses.reduce((sum, c) => sum + (c.analytics?.totalEnrolled || 0), 0)
  const totalRevenue = courses.reduce((sum, c) => sum + (c.analytics?.totalRevenue || 0), 0)
  const avgCompletion = Math.round(
    courses.reduce((sum, c) => sum + (c.analytics?.avgCompletion || 0), 0) / (courses.length || 1)
  )

  const recentCourses = [...courses].slice(0, 5)

  return (
    <div className="page__section">
      {/* Studio Header */}
      <header className="page__header" style={{ marginBottom: 24 }}>
        <div className="page__headline">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 className="page__title">Course Studio Dashboard</h1>
            <Badge variant="primary" size="sm">Sailvam AI LMS</Badge>
            <Badge variant="success" size="sm">Course Manager Workspace</Badge>
          </div>
          <p className="page__description">
            Welcome back, {user?.name || user?.email?.split('@')[0] || 'Course Manager'}. Manage online curriculum, roadmaps, video lessons, and live course analytics.
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 10 }}>
          <Button variant="outline" onClick={() => navigate('/admin/courses/categories')}>
            <Layers size={16} style={{ marginRight: 6 }} /> Categories
          </Button>
          <Button variant="outline" onClick={() => navigate('/admin/courses/analytics')}>
            <TrendingUp size={16} style={{ marginRight: 6 }} /> Sales & Analytics
          </Button>
          <Button variant="outline" onClick={() => setShowEnrollModal(true)}>
            <UserPlus size={16} style={{ marginRight: 6 }} /> Enroll / Payment Link
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/courses/create')}>
            <Plus size={16} style={{ marginRight: 6 }} /> Create Skill Course
          </Button>
        </div>
      </header>

      {/* Sailvam AI LMS Connectivity Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.08) 0%, rgba(99, 102, 241, 0.12) 100%)',
          border: '1px solid rgba(59, 130, 246, 0.25)',
          borderRadius: 12,
          padding: '16px 20px',
          marginBottom: 24,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 10,
              background: '#2563eb',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Sparkles size={22} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: 15, color: 'var(--color-foreground)' }}>
                Sailvam AI Universal LMS Integration
              </strong>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 12,
                  color: '#16a34a',
                  fontWeight: 600,
                  background: 'rgba(22, 163, 74, 0.1)',
                  padding: '2px 8px',
                  borderRadius: 12,
                }}
              >
                ● Connected &amp; Synced
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--color-muted-foreground)' }}>
              Online video courses run distraction-free via Sailvam AI engine with active chapter roadmaps and quiz recall.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <a
            href="https://sailvam.tech"
            target="_blank"
            rel="noreferrer"
            className="button button--ghost button--sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <span>Visit Sailvam AI</span>
            <ExternalLink size={14} />
          </a>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="wf-stat-grid" style={{ marginBottom: 24 }}>
        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-primary"><BookOpen size={20} /></span>
          <div>
            <small>Total Skill Courses</small>
            <b>{totalCourses} Courses</b>
            <span>{publishedCourses} Published · {draftCourses} Drafts</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-info"><Users size={20} /></span>
          <div>
            <small>Total Enrolled Students</small>
            <b>{totalStudentsEnrolled} Students</b>
            <span>Across all skill modules</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-success"><IndianRupee size={20} /></span>
          <div>
            <small>Gross Course Revenue</small>
            <b>₹{totalRevenue.toLocaleString('en-IN')}</b>
            <span>Razorpay online checkout</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-warning"><TrendingUp size={20} /></span>
          <div>
            <small>Average Completion Rate</small>
            <b>{avgCompletion}%</b>
            <span>Tracked in LMS</span>
          </div>
        </div>
      </div>

      {/* Main Content Grid: Courses Overview + Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" style={{ marginBottom: 24 }}>
        {/* Left Column (2 spans): Quick Courses Table */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <div>
                  <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Courses in Catalog</h2>
                  <p style={{ fontSize: 13, color: 'var(--color-muted-foreground)', margin: '2px 0 0' }}>
                    Quickly review, preview landing page, or edit curriculum.
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => navigate('/admin/courses')}>
                  View all ({totalCourses}) <ArrowRight size={14} style={{ marginLeft: 4 }} />
                </Button>
              </div>
            </CardHeader>
            <CardBody style={{ padding: 0 }}>
              <div className="wf-table-wrap">
                <table className="wf-table">
                  <thead>
                    <tr>
                      <th>Course Title</th>
                      <th>Category</th>
                      <th>Enrolled</th>
                      <th>Revenue</th>
                      <th>Status</th>
                      <th className="num">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentCourses.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '32px' }}>
                          No courses created yet. Click "Create Skill Course" to begin!
                        </td>
                      </tr>
                    ) : (
                      recentCourses.map((c) => (
                        <tr key={c.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <div
                                style={{
                                  width: 38,
                                  height: 38,
                                  borderRadius: 6,
                                  overflow: 'hidden',
                                  background: '#f1f5f9',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                {c.thumbnail ? (
                                  <img src={c.thumbnail} alt={c.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : (
                                  <BookOpen size={16} color="#64748b" />
                                )}
                              </div>
                              <div>
                                <strong style={{ fontSize: 13, display: 'block', color: 'var(--color-foreground)' }}>
                                  {c.title}
                                </strong>
                                <small style={{ color: 'var(--color-muted-foreground)' }}>
                                  {c.studyCourseName ? `Material: ${c.studyCourseName} (${c.linkedLessonCount || 0})` : 'No material linked'} · {c.skillLevel || 'Beginner'}
                                </small>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="wf-chip">{c.category}</span>
                          </td>
                          <td>
                            <strong style={{ fontSize: 13 }}>{c.analytics?.totalEnrolled || 0}</strong>
                          </td>
                          <td>
                            <span style={{ fontSize: 13, fontWeight: 600 }}>
                              ₹{(c.analytics?.totalRevenue || 0).toLocaleString('en-IN')}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`badge ${c.status === 'published' ? 'badge--success' : 'badge--warning'}`}
                              style={{ textTransform: 'capitalize' }}
                            >
                              {c.status || 'draft'}
                            </span>
                          </td>
                          <td>
                            <div className="wf-actions" style={{ justifyContent: 'flex-end' }}>
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => setMaterialCourseId(c.id)}
                                title="Inspect Allocated Course Material"
                              >
                                <BookOpen size={13} style={{ marginRight: 4 }} /> Material
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setPreviewCourse(c)}
                                title="Preview Landing Page"
                              >
                                <Eye size={13} />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => navigate('/admin/courses/create', { state: { editCourse: c } })}
                                title="Edit Course"
                              >
                                Edit
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardBody>
          </Card>
        </div>

        {/* Right Column (1 span): Studio Categories & Quick Stats */}
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Course Categories</h3>
                <Link to="/admin/courses/categories" style={{ fontSize: 12, color: 'var(--color-primary)' }}>
                  Manage
                </Link>
              </div>
            </CardHeader>
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {categories.slice(0, 6).map((cat) => {
                  const count = courses.filter((c) => c.category === cat.name).length
                  return (
                    <div
                      key={cat.id || cat.name}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        background: 'var(--color-card-muted, rgba(0,0,0,0.02))',
                        borderRadius: 8,
                        border: '1px solid var(--color-border)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Layers size={14} color="var(--color-primary)" />
                        <span style={{ fontSize: 13, fontWeight: 500 }}>{cat.name}</span>
                      </div>
                      <span className="badge badge--neutral" style={{ fontSize: 11 }}>
                        {count} courses
                      </span>
                    </div>
                  )
                })}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Quick Studio Actions</h3>
            </CardHeader>
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Button
                  variant="outline"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => navigate('/admin/courses/create')}
                >
                  <Plus size={15} style={{ marginRight: 8 }} />
                  <span>Add New Course Roadmap</span>
                </Button>
                <Button
                  variant="outline"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => navigate('/admin/courses/analytics')}
                >
                  <BarChart3 size={15} style={{ marginRight: 8 }} />
                  <span>Check Student Dropout &amp; Analytics</span>
                </Button>
                <Button
                  variant="outline"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => navigate('/admin/profile')}
                >
                  <Users size={15} style={{ marginRight: 8 }} />
                  <span>Course Manager Profile</span>
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>

      {showEnrollModal && (
        <CourseEnrollmentModal
          onClose={() => setShowEnrollModal(false)}
          onSuccess={() => {
            fetchCourses().then((docs) => setCourses(docs || [])).catch(() => {})
          }}
        />
      )}

      {materialCourseId && (
        <CourseDetailModal
          courseId={materialCourseId}
          initialTab="material"
          onClose={() => setMaterialCourseId(null)}
        />
      )}

      {/* Preview Modal if user clicks Eye */}
      {previewCourse && (
        <CourseLandingModal
          course={previewCourse}
          onClose={() => setPreviewCourse(null)}
          onEnroll={() => {
            alert('This is a preview of the public student landing page.')
          }}
        />
      )}
    </div>
  )
}
