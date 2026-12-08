import { useEffect, useState } from 'react'
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  Lock,
  PlayCircle,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { buySkillCourseWithRazorpay, getStudentCoursesData } from '@/services/studentPortalService'
import { highlightCodeHtml } from '@/pages/admin/codeHighlight'
import { withApiImages } from '@/pages/admin/noteHtml'

const formatDate = (iso) => {
  if (!iso) return 'Lifetime'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

const getYoutubeEmbedUrl = (url) => {
  if (!url) return ''
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{6,})/)
  return match ? `https://www.youtube.com/embed/${match[1]}` : ''
}

export default function StudentCourses() {
  const [enrolled, setEnrolled] = useState([])
  const [catalog, setCatalog] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [expandedId, setExpandedId] = useState(null)
  const [activeLesson, setActiveLesson] = useState(null)
  const [buyingCourseId, setBuyingCourseId] = useState(null)
  const [notice, setNotice] = useState({ type: '', text: '' })

  const reload = async () => {
    setLoading(true)
    try {
      const data = await getStudentCoursesData()
      setEnrolled(data.enrolled || [])
      setCatalog(data.catalog || [])
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not load courses.' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    getStudentCoursesData()
      .then((data) => {
        if (!active) return
        setEnrolled(data.enrolled || [])
        setCatalog(data.catalog || [])
        if (data.enrolled?.length > 0) setExpandedId(data.enrolled[0].id)
      })
      .catch((err) => {
        if (active) setNotice({ type: 'error', text: err.message || 'Could not load courses.' })
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const handleBuy = (courseId) => {
    setBuyingCourseId(courseId)
    setNotice({ type: '', text: '' })
    buySkillCourseWithRazorpay(courseId, {
      onSuccess: (msg) => {
        setNotice({ type: 'success', text: msg })
        reload()
      },
      onError: (msg) => setNotice({ type: 'error', text: msg }),
      onDone: () => setBuyingCourseId(null),
    })
  }

  if (loading) return <PageLoader label="Loading your courses…" />

  const q = search.trim().toLowerCase()
  const filteredEnrolled = enrolled.filter((e) => {
    if (!q) return true
    const title = e.course?.title || e.courseTitle || ''
    const cat = e.course?.category || ''
    return title.toLowerCase().includes(q) || cat.toLowerCase().includes(q)
  })

  const filteredCatalog = catalog.filter((c) => {
    if (!q) return true
    return (
      c.title.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      c.toolsCovered?.some((t) => t.toLowerCase().includes(q))
    )
  })

  return (
    <div className="page__section">
      <header className="page__header" style={{ marginBottom: 20 }}>
        <div className="page__headline">
          <h1 className="page__title">My Skill Courses & Learning</h1>
          <p className="page__description">
            Access lessons unlocked by your active course plans, track expiry dates, or enroll in new skill courses via Razorpay.
          </p>
        </div>
        <div style={{ position: 'relative', width: 260 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-muted-foreground)', pointerEvents: 'none' }} />
          <input
            type="text"
            className="wf-input"
            style={{ paddingLeft: 30, width: '100%', height: 36, fontSize: 13 }}
            placeholder="Search courses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </header>

      {notice.text && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 10,
            marginBottom: 18,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13,
            fontWeight: 600,
            background: notice.type === 'success' ? '#dcfce7' : '#fef2f2',
            color: notice.type === 'success' ? '#166534' : '#dc2626',
            border: `1px solid ${notice.type === 'success' ? '#86efac' : '#fecaca'}`,
          }}
        >
          {notice.type === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
          {notice.text}
        </div>
      )}

      {/* Section 1: Purchased Courses & Unlocked Content */}
      <h2 style={{ fontSize: 17, fontWeight: 700, margin: '0 0 12px' }}>
        Purchased Courses ({filteredEnrolled.length})
      </h2>

      {filteredEnrolled.length === 0 ? (
        <Card style={{ padding: 32, textAlign: 'center', marginBottom: 28 }}>
          <BookOpen size={36} style={{ margin: '0 auto 10px', color: 'var(--color-muted-foreground)' }} />
          <h3 style={{ margin: '0 0 6px' }}>No purchased courses yet</h3>
          <p style={{ color: 'var(--color-muted-foreground)', fontSize: 13, margin: 0 }}>
            Choose a skill course from the catalog below to unlock its lessons on your dashboard.
          </p>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 32 }}>
          {filteredEnrolled.map((enr) => {
            const c = enr.course || {}
            const isExpanded = expandedId === enr.id
            const lessons = enr.lessons || []

            return (
              <Card key={enr.id} style={{ padding: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
                  <div style={{ flex: 1, minWidth: 260 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      {c.category && <Badge variant="primary" size="xs">{c.category}</Badge>}
                      {c.skillLevel && <Badge variant="outline" size="xs">{c.skillLevel}</Badge>}
                      <Badge variant={enr.isExpired ? 'danger' : 'success'} size="xs">
                        {enr.isExpired ? 'Plan Expired' : 'Active Plan'}
                      </Badge>
                    </div>
                    <h3 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 6px' }}>
                      {c.title || enr.courseTitle}
                    </h3>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, fontSize: 12.5, color: 'var(--color-muted-foreground)' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Calendar size={13} /> Purchased: <b style={{ color: 'var(--color-foreground)' }}>{formatDate(enr.purchasedAt)}</b>
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Clock size={13} /> Expires: <b style={{ color: enr.isExpired ? '#dc2626' : '#16a34a' }}>
                          {enr.expiresAt ? formatDate(enr.expiresAt) : 'Lifetime Access'}
                          {enr.daysRemaining !== null && !enr.isExpired ? ` (${enr.daysRemaining}d left)` : ''}
                        </b>
                      </span>
                      <span>
                        Paid: <b style={{ color: 'var(--color-foreground)' }}>₹{(enr.amountPaid || 0).toLocaleString('en-IN')}</b>
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {enr.isExpired ? (
                      <Button
                        variant="primary"
                        size="sm"
                        loading={buyingCourseId === enr.courseId}
                        onClick={() => handleBuy(enr.courseId)}
                      >
                        <CreditCard size={14} style={{ marginRight: 6 }} /> Renew Plan
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setExpandedId(isExpanded ? null : enr.id)}
                      >
                        {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        <span style={{ marginLeft: 5 }}>
                          {isExpanded ? 'Hide Lessons' : `View Content (${lessons.length})`}
                        </span>
                      </Button>
                    )}
                  </div>
                </div>

                {enr.isExpired && (
                  <div style={{ marginTop: 14, padding: '10px 14px', borderRadius: 8, background: '#fef2f2', color: '#dc2626', fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Lock size={15} /> Your plan for this course has expired. Renew via Razorpay to regain access to course content.
                  </div>
                )}

                {isExpanded && !enr.isExpired && (
                  <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--color-border)' }}>
                    <h4 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Sparkles size={15} style={{ color: 'var(--color-primary)' }} />
                      Course Lessons ({lessons.length})
                    </h4>
                    {lessons.length === 0 ? (
                      <div style={{ fontSize: 13, color: 'var(--color-muted-foreground)', padding: '10px 0' }}>
                        Lessons are being published by the Content Manager. Check back soon.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {lessons.map((lesson, idx) => (
                          <div
                            key={lesson.id}
                            onClick={() => setActiveLesson(lesson)}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '10px 14px',
                              borderRadius: 8,
                              border: '1px solid var(--color-border)',
                              background: 'var(--color-surface-2)',
                              cursor: 'pointer',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <PlayCircle size={17} style={{ color: 'var(--color-primary)', flexShrink: 0 }} />
                              <div>
                                <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                                  {idx + 1}. {lesson.title}
                                </div>
                                {lesson.summary && (
                                  <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>{lesson.summary}</div>
                                )}
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              {lesson.readingMinutes && (
                                <span style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>{lesson.readingMinutes} min</span>
                              )}
                              <Button size="xs" variant="primary">Open</Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}

      {/* Section 2: Available Skill Courses Catalog */}
      <h2 style={{ fontSize: 17, fontWeight: 700, margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
        <ShoppingBag size={18} style={{ color: 'var(--color-primary)' }} />
        Available Skill Courses ({filteredCatalog.length})
      </h2>

      {filteredCatalog.length === 0 ? (
        <Card style={{ padding: 28, textAlign: 'center', color: 'var(--color-muted-foreground)', fontSize: 13 }}>
          No published skill courses available right now.
        </Card>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 18 }}>
          {filteredCatalog.map((c) => (
            <Card key={c.id} style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                {c.thumbnail && (
                  <img src={c.thumbnail} alt={c.title} style={{ width: '100%', height: 150, objectFit: 'cover' }} />
                )}
                <div style={{ padding: 16 }}>
                  <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
                    <Badge variant="outline" size="xs">{c.category}</Badge>
                    <Badge variant="primary" size="xs">{c.durationLabel}</Badge>
                  </div>
                  <h3 style={{ margin: '0 0 6px', fontSize: 15.5, fontWeight: 700 }}>{c.title}</h3>
                  <p style={{ margin: '0 0 10px', fontSize: 12.5, color: 'var(--color-muted-foreground)' }}>
                    {c.subtitle || `Mentor: ${c.instructorName}`}
                  </p>
                  <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                    {c.linkedLessonCount || 0} lessons included
                  </div>
                </div>
              </div>
              <div style={{ padding: '0 16px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <b style={{ fontSize: 17 }}>₹{(c.salePrice || 0).toLocaleString('en-IN')}</b>
                  {c.regularPrice > c.salePrice && (
                    <span style={{ fontSize: 12, textDecoration: 'line-through', color: '#94a3b8', marginLeft: 6 }}>
                      ₹{c.regularPrice.toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
                {c.isEnrolled ? (
                  <Badge variant="success" size="sm">Enrolled</Badge>
                ) : (
                  <Button
                    size="sm"
                    variant="primary"
                    loading={buyingCourseId === c.id}
                    onClick={() => handleBuy(c.id)}
                  >
                    <CreditCard size={14} style={{ marginRight: 5 }} />
                    {c.salePrice > 0 ? 'Buy via Razorpay' : 'Enroll Free'}
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Lesson Reader Modal */}
      {activeLesson && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 95,
            background: 'rgba(15, 23, 42, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setActiveLesson(null)}
        >
          <div
            style={{
              background: 'var(--color-surface, #fff)',
              borderRadius: 16,
              width: '100%',
              maxWidth: 840,
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: 24,
              boxShadow: '0 24px 48px rgba(0,0,0,0.25)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16, gap: 12 }}>
              <div>
                <Badge variant="primary" size="xs">{activeLesson.courseName || 'Course Lesson'}</Badge>
                <h2 style={{ margin: '6px 0 0', fontSize: 20, fontWeight: 700 }}>{activeLesson.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveLesson(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
                aria-label="Close lesson"
              >
                <X size={20} />
              </button>
            </div>

            {getYoutubeEmbedUrl(activeLesson.youtubeUrl) && (
              <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, marginBottom: 18, borderRadius: 12, overflow: 'hidden' }}>
                <iframe
                  src={getYoutubeEmbedUrl(activeLesson.youtubeUrl)}
                  title={activeLesson.title}
                  style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 0 }}
                  allowFullScreen
                />
              </div>
            )}

            {activeLesson.body ? (
              <div
                className="wf-article"
                style={{ fontSize: 14.5, lineHeight: 1.7 }}
                dangerouslySetInnerHTML={{ __html: typeof activeLesson.body === 'string' ? highlightCodeHtml(withApiImages(activeLesson.body)) : '' }}
              />
            ) : (
              <p style={{ color: 'var(--color-muted-foreground)', fontSize: 13.5 }}>
                {activeLesson.summary || 'Watch the lesson video above.'}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
