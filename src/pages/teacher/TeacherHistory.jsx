import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Calendar, CheckCircle2, Eye, History, Info, RefreshCw, UserMinus, UserPlus, XCircle } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { Modal, Notice, StatusBadge } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { Stat } from '@/pages/payouts/payoutShared'
import { fmtDateTime, inr } from '@/services/adminApi'
import { listMyAllocations } from '@/services/teacherPortalService'
import { durationBetween, endedAt, formatDate } from './teacherPortalUtils'

const OUTCOME = {
  assigned: ['Request Sent', 'warning'],
  accepted: ['Assign Confirmed', 'success'],
  active: ['Active', 'success'],
  completed: ['Completed', 'info'],
  cancelled: ['De-allocated', 'danger'],
  rejected: ['Rejected', 'danger'],
}

const EVENT = {
  accepted: ['You confirmed the allocation', CheckCircle2],
  active: ['Teaching started', CheckCircle2],
  completed: ['Teaching completed', CheckCircle2],
  cancelled: ['Student de-allocated by Wellfind', UserMinus],
  rejected: ['You rejected the allocation', XCircle],
}

const STATUS_FILTERS = [
  ['all', 'All'],
  ['assigned', 'Pending'],
  ['accepted', 'Confirmed'],
  ['active', 'Active'],
  ['completed', 'Completed'],
  ['rejected', 'Rejected'],
  ['cancelled', 'De-allocated'],
]

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const PERIODS = [
  ['all', 'All Time'],
  ['week', 'This Week'],
  ['month', 'This Month'],
  ['year', 'This Year'],
]

function matchesDateFilter(iso, period, yearFilter, monthFilter) {
  if (!iso) return period === 'all' && yearFilter === 'all' && monthFilter === 'all'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return false

  const now = new Date()
  if (period === 'week') {
    const startOfWeek = new Date(now)
    startOfWeek.setHours(0, 0, 0, 0)
    startOfWeek.setDate(now.getDate() - now.getDay())
    if (d < startOfWeek) return false
  } else if (period === 'month') {
    if (d.getFullYear() !== now.getFullYear() || d.getMonth() !== now.getMonth()) return false
  } else if (period === 'year') {
    if (d.getFullYear() !== now.getFullYear()) return false
  }

  if (yearFilter !== 'all' && d.getFullYear() !== Number(yearFilter)) return false
  if (monthFilter !== 'all' && d.getMonth() !== Number(monthFilter)) return false
  return true
}

