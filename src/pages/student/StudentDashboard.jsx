import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  ExternalLink,
  IndianRupee,
  PlayCircle,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Users,
  Calendar,
} from 'lucide-react'
import { Button, Card, Badge } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { useAuth } from '@/hooks/useAuth'
import {
  getStudentProfile,
  getStudentEnrolledCourses,
  getStudentTuitionDetails,
} from '@/services/studentPortalService'

export default function StudentDashboard() {
  const { user } = useAuth()
  const [profile, setProfile] = useState(null)
  const [courses, setCourses] = useState([])
  const [tuition, setTuition] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadData = async () => {
    setLoading(true)
    try {
      const [prof, crs, tui] = await Promise.all([
        getStudentProfile(),
        getStudentEnrolledCourses(),
        getStudentTuitionDetails(),
      ])
      setProfile(prof)
      setCourses(crs)
      setTuition(tui)
    } catch {
      // handled
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    Promise.all([
      getStudentProfile(),
      getStudentEnrolledCourses(),
      getStudentTuitionDetails(),
    ])
      .then(([prof, crs, tui]) => {
        if (!active) return
        setProfile(prof)
        setCourses(crs)
        setTuition(tui)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  if (loading) {
    return <PageLoader label="Loading your student portal…" />
  }

  const studentName = profile?.name || user?.name || (user?.email ? user.email.split('@')[0] : 'Student')
  const totalCourses = courses.length
  const avgProgress = courses.length
    ? Math.round(courses.reduce((acc, c) => acc + (c.progress || 0), 0) / courses.length)
    : 0

  return (
    <div className="page__section">
      {/* Header */}
      <header className="page__header" style={{ marginBottom: 20 }}>
        <div className="page__headline">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page__title">Welcome, {studentName} 👋</h1>
            <Badge variant="primary" size="sm">Student Portal</Badge>
          </div>
          <p className="page__description">
            Track your online courses, learning progress on Sailvam AI, and offline 1-to-1 tuition classes.
          </p>
        </div>
        <div className="page__action">
          <Button variant="outline" onClick={loadData}>
            <RefreshCw size={15} style={{ marginRight: 6 }} /> Refresh
          </Button>
        </div>
      </header>

      {/* KPI Stats */}
      <div className="wf-stat-grid" style={{ marginBottom: 24 }}>
        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-primary">
            <BookOpen size={20} />
          </span>
          <div>
            <small>Enrolled Online Courses</small>
            <b>{totalCourses} Active</b>
            <span>Access via Sailvam AI LMS</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-success">
            <TrendingUp size={20} />
          </span>
          <div>
            <small>Overall Learning Progress</small>
            <b>{avgProgress}% Completed</b>
            <span>Across all course modules</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-info">
            <Users size={20} />
          </span>
          <div>
            <small>Offline Tuition Classes</small>
            <b>{tuition?.completedClasses || 0} / {tuition?.totalScheduledClasses || 0}</b>
            <span>Conducted this month</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-warning">
            <IndianRupee size={20} />
          </span>
          <div>
            <small>Total Fee Paid</small>
            <b>₹{(courses.reduce((sum, c) => sum + (c.amountPaid || 0), 0)).toLocaleString('en-IN')}</b>
            <span>All receipts verified</span>
          </div>
        </div>
      </div>

      {/* Sailvam AI Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.08) 0%, rgba(249, 115, 22, 0.08) 100%)',
          border: '1px solid rgba(239, 68, 68, 0.25)',
          borderRadius: 14,
          padding: '16px 20px',
          marginBottom: 24,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              background: '#000',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ef4444',
              flexShrink: 0,
            }}
          >
            <Sparkles size={22} />
          </div>
          <div>
            <h4 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--color-foreground)' }}>
              Online Courses Powered by Sailvam AI
            </h4>
            <p style={{ margin: '3px 0 0', fontSize: 13, color: 'var(--color-muted-foreground)' }}>
              Universal distraction-free learning LMS. Structured YouTube lectures, organized modules, and progress tracking.
            </p>
          </div>
        </div>
        <a
          href="http://sailvam.tech/"
          target="_blank"
          rel="noopener noreferrer"
          style={{ textDecoration: 'none' }}
        >
          <Button variant="primary" size="sm">
            Launch Sailvam AI <ExternalLink size={14} style={{ marginLeft: 6 }} />
          </Button>
        </a>
      </div>

      {/* Section 1: Enrolled Online Courses */}
      <div style={{ marginBottom: 30 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>My Online Courses</h2>
            <p style={{ fontSize: 13, color: 'var(--color-muted-foreground)', margin: '2px 0 0' }}>
              Your active course subscriptions, duration, payment details, and learning completion.
            </p>
          </div>
          <Link to="/student/courses" style={{ textDecoration: 'none' }}>
            <Button variant="outline" size="sm">View All Courses</Button>
          </Link>
        </div>

        {courses.length === 0 ? (
          <Card style={{ padding: 28, textAlign: 'center' }}>
            <BookOpen size={34} style={{ margin: '0 auto 10px', color: 'var(--color-muted-foreground)' }} />
            <h3 style={{ margin: '0 0 6px' }}>No purchased skill courses yet</h3>
            <p style={{ fontSize: 13, color: 'var(--color-muted-foreground)', margin: '0 0 14px' }}>
              Explore available skill courses and enroll via Razorpay to unlock lessons here.
            </p>
            <Link to="/student/courses" style={{ textDecoration: 'none' }}>
              <Button variant="primary" size="sm">Browse Skill Courses</Button>
            </Link>
          </Card>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
            {courses.map((enr) => {
              const c = enr.course || {}
              const expText = enr.expiresAt
                ? new Date(enr.expiresAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                : 'Lifetime Access'
              const purText = enr.purchasedAt
                ? new Date(enr.purchasedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                : '—'
              return (
                <Card key={enr.id} style={{ display: 'flex', flexDirection: 'column', padding: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div>
                      <Badge variant="outline" size="xs" style={{ marginBottom: 8 }}>{c.category || 'Skill Course'}</Badge>
                      <h3 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 6px', color: 'var(--color-foreground)' }}>
                        {c.title || enr.courseTitle}
                      </h3>
                      <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)', display: 'flex', gap: 12 }}>
                        <span>Instructor: <b>{c.instructorName || 'Wellfind Faculty'}</b></span>
                        <span>•</span>
                        <span><b>{enr.totalLessons || 0}</b> lessons</span>
                      </div>
                    </div>
                    <Badge variant={enr.isExpired ? 'danger' : 'success'} size="sm">
                      {enr.isExpired ? 'Expired' : 'Active'}
                    </Badge>
                  </div>

                  <div
                    style={{
                      background: 'var(--color-surface-2)',
                      borderRadius: 8,
                      padding: '10px 14px',
                      margin: '16px 0',
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, 1fr)',
                      gap: 10,
                      fontSize: 12,
                    }}
                  >
                    <div>
                      <span style={{ color: 'var(--color-muted-foreground)', display: 'block' }}>Purchased & Expiry</span>
                      <b style={{ color: 'var(--color-foreground)' }}>{enr.durationLabel}</b>
                      <div style={{ fontSize: 11, color: enr.isExpired ? '#dc2626' : 'var(--color-muted-foreground)' }}>
                        Bought {purText} · Exp {expText}
                      </div>
                    </div>
                    <div>
                      <span style={{ color: 'var(--color-muted-foreground)', display: 'block' }}>Fee Paid</span>
                      <b style={{ color: 'var(--color-foreground)' }}>₹{(enr.amountPaid || 0).toLocaleString('en-IN')}</b>
                      <div style={{ fontSize: 11, color: 'var(--color-success)' }}>
                        {enr.paymentGateway === 'razorpay' ? 'Razorpay' : 'Direct'}
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: 'auto' }}>
                    <Link to="/student/courses" style={{ textDecoration: 'none', display: 'block' }}>
                      <Button variant="primary" style={{ width: '100%', justifyContent: 'center' }}>
                        <PlayCircle size={16} style={{ marginRight: 8 }} />
                        {enr.isExpired ? 'Renew Plan to Unlock' : `Open Course Content (${enr.totalLessons || 0} Lessons)`}
                      </Button>
                    </Link>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      {/* Section 2: Offline Tuitions & Attendance Summary */}
      {tuition && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Offline 1-to-1 Tuition</h2>
              <p style={{ fontSize: 13, color: 'var(--color-muted-foreground)', margin: '2px 0 0' }}>
                Assigned home tutor details, class schedule, and attendance tracking for offline study.
              </p>
            </div>
            <Link to="/student/tuition" style={{ textDecoration: 'none' }}>
              <Button variant="outline" size="sm">View Class Logs</Button>
            </Link>
          </div>

          <Card style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: '50%',
                    background: 'var(--color-primary-50)',
                    color: 'var(--color-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 20,
                    fontWeight: 700,
                  }}
                >
                  {tuition.teacher.name[0]}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{tuition.teacher.name}</h3>
                  <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--color-muted-foreground)' }}>
                    {tuition.teacher.subject} • {tuition.teacher.experience}
                  </p>
                  <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                    Qualification: {tuition.teacher.qualification}
                  </span>
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <Badge variant="success" size="sm">Tutor Allocated</Badge>
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4 }}>
                  Schedule: {tuition.schedule}
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                  Fee: ₹{tuition.monthlyFee?.toLocaleString('en-IN')} / month ({tuition.feeStatus?.toUpperCase()})
                </div>
              </div>
            </div>

            {/* Attendance Progress Pills */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: 12,
                padding: 14,
                borderRadius: 10,
                background: 'var(--color-surface-2)',
                marginBottom: 20,
              }}
            >
              <div>
                <small style={{ color: 'var(--color-muted-foreground)', display: 'block' }}>Classes Conducted</small>
                <b style={{ fontSize: 18, color: 'var(--color-success)' }}>{tuition.completedClasses} Classes</b>
              </div>
              <div>
                <small style={{ color: 'var(--color-muted-foreground)', display: 'block' }}>Missed / Absent</small>
                <b style={{ fontSize: 18, color: 'var(--color-warning)' }}>{tuition.missedClasses} Class</b>
              </div>
              <div>
                <small style={{ color: 'var(--color-muted-foreground)', display: 'block' }}>Upcoming Classes</small>
                <b style={{ fontSize: 18, color: 'var(--color-primary)' }}>{tuition.upcomingClasses} Classes</b>
              </div>
              <div>
                <small style={{ color: 'var(--color-muted-foreground)', display: 'block' }}>Current Month</small>
                <b style={{ fontSize: 18 }}>{tuition.month}</b>
              </div>
            </div>

            {/* Recent 3 Class Logs */}
            <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>Recent Class Activity:</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {tuition.classLogs.slice(0, 3).map((log, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: 6,
                    border: '1px solid var(--color-border)',
                    fontSize: 13,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Calendar size={14} style={{ color: 'var(--color-muted-foreground)' }} />
                    <span style={{ fontWeight: 600 }}>{log.date} ({log.day})</span>
                    <span>—</span>
                    <span>{log.topic}</span>
                  </div>
                  <Badge
                    size="xs"
                    variant={log.status === 'conducted' ? 'success' : log.status === 'missed' ? 'warning' : 'outline'}
                  >
                    {log.status === 'conducted' ? 'Conducted' : log.status === 'missed' ? 'Missed' : 'Upcoming'}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
