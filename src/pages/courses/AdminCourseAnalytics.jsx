import { useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  IndianRupee,
  Layers,
  RefreshCw,
  Search,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { Badge, Button, Card, Chart } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { fetchCourseAnalytics, inferMainCategory, toggleEnrollmentTestMode } from './coursesService'

const formatDate = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`

export default function AdminCourseAnalytics() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [testBusyId, setTestBusyId] = useState(null)
  const [trackTab, setTrackTab] = useState('all') // 'all' | 'IT' | 'Non-IT'
  const [categoryTab, setCategoryTab] = useState('all')
  const [viewTab, setViewTab] = useState('breakdown') // 'breakdown' | 'enrollments' | 'categories'
  const [paymentFilter, setPaymentFilter] = useState('all') // 'all' | 'paid' | 'pending' | 'expired'
  const [search, setSearch] = useState('')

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

  const courseBreakdown = useMemo(() => data?.courseBreakdown || [], [data])
  const recentEnrollments = useMemo(() => data?.recentEnrollments || [], [data])

  const courseById = useMemo(() => {
    const map = new Map()
    for (const c of courseBreakdown) map.set(String(c.id), c)
    return map
  }, [courseBreakdown])

  const trackCounts = useMemo(() => {
    let it = 0
    let nonIt = 0
    for (const c of courseBreakdown) {
      if (inferMainCategory(c) === 'Non-IT') nonIt += 1
      else it += 1
    }
    return { all: courseBreakdown.length, IT: it, 'Non-IT': nonIt }
  }, [courseBreakdown])

  const subCategories = useMemo(() => {
    const counts = new Map()
    for (const c of courseBreakdown) {
      const track = inferMainCategory(c)
      if (trackTab !== 'all' && track !== trackTab) continue
      const cat = c.category || 'Uncategorized'
      counts.set(cat, (counts.get(cat) || 0) + 1)
    }
    return [...counts.entries()].map(([name, count]) => ({ name, count }))
  }, [courseBreakdown, trackTab])

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase()
    return courseBreakdown.filter((c) => {
      const track = inferMainCategory(c)
      if (trackTab !== 'all' && track !== trackTab) return false
      if (categoryTab !== 'all' && c.category !== categoryTab) return false
      if (!q) return true
      return (
        c.title?.toLowerCase().includes(q) ||
        c.category?.toLowerCase().includes(q) ||
        c.skillLevel?.toLowerCase().includes(q)
      )
    })
  }, [courseBreakdown, trackTab, categoryTab, search])

  const filteredCourseIds = useMemo(
    () => new Set(filteredCourses.map((c) => String(c.id))),
    [filteredCourses],
  )

  const filteredEnrollments = useMemo(() => {
    const q = search.trim().toLowerCase()
    return recentEnrollments.filter((enr) => {
      const course = courseById.get(String(enr.courseId))
      if (trackTab !== 'all' || categoryTab !== 'all') {
        if (!filteredCourseIds.has(String(enr.courseId))) return false
      }
      if (paymentFilter === 'paid' && (enr.paymentStatus !== 'paid' || enr.isExpired)) return false
      if (paymentFilter === 'pending' && enr.paymentStatus === 'paid') return false
      if (paymentFilter === 'expired' && !enr.isExpired) return false
      if (!q) return true
      return (
        enr.studentName?.toLowerCase().includes(q) ||
        enr.studentEmail?.toLowerCase().includes(q) ||
        enr.studentPhone?.toLowerCase().includes(q) ||
        enr.courseTitle?.toLowerCase().includes(q) ||
        enr.razorpayPaymentId?.toLowerCase().includes(q) ||
        course?.category?.toLowerCase().includes(q)
      )
    })
  }, [recentEnrollments, courseById, trackTab, categoryTab, filteredCourseIds, paymentFilter, search])

  const kpis = useMemo(() => {
    const totalCourses = filteredCourses.length
    const publishedCourses = filteredCourses.filter((c) => c.status === 'published').length
    const totalEnrolled = filteredCourses.reduce((s, c) => s + (c.analytics?.totalEnrolled || 0), 0)
    const activeStudents = filteredCourses.reduce((s, c) => s + (c.analytics?.activeStudents || 0), 0)
    const expiredStudents = filteredCourses.reduce((s, c) => s + (c.analytics?.expiredStudents || 0), 0)
    const totalRevenue = filteredCourses.reduce((s, c) => s + (c.analytics?.totalRevenue || 0), 0)
    const pendingPayments = filteredEnrollments.filter((e) => e.paymentStatus !== 'paid' && !e.isTestRecord).length
    return {
      totalCourses,
      publishedCourses,
      totalEnrolled,
      activeStudents,
      expiredStudents,
      totalRevenue,
      pendingPayments,
    }
  }, [filteredCourses, filteredEnrollments])

  const categorySummary = useMemo(() => {
    const map = new Map()
    for (const c of filteredCourses) {
      const track = inferMainCategory(c)
      const key = `${track}::${c.category || 'Uncategorized'}`
      const cur = map.get(key) || {
        key,
        track,
        category: c.category || 'Uncategorized',
        courses: 0,
        purchased: 0,
        active: 0,
        expired: 0,
        revenue: 0,
      }
      cur.courses += 1
      cur.purchased += c.analytics?.totalEnrolled || 0
      cur.active += c.analytics?.activeStudents || 0
      cur.expired += c.analytics?.expiredStudents || 0
      cur.revenue += c.analytics?.totalRevenue || 0
      map.set(key, cur)
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue)
  }, [filteredCourses])

  const monthlyChart = useMemo(() => {
    const months = []
    const now = new Date()
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
      const ym = d.toISOString().slice(0, 7)
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' })
      months.push({ ym, label, revenue: 0, enrollments: 0 })
    }
    for (const enr of filteredEnrollments) {
      if (enr.paymentStatus !== 'paid' || enr.isTestRecord) continue
      const dt = enr.purchasedAt ? new Date(enr.purchasedAt) : null
      if (!dt || Number.isNaN(dt.getTime())) continue
      const ym = dt.toISOString().slice(0, 7)
      const bucket = months.find((m) => m.ym === ym)
      if (bucket) {
        bucket.revenue += Number(enr.amountPaid || 0)
        bucket.enrollments += 1
      }
    }
    return {
      series: [
        { name: 'Revenue (₹)', type: 'column', data: months.map((m) => m.revenue) },
        { name: 'Paid Enrollments', type: 'line', data: months.map((m) => m.enrollments) },
      ],
      options: {
        chart: { type: 'line', stacked: false, toolbar: { show: false }, fontFamily: 'inherit' },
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
  }, [filteredEnrollments])

  const donutChart = useMemo(() => {
    const items = categorySummary.filter((c) => c.revenue > 0)
    const hasRev = items.length > 0
    const labels = hasRev ? items.map((c) => c.category) : ['Active', 'Pending', 'Expired']
    const series = hasRev
      ? items.map((c) => c.revenue)
      : [kpis.activeStudents || 0, kpis.pendingPayments || 0, kpis.expiredStudents || 0]
    const emptyAll = series.every((v) => v === 0)
    return {
      hasRev,
      emptyAll,
      series: emptyAll ? [1] : series,
      options: {
        chart: { type: 'donut', toolbar: { show: false }, fontFamily: 'inherit' },
        labels: emptyAll ? ['No Sales Data Yet'] : labels,
        colors: emptyAll ? ['#cbd5e1'] : ['#101D36', '#35D0BA', '#2563eb', '#f59e0b', '#16a34a'],
        plotOptions: { pie: { donut: { size: '65%' } } },
        legend: { position: 'bottom' },
        dataLabels: { enabled: !emptyAll },
      },
    }
  }, [categorySummary, kpis.activeStudents, kpis.pendingPayments, kpis.expiredStudents])

  if (loading) return <PageLoader label="Loading live sales & analytics…" />

  return (
    <div className="page__section">
      <header className="page__header" style={{ marginBottom: 18 }}>
        <div className="page__headline">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page__title">Course Sales &amp; Analytics</h1>
            <Badge variant="primary" size="sm">Live Database</Badge>
          </div>
          <p className="page__description">
            Category-wise enrollment breakdown, Razorpay collections, active vs. expired plans, and student transactions.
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

      {/* Category-wise Tabs + Search Bar */}
      <Card style={{ padding: '14px 18px', marginBottom: 20 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center' }}>
          {/* Domain Track Tabs */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {[
              { key: 'all', label: 'All Categories', count: trackCounts.all },
              { key: 'IT', label: 'IT Courses', count: trackCounts.IT },
              { key: 'Non-IT', label: 'Non-IT Courses', count: trackCounts['Non-IT'] },
            ].map((t) => {
              const active = trackTab === t.key
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setTrackTab(t.key)
                    setCategoryTab('all')
                  }}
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

          {/* Search */}
          <div style={{ position: 'relative', minWidth: 230, maxWidth: 320, flex: '1 1 240px' }}>
            <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
            <input
              type="text"
              className="wf-form-input"
              style={{ paddingLeft: 32, paddingRight: search ? 28 : 12, height: 36, fontSize: 13 }}
              placeholder="Search course, student, UTR..."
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

        {/* Sub-Category Filter Pills */}
        {subCategories.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12, paddingTop: 10, borderTop: '1px solid #f1f5f9', alignItems: 'center' }}>
            <span style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b', marginRight: 4, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Layers size={12} /> Sub-Categories:
            </span>
            <button
              type="button"
              onClick={() => setCategoryTab('all')}
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                border: categoryTab === 'all' ? '1px solid #0f766e' : '1px solid #e2e8f0',
                background: categoryTab === 'all' ? '#ccfbf1' : '#f8fafc',
                color: categoryTab === 'all' ? '#0f766e' : '#475569',
              }}
            >
              All ({filteredCourses.length})
            </button>
            {subCategories.map((sc) => {
              const active = categoryTab === sc.name
              return (
                <button
                  key={sc.name}
                  type="button"
                  onClick={() => setCategoryTab(sc.name)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: active ? '1px solid #0f766e' : '1px solid #e2e8f0',
                    background: active ? '#ccfbf1' : '#f8fafc',
                    color: active ? '#0f766e' : '#475569',
                  }}
                >
                  {sc.name} ({sc.count})
                </button>
              )
            })}
          </div>
        )}
      </Card>

      {/* Filtered KPI Cards */}
      <div className="wf-stat-grid" style={{ marginBottom: 20 }}>
        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-primary"><BookOpen size={20} /></span>
          <div>
            <small>Skill Courses</small>
            <b>{kpis.totalCourses} Courses</b>
            <span>{kpis.publishedCourses} Published in selection</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-info"><Users size={20} /></span>
          <div>
            <small>Total Paid Enrollments</small>
            <b>{kpis.totalEnrolled} Students</b>
            <span>{kpis.pendingPayments} pending payment links</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-success"><UserCheck size={20} /></span>
          <div>
            <small>Active Students</small>
            <b>{kpis.activeStudents} Active</b>
            <span>{kpis.expiredStudents} expired plans</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-warning"><IndianRupee size={20} /></span>
          <div>
            <small>Gross Online Revenue</small>
            <b>{inr(kpis.totalRevenue)}</b>
            <span>
              Verified collections
              {(data?.testSummary?.testRevenue || 0) > 0 && (
                <> · Excl. {inr(data.testSummary.testRevenue)} test</>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Analytics Graphs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18, marginBottom: 20 }}>
        <Card style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#0f172a' }}>Monthly Revenue &amp; Enrollments</h3>
              <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--color-muted-foreground)' }}>Last 6 months verified collections</p>
            </div>
            <Badge variant="primary" size="xs">6M Trend</Badge>
          </div>
          <div style={{ height: 250 }}>
            <Chart options={monthlyChart.options} series={monthlyChart.series} type="line" height={250} />
          </div>
        </Card>

        <Card style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#0f172a' }}>
                {donutChart.hasRev ? 'Revenue Split by Category' : 'Enrollment Status Split'}
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                {donutChart.hasRev ? 'Contribution across selected categories' : 'Active vs pending vs expired learners'}
              </p>
            </div>
            <Badge variant="outline" size="xs">{inr(kpis.totalRevenue)}</Badge>
          </div>
          <div style={{ height: 250 }}>
            <Chart options={donutChart.options} series={donutChart.series} type="donut" height={250} />
          </div>
        </Card>
      </div>

      {/* View Sub-Tabs */}
      <div
        role="tablist"
        style={{
          display: 'inline-flex',
          flexWrap: 'wrap',
          gap: 8,
          padding: 5,
          borderRadius: 12,
          background: '#f1f5f9',
          border: '1px solid #e2e8f0',
          marginBottom: 16,
        }}
      >
        {[
          { key: 'breakdown', label: 'Course Sales', count: filteredCourses.length, icon: TrendingUp },
          { key: 'enrollments', label: 'Enrollments & Payments', count: filteredEnrollments.length, icon: CreditCard },
          { key: 'categories', label: 'Category Comparison', count: categorySummary.length, icon: BarChart3 },
        ].map(({ key, label, count, icon: Icon }) => {
          const active = viewTab === key
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setViewTab(key)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '7px 14px',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
                border: 'none',
                background: active ? '#101D36' : 'transparent',
                color: active ? '#ffffff' : '#475569',
                boxShadow: active ? '0 1px 3px rgba(15, 23, 42, 0.16)' : 'none',
                transition: 'all 140ms ease',
              }}
            >
              <Icon size={14} style={{ color: active ? '#35D0BA' : '#64748b', flexShrink: 0 }} />
              <span>{label}</span>
              <span
                style={{
                  padding: '1px 7px',
                  borderRadius: 999,
                  fontSize: 11,
                  background: active ? 'rgba(53, 208, 186, 0.2)' : '#e2e8f0',
                  color: active ? '#35D0BA' : '#475569',
                }}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Tab 1: Course Sales Breakdown */}
      {viewTab === 'breakdown' && (
        <Card>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Sales Breakdown by Skill Course</h2>
              <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--color-muted-foreground)' }}>
                Enrollment count, active vs. expired learners, revenue share, and plan pricing
              </p>
            </div>
            <Badge variant="outline" size="sm">Total: {inr(kpis.totalRevenue)}</Badge>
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
                  <th style={{ textAlign: 'left' }}>Revenue &amp; Share</th>
                </tr>
              </thead>
              <tbody>
                {filteredCourses.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--color-muted-foreground)' }}>
                      No courses match this category/filter.
                    </td>
                  </tr>
                ) : (
                  filteredCourses.map((c) => {
                    const rev = c.analytics?.totalRevenue || 0
                    const share = kpis.totalRevenue > 0 ? Math.round((rev / kpis.totalRevenue) * 100) : 0
                    return (
                      <tr key={c.id}>
                        <td>
                          <div style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a' }}>{c.title}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>
                            {c.skillLevel || 'Beginner'} · {c.status === 'published' ? 'Published' : 'Draft'}
                          </div>
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 7px', borderRadius: 5, background: '#eff6ff', color: '#1d4ed8', marginRight: 6 }}>
                            {inferMainCategory(c)}
                          </span>
                          <span style={{ fontSize: 12.5, color: '#334155' }}>{c.category}</span>
                        </td>
                        <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>{c.durationLabel}</td>
                        <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{inr(c.salePrice)}</td>
                        <td style={{ textAlign: 'center', fontWeight: 700, color: 'var(--color-primary)' }}>
                          {c.analytics?.totalEnrolled || 0}
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: 700, color: '#16a34a' }}>
                          {c.analytics?.activeStudents || 0}
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: 600, color: (c.analytics?.expiredStudents || 0) > 0 ? '#dc2626' : 'var(--color-muted-foreground)' }}>
                          {c.analytics?.expiredStudents || 0}
                        </td>
                        <td style={{ minWidth: 150 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                            <b style={{ color: '#16a34a', fontSize: 13.5 }}>{inr(rev)}</b>
                            <span style={{ fontSize: 11, color: '#64748b' }}>{share}%</span>
                          </div>
                          <div style={{ height: 5, borderRadius: 999, background: '#e2e8f0', overflow: 'hidden' }}>
                            <div style={{ width: `${share}%`, height: '100%', background: '#16a34a', borderRadius: 999 }} />
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Tab 2: Student Enrollments & Payments */}
      {viewTab === 'enrollments' && (
        <Card>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Student Enrollments &amp; Payments</h2>
              <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--color-muted-foreground)' }}>
                Real enrollment &amp; Razorpay checkout records filtered by category
              </p>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                ['all', 'All'],
                ['paid', 'Paid / Active'],
                ['pending', 'Pending'],
                ['expired', 'Expired'],
              ].map(([k, lbl]) => (
                <Button
                  key={k}
                  size="xs"
                  variant={paymentFilter === k ? 'primary' : 'outline'}
                  onClick={() => setPaymentFilter(k)}
                >
                  {lbl}
                </Button>
              ))}
            </div>
          </div>
          <div className="wf-table-wrap" style={{ overflowX: 'auto' }}>
            <table className="wf-custom-table">
              <thead>
                <tr>
                  <th style={{ textAlign: 'left' }}>Student</th>
                  <th style={{ textAlign: 'left' }}>Course Purchased</th>
                  <th style={{ textAlign: 'left' }}>Progress</th>
                  <th style={{ textAlign: 'left' }}>Amount</th>
                  <th style={{ textAlign: 'left' }}>Gateway / Ref</th>
                  <th style={{ textAlign: 'left' }}>Purchased On</th>
                  <th style={{ textAlign: 'left' }}>Plan Expires</th>
                  <th style={{ textAlign: 'center' }}>Payment</th>
                  <th style={{ textAlign: 'right' }}>Test Mode</th>
                </tr>
              </thead>
              <tbody>
                {filteredEnrollments.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'var(--color-muted-foreground)' }}>
                      No student enrollments match this filter.
                    </td>
                  </tr>
                ) : (
                  filteredEnrollments.map((enr) => (
                    <tr key={enr.id} style={enr.isTestRecord ? { background: '#fffbeb' } : undefined}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 600, fontSize: 13 }}>{enr.studentName}</span>
                          {enr.isTestRecord && <Badge size="xs" variant="warning">Test Student</Badge>}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>
                          {enr.studentEmail}{enr.studentPhone ? ` · ${enr.studentPhone}` : ''}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{enr.courseTitle || `Course #${enr.courseId}`}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>{enr.durationLabel}</div>
                      </td>
                      <td style={{ minWidth: 150 }}>
                        {enr.paymentStatus === 'paid' ? (
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 700, marginBottom: 4 }}>
                              <span>{enr.completionPercent || 0}%</span>
                              <span style={{ color: 'var(--color-muted-foreground)', fontWeight: 500 }}>
                                {enr.completedQuestionsCount || 0}/{enr.totalQuestionsCount || 0} Qs
                              </span>
                            </div>
                            <div style={{ height: 6, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden' }}>
                              <div
                                style={{
                                  width: `${Math.min(100, enr.completionPercent || 0)}%`,
                                  height: '100%',
                                  background: (enr.completionPercent || 0) >= 100 ? '#10b981' : '#0284c7',
                                  borderRadius: 99,
                                }}
                              />
                            </div>
                            {(enr.quizAttemptedCount || 0) > 0 && (
                              <div style={{ fontSize: 10.5, color: '#0f766e', fontWeight: 600, marginTop: 3 }}>
                                Quiz: {enr.quizCorrectCount || 0}/{enr.quizAttemptedCount} correct
                              </div>
                            )}
                          </div>
                        ) : (
                          <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>—</span>
                        )}
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontWeight: 700 }}>{inr(enr.amountPaid)}</td>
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
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <Button
                          size="xs"
                          variant={enr.isTestRecord ? 'primary' : 'outline'}
                          loading={testBusyId === enr.id}
                          style={enr.isTestRecord ? { background: '#d97706', borderColor: '#b45309' } : undefined}
                          onClick={async () => {
                            setTestBusyId(enr.id)
                            try {
                              await toggleEnrollmentTestMode(enr.id, !enr.isTestRecord)
                              const fresh = await fetchCourseAnalytics()
                              setData(fresh)
                            } catch (err) {
                              alert(err?.message || 'Could not update test mode.')
                            } finally {
                              setTestBusyId(null)
                            }
                          }}
                        >
                          {enr.isTestRecord ? 'Test (Undo)' : 'Mark as Test'}
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Tab 3: Category Comparison */}
      {viewTab === 'categories' && (
        <Card>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border)' }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Category-Wise Revenue &amp; Enrollment Comparison</h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--color-muted-foreground)' }}>
              Grouped performance across IT / Non-IT tracks and sub-categories
            </p>
          </div>
          <div className="wf-table-wrap" style={{ overflowX: 'auto' }}>
            <table className="wf-custom-table">
              <thead>
                <tr>
                  <th style={{ textAlign: 'left' }}>Track</th>
                  <th style={{ textAlign: 'left' }}>Category</th>
                  <th style={{ textAlign: 'center' }}>Courses</th>
                  <th style={{ textAlign: 'center' }}>Purchased</th>
                  <th style={{ textAlign: 'center' }}>Active</th>
                  <th style={{ textAlign: 'center' }}>Expired</th>
                  <th style={{ textAlign: 'left' }}>Gross Revenue &amp; Share</th>
                </tr>
              </thead>
              <tbody>
                {categorySummary.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--color-muted-foreground)' }}>
                      No category data available.
                    </td>
                  </tr>
                ) : (
                  categorySummary.map((row) => {
                    const share = kpis.totalRevenue > 0 ? Math.round((row.revenue / kpis.totalRevenue) * 100) : 0
                    return (
                      <tr key={row.key}>
                        <td>
                          <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 5, background: row.track === 'IT' ? '#eff6ff' : '#fef3c7', color: row.track === 'IT' ? '#1d4ed8' : '#b45309' }}>
                            {row.track}
                          </span>
                        </td>
                        <td style={{ fontWeight: 700, fontSize: 13.5 }}>{row.category}</td>
                        <td style={{ textAlign: 'center', fontWeight: 600 }}>{row.courses}</td>
                        <td style={{ textAlign: 'center', fontWeight: 700, color: 'var(--color-primary)' }}>{row.purchased}</td>
                        <td style={{ textAlign: 'center', fontWeight: 700, color: '#16a34a' }}>{row.active}</td>
                        <td style={{ textAlign: 'center', fontWeight: 600, color: row.expired > 0 ? '#dc2626' : 'var(--color-muted-foreground)' }}>{row.expired}</td>
                        <td style={{ minWidth: 160 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <b style={{ color: '#16a34a' }}>{inr(row.revenue)}</b>
                            <span style={{ fontSize: 11, color: '#64748b' }}>{share}%</span>
                          </div>
                          <div style={{ height: 5, borderRadius: 999, background: '#e2e8f0', overflow: 'hidden' }}>
                            <div style={{ width: `${share}%`, height: '100%', background: '#0f766e', borderRadius: 999 }} />
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
