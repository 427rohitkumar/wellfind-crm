import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  GraduationCap,
  IndianRupee,
  Layers,
  Plus,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react'
import { Badge, Button, Card, CardBody, CardHeader, Chart } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { useAuth } from '@/hooks/useAuth'
import { CourseDetailModal } from './CourseDetailModal'
import { CourseEnrollmentModal } from './CourseEnrollmentModal'
import { CourseLandingModal } from './CourseLandingModal'
import { fetchCourseAnalytics, fetchCourses, getCategories } from './coursesService'
import { fetchCertificateReview } from '@/services/certificateService'

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`

const fmtDate = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
}

export default function CourseManagerDashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [courses, setCourses] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [categories] = useState(() => getCategories())
  const [loading, setLoading] = useState(true)
  const [previewCourse, setPreviewCourse] = useState(null)
  const [materialCourseId, setMaterialCourseId] = useState(null)
  const [showEnrollModal, setShowEnrollModal] = useState(false)

  const [pendingCertificates, setPendingCertificates] = useState(0)
  useEffect(() => {
    fetchCertificateReview()
      .then((docs) => setPendingCertificates(docs.filter((d) => d.state === 'pending_approval').length))
      .catch(() => setPendingCertificates(0))
  }, [])

  const reloadAll = async () => {
    const [docs, stats] = await Promise.all([
      fetchCourses().catch(() => []),
      fetchCourseAnalytics().catch(() => null),
    ])
    setCourses(docs || [])
    setAnalytics(stats)
  }

  useEffect(() => {
    let active = true
    Promise.all([
      fetchCourses().catch(() => []),
      fetchCourseAnalytics().catch(() => null),
    ])
      .then(([docs, stats]) => {
        if (!active) return
        setCourses(docs || [])
        setAnalytics(stats)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const summary = analytics?.summary || {}
  const recentEnrollments = useMemo(() => (analytics?.recentEnrollments || []).slice(0, 5), [analytics])

  const totalCourses = courses.length
  const publishedCourses = courses.filter((c) => c.status === 'published').length
  const draftCourses = courses.filter((c) => c.status === 'draft').length
  const totalStudentsEnrolled = summary.totalEnrolled ?? courses.reduce((s, c) => s + (c.analytics?.totalEnrolled || 0), 0)
  const activeStudents = summary.activeStudents ?? courses.reduce((s, c) => s + (c.analytics?.activeStudents || 0), 0)
  const expiredStudents = summary.expiredStudents ?? courses.reduce((s, c) => s + (c.analytics?.expiredStudents || 0), 0)
  const totalRevenue = summary.totalRevenue ?? courses.reduce((s, c) => s + (c.analytics?.totalRevenue || 0), 0)
  const pendingPayments = summary.pendingPayments || 0

  const recentCourses = courses.slice(0, 6)

  const monthlyChart = useMemo(() => {
    const months = []
    const now = new Date()
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
      const ym = d.toISOString().slice(0, 7)
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' })
      months.push({ ym, label, revenue: 0, students: 0 })
    }
    for (const enr of analytics?.recentEnrollments || []) {
      if (enr.paymentStatus !== 'paid') continue
      const dt = enr.purchasedAt ? new Date(enr.purchasedAt) : null
      if (!dt || Number.isNaN(dt.getTime())) continue
      const ym = dt.toISOString().slice(0, 7)
      const bucket = months.find((m) => m.ym === ym)
      if (bucket) {
        bucket.revenue += Number(enr.amountPaid || 0)
        bucket.students += 1
      }
    }
    return {
      series: [
        { name: 'Revenue (₹)', type: 'column', data: months.map((m) => m.revenue) },
        { name: 'Enrollments', type: 'line', data: months.map((m) => m.students) },
      ],
      options: {
        chart: { type: 'line', toolbar: { show: false }, fontFamily: 'inherit' },
        colors: ['#101D36', '#35D0BA'],
        stroke: { width: [0, 3], curve: 'smooth' },
        plotOptions: { bar: { borderRadius: 6, columnWidth: '45%' } },
        xaxis: { categories: months.map((m) => m.label) },
        yaxis: [
          { title: { text: 'Revenue (₹)' }, labels: { formatter: (v) => `₹${Math.round(v).toLocaleString('en-IN')}` } },
          { opposite: true, title: { text: 'Students' }, min: 0, forceNiceScale: true, labels: { formatter: (v) => `${Math.round(v)}` } },
        ],
        legend: { position: 'top', horizontalAlign: 'right' },
        dataLabels: { enabled: false },
      },
    }
  }, [analytics])

  const courseSplitChart = useMemo(() => {
    const withSales = courses.filter((c) => (c.analytics?.totalEnrolled || 0) > 0)
    const empty = withSales.length === 0
    return {
      empty,
      series: empty ? [1] : withSales.map((c) => c.analytics?.totalEnrolled || 0),
      options: {
        chart: { type: 'donut', toolbar: { show: false }, fontFamily: 'inherit' },
        labels: empty ? ['No Paid Enrollments Yet'] : withSales.map((c) => c.title),
        colors: empty ? ['#cbd5e1'] : ['#101D36', '#35D0BA', '#2563eb', '#f59e0b', '#16a34a'],
        plotOptions: { pie: { donut: { size: '65%' } } },
        legend: { position: 'bottom' },
        dataLabels: { enabled: !empty },
      },
    }
  }, [courses])

  if (loading) return <PageLoader label="Loading Course Studio Dashboard…" />

  return (
    <div className="page__section">
      {/* Studio Header */}
      <header className="page__header" style={{ marginBottom: 18 }}>
        <div className="page__headline">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 className="page__title">Course Studio Dashboard</h1>
            <span
              style={{
                padding: '3px 10px',
                borderRadius: 999,
                fontSize: 11.5,
                fontWeight: 700,
                background: '#101D36',
                color: '#35D0BA',
              }}
            >
              Wellfind Student Portal
            </span>
            <Badge variant="success" size="sm">Course Manager</Badge>
          </div>
          <p className="page__description">
            Welcome back, <b>{user?.name || user?.email?.split('@')[0] || 'Course Manager'}</b>. Track skill courses, enrollments, Razorpay revenue, and student portal access.
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="outline" onClick={() => navigate('/admin/courses/categories')}>
            <Layers size={15} style={{ marginRight: 6 }} /> Categories
          </Button>
          <Button variant="outline" onClick={() => navigate('/admin/courses/analytics')}>
            <TrendingUp size={15} style={{ marginRight: 6 }} /> Sales &amp; Analytics
          </Button>
          <Button variant="outline" onClick={() => setShowEnrollModal(true)}>
            <UserPlus size={15} style={{ marginRight: 6 }} /> Enroll / Payment Link
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/courses/create')}>
            <Plus size={15} style={{ marginRight: 6 }} /> Create Skill Course
          </Button>
        </div>
      </header>

      {/* Wellfind Learning Portal Status Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0b1629 0%, #101D36 62%, #152b4f 100%)',
          borderRadius: 14,
          padding: '16px 22px',
          marginBottom: 20,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
          color: '#ffffff',
          boxShadow: '0 8px 24px -8px rgba(16, 29, 54, 0.35)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 11,
              background: 'rgba(53, 208, 186, 0.16)',
              border: '1px solid rgba(53, 208, 186, 0.35)',
              color: '#35D0BA',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <GraduationCap size={22} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 15, color: '#ffffff' }}>
                Wellfind Student Learning Portal
              </strong>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11.5,
                  color: '#35D0BA',
                  fontWeight: 700,
                  background: 'rgba(53, 208, 186, 0.14)',
                  padding: '2px 9px',
                  borderRadius: 999,
                }}
              >
                ● Live &amp; Synced
              </span>
            </div>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#cbd5e1' }}>
              Published skill courses, Content Manager notes, audio sync, and Razorpay enrollments sync automatically with <b>students.wellfindacademic.com</b>.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <a
            href="https://wellfindacademic.com/courses"
            target="_blank"
            rel="noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 12px',
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 700,
              color: '#e2e8f0',
              background: 'rgba(255,255,255,0.1)',
              border: '1px solid rgba(255,255,255,0.18)',
              textDecoration: 'none',
            }}
          >
            <span>Public Catalog</span>
            <ExternalLink size={13} />
          </a>
          <a
            href="https://students.wellfindacademic.com"
            target="_blank"
            rel="noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 12px',
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 700,
              color: '#101D36',
              background: '#35D0BA',
              textDecoration: 'none',
            }}
          >
            <span>Open Student Portal</span>
            <ExternalLink size={13} />
          </a>
        </div>
      </div>

      {pendingCertificates > 0 && (
        <Card style={{ padding: '12px 16px', marginBottom: 16, display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', borderColor: '#35D0BA' }}>
          <span style={{ fontSize: 13.5, fontWeight: 600 }}>
            {pendingCertificates} certificate{pendingCertificates > 1 ? 's' : ''} waiting for your approval
          </span>
          <Button size="sm" variant="primary" onClick={() => navigate('/admin/courses/certificates')}>Review now</Button>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="wf-stat-grid" style={{ marginBottom: 20 }}>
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
            <small>Total Enrollments</small>
            <b>{totalStudentsEnrolled} Students</b>
            <span>{pendingPayments} pending payment links</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-success"><UserCheck size={20} /></span>
          <div>
            <small>Active Learners</small>
            <b>{activeStudents} Active</b>
            <span>{expiredStudents} expired · Avg progress {summary.averageCompletionRate ?? 0}%</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-warning"><IndianRupee size={20} /></span>
          <div>
            <small>Gross Course Revenue</small>
            <b>{inr(totalRevenue)}</b>
            <span>Razorpay &amp; direct verified</span>
          </div>
        </div>
      </div>

      {/* Analytics Graphs Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18, marginBottom: 22 }}>
        <Card style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#0f172a' }}>Revenue &amp; Enrollments Trend</h3>
              <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--color-muted-foreground)' }}>Last 6 months course sales</p>
            </div>
            <Button size="xs" variant="ghost" onClick={() => navigate('/admin/courses/analytics')}>
              Full Analytics <ArrowRight size={12} style={{ marginLeft: 4 }} />
            </Button>
          </div>
          <div style={{ height: 240 }}>
            <Chart options={monthlyChart.options} series={monthlyChart.series} type="line" height={240} />
          </div>
        </Card>

        <Card style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#0f172a' }}>Enrollments by Course</h3>
              <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--color-muted-foreground)' }}>Paid student distribution across catalog</p>
            </div>
            <Badge variant="outline" size="xs">{totalStudentsEnrolled} Paid</Badge>
          </div>
          <div style={{ height: 240 }}>
            <Chart options={courseSplitChart.options} series={courseSplitChart.series} type="donut" height={240} />
          </div>
        </Card>
      </div>

      {/* Top Row: Recent Enrollments (Left) + Categories & Quick Actions (Right) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 18, alignItems: 'stretch', marginBottom: 22 }}>
        <Card>
          <CardHeader>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <div>
                <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Recent Enrollments</h3>
                <p style={{ fontSize: 12, color: 'var(--color-muted-foreground)', margin: '2px 0 0' }}>Latest student purchases</p>
              </div>
              <Link to="/admin/courses/students" style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-primary)' }}>
                View all →
              </Link>
            </div>
          </CardHeader>
          <CardBody style={{ padding: '12px 16px' }}>
            {recentEnrollments.length === 0 ? (
              <div style={{ padding: '24px 0', textAlign: 'center', fontSize: 13, color: 'var(--color-muted-foreground)' }}>
                No student enrollments yet.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {recentEnrollments.map((enr) => (
                  <div
                    key={enr.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>{enr.studentName}</div>
                      <div style={{ fontSize: 11.5, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {enr.courseTitle} · {fmtDate(enr.purchasedAt || enr.createdAt)}
                      </div>
                      {enr.paymentStatus === 'paid' && (
                        <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ width: 90, height: 5, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden' }}>
                            <div style={{ width: `${enr.completionPercent || 0}%`, height: '100%', background: '#0ea5e9', borderRadius: 99 }} />
                          </div>
                          <span style={{ fontSize: 11, fontWeight: 700, color: '#0369a1' }}>
                            {enr.completionPercent || 0}% ({enr.completedQuestionsCount || 0}/{enr.totalQuestionsCount || 0} Qs)
                          </span>
                        </div>
                      )}
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>{inr(enr.amountPaid)}</div>
                      <Badge variant={enr.paymentStatus === 'paid' ? (enr.isExpired ? 'danger' : 'success') : 'warning'} size="xs">
                        {enr.paymentStatus === 'paid' ? (
                          enr.isExpired ? 'Expired' : (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              <CheckCircle2 size={10} /> Paid
                            </span>
                          )
                        ) : (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <Clock size={10} /> Pending
                          </span>
                        )}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
          <Card>
            <CardHeader>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <h3 style={{ fontSize: 14.5, fontWeight: 700, margin: 0 }}>Categories ({categories.length})</h3>
                <Link to="/admin/courses/categories" style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-primary)' }}>
                  Manage
                </Link>
              </div>
            </CardHeader>
            <CardBody style={{ padding: '12px 16px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {categories.slice(0, 4).map((cat) => {
                  const count = courses.filter((c) => c.category === cat.name).length
                  return (
                    <div
                      key={cat.id || cat.name}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '7px 10px',
                        background: '#f8fafc',
                        borderRadius: 8,
                        border: '1px solid #e2e8f0',
                      }}
                    >
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: '#334155' }}>{cat.name}</span>
                      <Badge variant={count > 0 ? 'primary' : 'outline'} size="xs">{count}</Badge>
                    </div>
                  )
                })}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <h3 style={{ fontSize: 14.5, fontWeight: 700, margin: 0 }}>Quick Actions</h3>
            </CardHeader>
            <CardBody style={{ padding: '12px 16px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Button variant="outline" size="sm" style={{ justifyContent: 'flex-start' }} onClick={() => navigate('/admin/courses/create')}>
                  <Plus size={14} style={{ marginRight: 7 }} /> Create Skill Course
                </Button>
                <Button variant="outline" size="sm" style={{ justifyContent: 'flex-start' }} onClick={() => setShowEnrollModal(true)}>
                  <UserPlus size={14} style={{ marginRight: 7 }} /> Generate Payment Link
                </Button>
                <Button variant="outline" size="sm" style={{ justifyContent: 'flex-start' }} onClick={() => navigate('/admin/courses/students')}>
                  <Users size={14} style={{ marginRight: 7 }} /> Enrolled Students
                </Button>
                <Button variant="outline" size="sm" style={{ justifyContent: 'flex-start' }} onClick={() => navigate('/admin/courses/analytics')}>
                  <BarChart3 size={14} style={{ marginRight: 7 }} /> Sales &amp; Analytics
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>

      {/* Full-Width Bottom Row: Courses in Catalog */}
      <Card>
        <CardHeader>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <div>
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Courses in Catalog</h2>
              <p style={{ fontSize: 12.5, color: 'var(--color-muted-foreground)', margin: '2px 0 0' }}>
                Review material, preview landing page, or edit pricing
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/admin/courses')}>
              View all ({totalCourses}) <ArrowRight size={14} style={{ marginLeft: 4 }} />
            </Button>
          </div>
        </CardHeader>
        <CardBody style={{ padding: 0 }}>
          <div className="wf-table-wrap" style={{ overflowX: 'auto' }}>
            <table className="wf-custom-table">
              <thead>
                <tr>
                  <th style={{ textAlign: 'left' }}>Course</th>
                  <th style={{ textAlign: 'center' }}>Enrolled</th>
                  <th style={{ textAlign: 'left' }}>Revenue</th>
                  <th style={{ textAlign: 'center' }}>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {recentCourses.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'var(--color-muted-foreground)' }}>
                      No courses created yet. Click &quot;Create Skill Course&quot; to begin!
                    </td>
                  </tr>
                ) : (
                  recentCourses.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div
                            style={{
                              width: 42,
                              height: 42,
                              borderRadius: 8,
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
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a' }}>{c.title}</div>
                            <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                              {c.category} · {c.linkedLessonCount || 0} lessons · {c.skillLevel || 'Beginner'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 700, color: 'var(--color-primary)' }}>
                        {c.analytics?.totalEnrolled || 0}
                      </td>
                      <td style={{ fontWeight: 700, color: '#16a34a', whiteSpace: 'nowrap' }}>
                        {inr(c.analytics?.totalRevenue || 0)}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <Badge variant={c.status === 'published' ? 'success' : 'warning'} size="xs">
                          {c.status || 'draft'}
                        </Badge>
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <Button
                            size="xs"
                            variant="primary"
                            onClick={() => setMaterialCourseId(c.id)}
                            title="Inspect Course Material & Students"
                          >
                            <BookOpen size={12} style={{ marginRight: 4 }} /> Details
                          </Button>
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => setPreviewCourse(c)}
                            title="Preview Landing Page"
                          >
                            <Eye size={13} />
                          </Button>
                          <Button
                            size="xs"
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

      {showEnrollModal && (
        <CourseEnrollmentModal
          onClose={() => setShowEnrollModal(false)}
          onSuccess={reloadAll}
        />
      )}

      {materialCourseId && (
        <CourseDetailModal
          courseId={materialCourseId}
          initialTab="material"
          onClose={() => setMaterialCourseId(null)}
          onUpdated={reloadAll}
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
