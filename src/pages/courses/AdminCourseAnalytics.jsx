import { useEffect, useState } from 'react'
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  IndianRupee,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { fetchCourseAnalytics, inferMainCategory } from './coursesService'

const formatDate = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function AdminCourseAnalytics() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchCourseAnalytics()
      setData(res)
    } catch (err) {
      setError(err.message || 'Could not load course sales analytics.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    fetchCourseAnalytics()
      .then((res) => { if (active) setData(res) })
      .catch((err) => { if (active) setError(err.message || 'Could not load course sales analytics.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  if (loading) return <PageLoader label="Loading live sales & analytics…" />

  const summary = data?.summary || {}
  const courseBreakdown = data?.courseBreakdown || []
  const recentEnrollments = data?.recentEnrollments || []

  return (
    <div className="page__section">
      <header className="page__header" style={{ marginBottom: 20 }}>
        <div className="page__headline">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page__title">Course Sales &amp; Analytics</h1>
            <Badge variant="primary" size="sm">Live Database</Badge>
          </div>
          <p className="page__description">
            Real-time student enrollments, Razorpay collections, active vs. expired plans, and per-course revenue.
          </p>
        </div>
        <div className="page__action">
          <Button variant="outline" onClick={reload}>
            <RefreshCw size={15} style={{ marginRight: 6 }} /> Refresh
          </Button>
        </div>
      </header>

      {error && (
        <Card style={{ padding: 14, marginBottom: 16, borderColor: '#fecaca', background: '#fef2f2', color: '#dc2626', fontSize: 13 }}>
          {error}
        </Card>
      )}

      {/* Real KPI Cards */}
      <div className="wf-stat-grid" style={{ marginBottom: 24 }}>
        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-primary"><BookOpen size={20} /></span>
          <div>
            <small>Total Skill Courses</small>
            <b>{summary.totalCourses || 0} Courses</b>
            <span>{summary.publishedCourses || 0} Published in catalog</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-info"><Users size={20} /></span>
          <div>
            <small>Total Paid Enrollments</small>
            <b>{summary.totalEnrolled || 0} Students</b>
            <span>{summary.pendingPayments || 0} pending payment links</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-success"><UserCheck size={20} /></span>
          <div>
            <small>Active Students</small>
            <b>{summary.activeStudents || 0} Active</b>
            <span>{summary.expiredStudents || 0} expired plans</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-warning"><IndianRupee size={20} /></span>
          <div>
            <small>Gross Online Revenue</small>
            <b>₹{(summary.totalRevenue || 0).toLocaleString('en-IN')}</b>
            <span>Verified collections</span>
          </div>
        </div>
      </div>

      {/* Sales Breakdown by Skill Course */}
      <Card style={{ marginBottom: 24 }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border)' }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Sales Breakdown by Skill Course</h2>
          <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--color-muted-foreground)' }}>
            Live enrollment count, active vs. expired learners, and revenue per course
          </p>
        </div>
        <div className="wf-table-wrap" style={{ overflowX: 'auto' }}>
          <table className="wf-custom-table">
            <thead>
              <tr>
                <th style={{ textAlign: 'left' }}>Course Title</th>
                <th style={{ textAlign: 'left' }}>Category</th>
                <th style={{ textAlign: 'left' }}>Duration</th>
                <th style={{ textAlign: 'left' }}>Plan Price</th>
                <th style={{ textAlign: 'center' }}>Purchased</th>
                <th style={{ textAlign: 'center' }}>Active</th>
                <th style={{ textAlign: 'center' }}>Expired</th>
                <th style={{ textAlign: 'left' }}>Gross Revenue</th>
              </tr>
            </thead>
            <tbody>
              {courseBreakdown.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 28, color: 'var(--color-muted-foreground)' }}>
                    No skill courses created yet.
                  </td>
                </tr>
              ) : (
                courseBreakdown.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>{c.title}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>{c.skillLevel}</div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <Badge size="xs" variant="outline">{inferMainCategory(c)} · {c.category}</Badge>
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>{c.durationLabel}</td>
                    <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>₹{(c.salePrice || 0).toLocaleString('en-IN')}</td>
                    <td style={{ textAlign: 'center', fontWeight: 700, color: 'var(--color-primary)' }}>
                      {c.analytics?.totalEnrolled || 0}
                    </td>
                    <td style={{ textAlign: 'center', fontWeight: 700, color: '#16a34a' }}>
                      {c.analytics?.activeStudents || 0}
                    </td>
                    <td style={{ textAlign: 'center', fontWeight: 600, color: (c.analytics?.expiredStudents || 0) > 0 ? '#dc2626' : 'var(--color-muted-foreground)' }}>
                      {c.analytics?.expiredStudents || 0}
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontWeight: 700, color: '#16a34a' }}>
                      ₹{(c.analytics?.totalRevenue || 0).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Real Student Enrollments & Razorpay Orders */}
      <Card>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border)' }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Recent Student Enrollments &amp; Payments</h2>
          <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--color-muted-foreground)' }}>
            Real enrollment &amp; Razorpay checkout records from the database
          </p>
        </div>
        <div className="wf-table-wrap" style={{ overflowX: 'auto' }}>
          <table className="wf-custom-table">
            <thead>
              <tr>
                <th style={{ textAlign: 'left' }}>Student</th>
                <th style={{ textAlign: 'left' }}>Course Purchased</th>
                <th style={{ textAlign: 'left' }}>Amount</th>
                <th style={{ textAlign: 'left' }}>Gateway / Ref</th>
                <th style={{ textAlign: 'left' }}>Purchased On</th>
                <th style={{ textAlign: 'left' }}>Plan Expires</th>
                <th style={{ textAlign: 'center' }}>Payment</th>
              </tr>
            </thead>
            <tbody>
              {recentEnrollments.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 28, color: 'var(--color-muted-foreground)' }}>
                    No student enrollments or payment orders yet.
                  </td>
                </tr>
              ) : (
                recentEnrollments.map((enr) => (
                  <tr key={enr.id}>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{enr.studentName}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>
                        {enr.studentEmail}{enr.studentPhone ? ` · ${enr.studentPhone}` : ''}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{enr.courseTitle || `Course #${enr.courseId}`}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>{enr.durationLabel}</div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontWeight: 700 }}>
                      ₹{(enr.amountPaid || 0).toLocaleString('en-IN')}
                    </td>
                    <td style={{ fontSize: 12 }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <CreditCard size={12} /> {enr.paymentGateway === 'razorpay' ? 'Razorpay' : 'Direct'}
                      </div>
                      {enr.razorpayPaymentId && (
                        <div style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--color-muted-foreground)' }}>
                          {enr.razorpayPaymentId}
                        </div>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                      <Calendar size={12} style={{ display: 'inline', marginRight: 4, color: 'var(--color-muted-foreground)' }} />
                      {enr.paymentStatus === 'paid' ? formatDate(enr.purchasedAt) : 'Pending'}
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                      {enr.paymentStatus === 'paid' ? (
                        <>
                          <Clock size={12} style={{ display: 'inline', marginRight: 4, color: 'var(--color-muted-foreground)' }} />
                          {enr.expiresAt ? formatDate(enr.expiresAt) : 'Lifetime'}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <Badge
                        size="xs"
                        variant={
                          enr.paymentStatus === 'paid'
                            ? enr.isExpired ? 'danger' : 'success'
                            : 'warning'
                        }
                      >
                        {enr.paymentStatus === 'paid' ? (
                          enr.isExpired ? 'Expired' : (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              <CheckCircle2 size={11} /> Paid
                            </span>
                          )
                        ) : (
                          enr.paymentStatus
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
    </div>
  )
}
