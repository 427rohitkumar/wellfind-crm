import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Edit,
  Eye,
  IndianRupee,
  Layers,
  PlayCircle,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
  Users,
  Video,
  Wrench,
  X,
} from 'lucide-react'
import { Button, Card, Badge } from '@/components/ui'
import { getCourses, getCategories } from './coursesService'
import { CourseLandingModal } from './CourseLandingModal'

const SKILL_LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'All Levels']

export default function AdminCourses() {
  const navigate = useNavigate()
  const [courses, setCourses] = useState([])
  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [levelFilter, setLevelFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [previewCourse, setPreviewCourse] = useState(null)

  useEffect(() => {
    setCourses(getCourses())
    setCategories(getCategories())
  }, [])

  // Calculations for quick KPI stats
  const totalCourses = courses.length
  const totalStudentsEnrolled = courses.reduce((sum, c) => sum + (c.analytics?.totalEnrolled || 0), 0)
  const totalRevenue = courses.reduce((sum, c) => sum + (c.analytics?.totalRevenue || 0), 0)

  const filteredCourses = courses.filter((c) => {
    const q = search.trim().toLowerCase()
    const matchesSearch =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      c.toolsCovered?.some((t) => t.toLowerCase().includes(q))
    const matchesCategory = categoryFilter === 'all' || c.category === categoryFilter
    const matchesLevel = levelFilter === 'all' || c.skillLevel?.includes(levelFilter)
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter
    return matchesSearch && matchesCategory && matchesLevel && matchesStatus
  })

  return (
    <div className="page__section">
      {/* Header */}
      <header className="page__header" style={{ marginBottom: 20 }}>
        <div className="page__headline">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page__title">All Skill Courses</h1>
            <Badge variant="primary" size="sm">Sailvam AI LMS</Badge>
          </div>
          <p className="page__description">
            Manage practical, laptop-based skill courses (AI Video Editing, Coding, AI/ML, Design) powered by Sailvam AI universal LMS.
          </p>
        </div>
        <div className="page__action">
          <Button
            variant="primary"
            onClick={() => navigate('/admin/courses/create')}
          >
            <Plus size={16} style={{ marginRight: 6 }} /> Create Skill Course
          </Button>
        </div>
      </header>

      {/* Quick Summary KPIs */}
      <div className="wf-stat-grid" style={{ marginBottom: 20 }}>
        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-primary"><BookOpen size={20} /></span>
          <div>
            <small>Total Online Courses</small>
            <b>{totalCourses} Courses</b>
            <span>Active in Catalog</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-info"><Users size={20} /></span>
          <div>
            <small>Total Enrolled Learners</small>
            <b>{totalStudentsEnrolled} Students</b>
            <span>Across all skill tracks</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-success"><IndianRupee size={20} /></span>
          <div>
            <small>Gross Online Revenue</small>
            <b>₹{totalRevenue.toLocaleString('en-IN')}</b>
            <span>Razorpay collections</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <Card style={{ padding: '16px 20px', marginBottom: 20 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', flex: 1 }}>
            {/* Search Input Box */}
            <div style={{ position: 'relative', minWidth: 260, maxWidth: 360, flex: 1 }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#94a3b8',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="text"
                className="wf-form-input"
                style={{ paddingLeft: 34, paddingRight: search ? 30 : 12, height: 38 }}
                placeholder="Search course title, tool, or track..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#94a3b8',
                    padding: 2,
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Category Filter Select */}
            <div style={{ width: 190 }}>
              <select
                className="wf-form-select"
                style={{ height: 38 }}
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            {/* Skill Level Filter Select */}
            <div style={{ width: 150 }}>
              <select
                className="wf-form-select"
                style={{ height: 38 }}
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
              >
                <option value="all">All Levels</option>
                {SKILL_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>{lvl}</option>
                ))}
              </select>
            </div>

            {/* Status Filter Select */}
            <div style={{ width: 140 }}>
              <select
                className="wf-form-select"
                style={{ height: 38 }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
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

      {/* Courses Table */}
      <Card>
        <div className="wf-table-wrap" style={{ overflowX: 'auto' }}>
          <table className="wf-custom-table">
            <thead>
              <tr>
                <th style={{ minWidth: 280, textAlign: 'left' }}>Course & Tools Taught</th>
                <th style={{ minWidth: 150, textAlign: 'left' }}>Category</th>
                <th style={{ minWidth: 140, textAlign: 'left' }}>Skill Level</th>
                <th style={{ minWidth: 110, textAlign: 'left' }}>Price</th>
                <th style={{ minWidth: 110, textAlign: 'left' }}>Duration</th>
                <th style={{ minWidth: 90, textAlign: 'center' }}>Enrolled</th>
                <th style={{ minWidth: 120, textAlign: 'left' }}>Revenue</th>
                <th style={{ minWidth: 90, textAlign: 'center' }}>Status</th>
                <th style={{ minWidth: 140, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '40px' }}>
                    <BookOpen size={36} style={{ margin: '0 auto 8px', color: '#94a3b8' }} />
                    <div style={{ fontWeight: 600, color: 'var(--color-foreground)' }}>No skill courses found</div>
                    <div style={{ fontSize: 13, color: 'var(--color-muted-foreground)' }}>
                      Try adjusting your search terms or filters.
                    </div>
                  </td>
                </tr>
              ) : (
                filteredCourses.map((c) => (
                  <tr key={c.id}>
                    {/* Title, Thumbnail & Tools */}
                    <td>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                        {c.thumbnail && (
                          <div
                            style={{
                              position: 'relative',
                              width: 64,
                              height: 42,
                              flexShrink: 0,
                              borderRadius: 6,
                              overflow: 'hidden',
                              border: '1px solid var(--color-border)',
                              background: '#0f172a',
                              cursor: 'pointer',
                            }}
                            onClick={() => setPreviewCourse(c)}
                            title="Click to preview landing page"
                          >
                            <img
                              src={c.thumbnail}
                              alt={c.title}
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                            {c.introVideoUrl && (
                              <div
                                style={{
                                  position: 'absolute',
                                  inset: 0,
                                  background: 'rgba(0,0,0,0.3)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                <PlayCircle size={14} color="#ffffff" />
                              </div>
                            )}
                          </div>
                        )}
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--color-foreground)', marginBottom: 4, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                            <span>{c.title}</span>
                            {c.introVideoUrl && (
                              <Badge variant={c.introVideoSource === 'cloudinary' ? 'success' : 'primary'} size="xs">
                                {c.introVideoSource === 'cloudinary' ? 'Cloudinary Intro' : 'YouTube Intro'}
                              </Badge>
                            )}
                          </div>
                          {c.toolsCovered && c.toolsCovered.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 4 }}>
                              {c.toolsCovered.slice(0, 3).map((tool, idx) => (
                                <span
                                  key={idx}
                                  style={{
                                    fontSize: 11,
                                    padding: '2px 7px',
                                    borderRadius: 4,
                                    background: 'var(--color-surface-2)',
                                    border: '1px solid var(--color-border)',
                                    color: 'var(--color-foreground)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 3,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  <Wrench size={10} style={{ color: 'var(--color-primary)' }} /> {tool}
                                </span>
                              ))}
                              {c.toolsCovered.length > 3 && (
                                <span style={{ fontSize: 10, color: 'var(--color-muted-foreground)', alignSelf: 'center', whiteSpace: 'nowrap' }}>
                                  +{c.toolsCovered.length - 3} more
                                </span>
                              )}
                            </div>
                          )}
                          <div style={{ fontSize: 11, color: 'var(--color-muted-foreground)' }}>
                            {c.modules?.length || 0} Modules • {c.modules?.reduce((acc, m) => acc + (m.lessons?.length || 0), 0) || 0} Practical Lessons
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Category */}
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <Badge variant="outline" size="xs">{c.category}</Badge>
                    </td>

                    {/* Level */}
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5, fontWeight: 500 }}>
                      {c.skillLevel || 'Beginner'}
                    </td>

                    {/* Price - NO WRAPPING */}
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <b style={{ fontSize: 14, color: 'var(--color-foreground)' }}>
                        ₹{c.pricing?.salePrice?.toLocaleString('en-IN')}
                      </b>
                      {c.pricing?.regularPrice && (
                        <div style={{ fontSize: 11, textDecoration: 'line-through', color: '#94a3b8' }}>
                          ₹{c.pricing?.regularPrice?.toLocaleString('en-IN')}
                        </div>
                      )}
                    </td>

                    {/* Duration */}
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                      {c.pricing?.duration || 'Lifetime Access'}
                    </td>

                    {/* Enrolled */}
                    <td style={{ whiteSpace: 'nowrap', textAlign: 'center' }}>
                      <b style={{ color: 'var(--color-primary)', fontSize: 14 }}>
                        {c.analytics?.totalEnrolled || 0}
                      </b>
                    </td>

                    {/* Revenue - NO WRAPPING */}
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <b style={{ color: '#16a34a', fontSize: 14 }}>
                        ₹{(c.analytics?.totalRevenue || 0).toLocaleString('en-IN')}
                      </b>
                    </td>

                    {/* Status */}
                    <td style={{ whiteSpace: 'nowrap', textAlign: 'center' }}>
                      <Badge size="xs" variant={c.status === 'published' ? 'success' : 'warning'}>
                        {c.status === 'published' ? 'Published' : 'Draft'}
                      </Badge>
                    </td>

                    {/* Actions */}
                    <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => setPreviewCourse(c)}
                          title="Preview Landing Page"
                        >
                          <Eye size={13} style={{ marginRight: 4 }} /> Preview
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
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Public Landing Page Preview Modal */}
      {previewCourse && (
        <CourseLandingModal
          course={previewCourse}
          onClose={() => setPreviewCourse(null)}
        />
      )}
    </div>
  )
}
