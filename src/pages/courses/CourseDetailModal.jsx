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
  FileText,
  IndianRupee,
  Layers,
  Plus,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { enrollStudentInCourse, fetchCourseDetail, fetchCourseMaterial } from './coursesService'
import { highlightCodeHtml } from '@/pages/admin/codeHighlight'
import { withApiImages } from '@/pages/admin/noteHtml'

const formatDate = (iso) => {
  if (!iso) return 'Lifetime'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function CourseDetailModal({ courseId, initialTab = 'enrollments', onClose, onUpdated }) {
  const [activeTab, setActiveTab] = useState(initialTab)
  const [detail, setDetail] = useState(null)
  const [material, setMaterial] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadingMaterial, setLoadingMaterial] = useState(false)
  const [error, setError] = useState('')
  const [showEnrollForm, setShowEnrollForm] = useState(false)
  const [enrolling, setEnrolling] = useState(false)
  const [expandedLessonId, setExpandedLessonId] = useState(null)
  const [enrollForm, setEnrollForm] = useState({ studentName: '', studentEmail: '', studentPhone: '' })

  const reload = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await fetchCourseDetail(courseId)
      setDetail(data)
    } catch (err) {
      setError(err.message || 'Could not load course details.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!courseId) return
    let active = true
    Promise.all([fetchCourseDetail(courseId), fetchCourseMaterial(courseId)])
      .then(([det, mat]) => {
        if (!active) return
        setDetail(det)
        setMaterial(mat)
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load course details.')
      })
      .finally(() => {
        if (active) setLoading(false)
        if (active) setLoadingMaterial(false)
      })
    return () => { active = false }
  }, [courseId])

  const handleEnroll = async (e) => {
    e.preventDefault()
    if (!enrollForm.studentName.trim() || !enrollForm.studentEmail.trim()) return
    setEnrolling(true)
    setError('')
    try {
      await enrollStudentInCourse(courseId, {
        studentName: enrollForm.studentName.trim(),
        studentEmail: enrollForm.studentEmail.trim(),
        studentPhone: enrollForm.studentPhone.trim(),
      })
      setEnrollForm({ studentName: '', studentEmail: '', studentPhone: '' })
      setShowEnrollForm(false)
      await reload()
      onUpdated?.()
    } catch (err) {
      setError(err.message || 'Could not enroll student.')
    } finally {
      setEnrolling(false)
    }
  }

  const course = detail?.course
  const enrollments = detail?.enrollments || []
  const lessons = material?.lessons || []

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'var(--color-surface, #fff)',
          borderRadius: 16,
          width: '100%',
          maxWidth: 960,
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 24px 48px rgba(0,0,0,0.22)',
          border: '1px solid var(--color-border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: '18px 24px 0',
            borderBottom: '1px solid var(--color-border)',
            position: 'sticky',
            top: 0,
            background: 'var(--color-surface, #fff)',
            zIndex: 2,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
                {course ? course.title : 'Course Details & Allocated Material'}
              </h2>
              {course && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                  <Badge variant="outline" size="xs">{course.category}</Badge>
                  <Badge variant="primary" size="xs">{course.planName} · {course.durationLabel}</Badge>
                  <Badge variant={course.status === 'published' ? 'success' : 'warning'} size="xs">
                    {course.status === 'published' ? 'Published' : 'Draft'}
                  </Badge>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 6, color: 'var(--color-muted-foreground)' }}
              aria-label="Close"
            >
              <X size={20} />
            </button>
          </div>

          <div style={{ display: 'flex', gap: 16 }}>
            <button
              type="button"
              onClick={() => setActiveTab('enrollments')}
              style={{
                background: 'none',
                border: 'none',
                borderBottom: activeTab === 'enrollments' ? '2.5px solid var(--color-primary)' : '2.5px solid transparent',
                padding: '8px 4px',
                fontSize: 13.5,
                fontWeight: activeTab === 'enrollments' ? 700 : 500,
                color: activeTab === 'enrollments' ? 'var(--color-primary)' : 'var(--color-muted-foreground)',
                cursor: 'pointer',
              }}
            >
              Enrollments & Plan ({enrollments.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('material')}
              style={{
                background: 'none',
                border: 'none',
                borderBottom: activeTab === 'material' ? '2.5px solid var(--color-primary)' : '2.5px solid transparent',
                padding: '8px 4px',
                fontSize: 13.5,
                fontWeight: activeTab === 'material' ? 700 : 500,
                color: activeTab === 'material' ? 'var(--color-primary)' : 'var(--color-muted-foreground)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Layers size={14} /> Allocated Course Material ({lessons.length})
            </button>
          </div>
        </div>

        <div style={{ padding: 24 }}>
          {loading ? (
            <PageLoader label="Loading course details…" />
          ) : error && !course ? (
            <Card style={{ padding: 20, color: '#dc2626' }}>{error}</Card>
          ) : course && activeTab === 'enrollments' ? (
            <>
              {error && (
                <div style={{ padding: '10px 14px', background: '#fef2f2', color: '#dc2626', borderRadius: 8, marginBottom: 16, fontSize: 13 }}>
                  <AlertCircle size={15} style={{ display: 'inline', marginRight: 6 }} />
                  {error}
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 14, marginBottom: 20 }}>
                <div className="wf-stat-card">
                  <span className="wf-stat-card__icon is-primary"><Users size={18} /></span>
                  <div>
                    <small>Total Purchased</small>
                    <b>{course.analytics?.totalEnrolled || 0}</b>
                    <span>All-time students</span>
                  </div>
                </div>
                <div className="wf-stat-card">
                  <span className="wf-stat-card__icon is-success"><UserCheck size={18} /></span>
                  <div>
                    <small>Active Students</small>
                    <b>{course.analytics?.activeStudents || 0}</b>
                    <span>Plan not expired</span>
                  </div>
                </div>
                <div className="wf-stat-card">
                  <span className="wf-stat-card__icon is-warning"><UserX size={18} /></span>
                  <div>
                    <small>Expired Plans</small>
                    <b>{course.analytics?.expiredStudents || 0}</b>
                    <span>Renewal needed</span>
                  </div>
                </div>
                <div className="wf-stat-card">
                  <span className="wf-stat-card__icon is-info"><IndianRupee size={18} /></span>
                  <div>
                    <small>Course Revenue</small>
                    <b>₹{(course.analytics?.totalRevenue || 0).toLocaleString('en-IN')}</b>
                    <span>Plan: ₹{course.salePrice?.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              <Card style={{ padding: 16, marginBottom: 20, background: 'var(--color-surface-2)' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14, fontSize: 13 }}>
                  <div>
                    <div style={{ color: 'var(--color-muted-foreground)', fontSize: 11.5 }}>Plan & Duration</div>
                    <div style={{ fontWeight: 600, marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Clock size={14} style={{ color: 'var(--color-primary)' }} />
                      {course.planName} ({course.durationLabel})
                    </div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--color-muted-foreground)', fontSize: 11.5 }}>Payment Gateway</div>
                    <div style={{ fontWeight: 600, marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <CreditCard size={14} style={{ color: '#16a34a' }} />
                      {course.razorpayEnabled ? 'Razorpay Checkout Enabled' : 'Manual Enrollment'}
                    </div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--color-muted-foreground)', fontSize: 11.5 }}>Content Manager Link</div>
                    <div style={{ fontWeight: 600, marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Layers size={14} style={{ color: 'var(--color-primary)' }} />
                      {course.studyCourseName ? `${course.studyCourseName} (${lessons.length || course.linkedLessonCount || 0} parts)` : 'Not linked yet'}
                    </div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--color-muted-foreground)', fontSize: 11.5 }}>Instructor</div>
                    <div style={{ fontWeight: 600, marginTop: 2 }}>{course.instructorName}</div>
                  </div>
                </div>
              </Card>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
                <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <BookOpen size={17} style={{ color: 'var(--color-primary)' }} />
                  Enrolled Students ({enrollments.length})
                </h3>
                <Button size="sm" variant={showEnrollForm ? 'outline' : 'primary'} onClick={() => setShowEnrollForm((v) => !v)}>
                  <Plus size={14} style={{ marginRight: 4 }} /> {showEnrollForm ? 'Cancel' : 'Enroll Student'}
                </Button>
              </div>

              {showEnrollForm && (
                <Card style={{ padding: 16, marginBottom: 16, border: '1.5px solid var(--color-primary)' }}>
                  <form onSubmit={handleEnroll} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, alignItems: 'end' }}>
                    <div>
                      <label className="wf-label">Student Name *</label>
                      <input
                        type="text"
                        className="wf-form-input"
                        value={enrollForm.studentName}
                        onChange={(e) => setEnrollForm({ ...enrollForm, studentName: e.target.value })}
                        placeholder="e.g. Aarav Sharma"
                        required
                      />
                    </div>
                    <div>
                      <label className="wf-label">Student Email *</label>
                      <input
                        type="email"
                        className="wf-form-input"
                        value={enrollForm.studentEmail}
                        onChange={(e) => setEnrollForm({ ...enrollForm, studentEmail: e.target.value })}
                        placeholder="student@email.com"
                        required
                      />
                    </div>
                    <div>
                      <label className="wf-label">Phone (optional)</label>
                      <input
                        type="text"
                        className="wf-form-input"
                        value={enrollForm.studentPhone}
                        onChange={(e) => setEnrollForm({ ...enrollForm, studentPhone: e.target.value })}
                        placeholder="+91 ..."
                      />
                    </div>
                    <div>
                      <Button type="submit" variant="primary" loading={enrolling} style={{ width: '100%' }}>
                        Confirm Enrollment
                      </Button>
                    </div>
                  </form>
                </Card>
              )}

              <Card>
                <div className="wf-table-wrap" style={{ overflowX: 'auto' }}>
                  <table className="wf-custom-table">
                    <thead>
                      <tr>
                        <th style={{ textAlign: 'left' }}>Student</th>
                        <th style={{ textAlign: 'left' }}>Purchased On</th>
                        <th style={{ textAlign: 'left' }}>Plan Expires</th>
                        <th style={{ textAlign: 'left' }}>Amount</th>
                        <th style={{ textAlign: 'left' }}>Payment</th>
                        <th style={{ textAlign: 'center' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {enrollments.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--color-muted-foreground)' }}>
                            No student has purchased this course yet.
                          </td>
                        </tr>
                      ) : (
                        enrollments.map((enr) => (
                          <tr key={enr.id}>
                            <td>
                              <div style={{ fontWeight: 600, fontSize: 13 }}>{enr.studentName}</div>
                              <div style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>
                                {enr.studentEmail}{enr.studentPhone ? ` · ${enr.studentPhone}` : ''}
                              </div>
                            </td>
                            <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                              <Calendar size={12} style={{ display: 'inline', marginRight: 5, color: 'var(--color-muted-foreground)' }} />
                              {formatDate(enr.purchasedAt)}
                            </td>
                            <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                              <div>{enr.expiresAt ? formatDate(enr.expiresAt) : 'Lifetime Access'}</div>
                              {enr.daysRemaining !== null && !enr.isExpired && (
                                <small style={{ color: '#16a34a', fontWeight: 600 }}>{enr.daysRemaining} days left</small>
                              )}
                            </td>
                            <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                              ₹{(enr.amountPaid || 0).toLocaleString('en-IN')}
                            </td>
                            <td style={{ fontSize: 12 }}>
                              <div>{enr.paymentGateway === 'razorpay' ? 'Razorpay' : 'Manual'}</div>
                              {enr.razorpayPaymentId && (
                                <small style={{ color: 'var(--color-muted-foreground)', fontFamily: 'monospace' }}>
                                  {enr.razorpayPaymentId}
                                </small>
                              )}
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <Badge size="xs" variant={enr.isExpired ? 'danger' : 'success'}>
                                {enr.isExpired ? (
                                  'Expired'
                                ) : (
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                    <CheckCircle2 size={11} /> Active
                                  </span>
                                )}
                              </Badge>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          ) : course && activeTab === 'material' ? (
            <div>
              <Card style={{ padding: 16, marginBottom: 18, background: 'var(--color-surface-2)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>Allocated Content Manager Collection</div>
                    <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>
                      {material?.studyCourseName || course.studyCourseName || 'No collection allocated'}
                    </div>
                    {material?.studyCourse?.description && (
                      <div style={{ fontSize: 12.5, color: 'var(--color-muted-foreground)', marginTop: 4 }}>
                        {material.studyCourse.description}
                      </div>
                    )}
                  </div>
                  <Badge variant="primary" size="sm">
                    {lessons.length} {lessons.length === 1 ? 'Module / Part' : 'Modules / Parts'}
                  </Badge>
                </div>
              </Card>

              {loadingMaterial ? (
                <PageLoader label="Loading allocated material…" />
              ) : lessons.length === 0 ? (
                <Card style={{ padding: 28, textAlign: 'center', color: 'var(--color-muted-foreground)', fontSize: 13 }}>
                  No Content Manager lessons found for this course yet. Content Manager can add lessons under <b>Course Material</b>.
                </Card>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {lessons.map((l, idx) => {
                    const isOpen = expandedLessonId === l.id
                    return (
                      <Card key={l.id} style={{ overflow: 'hidden' }}>
                        <div
                          onClick={() => setExpandedLessonId(isOpen ? null : l.id)}
                          style={{
                            padding: '12px 16px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 12,
                            cursor: 'pointer',
                            background: isOpen ? 'var(--color-surface-2)' : 'transparent',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <FileText size={16} style={{ color: 'var(--color-primary)', flexShrink: 0 }} />
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                                {l.chapterNumber ? `${l.chapterNumber}. ` : `${idx + 1}. `}{l.title}
                              </div>
                              {l.summary && (
                                <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>{l.summary}</div>
                              )}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                            <Badge size="xs" variant={l.status === 'published' ? 'success' : 'warning'}>{l.status}</Badge>
                            {l.readingMinutes && <span style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>{l.readingMinutes} min</span>}
                            {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </div>
                        </div>

                        {isOpen && (
                          <div style={{ padding: '14px 18px', borderTop: '1px solid var(--color-border)', fontSize: 13.5, lineHeight: 1.65 }}>
                            {l.body ? (
                              <div className="wf-article" dangerouslySetInnerHTML={{ __html: highlightCodeHtml(withApiImages(l.body)) }} />
                            ) : (
                              <div style={{ color: 'var(--color-muted-foreground)' }}>No body HTML yet.</div>
                            )}
                          </div>
                        )}
                      </Card>
                    )
                  })}
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
