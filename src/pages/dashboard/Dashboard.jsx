import { Alert } from '@/components/ui/Alert'
import { usePermissions } from '@/hooks/usePermissions'
import { PageLoader } from '@/components/ui/Loaders'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, CheckCircle2, Clock3, GraduationCap, RefreshCw, School, Search, UserCheck, Users, UserRound } from 'lucide-react'
import { Badge, Button, Card, CardBody, CardHeader, Chart } from '../../components/ui'
import { fetchStudents } from '../../services/studentService'
import { fetchTeachers } from '../../services/teacherService'
import { fetchStudentEnquiries } from '../../services/studentEnquiryService'
import { fetchTeacherEnquiries } from '../../services/teacherEnquiryService'
import { useAuth } from '../../hooks/useAuth'
import { peek, revalidate } from '../../lib/queryClient'

const classCategories = ['Nursery', 'LKG', 'UKG', 'Class 1–5', 'Class 6–10']
const boardCategories = ['CBSE', 'ICSE', 'BSEB (Bihar Board)', 'Other', 'Not Specified']
const currency = new Intl.NumberFormat('en-IN')

function mapStudentClassBucket(value) {
  const normalized = String(value || '').trim().toLowerCase().replace(/[-_]/g, ' ')
  if (['nursery', 'pre nursery', 'pre-nursery'].includes(normalized)) return 'Nursery'
  if (normalized === 'lkg') return 'LKG'
  if (normalized === 'ukg') return 'UKG'
  const match = normalized.match(/(?:class|grade|standard)?\s*(\d{1,2})/)
  if (!match) return ''
  const num = Number(match[1])
  if (num >= 1 && num <= 5) return 'Class 1–5'
  if (num >= 6 && num <= 10) return 'Class 6–10'
  return ''
}

function mapTeacherClassBuckets(value) {
  const text = String(value || '').trim().toLowerCase()
  const buckets = new Set()
  if (!text) return buckets
  if (/\ball\b/.test(text)) {
    classCategories.forEach((cat) => buckets.add(cat))
    return buckets
  }
  if (/nursery|pre[\s-]*nursery/.test(text)) buckets.add('Nursery')
  if (/\blkg\b/.test(text)) buckets.add('LKG')
  if (/\bukg\b/.test(text)) buckets.add('UKG')
  if (/\bprimary\b/.test(text)) {
    buckets.add('Nursery'); buckets.add('LKG'); buckets.add('UKG'); buckets.add('Class 1–5')
  }
  if (/\b(middle|secondary|high)\b/.test(text)) buckets.add('Class 6–10')

  const preToNum = text.match(/(nursery|lkg|ukg)\s*(?:to|-|–)\s*(?:class|grade|std)?\s*(\d{1,2})/)
  if (preToNum) {
    const start = preToNum[1]
    const end = Number(preToNum[2])
    if (start === 'nursery') { buckets.add('Nursery'); buckets.add('LKG'); buckets.add('UKG') }
    else if (start === 'lkg') { buckets.add('LKG'); buckets.add('UKG') }
    else if (start === 'ukg') { buckets.add('UKG') }
    if (end >= 1) buckets.add('Class 1–5')
    if (end >= 6) buckets.add('Class 6–10')
  }

  for (const match of text.matchAll(/(?:class|grade|std)?\s*(\d{1,2})\s*(?:to|-|–)\s*(?:class|grade|std)?\s*(\d{1,2})/g)) {
    const start = Number(match[1])
    const end = Number(match[2])
    const lo = Math.min(start, end)
    const hi = Math.max(start, end)
    if (lo <= 5 && hi >= 1) buckets.add('Class 1–5')
    if (lo <= 10 && hi >= 6) buckets.add('Class 6–10')
  }

  for (const match of text.matchAll(/\b(\d{1,2})\b/g)) {
    const num = Number(match[1])
    if (num >= 1 && num <= 5) buckets.add('Class 1–5')
    if (num >= 6 && num <= 10) buckets.add('Class 6–10')
  }
  return buckets
}

function normalizeGender(value) {
  const normalized = String(value || '').trim().toLowerCase()
  if (['male', 'm', 'man', 'boy'].includes(normalized)) return 'Male'
  if (['female', 'f', 'woman', 'girl'].includes(normalized)) return 'Female'
  if (['other', 'non-binary', 'nonbinary', 'prefer not to say', 'prefer_not_to_say'].includes(normalized)) return 'Other / Prefer not to say'
  return 'Unknown / Not provided'
}

