import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Clock,
  CreditCard,
  Edit,
  Eye,
  IndianRupee,
  Layers,
  Plus,
  Search,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { CourseDetailModal } from './CourseDetailModal'
import { CourseEnrollmentModal } from './CourseEnrollmentModal'
import { CourseLandingModal } from './CourseLandingModal'
import { MAIN_CATEGORIES, SUB_CATEGORIES_BY_MAIN, fetchCourses, getCategories, inferMainCategory } from './coursesService'

const SKILL_LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'All Levels']
const FALLBACK_THUMB = 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80'

export default function AdminCourses() {
  const navigate = useNavigate()
  const [courses, setCourses] = useState([])
  const [categories] = useState(() => getCategories())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [mainCategoryFilter, setMainCategoryFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [levelFilter, setLevelFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [previewCourse, setPreviewCourse] = useState(null)
  const [detailCourseId, setDetailCourseId] = useState(null)
  const [showEnrollModal, setShowEnrollModal] = useState(false)

  const reloadCourses = async () => {
    setLoading(true)
    setError('')
    try {
      const docs = await fetchCourses()
      setCourses(docs)
    } catch (err) {
      setError(err.message || 'Could not load skill courses.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    fetchCourses()
      .then((docs) => { if (active) setCourses(docs) })
      .catch((err) => { if (active) setError(err.message || 'Could not load skill courses.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const totalCourses = courses.length
  const totalStudentsEnrolled = courses.reduce((sum, c) => sum + (c.analytics?.totalEnrolled || 0), 0)
  const totalActiveStudents = courses.reduce((sum, c) => sum + (c.analytics?.activeStudents || 0), 0)
  const totalRevenue = courses.reduce((sum, c) => sum + (c.analytics?.totalRevenue || 0), 0)

  const subCategoryOptions =
    mainCategoryFilter === 'all'
      ? categories.map((c) => c.name)
      : [...new Set([...(SUB_CATEGORIES_BY_MAIN[mainCategoryFilter] || []), ...courses.filter((c) => inferMainCategory(c) === mainCategoryFilter).map((c) => c.category)])]

  const filteredCourses = courses.filter((c) => {
    const q = search.trim().toLowerCase()
    const matchesSearch =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      (c.studyCourseName || '').toLowerCase().includes(q) ||
      c.toolsCovered?.some((t) => t.toLowerCase().includes(q))
    const matchesMain = mainCategoryFilter === 'all' || inferMainCategory(c) === mainCategoryFilter
    const matchesCategory = categoryFilter === 'all' || c.category === categoryFilter
    const matchesLevel = levelFilter === 'all' || c.skillLevel?.includes(levelFilter)
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter
    return matchesSearch && matchesMain && matchesCategory && matchesLevel && matchesStatus
  })

  if (loading) return <PageLoader label="Loading skill courses…" />

  return (
    <div className="page__section">
      <header className="page__header" style={{ marginBottom: 20 }}>
        <div className="page__headline">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page__title">All Skill Courses</h1>
            <Badge variant="primary" size="sm">Course Catalog & Plans</Badge>
          </div>
          <p className="page__description">
            Manage skill-based courses, pricing plans, Razorpay checkout, and track active vs. expiring student enrollments.
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Button variant="outline" onClick={() => setShowEnrollModal(true)}>
            <UserPlus size={16} style={{ marginRight: 6 }} /> Enroll / Payment Link
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/courses/create')}>
            <Plus size={16} style={{ marginRight: 6 }} /> Create Skill Course
          </Button>
        </div>
      </header>

      {error && (
        <Card style={{ padding: 14, marginBottom: 16, borderColor: '#fecaca', background: '#fef2f2', color: '#dc2626', fontSize: 13 }}>
          {error}
        </Card>
      )}

      {/* KPIs */}
      <div className="wf-stat-grid" style={{ marginBottom: 20 }}>
        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-primary"><BookOpen size={20} /></span>
          <div>
            <small>Total Skill Courses</small>
            <b>{totalCourses} Courses</b>
            <span>In catalog</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-info"><Users size={20} /></span>
          <div>
            <small>Total Purchased</small>
            <b>{totalStudentsEnrolled} Students</b>
            <span>All-time enrollments</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-success"><UserCheck size={20} /></span>
          <div>
            <small>Active Students</small>
            <b>{totalActiveStudents} Active</b>
            <span>Non-expired plans</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-warning"><IndianRupee size={20} /></span>
          <div>
            <small>Gross Revenue</small>
            <b>₹{totalRevenue.toLocaleString('en-IN')}</b>
            <span>Razorpay & direct plans</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <Card style={{ padding: '16px 20px', marginBottom: 20 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', flex: 1 }}>
            <div style={{ position: 'relative', minWidth: 240, maxWidth: 340, flex: 1 }}>
              <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
              <input
                type="text"
                className="wf-form-input"
                style={{ paddingLeft: 34, paddingRight: search ? 30 : 12, height: 38 }}
                placeholder="Search course, tool, or content collection..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div style={{ width: 150 }}>
              <select
                className="wf-form-select"
                style={{ height: 38 }}
                value={mainCategoryFilter}
                onChange={(e) => {
                  setMainCategoryFilter(e.target.value)
                  setCategoryFilter('all')
                }}
              >
                <option value="all">All (IT &amp; Non-IT)</option>
                {MAIN_CATEGORIES.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <div style={{ width: 185 }}>
              <select className="wf-form-select" style={{ height: 38 }} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="all">All Sub-Categories</option>
                {subCategoryOptions.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>

            <div style={{ width: 145 }}>
              <select className="wf-form-select" style={{ height: 38 }} value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
                <option value="all">All Levels</option>
                {SKILL_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>{lvl}</option>
                ))}
              </select>
            </div>

            <div style={{ width: 140 }}>
              <select className="wf-form-select" style={{ height: 38 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">All Statuses</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>

          <div style={{ fontSize: 13, color: 'var(--color-muted-foreground)', whiteSpace: 'nowrap' }}>
            Showing <b>{filteredCourses.length}</b> of {courses.length} courses
          </div>
        </div>
      </Card>

      {/* Course Cards Grid */}
      {filteredCourses.length === 0 ? (
        <Card style={{ padding: 48, textAlign: 'center' }}>
          <BookOpen size={40} style={{ margin: '0 auto 12px', color: '#94a3b8' }} />
          <h3 style={{ margin: '0 0 6px' }}>No skill courses yet</h3>
          <p style={{ color: 'var(--color-muted-foreground)', fontSize: 13, marginBottom: 16 }}>
            Create your first skill course with plan duration, Razorpay pricing, and Content Manager link.
          </p>
          <Button variant="primary" onClick={() => navigate('/admin/courses/create')}>
            <Plus size={15} style={{ marginRight: 6 }} /> Create Skill Course
          </Button>
        </Card>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))',
            gap: 20,
          }}
        >
          {filteredCourses.map((c) => {
            const activeCount = c.analytics?.activeStudents || 0
            const totalCount = c.analytics?.totalEnrolled || 0
            const expiredCount = c.analytics?.expiredStudents || 0
            const revenue = c.analytics?.totalRevenue || 0

            return (
              <Card
                key={c.id}
                style={{
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  {/* Card Cover */}
                  <div style={{ position: 'relative', height: 170, background: '#0f172a', cursor: 'pointer' }} onClick={() => setDetailCourseId(c.id)}>
                    <img
                      src={c.thumbnail || FALLBACK_THUMB}
                      alt={c.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <div style={{ position: 'absolute', top: 10, left: 10, display: 'flex', gap: 6 }}>
                      <Badge size="xs" variant={c.status === 'published' ? 'success' : 'warning'}>
                        {c.status === 'published' ? 'Published' : 'Draft'}
                      </Badge>
                      <Badge size="xs" variant="primary">{c.skillLevel || 'Beginner'}</Badge>
                    </div>
                    {c.razorpayEnabled && (
                      <div style={{ position: 'absolute', top: 10, right: 10 }}>
                        <Badge size="xs" variant="info">
                          <CreditCard size={10} style={{ marginRight: 3 }} /> Razorpay
                        </Badge>
                      </div>
                    )}
                  </div>

                  {/* Card Body */}
                  <div style={{ padding: '16px 18px' }}>
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-primary)', marginBottom: 4 }}>
                      {inferMainCategory(c)} · {c.category}
                    </div>
                    <h3
                      style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 700, cursor: 'pointer', lineHeight: 1.35 }}
                      onClick={() => setDetailCourseId(c.id)}
                    >
                      {c.title}
                    </h3>
                    <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--color-muted-foreground)', lineHeight: 1.45 }}>
                      {c.subtitle ? (c.subtitle.length > 95 ? `${c.subtitle.slice(0, 95)}…` : c.subtitle) : `Mentor: ${c.instructorName}`}
                    </p>

                    {/* Plan & Content Link */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, padding: '10px 12px', borderRadius: 8, background: 'var(--color-surface-2)', marginBottom: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--color-muted-foreground)' }}>
                          <Clock size={13} /> {c.durationLabel}
                        </span>
                        <span>
                          <b style={{ fontSize: 15, color: 'var(--color-foreground)' }}>₹{(c.salePrice || 0).toLocaleString('en-IN')}</b>
                          {c.regularPrice > c.salePrice && (
                            <span style={{ fontSize: 11, textDecoration: 'line-through', color: '#94a3b8', marginLeft: 5 }}>
                              ₹{c.regularPrice.toLocaleString('en-IN')}
                            </span>
                          )}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: c.studyCourseName ? 'var(--color-foreground)' : 'var(--color-muted-foreground)' }}>
                        <Layers size={13} style={{ color: 'var(--color-primary)' }} />
                        {c.studyCourseName ? (
                          <span>Content: <b>{c.studyCourseName}</b> ({c.linkedLessonCount || 0} lessons)</span>
                        ) : (
                          <span>No Content Manager collection linked</span>
                        )}
                      </div>
                    </div>

                    {/* Student Enrollment Summary */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, textAlign: 'center', padding: '8px 0', borderTop: '1px solid var(--color-border)', borderBottom: '1px solid var(--color-border)' }}>
                      <div>
                        <div style={{ fontSize: 11, color: 'var(--color-muted-foreground)' }}>Purchased</div>
                        <b style={{ fontSize: 15, color: 'var(--color-foreground)' }}>{totalCount}</b>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: 'var(--color-muted-foreground)' }}>Active</div>
                        <b style={{ fontSize: 15, color: '#16a34a' }}>{activeCount}</b>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: 'var(--color-muted-foreground)' }}>Expired</div>
                        <b style={{ fontSize: 15, color: expiredCount > 0 ? '#dc2626' : 'var(--color-muted-foreground)' }}>{expiredCount}</b>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Footer */}
                <div style={{ padding: '0 18px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ fontSize: 12, color: '#16a34a', fontWeight: 700 }}>
                    Rev: ₹{revenue.toLocaleString('en-IN')}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <Button size="xs" variant="primary" onClick={() => setDetailCourseId(c.id)}>
                      <Users size={13} style={{ marginRight: 4 }} /> Details ({totalCount})
                    </Button>
                    <Button size="xs" variant="outline" onClick={() => setPreviewCourse(c)} title="Preview">
                      <Eye size={13} />
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => navigate('/admin/courses/create', { state: { editCourse: c } })}
                      title="Edit Course"
                    >
                      <Edit size={13} />
                    </Button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {showEnrollModal && (
        <CourseEnrollmentModal
          onClose={() => setShowEnrollModal(false)}
          onSuccess={reloadCourses}
        />
      )}

      {detailCourseId && (
        <CourseDetailModal
          courseId={detailCourseId}
          onClose={() => setDetailCourseId(null)}
          onUpdated={reloadCourses}
        />
      )}

      {previewCourse && (
        <CourseLandingModal
          course={{
            ...previewCourse,
            pricing: {
              regularPrice: previewCourse.regularPrice,
              salePrice: previewCourse.salePrice,
              discountPercent: previewCourse.discountPercent,
              duration: previewCourse.durationLabel,
            },
            instructor: { name: previewCourse.instructorName, bio: previewCourse.instructorBio },
          }}
          onClose={() => setPreviewCourse(null)}
        />
      )}
    </div>
  )
}