/** Every allocation ever sent to this teacher (pending, confirmed, active, completed, rejected, cancelled). */
export default function TeacherHistory() {
  const navigate = useNavigate()
  const { data, loading, error, reload } = useLoad(() => listMyAllocations({ limit: 100, sort: '-allocatedAt' }), [])
  const allRows = useMemo(() => data?.docs || [], [data])

  const [statusFilter, setStatusFilter] = useState('all')
  const [period, setPeriod] = useState('all')
  const [yearFilter, setYearFilter] = useState('all')
  const [monthFilter, setMonthFilter] = useState('all')
  const [detail, setDetail] = useState(null)

  const years = useMemo(() => {
    const set = new Set([new Date().getFullYear()])
    for (const a of allRows) {
      const d = new Date(a.allocatedAt || a.createdAt)
      if (!Number.isNaN(d.getTime())) set.add(d.getFullYear())
    }
    return [...set].sort((a, b) => b - a)
  }, [allRows])

  const dateFiltered = useMemo(
    () => allRows.filter((a) => matchesDateFilter(a.allocatedAt || a.createdAt, period, yearFilter, monthFilter)),
    [allRows, period, yearFilter, monthFilter],
  )

  const rows = useMemo(
    () => (statusFilter === 'all' ? dateFiltered : dateFiltered.filter((a) => a.status === statusFilter)),
    [dateFiltered, statusFilter],
  )

  const events = useMemo(() => {
    return dateFiltered
      .flatMap((a) => [
        { at: a.allocatedAt, kind: 'allocated', a },
        ...(Array.isArray(a.statusHistory) ? a.statusHistory : [])
          .filter((h) => EVENT[h.toStatus])
          .map((h) => ({ at: h.changedAt, kind: h.toStatus, reason: h.reason, a })),
      ])
      .filter((e) => e.at)
      .sort((x, y) => new Date(y.at) - new Date(x.at))
  }, [dateFiltered])

  const count = (...s) => dateFiltered.filter((a) => s.includes(a.status)).length

  const resetFilters = () => {
    setStatusFilter('all')
    setPeriod('all')
    setYearFilter('all')
    setMonthFilter('all')
  }

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Allocation History</h1>
          <p className="page__description">
            Track all allocation requests—pending, confirmed, active, completed, or rejected—filtered by week, month, or year.
          </p>
        </div>
        <div className="page__action">
          <Button variant="outline" onClick={reload}>
            <RefreshCw size={16} style={{ marginRight: 8 }} />Refresh
          </Button>
        </div>
      </header>

      <Notice error={error} />

      <div className="wf-stat-grid">
        <Stat icon={UserPlus} label="Total allocations" value={loading ? '…' : dateFiltered.length} note="In selected period" tone="info" />
        <Stat icon={CheckCircle2} label="Confirmed / Active" value={loading ? '…' : count('accepted', 'active')} note="Currently teaching" tone="success" />
        <Stat icon={History} label="Completed" value={loading ? '…' : count('completed')} note="Finished well" />
        <Stat icon={UserMinus} label="Rejected / De-allocated" value={loading ? '…' : count('cancelled', 'rejected')} note="Declined or ended" tone="warning" />
      </div>

      <Card>
        <div
          className="wf-sectionhead"
          style={{ flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div className="wf-tabsbar" role="tablist" aria-label="Filter allocations by status">
            {STATUS_FILTERS.map(([k, l]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={statusFilter === k}
                className={statusFilter === k ? 'is-on' : ''}
                onClick={() => setStatusFilter(k)}
              >
                {l}
              </button>
            ))}
          </div>

          <div className="wf-filterbar" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <Calendar size={15} style={{ color: '#64748b', flexShrink: 0 }} />
            <select
              aria-label="Filter by period"
              className={inputCls}
              style={{ width: 124 }}
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value)
                if (e.target.value !== 'all') {
                  setYearFilter('all')
                  setMonthFilter('all')
                }
              }}
            >
              {PERIODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>

            <select
              aria-label="Filter by year"
              className={inputCls}
              style={{ width: 118 }}
              value={yearFilter}
              onChange={(e) => { setYearFilter(e.target.value); setPeriod('all') }}
            >
              <option value="all">All Years</option>
              {years.map((y) => <option key={y} value={String(y)}>{y}</option>)}
            </select>

            <select
              aria-label="Filter by month"
              className={inputCls}
              style={{ width: 132 }}
              value={monthFilter}
              onChange={(e) => { setMonthFilter(e.target.value); setPeriod('all') }}
            >
              <option value="all">All Months</option>
              {MONTHS.map((m, idx) => <option key={m} value={String(idx)}>{m}</option>)}
            </select>

            {(statusFilter !== 'all' || period !== 'all' || yearFilter !== 'all' || monthFilter !== 'all') && (
              <Button size="sm" variant="outline" onClick={resetFilters}>Reset</Button>
            )}
          </div>
        </div>

        <div className="wf-table-wrap">
          <table className="wf-table wf-table--click">
            <thead>
              <tr>
                <th>Student</th>
                <th>Subject</th>
                <th>Allocated on</th>
                <th>Ended on</th>
                <th>Duration</th>
                <th>Status</th>
                <th className="num">Details</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={7} style={{ padding: 0 }}><TableLoader columns={7} /></td></tr>}
              {!loading && error && <tr><td colSpan={7} className="wf-state is-error">{error}</td></tr>}
              {!loading && !error && rows.length === 0 && (
                <tr><td colSpan={7} className="wf-state">No allocations match the selected filters.</td></tr>
              )}
              {!loading && rows.map((a) => {
                const end = endedAt(a)
                const [label, tone] = OUTCOME[a.status] || [a.status, 'neutral']
                return (
                  <tr
                    key={a.id}
                    tabIndex={0}
                    onClick={() => setDetail(a)}
                    onKeyDown={(e) => e.key === 'Enter' && setDetail(a)}
                  >
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <PersonAvatar name={a.student?.name} gender={a.student?.gender} role="student" size={34} />
                        <div>
                          <div className="wf-cell-title">{a.student?.name || `Student #${a.studentId}`}</div>
                          <div className="wf-cell-sub">{a.student?.studentClass}{a.student?.locality ? ` · ${a.student.locality}` : ''}</div>
                        </div>
                      </div>
                    </td>
                    <td>{a.subject}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDate(a.allocatedAt)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{end ? formatDate(end) : <span className="wf-muted">Ongoing</span>}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{durationBetween(a.allocatedAt, end || new Date())}</td>
                    <td><Badge size="sm" variant={tone}>{label}</Badge></td>
                    <td className="num">
                      <div className="wf-actions" style={{ justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
                        <Button size="sm" variant="outline" onClick={() => setDetail(a)}>
                          <Eye size={14} style={{ marginRight: 4 }} />View
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div style={{ marginTop: 18 }}>
        <Card>
          <div className="wf-cardhead"><h3><ArrowRight size={18} />Timeline</h3></div>
          {events.length === 0 && !loading && (
            <div className="wf-testpad"><p className="wf-muted" style={{ margin: 0 }}>No timeline events in this period.</p></div>
          )}
          <ul className="wf-timeline">
            {events.map((e, i) => {
              const [text] = e.kind === 'allocated' ? ['Allocation request received'] : EVENT[e.kind]
              return (
                <li key={i} style={{ cursor: 'pointer' }} onClick={() => setDetail(e.a)}>
                  <div className="wf-tl-top"><b>{text}</b><span className="wf-tl-time">{formatDate(e.at)}</span></div>
                  <div className="wf-cell-sub">{e.a.student?.name} · {e.a.subject}</div>
                  {e.reason && <div className="wf-tl-reason">{e.reason}</div>}
                </li>
              )
            })}
          </ul>
        </Card>
        <div className="wf-lock" style={{ marginTop: 12 }}>
          <Info size={16} />A student is “de-allocated” when Wellfind ends the allocation. “Completed” means the teaching finished normally.
        </div>
      </div>

      {detail && (
        <HistoryDetailModal
          row={detail}
          onClose={() => setDetail(null)}
          onOpenStudent={() => { const id = detail.id; setDetail(null); navigate(`/teacher/students/${id}`) }}
        />
      )}
    </div>
  )
}

function HistoryDetailModal({ row, onClose, onOpenStudent }) {
  const history = Array.isArray(row.statusHistory) ? row.statusHistory : []
  const lastHistory = history.length > 0 ? history[history.length - 1] : null
  const end = endedAt(row)

  const boxStyle = {
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: 12,
    padding: '14px 16px',
  }
  const headingStyle = {
    fontSize: 11,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    color: '#64748b',
    marginBottom: 10,
  }
  const rowStyle = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 12,
    fontSize: 13,
    padding: '4px 0',
  }

  return (
    <Modal
      wide
      title={`Allocation #${row.id}`}
      description={`${row.student?.name || 'Student'} · ${row.subject}`}
      onClose={onClose}
    >
      <div className="wf-form" style={{ gap: 14 }}>
        <div className="wf-summary" style={{ marginBottom: 2 }}>
          <StatusBadge status={row.status} />
          <span>Requested: {fmtDateTime(row.allocatedAt || row.createdAt)}</span>
          {end && <span>Ended: {fmtDateTime(end)}</span>}
          {!end && lastHistory && <span>Last updated: {fmtDateTime(lastHistory.changedAt || lastHistory.at)}</span>}
        </div>

        <div className="wf-grid-2" style={{ gap: 14 }}>
          <div style={boxStyle}>
            <div style={headingStyle}>Student &amp; Schedule</div>
            <div style={rowStyle}><span style={{ color: '#64748b' }}>Student</span><strong>{row.student?.name || '—'}</strong></div>
            <div style={rowStyle}><span style={{ color: '#64748b' }}>Class</span><strong>{row.student?.studentClass || '—'}</strong></div>
            <div style={rowStyle}><span style={{ color: '#64748b' }}>Locality</span><strong>{row.student?.locality || '—'}</strong></div>
            <div style={rowStyle}><span style={{ color: '#64748b' }}>Timing</span><strong>{row.student?.preferredTiming || '—'}</strong></div>
          </div>

          <div style={boxStyle}>
            <div style={headingStyle}>Subject &amp; Teaching Fee</div>
            <div style={rowStyle}><span style={{ color: '#64748b' }}>Subject</span><strong>{row.subject || '—'}</strong></div>
            <div style={rowStyle}><span style={{ color: '#64748b' }}>Duration</span><strong>{durationBetween(row.allocatedAt, end || new Date())}</strong></div>
            <div
              style={{
                marginTop: 10,
                padding: '10px 12px',
                borderRadius: 10,
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 600, color: '#065f46' }}>Your Teaching Fee</span>
              <strong style={{ fontSize: 16, color: '#047857' }}>
                {row.teacherPayout != null ? `${inr(row.teacherPayout)} / mo` : '—'}
              </strong>
            </div>
          </div>
        </div>

        {row.allocationNotes && (
          <div style={boxStyle}>
            <div style={headingStyle}>Admin Notes</div>
            <p style={{ fontSize: 13, color: '#334155', margin: 0, lineHeight: 1.5 }}>{row.allocationNotes}</p>
          </div>
        )}

        <div>
          <div style={{ ...headingStyle, marginBottom: 8 }}>Status History</div>
          {history.length === 0 ? (
            <p className="wf-muted" style={{ fontSize: 13, margin: 0 }}>Request sent — awaiting response.</p>
          ) : (
            <ul className="wf-hist">
              {history.map((h, i) => (
                <li key={i}>
                  <StatusBadge status={h.status || h.toStatus} />{' '}
                  <span style={{ color: '#64748b', fontSize: 12 }}>{fmtDateTime(h.changedAt || h.at)}</span>
                  {h.reason && <div style={{ marginTop: 4, fontSize: 13 }}><strong>Reason:</strong> {h.reason}</div>}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="wf-formfoot" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingTop: 6 }}>
          {['accepted', 'active', 'completed'].includes(row.status) ? (
            <Button type="button" variant="outline" onClick={onOpenStudent}>Open Student Page</Button>
          ) : (
            <span />
          )}
          <Button type="button" variant="outline" onClick={onClose}>Close</Button>
        </div>
      </div>
    </Modal>
  )
}