function normalizeBoard(value) {
  const normalized = String(value || '').trim().toLowerCase()
  if (normalized.includes('cbse')) return 'CBSE'
  if (normalized.includes('icse')) return 'ICSE'
  if (normalized.includes('bihar') || normalized.includes('bseb')) return 'BSEB (Bihar Board)'
  return normalized ? 'Other' : 'Not Specified'
}

function toLocalDateKey(value) {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function countBy(records, getValue, categories) {
  return categories.map((category) => records.filter((record) => getValue(record) === category).length)
}

function MetricCard({ icon: Icon, label, value, helper, tone = 'primary' }) {
  return (
    <Card className={`academic-metric-card academic-metric-card--${tone}`}>
      <CardBody>
        <span className="academic-metric-card__icon"><Icon size={18} /></span>
        <div className="academic-metric-card__content">
          <span>{label}</span>
          <strong>{value}</strong>
          <small>{helper}</small>
        </div>
      </CardBody>
    </Card>
  )
}

function SectionCard({ title, description, children, className = '' }) {
  return <Card className={`academic-section-card ${className}`}><CardHeader><div><h2>{title}</h2>{description && <p>{description}</p>}</div></CardHeader><CardBody>{children}</CardBody></Card>
}

function EmptyState({ children }) {
  return <div className="academic-empty-state"><Search size={22} /><strong>{children}</strong></div>
}

function DistributionChart({ title, records, getGender }) {
  const categories = ['Male', 'Female', 'Other / Prefer not to say', 'Unknown / Not provided']
  const values = countBy(records, getGender, categories)
  const summary = `Male: ${values[0]} · Female: ${values[1]} · Other: ${values[2]} · Not provided: ${values[3]}`
  const options = {
    chart: { type: 'donut', toolbar: { show: false } },
    labels: categories,
    colors: ['var(--color-primary)', 'var(--color-success)', 'var(--color-warning)', 'var(--color-border-strong)'],
    legend: { position: 'bottom', labels: { colors: 'var(--color-muted-foreground)' } },
    dataLabels: { enabled: false },
    stroke: { width: 0 },
    plotOptions: { pie: { donut: { size: '68%' } } },
    tooltip: { theme: 'dark', y: { formatter: (value) => `${value} records` } },
  }
  return <SectionCard title={title} description={records.length ? summary : 'No records in the selected filter'}><div className="academic-chart-wrap">{records.length ? <Chart type="donut" series={values} options={options} height={260} /> : <EmptyState>No profile records available</EmptyState>}</div></SectionCard>
}

export default function Dashboard() {
  const { user } = useAuth()
  const [students, setStudents] = useState([])
  const [teachers, setTeachers] = useState([])
  const [enquiries, setEnquiries] = useState([])
  const [teacherEnquiries, setTeacherEnquiries] = useState([])
  const [sources, setSources] = useState({ students: false, teachers: false, enquiries: false })
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [dateRange, setDateRange] = useState('today')
  const [graphScope, setGraphScope] = useState('active')

  const { can } = usePermissions()
  const loadDashboard = useCallback(async (refresh = false) => {
    setError('')
    const sKey = ['dash-students']
    const tKey = ['dash-teachers']
    const eKey = ['dash-enquiries', 'all']
    const teKey = ['dash-teacher-enquiries']
    const cS = peek(sKey), cT = peek(tKey), cE = peek(eKey), cTE = peek(teKey)
    const hasCache = !refresh && (cS || cT || cE || cTE)
    if (hasCache) {
      // Instant paint from cache; the fresh data replaces it below without a blocking loader.
      setStudents(cS?.docs || [])
      setTeachers(cT?.docs || [])
      setEnquiries(cE?.docs || [])
      setTeacherEnquiries(cTE?.docs || [])
      setSources({ students: Boolean(cS?.isRealApi), teachers: Boolean(cT?.isRealApi), enquiries: Array.isArray(cE?.docs) })
      setLoading(false)
    } else if (refresh) setRefreshing(true)
    else setLoading(true)
    try {
      const [studentResult, teacherResult, enquiryResult, teacherEnquiryResult] = await Promise.all([
        can('students') ? revalidate(sKey, () => fetchStudents({ page: 1, limit: 100, status: 'active' })) : Promise.resolve(null),
        can('teachers') ? revalidate(tKey, () => fetchTeachers({ page: 1, limit: 100 })) : Promise.resolve(null),
        can('student_inquiries') ? revalidate(eKey, () => fetchStudentEnquiries({ page: 1, limit: 100, sort: '-createdAt', includeConverted: true })) : Promise.resolve(null),
        can('teacher_inquiries') ? revalidate(teKey, () => fetchTeacherEnquiries({ page: 1, limit: 100, sort: '-createdAt' })) : Promise.resolve(null),
      ])
      setStudents(studentResult?.docs || [])
      setTeachers(teacherResult?.docs || [])
      setEnquiries(enquiryResult?.docs || [])
      setTeacherEnquiries(teacherEnquiryResult?.docs || [])
      setSources({
        students: Boolean(studentResult?.isRealApi),
        teachers: Boolean(teacherResult?.isRealApi),
        enquiries: Array.isArray(enquiryResult?.docs),
      })
    } catch (loadError) {
      setError(loadError?.message || 'Dashboard data could not be loaded.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [can])

  // Initial data loading synchronizes the dashboard with the existing API services.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void loadDashboard() }, [loadDashboard])

  const periodStart = useMemo(() => {
    const now = new Date()
    if (dateRange === 'today') return new Date(now.getFullYear(), now.getMonth(), now.getDate())
    if (dateRange === '7d') return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6)
    if (dateRange === '30d') return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29)
    if (dateRange === 'month') return new Date(now.getFullYear(), now.getMonth(), 1)
    if (dateRange === 'year') return new Date(now.getFullYear(), 0, 1)
    return null
  }, [dateRange])
  const inPeriod = (value) => !periodStart || (value && new Date(value) >= periodStart)
  const todayKey = toLocalDateKey(new Date())
  const activeStudents = students.filter((student) => ['active', 'enrolled', 'in_progress', 'allocated', 'awaiting_allocation'].includes(student.status))
  const activeTeachers = teachers.filter((teacher) => teacher.account?.status === 'active')
  const approvedTeachers = teachers.filter((teacher) => teacher.approvalStatus === 'approved')
  const allocatedStudents = new Set([
    ...teachers.flatMap((teacher) => teacher.studentAllocation?.students || []).map((student) => String(typeof student === 'object' ? student.id : student)).filter(Boolean),
    ...students.filter((student) => student.status === 'allocated').map((student) => String(student.id)).filter(Boolean),
  ])
  const studentsAwaiting = students.filter((student) => student.status === 'awaiting_allocation' || student.allocationStatus === 'unallocated')
  const todaysEnquiries = enquiries.filter((enquiry) => toLocalDateKey(enquiry.createdAt || enquiry.submittedDate) === todayKey)
  const periodEnquiries = enquiries.filter((enquiry) => inPeriod(enquiry.createdAt || enquiry.submittedDate))
  const pendingEnquiries = periodEnquiries.filter((enquiry) => ['new', 'contacted', 'in_progress', 'test'].includes(enquiry.enquiryStatus))
  const convertedEnquiries = periodEnquiries.filter((enquiry) => enquiry.enquiryStatus === 'allocated' || enquiry.enquiryStatus === 'converted')
  const openStudentEnquiries = enquiries.filter((enquiry) => !['converted', 'allocated'].includes(enquiry.enquiryStatus))
  const scopedStudents = graphScope === 'enquiries' ? openStudentEnquiries : graphScope === 'all' ? [...activeStudents, ...openStudentEnquiries] : activeStudents
  const scopedTeachers = graphScope === 'enquiries' ? teacherEnquiries : graphScope === 'all' ? [...approvedTeachers, ...teacherEnquiries] : approvedTeachers
  const studentClassValues = countBy(scopedStudents, (student) => mapStudentClassBucket(student.studentClass), classCategories)
  const teacherClassValues = classCategories.map((category) => scopedTeachers.filter((teacher) => mapTeacherClassBuckets(teacher.classLevels || teacher.classLevel).has(category)).length)
  const studentBoardValues = countBy(scopedStudents, (student) => normalizeBoard(student.board || student.educationBoard), boardCategories)
  const teacherBoardValues = countBy(scopedTeachers, (teacher) => normalizeBoard(teacher.board || teacher.educationBoard), boardCategories)
  const trendDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setDate(date.getDate() - (6 - index))
    const key = toLocalDateKey(date)
    return { label: date.toLocaleDateString('en-IN', { weekday: 'short' }), value: enquiries.filter((enquiry) => toLocalDateKey(enquiry.createdAt || enquiry.submittedDate) === key).length }
  })

  const trendOptions = { chart: { type: 'area', toolbar: { show: false }, fontFamily: 'inherit' }, colors: ['var(--color-primary)'], stroke: { curve: 'smooth', width: 3 }, fill: { type: 'gradient', gradient: { opacityFrom: 0.35, opacityTo: 0.04 } }, dataLabels: { enabled: false }, xaxis: { categories: trendDays.map((day) => day.label) }, yaxis: { labels: { formatter: (value) => Math.round(value) } }, tooltip: { theme: 'dark', y: { formatter: (value) => `${value} enquiries` } }, grid: { borderColor: 'var(--color-border)', strokeDashArray: 4 } }
  const classOptions = { chart: { type: 'bar', toolbar: { show: false } }, colors: ['var(--color-primary)', 'var(--color-success)'], plotOptions: { bar: { borderRadius: 4, columnWidth: '58%' } }, dataLabels: { enabled: false }, xaxis: { categories: classCategories }, yaxis: { labels: { formatter: (value) => Math.round(value) } }, legend: { position: 'bottom', labels: { colors: 'var(--color-muted-foreground)' } }, tooltip: { theme: 'dark', y: { formatter: (value) => `${value} records` } }, grid: { borderColor: 'var(--color-border)', strokeDashArray: 4 } }
  const boardOptions = { chart: { type: 'bar', toolbar: { show: false } }, colors: ['var(--color-primary)', 'var(--color-success)'], plotOptions: { bar: { borderRadius: 4, columnWidth: '58%' } }, dataLabels: { enabled: false }, xaxis: { categories: boardCategories }, yaxis: { labels: { formatter: (value) => Math.round(value) } }, legend: { position: 'bottom', labels: { colors: 'var(--color-muted-foreground)' } }, tooltip: { theme: 'dark', y: { formatter: (value) => `${value} records` } }, grid: { borderColor: 'var(--color-border)', strokeDashArray: 4 } }

  if (loading) return <PageLoader label="Loading dashboard…" />

  return (
    <div className="page__section academic-dashboard">
      <header className="page__header">
        <div className="page__headline"><h1 className="page__title">Welcome back, {user?.name || user?.firstName || 'Admin'} <span aria-hidden="true">👋</span></h1><p className="page__description">Here is your Wellfind Academic operations overview.</p></div>
        <div className="academic-dashboard__actions"><select value={dateRange} onChange={(event) => setDateRange(event.target.value)} aria-label="Dashboard date range"><option value="today">Today</option><option value="7d">Last 7 Days</option><option value="30d">Last 30 Days</option><option value="month">This Month</option><option value="year">This Year</option></select><Button variant="outline" size="sm" onClick={() => void loadDashboard(true)} loading={refreshing}><RefreshCw size={15} /> Refresh</Button></div>
      </header>
      {error && <Alert variant="error" title={error} />}
      <div className="academic-data-note"><School size={16} /><span>CRM metrics use available records. Website analytics, gender, board, and capacity data are shown as unavailable when the source fields or secure integration are missing.</span></div>

      <section className="academic-metric-grid">
        <MetricCard icon={Users} label="Total Students" value={sources.students ? currency.format(students.length) : 'Unavailable'} helper={sources.students ? 'Live CRM records' : 'Live data unavailable'} />
        <MetricCard icon={UserCheck} label="Active Students" value={sources.students ? currency.format(activeStudents.length) : 'Unavailable'} helper="Allocated or awaiting allocation" tone="success" />
        <MetricCard icon={UserRound} label="Total Teachers" value={sources.teachers ? currency.format(teachers.length) : 'Unavailable'} helper={sources.teachers ? 'Approved profiles source' : 'Live data unavailable'} tone="info" />
        <MetricCard icon={CheckCircle2} label="Active Teachers" value={sources.teachers ? currency.format(activeTeachers.length) : 'Unavailable'} helper={`${approvedTeachers.length} approved`} tone="success" />
        <MetricCard icon={GraduationCap} label="Active Studies" value={(sources.students || sources.teachers) ? currency.format(allocatedStudents.size) : 'Unavailable'} helper="Unique allocated students" tone="primary" />
        <MetricCard icon={Clock3} label="Students Awaiting Allocation" value={sources.students ? currency.format(studentsAwaiting.length) : 'Unavailable'} helper="Awaiting teacher allocation" tone="warning" />
        <MetricCard icon={CalendarDays} label="Today's Enquiries" value={sources.enquiries ? currency.format(todaysEnquiries.length) : 'Unavailable'} helper="Received today" tone="info" />
        <MetricCard icon={Clock3} label="Pending Enquiries" value={sources.enquiries ? currency.format(pendingEnquiries.length) : 'Unavailable'} helper="New, contacted, in progress, or test" tone="warning" />
      </section>

      <div className="academic-graph-filter">
        <div className="academic-graph-filter__meta">
          <strong>Analytics Filter</strong>
          <span>Confirmed in view: {scopedStudents.length} Students · {scopedTeachers.length} Teachers</span>
        </div>
        <select value={graphScope} onChange={(event) => setGraphScope(event.target.value)} aria-label="Graph data filter">
          <option value="active">Active Students &amp; Approved Teachers (CRM Pages)</option>
          <option value="enquiries">Inquiry Data (Student &amp; Teacher Enquiries)</option>
          <option value="all">All Records (Active + Inquiries)</option>
        </select>
      </div>

      <section className="academic-dashboard-grid academic-dashboard-grid--two">
        <SectionCard title={graphScope === 'enquiries' ? 'Class & Level Distribution (Enquiries)' : 'Class & Level Distribution (Students & Teachers)'} description="Students and eligible teachers grouped by Nursery, LKG, UKG, Class 1–5, and Class 6–10."><Chart type="bar" series={[{ name: 'Students', data: studentClassValues }, { name: 'Teachers', data: teacherClassValues }]} options={classOptions} height={300} /></SectionCard>
        <SectionCard title="Board Distribution (Students & Teachers)" description="Shows both students and teachers across education boards."><Chart type="bar" series={[{ name: 'Students', data: studentBoardValues }, { name: 'Teachers', data: teacherBoardValues }]} options={boardOptions} height={300} /></SectionCard>
      </section>
      <section className="academic-dashboard-grid academic-dashboard-grid--two">
        <DistributionChart title="Student Gender Distribution" records={scopedStudents} getGender={(student) => normalizeGender(student.gender || student.studentGender)} />
        <DistributionChart title="Teacher Gender Distribution" records={scopedTeachers} getGender={(teacher) => normalizeGender(teacher.gender || teacher.teacherEnquiry?.gender)} />
      </section>
      <section className="academic-dashboard-grid academic-dashboard-grid--analytics">
        <SectionCard title="Daily Enquiry Trend" description="CRM enquiries received in the recent seven-day window."><Chart type="area" series={[{ name: 'Enquiries', data: trendDays.map((day) => day.value) }]} options={trendOptions} height={250} /></SectionCard>
      </section>
      <SectionCard title="Recent Enquiries" description="Latest enquiry records from the CRM." className="academic-recent-enquiries">
        <div className="academic-table-wrap"><table className="academic-table"><thead><tr><th>Enquiry ID</th><th>Student</th><th>Class</th><th>Subjects</th><th>Enquiry Date</th><th>Status</th><th>Assigned Teacher</th><th>Action</th></tr></thead><tbody>{loading ? <tr><td colSpan="8" className="academic-table__state">Loading enquiries…</td></tr> : !sources.enquiries ? <tr><td colSpan="8" className="academic-table__state">Enquiry data unavailable.</td></tr> : periodEnquiries.length === 0 ? <tr><td colSpan="8" className="academic-table__state">No enquiries found for the selected period.</td></tr> : periodEnquiries.slice(0, 8).map((enquiry) => <tr key={enquiry.id}><td><Link to={`/admin/student-enquiries/${enquiry.id}`}>{enquiry.id}</Link></td><td><strong>{enquiry.name || 'Not provided'}</strong></td><td>{enquiry.studentClass || 'Not provided'}</td><td>{Array.isArray(enquiry.subjects) ? enquiry.subjects.join(', ') : enquiry.subjects || 'Not provided'}</td><td>{enquiry.createdAt ? new Date(enquiry.createdAt).toLocaleDateString('en-IN') : 'Not provided'}</td><td><Badge variant={enquiry.enquiryStatus === 'allocated' ? 'success' : enquiry.enquiryStatus === 'closed' ? 'neutral' : 'warning'} size="sm">{enquiry.enquiryStatus || 'Not provided'}</Badge></td><td>{enquiry.assignedTo?.name || 'Unassigned'}</td><td><Link className="academic-view-link" to={`/admin/student-enquiries/${enquiry.id}`}>View</Link></td></tr>)}</tbody></table></div><div className="academic-table-footer"><Link to="/admin/inquiries">View all enquiries</Link><span>{convertedEnquiries.length} converted in selected period</span></div>
      </SectionCard>
    </div>
  )
}
