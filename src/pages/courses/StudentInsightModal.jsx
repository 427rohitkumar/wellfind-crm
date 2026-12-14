import { useEffect, useState } from 'react'
import { Activity, Award, Calendar, Clock, Flame, X } from 'lucide-react'
import { Badge, Button, Chart } from '@/components/ui'
import { fetchStudentInsight } from './coursesService'

function fmtIstTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  })
}

function fmtIstDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  })
}

function fmtDuration(seconds) {
  const sec = Math.max(0, Number(seconds || 0))
  if (sec < 60) return `${sec}s`
  const mins = Math.round(sec / 60)
  if (mins < 60) return `${mins}m`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

export function StudentInsightModal({ enrollment, onClose }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!enrollment?.id) return
    let ignore = false
    fetchStudentInsight({
      enrollmentId: enrollment.id,
      studentId: enrollment.studentId,
    })
      .then((res) => {
        if (!ignore) setData(res)
      })
      .catch((err) => {
        if (!ignore) setError(err?.message || 'Could not load student insight.')
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [enrollment?.id, enrollment?.studentId])

  const act = data?.activity || {}
  const daily = data?.dailyBreakdown || []
  const courses = data?.courseInsights || []
  const sessions = data?.recentSessions || []

  const chartOptions = {
    chart: { type: 'bar', toolbar: { show: false } },
    plotOptions: { bar: { borderRadius: 4, columnWidth: '55%' } },
    colors: ['#0f766e'],
    dataLabels: { enabled: false },
    xaxis: {
      categories: daily.map((d) => d.date.slice(5)),
      labels: { style: { fontSize: '11px', colors: '#64748b' } },
    },
    yaxis: {
      title: { text: 'Minutes', style: { fontSize: '11px', color: '#64748b' } },
      labels: { style: { fontSize: '11px', colors: '#64748b' } },
    },
    tooltip: {
      y: { formatter: (val) => `${val} min` },
    },
  }
  const chartSeries = [{ name: 'Active Time', data: daily.map((d) => d.minutes || 0) }]

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(15, 23, 42, 0.6)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 940,
          maxHeight: '90vh',
          background: '#ffffff',
          borderRadius: 16,
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 22px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            background: '#f8fafc',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0f172a' }}>
                Student Learning Insight — {enrollment?.studentName || data?.student?.name || 'Student'}
              </h3>
              {!loading && !error && (
                <Badge size="xs" variant={act.isOnlineNow ? 'success' : act.isActiveToday ? 'info' : 'neutral'}>
                  {act.isOnlineNow
                    ? 'Online Now'
                    : act.isActiveToday
                      ? `Active Today (${fmtIstTime(act.firstActiveTodayAt)})`
                      : 'Inactive Today'}
                </Badge>
              )}
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>
              {enrollment?.studentEmail || data?.student?.email}
              {enrollment?.studentPhone ? ` · ${enrollment.studentPhone}` : ''}
            </div>
          </div>
          <Button size="xs" variant="ghost" onClick={onClose} aria-label="Close">
            <X size={16} />
          </Button>
        </div>

        {/* Body */}
        <div style={{ padding: 20, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
          {loading ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
              Loading student activity &amp; learning insights…
            </div>
          ) : error ? (
            <div style={{ padding: 16, borderRadius: 10, background: '#fef2f2', color: '#b91c1c', fontSize: 13 }}>
              {error}
            </div>
          ) : (
            <>
              {/* Top KPI Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                  gap: 12,
                }}
              >
                <div style={{ padding: 14, borderRadius: 12, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600, color: '#475569' }}>
                    <Activity size={14} color="#0f766e" /> Today&apos;s Activity
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', marginTop: 6 }}>
                    {act.isActiveToday ? fmtIstTime(act.firstActiveTodayAt) : 'Not Active'}
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                    {act.isActiveToday
                      ? `Today: ${fmtDuration(act.todayDurationSeconds)}`
                      : `Last seen: ${fmtIstDateTime(act.lastActiveAt)}`}
                  </div>
                </div>

                <div style={{ padding: 14, borderRadius: 12, border: '1px solid #e2e8f0', background: '#ffffff' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600, color: '#475569' }}>
                    <Clock size={14} color="#2563eb" /> Total Duration
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', marginTop: 6 }}>
                    {act.totalHours ?? 0} hrs
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                    {act.totalSessionsCount || 0} sessions · {act.activeDaysCount || 0} active days
                  </div>
                </div>

                <div style={{ padding: 14, borderRadius: 12, border: '1px solid #e2e8f0', background: '#ffffff' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600, color: '#475569' }}>
                    <Calendar size={14} color="#7c3aed" /> This Week
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', marginTop: 6 }}>
                    {act.weekHours ?? 0} hrs
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                    {fmtDuration(act.weekDurationSeconds)} this week (IST)
                  </div>
                </div>

                <div style={{ padding: 14, borderRadius: 12, border: '1px solid #e2e8f0', background: '#ffffff' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600, color: '#475569' }}>
                    <Calendar size={14} color="#0284c7" /> This Month
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', marginTop: 6 }}>
                    {act.monthHours ?? 0} hrs
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                    {fmtDuration(act.monthDurationSeconds)} this month
                  </div>
                </div>

                <div style={{ padding: 14, borderRadius: 12, border: '1px solid #bfdbfe', background: '#eff6ff' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600, color: '#1d4ed8' }}>
                    <Flame size={14} color="#2563eb" /> Most Avg Active Time
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', marginTop: 6 }}>
                    {act.mostAverageActiveTime || 'Not enough data'}
                  </div>
                  <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                    Avg {act.averageDailyMinutes || 0} min/day · {act.averageSessionMinutes || 0} min/session
                  </div>
                </div>
              </div>

              {/* 14-Day Daily Activity Chart */}
              <div style={{ padding: 16, borderRadius: 12, border: '1px solid #e2e8f0', background: '#ffffff' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>
                  Last 14 Days Active Time (Minutes / Day)
                </div>
                <Chart type="bar" height={200} options={chartOptions} series={chartSeries} />
              </div>

              {/* Course Completion & Hours */}
              <div style={{ borderRadius: 12, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                <div style={{ padding: '10px 14px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', fontSize: 13, fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Award size={15} color="#0f766e" /> Course Completion &amp; Active Hours
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table className="table" style={{ width: '100%', fontSize: 12.5 }}>
                    <thead>
                      <tr>
                        <th style={{ textAlign: 'left' }}>Course</th>
                        <th style={{ textAlign: 'center' }}>Progress</th>
                        <th style={{ textAlign: 'center' }}>Quiz Accuracy</th>
                        <th style={{ textAlign: 'center' }}>Hours to Complete</th>
                        <th style={{ textAlign: 'center' }}>Total Course Hours</th>
                      </tr>
                    </thead>
                    <tbody>
                      {courses.map((c) => (
                        <tr key={c.enrollmentId}>
                          <td style={{ fontWeight: 600 }}>{c.courseTitle}</td>
                          <td style={{ textAlign: 'center' }}>
                            {c.completionPercent}% ({c.completedLessonsCount}/{c.totalLessonsCount})
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {c.quizAccuracyPercent !== null
                              ? `${c.quizAccuracyPercent}% (${c.quizCorrectCount}/${c.quizAttemptedCount})`
                              : '—'}
                          </td>
                          <td style={{ textAlign: 'center', fontWeight: 700, color: '#0f766e' }}>
                            {c.hoursUntilCompletion} hrs
                            {c.completedAt ? ' (Completed)' : ' (In Progress)'}
                          </td>
                          <td style={{ textAlign: 'center' }}>{c.totalCourseHours} hrs</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recent Sessions */}
              <div style={{ borderRadius: 12, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                <div style={{ padding: '10px 14px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                  Recent Learning Sessions (Last 25)
                </div>
                <div style={{ overflowX: 'auto', maxHeight: 220 }}>
                  <table className="table" style={{ width: '100%', fontSize: 12 }}>
                    <thead>
                      <tr>
                        <th style={{ textAlign: 'left' }}>Date (IST)</th>
                        <th style={{ textAlign: 'left' }}>Start Time</th>
                        <th style={{ textAlign: 'left' }}>Last Active</th>
                        <th style={{ textAlign: 'center' }}>Duration</th>
                        <th style={{ textAlign: 'left' }}>Course</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessions.length === 0 ? (
                        <tr>
                          <td colSpan={5} style={{ textAlign: 'center', padding: 18, color: '#64748b' }}>
                            No learning sessions recorded yet. Sessions start automatically when the student opens the Student Portal.
                          </td>
                        </tr>
                      ) : (
                        sessions.map((s) => (
                          <tr key={s.id}>
                            <td>{s.sessionDate}</td>
                            <td>{fmtIstTime(s.startedAt)}</td>
                            <td>{fmtIstTime(s.lastActiveAt)}</td>
                            <td style={{ textAlign: 'center', fontWeight: 600 }}>{fmtDuration(s.durationSeconds)}</td>
                            <td>{s.courseTitle}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
