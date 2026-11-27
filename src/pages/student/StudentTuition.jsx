import { useState, useEffect } from 'react'
import {
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  IndianRupee,
  Phone,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react'
import { Card, Badge, Button } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { getStudentTuitionDetails } from '@/services/studentPortalService'

export default function StudentTuition() {
  const [tuition, setTuition] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getStudentTuitionDetails()
      .then((data) => setTuition(data))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return <PageLoader label="Loading tuition details…" />
  }

  if (!tuition || !tuition.hasAllocation) {
    return (
      <div className="page__section">
        <header className="page__header">
          <h1 className="page__title">Offline Tuitions</h1>
        </header>
        <Card style={{ padding: 40, textAlign: 'center' }}>
          <Users size={40} style={{ margin: '0 auto 12px', color: 'var(--color-muted-foreground)' }} />
          <h3>No Offline Tutor Allocated Yet</h3>
          <p style={{ color: 'var(--color-muted-foreground)', fontSize: 13, maxWidth: 450, margin: '6px auto 0' }}>
            When a dedicated 1-to-1 offline teacher is allocated to you by Wellfind Academic, their contact, class schedules, and attendance logs will appear here.
          </p>
        </Card>
      </div>
    )
  }

  return (
    <div className="page__section">
      <header className="page__header" style={{ marginBottom: 20 }}>
        <div className="page__headline">
          <h1 className="page__title">My Offline 1-to-1 Tuition</h1>
          <p className="page__description">
            Track your home teacher details, monthly class attendance, topics covered, and scheduled sessions.
          </p>
        </div>
      </header>

      {/* Teacher Profile & Info Card */}
      <Card style={{ padding: 22, marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: 'var(--color-primary-50)',
                color: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 22,
                fontWeight: 700,
              }}
            >
              {tuition.teacher.name[0]}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>{tuition.teacher.name}</h2>
                <Badge variant="success" size="sm">Active Allocation</Badge>
              </div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--color-muted-foreground)' }}>
                Subjects: <b>{tuition.teacher.subject}</b> • Experience: <b>{tuition.teacher.experience}</b>
              </p>
              <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)', marginTop: 4 }}>
                Qualification: {tuition.teacher.qualification}
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'right', minWidth: 200 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
              <Phone size={14} style={{ color: 'var(--color-primary)' }} />
              <a href={`tel:${tuition.teacher.phone}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                {tuition.teacher.phone}
              </a>
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)', marginTop: 4 }}>
              Schedule: <b>{tuition.schedule}</b>
            </div>
          </div>
        </div>
      </Card>

      {/* Monthly Attendance & Fee Stats */}
      <div className="wf-stat-grid" style={{ marginBottom: 24 }}>
        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-primary">
            <Calendar size={20} />
          </span>
          <div>
            <small>Total Scheduled Classes</small>
            <b>{tuition.totalScheduledClasses} Classes</b>
            <span>For {tuition.month}</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-success">
            <CheckCircle2 size={20} />
          </span>
          <div>
            <small>Completed / Conducted</small>
            <b>{tuition.completedClasses} Done</b>
            <span>Verified by parent</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-warning">
            <XCircle size={20} />
          </span>
          <div>
            <small>Missed / Cancelled</small>
            <b>{tuition.missedClasses} Missed</b>
            <span>Compensatory class arranged</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-info">
            <IndianRupee size={20} />
          </span>
          <div>
            <small>Monthly Fee</small>
            <b>₹{tuition.monthlyFee?.toLocaleString('en-IN')}</b>
            <span style={{ color: 'var(--color-success)', fontWeight: 600 }}>Status: Paid</span>
          </div>
        </div>
      </div>

      {/* Class Logs Table */}
      <Card>
        <div className="wf-sectionhead">
          <div>
            <h3>Class Attendance & Topics Covered ({tuition.month})</h3>
            <p>Day-by-day record of offline classes conducted by {tuition.teacher.name}</p>
          </div>
        </div>

        <div className="wf-table-wrap">
          <table className="wf-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Day</th>
                <th>Topic Covered</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {tuition.classLogs.map((log, idx) => (
                <tr key={idx}>
                  <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{log.date}</td>
                  <td>{log.day}</td>
                  <td>{log.topic}</td>
                  <td>
                    <Badge
                      size="sm"
                      variant={
                        log.status === 'conducted'
                          ? 'success'
                          : log.status === 'missed'
                          ? 'warning'
                          : 'outline'
                      }
                    >
                      {log.status === 'conducted'
                        ? 'Conducted'
                        : log.status === 'missed'
                        ? 'Missed'
                        : 'Upcoming'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
