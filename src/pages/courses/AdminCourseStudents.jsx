import { useEffect, useState } from 'react'
import {
  Activity,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  IndianRupee,
  KeyRound,
  MessageCircle,
  RefreshCw,
  Search,
  Star,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { Badge, Button, Card, Chart } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { ConfirmOfflinePaymentModal } from './ConfirmOfflinePaymentModal'
import { CourseEnrollmentModal } from './CourseEnrollmentModal'
import { fetchCourseAnalytics, generateCourseReviewLink, generateStudentCredentials, toggleEnrollmentTestMode } from './coursesService'
import { fetchCertificateReview } from '@/services/certificateService'
import { ReviewCertificateModal } from './certificateModals'
import { StudentInsightModal } from './StudentInsightModal'
import { CERTIFICATE_STATES } from './certificateUi'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const formatDate = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

const getRecordDate = (enr) => {
  const raw = enr.purchasedAt || enr.createdAt
  if (!raw) return null
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? null : d
}

export default function AdminCourseStudents() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showEnrollModal, setShowEnrollModal] = useState(false)
  const [confirmingEnrollment, setConfirmingEnrollment] = useState(null)
  const [generatingId, setGeneratingId] = useState(null)
  const [generatedCreds, setGeneratedCreds] = useState(null)
  const [copiedCreds, setCopiedCreds] = useState(false)
  const [reviewLinkBusyId, setReviewLinkBusyId] = useState(null)
  const [reviewLinkModal, setReviewLinkModal] = useState(null)
  const [copiedReviewLink, setCopiedReviewLink] = useState(false)
  const [testBusyId, setTestBusyId] = useState(null)

  // Certificate state per enrollment; the column shows a dash if this list cannot be loaded.
  const [certificateRows, setCertificateRows] = useState({})
  const [reviewing, setReviewing] = useState(null)
  const [insightEnrollment, setInsightEnrollment] = useState(null)
  const loadCertificates = () =>
    fetchCertificateReview()
      .then((docs) => setCertificateRows(Object.fromEntries(docs.map((d) => [d.enrollmentId, d]))))
      .catch(() => setCertificateRows({}))
  useEffect(() => { loadCertificates() }, [])

  const handleGenerateCredentials = async (enr) => {
    setGeneratingId(enr.id)
    try {
      const res = await generateStudentCredentials(enr.id)
      if (res?.credentials) {
        setGeneratedCreds({
          studentName: enr.studentName,
          courseTitle: enr.courseTitle || `Course #${enr.courseId}`,
          ...res.credentials,
        })
      }
      await reload()
    } catch (err) {
      alert(err?.message || 'Failed to generate student credentials.')
    } finally {
      setGeneratingId(null)
    }
  }

  const handleGenerateReviewLink = async (enr) => {
    setReviewLinkBusyId(enr.id)
    setCopiedReviewLink(false)
    try {
      const res = await generateCourseReviewLink(enr.id)
      setReviewLinkModal(res)
    } catch (err) {
      alert(err?.message || 'Could not generate review link.')
    } finally {
      setReviewLinkBusyId(null)
    }
  }

  const [period, setPeriod] = useState('all') // 'all' | 'week' | 'month' | 'year'
  const [yearFilter, setYearFilter] = useState('all')
  const [monthFilter, setMonthFilter] = useState('all')
  const [courseFilter, setCourseFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')

  const reload = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchCourseAnalytics()
      setData(res)
      await loadCertificates()
    } catch (err) {
      setError(err.message || 'Could not load enrolled students.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    fetchCourseAnalytics()
      .then((res) => { if (active) setData(res) })
      .catch((err) => { if (active) setError(err.message || 'Could not load enrolled students.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  if (loading) return <PageLoader label="Loading students & analytics…" />

  const enrollments = data?.recentEnrollments || []
  const courses = data?.courseBreakdown || []

  const now = new Date()
  const startOfWeek = new Date(now)
  startOfWeek.setHours(0, 0, 0, 0)
  startOfWeek.setDate(now.getDate() - now.getDay())
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const startOfYear = new Date(now.getFullYear(), 0, 1)

  const paid = enrollments.filter((e) => e.paymentStatus === 'paid' && !e.isTestRecord)
  const weekPaid = paid.filter((e) => { const d = getRecordDate(e); return d && d >= startOfWeek })
  const monthPaid = paid.filter((e) => { const d = getRecordDate(e); return d && d >= startOfMonth })
  const yearPaid = paid.filter((e) => { const d = getRecordDate(e); return d && d >= startOfYear })

  const sumRevenue = (list) => list.reduce((s, e) => s + Number(e.amountPaid || 0), 0)

  const availableYears = [...new Set([
    now.getFullYear(),
    ...enrollments.map((e) => getRecordDate(e)?.getFullYear()).filter(Boolean),
  ])].sort((a, b) => b - a)

  const filtered = enrollments.filter((e) => {
    const d = getRecordDate(e)
    if (period === 'week' && (!d || d < startOfWeek)) return false
    if (period === 'month' && (!d || d < startOfMonth)) return false
    if (period === 'year' && (!d || d < startOfYear)) return false

    if (yearFilter !== 'all' && (!d || d.getFullYear() !== Number(yearFilter))) return false
    if (monthFilter !== 'all' && (!d || d.getMonth() !== Number(monthFilter))) return false
    if (courseFilter !== 'all' && String(e.courseId) !== String(courseFilter)) return false

    if (statusFilter === 'active' && !(e.paymentStatus === 'paid' && !e.isExpired)) return false
    if (statusFilter === 'pending' && e.paymentStatus !== 'pending') return false
    if (statusFilter === 'expired' && !(e.paymentStatus === 'paid' && e.isExpired)) return false

    const q = search.trim().toLowerCase()
    if (q) {
      const hay = `${e.studentName} ${e.studentEmail} ${e.studentPhone} ${e.courseTitle || ''} ${e.razorpayPaymentId || ''}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  const filteredPaid = filtered.filter((e) => e.paymentStatus === 'paid')
  const filteredRevenue = sumRevenue(filteredPaid)

  // Chart 1: Monthly Enrollments & Revenue for selected year (or current year)
  const chartYear = yearFilter !== 'all' ? Number(yearFilter) : now.getFullYear()
  const monthlyCounts = Array(12).fill(0)
  const monthlyRev = Array(12).fill(0)
  for (const e of paid) {
    if (courseFilter !== 'all' && String(e.courseId) !== String(courseFilter)) continue
    const d = getRecordDate(e)
    if (d && d.getFullYear() === chartYear) {
      monthlyCounts[d.getMonth()] += 1
      monthlyRev[d.getMonth()] += Number(e.amountPaid || 0)
    }
  }

  const barOptions = {
    chart: { type: 'bar', toolbar: { show: false }, fontFamily: 'inherit' },
    colors: ['#2563eb', '#16a34a'],
    plotOptions: { bar: { borderRadius: 4, columnWidth: '55%' } },
    dataLabels: { enabled: false },
    xaxis: { categories: SHORT_MONTHS },
    yaxis: [
      { title: { text: 'Enrollments' }, labels: { formatter: (v) => Math.round(v) } },
      { opposite: true, title: { text: 'Revenue (₹)' }, labels: { formatter: (v) => `₹${Math.round(v)}` } },
    ],
    tooltip: { theme: 'dark' },
    grid: { borderColor: 'var(--color-border)', strokeDashArray: 4 },
  }

  // Chart 2: Students by Course (Donut)
  const courseCountMap = new Map()
  for (const e of filteredPaid) {
    const label = e.courseTitle || `Course #${e.courseId}`
    courseCountMap.set(label, (courseCountMap.get(label) || 0) + 1)
  }
  const donutLabels = [...courseCountMap.keys()]
  const donutSeries = [...courseCountMap.values()]
  const donutOptions = {
    chart: { type: 'donut', toolbar: { show: false }, fontFamily: 'inherit' },
    labels: donutLabels,
    colors: ['#2563eb', '#16a34a', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'],
    legend: { position: 'bottom', labels: { colors: 'var(--color-muted-foreground)' } },
    dataLabels: { enabled: true },
    stroke: { width: 0 },
    plotOptions: { pie: { donut: { size: '64%' } } },
  }

  const hasFilters = period !== 'all' || yearFilter !== 'all' || monthFilter !== 'all' || courseFilter !== 'all' || statusFilter !== 'all' || search.trim() !== ''

  const clearFilters = () => {
    setPeriod('all')
    setYearFilter('all')
    setMonthFilter('all')
    setCourseFilter('all')
    setStatusFilter('all')
    setSearch('')
  }

  return (
    <div className="page__section">
      <header className="page__header" style={{ marginBottom: 20 }}>
        <div className="page__headline">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page__title">Enrolled Students &amp; Analytics</h1>
            <Badge variant="primary" size="sm">Live Database</Badge>
          </div>
          <p className="page__description">
            Track every enrolled student, courses purchased, weekly/monthly/yearly growth charts, and generate Razorpay payment links.
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Button variant="primary" onClick={() => setShowEnrollModal(true)}>
            <UserPlus size={16} style={{ marginRight: 6 }} /> Enroll / Payment Link
          </Button>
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

      {/* Period KPI Cards */}
      <div className="wf-stat-grid" style={{ marginBottom: 20 }}>
        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-primary"><Calendar size={20} /></span>
          <div>
            <small>This Week</small>
            <b>{weekPaid.length} Students</b>
            <span>₹{sumRevenue(weekPaid).toLocaleString('en-IN')} collected</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-info"><TrendingUp size={20} /></span>
          <div>
            <small>This Month ({SHORT_MONTHS[now.getMonth()]})</small>
            <b>{monthPaid.length} Students</b>
            <span>₹{sumRevenue(monthPaid).toLocaleString('en-IN')} collected</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-success"><Users size={20} /></span>
          <div>
            <small>This Year ({now.getFullYear()})</small>
            <b>{yearPaid.length} Students</b>
            <span>₹{sumRevenue(yearPaid).toLocaleString('en-IN')} collected</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-warning"><IndianRupee size={20} /></span>
          <div>
            <small>Filtered Selection</small>
            <b>{filteredPaid.length} Paid</b>
            <span>₹{filteredRevenue.toLocaleString('en-IN')} · {filtered.length} total rows</span>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <Card style={{ padding: '16px 20px', marginBottom: 20 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12, alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {[
              ['all', 'All Time'],
              ['week', 'This Week'],
              ['month', 'This Month'],
              ['year', 'This Year'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: period === key ? '1.5px solid var(--color-primary)' : '1px solid var(--color-border)',
                  background: period === key ? 'rgba(37, 99, 235, 0.08)' : 'var(--color-surface)',
                  color: period === key ? 'var(--color-primary)' : 'var(--color-foreground)',
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {hasFilters && (
            <Button size="xs" variant="ghost" onClick={clearFilters}>Clear Filters</Button>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <div style={{ position: 'relative', minWidth: 230, flex: 1 }}>
            <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
            <input
              type="text"
              className="wf-form-input"
              style={{ paddingLeft: 34, paddingRight: search ? 30 : 12, height: 38 }}
              placeholder="Search student name, email, phone, course, payment ID..."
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

          <div style={{ width: 130 }}>
            <select className="wf-form-select" style={{ height: 38 }} value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
              <option value="all">All Years</option>
              {availableYears.map((y) => (
                <option key={y} value={String(y)}>{y}</option>
              ))}
            </select>
          </div>

          <div style={{ width: 150 }}>
            <select className="wf-form-select" style={{ height: 38 }} value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)}>
              <option value="all">All Months</option>
              {MONTHS.map((m, idx) => (
                <option key={m} value={String(idx)}>{m}</option>
              ))}
            </select>
          </div>

          <div style={{ width: 210 }}>
            <select className="wf-form-select" style={{ height: 38 }} value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>
              <option value="all">All Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={String(c.id)}>{c.title}</option>
              ))}
            </select>
          </div>

          <div style={{ width: 145 }}>
            <select className="wf-form-select" style={{ height: 38 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All Statuses</option>
              <option value="active">Paid &amp; Active</option>
              <option value="pending">Pending Link</option>
              <option value="expired">Expired Plan</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Graphs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20, marginBottom: 20 }}>
        <Card style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 4px', fontSize: 15.5, fontWeight: 700 }}>
            Monthly Enrollments &amp; Revenue ({chartYear})
          </h3>
          <p style={{ margin: '0 0 12px', fontSize: 12, color: 'var(--color-muted-foreground)' }}>
            Month-wise paid student count and fee collection
          </p>
          <Chart
            type="bar"
            series={[
              { name: 'Students', data: monthlyCounts },
              { name: 'Revenue (₹)', data: monthlyRev },
            ]}
            options={barOptions}
            height={260}
          />
        </Card>

        <Card style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 4px', fontSize: 15.5, fontWeight: 700 }}>
            Enrollments by Course
          </h3>
          <p style={{ margin: '0 0 12px', fontSize: 12, color: 'var(--color-muted-foreground)' }}>
            Distribution of paid students across skill courses (filtered)
          </p>
          {donutSeries.length > 0 ? (
            <Chart type="donut" series={donutSeries} options={donutOptions} height={260} />
          ) : (
            <div style={{ height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-muted-foreground)', fontSize: 13 }}>
              No paid enrollments match the current filter.
            </div>
          )}
        </Card>
      </div>

      {/* Enrolled Students Table */}
      <Card>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>All Enrolled Students ({filtered.length})</h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--color-muted-foreground)' }}>
              Complete student directory showing course purchased, payment status, and plan expiry
            </p>
          </div>
        </div>
        <div className="wf-table-wrap" style={{ overflowX: 'auto' }}>
          <table className="wf-custom-table">
            <thead>
              <tr>
                <th style={{ textAlign: 'left' }}>Student Details</th>
                <th style={{ textAlign: 'left' }}>Course Taken</th>
                <th style={{ textAlign: 'left' }}>Amount</th>
                <th style={{ textAlign: 'left' }}>Payment Ref</th>
                <th style={{ textAlign: 'left' }}>Purchased On</th>
                <th style={{ textAlign: 'left' }}>Plan Expires</th>
                <th style={{ textAlign: 'center' }}>Status</th>
                <th style={{ textAlign: 'center' }}>Certificate</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--color-muted-foreground)' }}>
                    No student records match your current search or date filters.
                  </td>
                </tr>
              ) : (
                filtered.map((enr) => (
                  <tr key={enr.id} style={enr.isTestRecord ? { background: '#fffbeb' } : undefined}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 600, fontSize: 13.5 }}>{enr.studentName}</span>
                        {enr.isTestRecord && <Badge size="xs" variant="warning">Test Student</Badge>}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                        {enr.studentEmail}{enr.studentPhone ? ` · ${enr.studentPhone}` : ''}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{enr.courseTitle || `Course #${enr.courseId}`}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>
                        {enr.planName} · {enr.durationLabel}
                      </div>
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
                      {enr.paymentStatus === 'paid' ? formatDate(enr.purchasedAt) : 'Pending'}
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                      {enr.paymentStatus === 'paid' ? (
                        <div>
                          <Clock size={12} style={{ display: 'inline', marginRight: 4, color: 'var(--color-muted-foreground)' }} />
                          {enr.expiresAt ? formatDate(enr.expiresAt) : 'Lifetime'}
                          {enr.daysRemaining !== null && !enr.isExpired && (
                            <div style={{ fontSize: 11, color: '#16a34a', fontWeight: 600 }}>{enr.daysRemaining}d left</div>
                          )}
                        </div>
                      ) : '—'}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
                        <Badge
                          size="xs"
                          variant={enr.paymentStatus === 'paid' ? (enr.isExpired ? 'danger' : 'success') : 'warning'}
                        >
                          {enr.paymentStatus === 'paid' ? (
                            enr.isExpired ? 'Expired' : (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                <CheckCircle2 size={11} /> Active
                              </span>
                            )
                          ) : (
                            'Pending'
                          )}
                        </Badge>
                        {enr.paymentStatus !== 'paid' ? (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => setConfirmingEnrollment(enr)}
                          >
                            Confirm Paid
                          </Button>
                        ) : (
                          <>
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => setInsightEnrollment(enr)}
                              title="View student learning activity, hours & peak active time"
                            >
                              <Activity size={12} style={{ marginRight: 4 }} />
                              Insight
                            </Button>
                            <Button
                              size="xs"
                              variant={enr.studentId ? 'ghost' : 'outline'}
                              loading={generatingId === enr.id}
                              onClick={() => handleGenerateCredentials(enr)}
                              title={enr.studentId ? 'Reset temporary password & resend login email' : 'Generate Student Portal login credentials'}
                            >
                              <KeyRound size={12} style={{ marginRight: 4 }} />
                              {enr.studentId ? 'Resend Login' : 'Generate Login'}
                            </Button>
                            <Button
                              size="xs"
                              variant="outline"
                              loading={reviewLinkBusyId === enr.id}
                              onClick={() => handleGenerateReviewLink(enr)}
                              title="Generate public review link for this student to send on WhatsApp"
                            >
                              <Star size={12} style={{ marginRight: 4 }} />
                              Review Link
                            </Button>
                            <Button
                              size="xs"
                              variant={enr.isTestRecord ? 'primary' : 'outline'}
                              loading={testBusyId === enr.id}
                              style={enr.isTestRecord ? { background: '#d97706', borderColor: '#b45309' } : undefined}
                              onClick={async () => {
                                setTestBusyId(enr.id)
                                try {
                                  await toggleEnrollmentTestMode(enr.id, !enr.isTestRecord)
                                  await reload()
                                } catch (err) {
                                  alert(err?.message || 'Could not update test status.')
                                } finally {
                                  setTestBusyId(null)
                                }
                              }}
                              title="Mark as test student so revenue is excluded from business analytics"
                            >
                              {enr.isTestRecord ? 'Test (Undo)' : 'Mark as Test'}
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      {certificateRows[enr.id] ? (
                        <div style={{ display: 'inline-flex', flexDirection: 'column', gap: 4, alignItems: 'center' }}>
                          <Badge size="xs" variant={CERTIFICATE_STATES[certificateRows[enr.id].state][1]}>
                            {CERTIFICATE_STATES[certificateRows[enr.id].state][0]}
                          </Badge>
                          {['pending_approval', 'rejected', 'revoked'].includes(certificateRows[enr.id].state) && (
                            <Button size="xs" variant="outline" onClick={() => setReviewing(certificateRows[enr.id])}>Review</Button>
                          )}
                        </div>
                      ) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {reviewing && <ReviewCertificateModal row={reviewing} onClose={() => setReviewing(null)} onDone={loadCertificates} />}
      {insightEnrollment && <StudentInsightModal enrollment={insightEnrollment} onClose={() => setInsightEnrollment(null)} />}

      {reviewLinkModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            background: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <Card style={{ width: '100%', maxWidth: 480, padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Student Course Review Link</h3>
                <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                  {reviewLinkModal.studentName} · {reviewLinkModal.courseTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewLinkModal(null)}
                style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={18} />
              </button>
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--color-muted-foreground)', marginBottom: 10 }}>
              Student must verify their Phone Number or Enrollment ID on this link before submitting their rating &amp; review.
            </p>
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                fontSize: 12,
                fontFamily: 'monospace',
                wordBreak: 'break-all',
                marginBottom: 14,
              }}
            >
              {reviewLinkModal.reviewUrl}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard?.writeText(reviewLinkModal.reviewUrl)
                  setCopiedReviewLink(true)
                }}
              >
                {copiedReviewLink ? <Check size={14} style={{ marginRight: 5 }} /> : <Copy size={14} style={{ marginRight: 5 }} />}
                {copiedReviewLink ? 'Copied' : 'Copy Link'}
              </Button>
              {reviewLinkModal.whatsappUrl && (
                <a
                  href={reviewLinkModal.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ textDecoration: 'none' }}
                >
                  <Button size="sm" variant="primary" style={{ background: '#16a34a', borderColor: '#16a34a' }}>
                    <MessageCircle size={14} style={{ marginRight: 5 }} />
                    Send on WhatsApp
                  </Button>
                </a>
              )}
            </div>
          </Card>
        </div>
      )}

      {showEnrollModal && (
        <CourseEnrollmentModal
          onClose={() => setShowEnrollModal(false)}
          onSuccess={reload}
        />
      )}

      {confirmingEnrollment && (
        <ConfirmOfflinePaymentModal
          enrollment={confirmingEnrollment}
          onClose={() => setConfirmingEnrollment(null)}
          onSuccess={reload}
        />
      )}

      {generatedCreds && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 97,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setGeneratedCreds(null)}
        >
          <div
            style={{
              background: 'var(--color-surface, #fff)',
              borderRadius: 14,
              width: '100%',
              maxWidth: 520,
              boxShadow: '0 24px 48px rgba(0,0,0,0.22)',
              border: '1px solid var(--color-border)',
              padding: 22,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 16, color: '#166534' }}>
                <CheckCircle2 size={20} /> Student Portal Credentials Ready
              </div>
              <button type="button" onClick={() => setGeneratedCreds(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--color-muted-foreground)' }}>
              {generatedCreds.emailSent
                ? `Credentials emailed to ${generatedCreds.email} for ${generatedCreds.courseTitle}.`
                : `Account ready for ${generatedCreds.studentName}. (Email could not be delivered — please share manually below.)`}
            </p>
            <Card style={{ padding: 14, background: 'var(--color-surface-2)', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
              <div><strong>Portal Login URL:</strong> <span style={{ fontFamily: 'monospace' }}>{generatedCreds.loginUrl}</span></div>
              <div><strong>Login Email (ID):</strong> <span style={{ fontFamily: 'monospace' }}>{generatedCreds.email}</span></div>
              <div><strong>Temporary Password:</strong> <span style={{ fontFamily: 'monospace', fontWeight: 700 }}>{generatedCreds.tempPassword}</span></div>
            </Card>
            <p style={{ margin: '10px 0 14px', fontSize: 12, color: '#b45309' }}>
              Note: Ask the student to reset this temporary password via <strong>Forgot Password? (Email OTP)</strong> on the Student Portal.
            </p>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    const text = `Wellfind Academic Student Portal Login\nCourse: ${generatedCreds.courseTitle}\nPortal: ${generatedCreds.loginUrl}\nEmail: ${generatedCreds.email}\nTemporary Password: ${generatedCreds.tempPassword}\n(Please reset your password via Forgot Password OTP before/after login.)`
                    await navigator.clipboard.writeText(text).catch(() => {})
                    setCopiedCreds(true)
                    setTimeout(() => setCopiedCreds(false), 1800)
                  }}
                >
                  {copiedCreds ? <Check size={14} style={{ marginRight: 4 }} /> : <Copy size={14} style={{ marginRight: 4 }} />}
                  {copiedCreds ? 'Copied' : 'Copy Credentials'}
                </Button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`Hi ${generatedCreds.studentName}, your Wellfind Academic Student Portal credentials for "${generatedCreds.courseTitle}" are ready!\n\nLogin URL: ${generatedCreds.loginUrl}\nEmail: ${generatedCreds.email}\nTemporary Password: ${generatedCreds.tempPassword}\n\nPlease use "Forgot Password?" (OTP) on the login page to set your own password.`)}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ textDecoration: 'none' }}
                >
                  <Button size="sm" variant="primary">
                    <ExternalLink size={14} style={{ marginRight: 4 }} /> Share on WhatsApp
                  </Button>
                </a>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setGeneratedCreds(null)}>Done</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
