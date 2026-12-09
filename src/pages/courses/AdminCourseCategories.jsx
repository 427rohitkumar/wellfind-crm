import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FolderKanban,
  IndianRupee,
  Layers,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import {
  SUB_CATEGORIES_BY_MAIN,
  fetchCourses,
  getCategories,
  getCourses,
  inferMainCategory,
  saveCategory,
} from './coursesService'

const inferCategoryTrack = (cat) => {
  if (cat?.mainCategory) return cat.mainCategory
  const name = String(cat?.name || '').toLowerCase()
  const nonItList = (SUB_CATEGORIES_BY_MAIN['Non-IT'] || []).map((s) => s.toLowerCase())
  if (nonItList.includes(name) || /video|design|ui\/ux|vocational|soft|excel|communication|marketing/i.test(name)) {
    return 'Non-IT'
  }
  return 'IT'
}

export default function AdminCourseCategories() {
  const navigate = useNavigate()
  const [categories, setCategories] = useState(() => getCategories())
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [trackTab, setTrackTab] = useState('all') // 'all' | 'IT' | 'Non-IT'
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [newCatTrack, setNewCatTrack] = useState('IT')

  useEffect(() => {
    let active = true
    fetchCourses()
      .then((docs) => {
        if (active) setCourses(docs)
      })
      .catch(() => {
        if (active) setCourses(getCourses())
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const rows = useMemo(() => {
    return categories.map((cat) => {
      const matched = courses.filter((c) => c.category === cat.name)
      const track = matched.length > 0 ? inferMainCategory(matched[0]) : inferCategoryTrack(cat)
      const enrolled = matched.reduce((s, c) => s + (c.analytics?.totalEnrolled || 0), 0)
      const revenue = matched.reduce((s, c) => s + (c.analytics?.totalRevenue || 0), 0)
      return {
        ...cat,
        track,
        courseCount: matched.length,
        enrolled,
        revenue,
      }
    })
  }, [categories, courses])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (trackTab !== 'all' && r.track !== trackTab) return false
      if (!q) return true
      return r.name?.toLowerCase().includes(q) || r.track?.toLowerCase().includes(q)
    })
  }, [rows, trackTab, search])

  const itCount = rows.filter((r) => r.track === 'IT').length
  const nonItCount = rows.filter((r) => r.track === 'Non-IT').length
  const mappedCoursesCount = rows.reduce((s, r) => s + r.courseCount, 0)
  const totalRevenue = rows.reduce((s, r) => s + r.revenue, 0)

  const handleAddCategory = (e) => {
    e.preventDefault()
    if (!newCatName.trim()) return

    const newCat = {
      id: `cat-${Date.now()}`,
      name: newCatName.trim(),
      mainCategory: newCatTrack,
      count: 0,
      icon: 'Layers',
    }

    const updated = saveCategory(newCat)
    setCategories(updated)
    setNewCatName('')
    setNewCatTrack('IT')
    setShowModal(false)
  }

  if (loading) return <PageLoader label="Loading skill course categories…" />

  return (
    <div className="page__section">
      {/* Header */}
      <header className="page__header" style={{ marginBottom: 20 }}>
        <div className="page__headline">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page__title">Skill Course Categories</h1>
            <Badge variant="primary" size="sm">{categories.length} Categories</Badge>
          </div>
          <p className="page__description">
            Organize courses by IT &amp; Non-IT industry tracks, track linked courses, enrollments, and category revenue.
          </p>
        </div>
        <div className="page__action">
          <Button variant="primary" onClick={() => setShowModal(true)}>
            <Plus size={16} style={{ marginRight: 6 }} /> Add Skill Category
          </Button>
        </div>
      </header>

      {/* KPI Strip */}
      <div className="wf-stat-grid" style={{ marginBottom: 20 }}>
        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-primary"><FolderKanban size={20} /></span>
          <div>
            <small>Total Categories</small>
            <b>{rows.length} Tracks</b>
            <span>{itCount} IT · {nonItCount} Non-IT</span>
          </div>
        </div>
        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-info"><BookOpen size={20} /></span>
          <div>
            <small>Linked Courses</small>
            <b>{mappedCoursesCount} Courses</b>
            <span>Across active categories</span>
          </div>
        </div>
        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-success"><Users size={20} /></span>
          <div>
            <small>Category Enrollments</small>
            <b>{rows.reduce((s, r) => s + r.enrolled, 0)} Students</b>
            <span>All-time paid</span>
          </div>
        </div>
        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-warning"><IndianRupee size={20} /></span>
          <div>
            <small>Category Revenue</small>
            <b>₹{totalRevenue.toLocaleString('en-IN')}</b>
            <span>Verified collections</span>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <Card style={{ padding: '14px 18px', marginBottom: 20 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[
              { key: 'all', label: 'All Categories', count: rows.length },
              { key: 'IT', label: 'IT Track', count: itCount },
              { key: 'Non-IT', label: 'Non-IT Track', count: nonItCount },
            ].map((t) => {
              const active = trackTab === t.key
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTrackTab(t.key)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 12px',
                    borderRadius: 8,
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: active ? '1px solid #101D36' : '1px solid #e2e8f0',
                    background: active ? '#101D36' : '#ffffff',
                    color: active ? '#ffffff' : '#475569',
                  }}
                >
                  <span>{t.label}</span>
                  <span
                    style={{
                      padding: '1px 6px',
                      borderRadius: 999,
                      fontSize: 11,
                      background: active ? 'rgba(53, 208, 186, 0.2)' : '#f1f5f9',
                      color: active ? '#35D0BA' : '#64748b',
                    }}
                  >
                    {t.count}
                  </span>
                </button>
              )
            })}
          </div>

          <div style={{ position: 'relative', minWidth: 220, maxWidth: 300, flex: '1 1 220px' }}>
            <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
            <input
              type="text"
              className="wf-form-input"
              style={{ paddingLeft: 32, paddingRight: search ? 28 : 12, height: 36, fontSize: 13 }}
              placeholder="Search category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* Categories Table */}
      <Card>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>All Skill Categories</h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--color-muted-foreground)' }}>
              Structured directory of course tracks delivered via Wellfind Student Portal
            </p>
          </div>
          <span style={{ fontSize: 12.5, color: 'var(--color-muted-foreground)' }}>
            Showing <b>{filteredRows.length}</b> of {rows.length}
          </span>
        </div>

        <div className="wf-table-wrap" style={{ overflowX: 'auto' }}>
          <table className="wf-custom-table">
            <thead>
              <tr>
                <th style={{ textAlign: 'left', width: 48 }}>#</th>
                <th style={{ textAlign: 'left' }}>Category</th>
                <th style={{ textAlign: 'left' }}>Track</th>
                <th style={{ textAlign: 'center' }}>Courses</th>
                <th style={{ textAlign: 'center' }}>Students</th>
                <th style={{ textAlign: 'left' }}>Gross Revenue</th>
                <th style={{ textAlign: 'left' }}>Delivery Portal</th>
                <th style={{ textAlign: 'center' }}>Status</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'var(--color-muted-foreground)' }}>
                    No skill categories match your search.
                  </td>
                </tr>
              ) : (
                filteredRows.map((cat, idx) => (
                  <tr key={cat.id}>
                    <td style={{ color: 'var(--color-muted-foreground)', fontWeight: 600 }}>{idx + 1}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 8,
                            background: 'rgba(37, 99, 235, 0.08)',
                            color: 'var(--color-primary)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <Layers size={16} />
                        </span>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a' }}>{cat.name}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>
                            Hands-on projects &amp; structured modules
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: 6,
                          background: cat.track === 'IT' ? '#eff6ff' : '#fef3c7',
                          color: cat.track === 'IT' ? '#1d4ed8' : '#b45309',
                        }}
                      >
                        {cat.track}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <Badge variant={cat.courseCount > 0 ? 'primary' : 'outline'} size="xs">
                        {cat.courseCount} {cat.courseCount === 1 ? 'Course' : 'Courses'}
                      </Badge>
                    </td>
                    <td style={{ textAlign: 'center', fontWeight: 700, color: '#0f172a' }}>{cat.enrolled}</td>
                    <td style={{ fontWeight: 700, color: '#16a34a', whiteSpace: 'nowrap' }}>
                      ₹{cat.revenue.toLocaleString('en-IN')}
                    </td>
                    <td style={{ fontSize: 12.5, color: '#475569', whiteSpace: 'nowrap' }}>
                      Wellfind Student Portal
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <Badge variant="success" size="xs">
                        <CheckCircle2 size={11} style={{ marginRight: 3 }} /> Active
                      </Badge>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <Button size="xs" variant="outline" onClick={() => navigate('/admin/courses')}>
                        Courses <ArrowRight size={12} style={{ marginLeft: 4 }} />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add Category Modal */}
      {showModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            background: 'rgba(0, 0, 0, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModal(false)
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 440,
              background: 'var(--color-surface)',
              borderRadius: 14,
              padding: 24,
              border: '1px solid var(--color-border)',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.25)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Add Skill Category</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted-foreground)' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddCategory}>
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Domain Track
                </label>
                <select
                  className="wf-form-select"
                  value={newCatTrack}
                  onChange={(e) => setNewCatTrack(e.target.value)}
                >
                  <option value="IT">IT</option>
                  <option value="Non-IT">Non-IT</option>
                </select>
              </div>

              <div style={{ marginBottom: 18 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Category Name <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="text"
                  className="wf-form-input"
                  placeholder="e.g. Cloud & DevOps, Mobile App Development"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <Button type="button" variant="outline" onClick={() => setShowModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary">
                  Create Category
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
