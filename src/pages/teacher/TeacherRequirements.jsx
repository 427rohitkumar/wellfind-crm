import { useState } from 'react'
import { CheckCircle2, Clock, Eye, Inbox, RefreshCw, XCircle } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { Modal, Notice, Pager, StatusBadge } from '@/pages/admin/adminUi'
import { useLoad } from '@/pages/admin/useLoad'
import { Stat } from '@/pages/payouts/payoutShared'
import { fmtDateTime, inr } from '@/services/adminApi'
import { listMyAllocations } from '@/services/teacherPortalService'
import { RespondModal } from './RespondModal'
import { formatDate } from './teacherPortalUtils'

const FILTERS = [
  ['all', 'All'],
  ['assigned', 'Pending Reply'],
  ['accepted', 'Confirmed'],
  ['active', 'Active'],
  ['rejected', 'Rejected'],
]

export default function TeacherRequirements() {
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const [msg, setMsg] = useState({ error: '', success: '' })
  const [detail, setDetail] = useState(null)
  const [respond, setRespond] = useState(null) // { row, status }

  const { data, loading, error, reload } = useLoad(
    () => listMyAllocations({ page, limit: 10, status, sort: '-allocatedAt' }),
    [page, status],
  )
  const all = useLoad(() => listMyAllocations({ limit: 100, sort: '-allocatedAt' }), [])
  const rows = data?.docs || []
  const every = all.data?.docs || []
  const count = (...s) => every.filter((a) => s.includes(a.status)).length

  const openRespond = (row, nextStatus) => {
    setDetail(null)
    setRespond({ row, status: nextStatus })
  }

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Requirements</h1>
          <p className="page__description">
            Review student tuition requirements sent to you. Open any requirement to inspect details and confirm or reject.
          </p>
        </div>
        <div className="page__action">
          <Button variant="outline" onClick={() => { reload(); all.reload() }}>
            <RefreshCw size={16} style={{ marginRight: 8 }} />Refresh
          </Button>
        </div>
      </header>

      <Notice {...msg} onClose={() => setMsg({ error: '', success: '' })} />

      <div className="wf-stat-grid">
        <Stat icon={Inbox} label="Total requests" value={all.loading ? '…' : every.length} note="All allocation requests" tone="info" />
        <Stat icon={Clock} label="Pending reply" value={all.loading ? '…' : count('assigned')} note="Awaiting your confirmation" tone="warning" />
        <Stat icon={CheckCircle2} label="Confirmed / Active" value={all.loading ? '…' : count('accepted', 'active')} note="Accepted by you" tone="success" />
        <Stat icon={XCircle} label="Rejected" value={all.loading ? '…' : count('rejected')} note="Declined with reason" />
      </div>

      <Card>
        <div className="wf-sectionhead" style={{ flexWrap: 'wrap' }}>
          <div className="wf-tabsbar" role="tablist" aria-label="Filter requirements by status">
            {FILTERS.map(([k, l]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={status === k}
                className={status === k ? 'is-on' : ''}
                onClick={() => { setPage(1); setStatus(k) }}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <div className="wf-table-wrap">
          <table className="wf-table wf-table--click">
            <thead>
              <tr>
                <th>Student</th>
                <th>Subject</th>
                <th>Preferred timing</th>
                <th className="num">Your payout</th>
                <th>Status</th>
                <th>Requested on</th>
                <th className="num">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={7} style={{ padding: 0 }}><TableLoader columns={7} /></td></tr>}
              {!loading && error && <tr><td colSpan={7} className="wf-state is-error">{error}</td></tr>}
              {!loading && !error && rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="wf-state">
                    {status === 'all' ? 'No allocation requirements received yet.' : 'No requirements in this filter.'}
                  </td>
                </tr>
              )}
              {!loading && rows.map((a) => (
                <tr
                  key={a.id}
                  tabIndex={0}
                  onClick={() => setDetail(a)}
                  onKeyDown={(e) => e.key === 'Enter' && setDetail(a)}
                >
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <PersonAvatar name={a.student?.name} gender={a.student?.gender} role="student" size={40} />
                      <div>
                        <div className="wf-cell-title">{a.student?.name || `Student #${a.studentId}`}</div>
                        <div className="wf-cell-sub">{a.student?.studentClass}{a.student?.locality ? ` · ${a.student.locality}` : ''}</div>
                      </div>
                    </div>
                  </td>
                  <td>{a.subject}</td>
                  <td>{a.student?.preferredTiming || '—'}</td>
                  <td className="num">{a.teacherPayout != null ? inr(a.teacherPayout) : '—'}</td>
                  <td><StatusBadge status={a.status} /></td>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatDate(a.allocatedAt)}</td>
                  <td>
                    <div className="wf-actions" style={{ justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
                      <Button size="sm" variant="outline" onClick={() => setDetail(a)}>
                        <Eye size={14} style={{ marginRight: 4 }} />Details
                      </Button>
                      {a.status === 'assigned' && (
                        <>
                          <Button size="sm" variant="primary" onClick={() => openRespond(a, 'accepted')}>Confirm</Button>
                          <Button size="sm" variant="danger" onClick={() => openRespond(a, 'rejected')}>Reject</Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager data={data} page={page} onPage={setPage} />
      </Card>

      {detail && (
        <RequirementDetailModal
          row={detail}
          onClose={() => setDetail(null)}
          onConfirm={() => openRespond(detail, 'accepted')}
          onReject={() => openRespond(detail, 'rejected')}
        />
      )}

      {respond && (
        <RespondModal
          {...respond}
          onClose={() => setRespond(null)}
          onDone={(text) => {
            setRespond(null)
            setMsg({ error: '', success: text })
            reload()
            all.reload()
          }}
        />
      )}
    </div>
  )
}

function RequirementDetailModal({ row, onClose, onConfirm, onReject }) {
  const history = Array.isArray(row.statusHistory) ? row.statusHistory : []
  const lastHistory = history.length > 0 ? history[history.length - 1] : null
  const requestedSubjects = Array.isArray(row.student?.subjects) ? row.student.subjects : []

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
      title={`Requirement #${row.id}`}
      description={`${row.student?.name || 'Student'} · ${row.subject}`}
      onClose={onClose}
    >
      <div className="wf-form" style={{ gap: 14 }}>
        <div className="wf-summary" style={{ marginBottom: 2 }}>
          <StatusBadge status={row.status} />
          <span>Requested: {fmtDateTime(row.allocatedAt || row.createdAt)}</span>
          {lastHistory && <span>Last updated: {fmtDateTime(lastHistory.changedAt || lastHistory.at)}</span>}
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
            <div style={rowStyle}><span style={{ color: '#64748b' }}>Allocated subject</span><strong>{row.subject || '—'}</strong></div>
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
            {requestedSubjects.length > 0 && (
              <div style={{ marginTop: 10 }}>
                <div style={{ fontSize: 12, color: '#64748b', marginBottom: 6 }}>Student&apos;s requested subjects</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {requestedSubjects.map((s) => (
                    <span
                      key={s}
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: 999,
                        background: '#e0f2fe',
                        color: '#0369a1',
                      }}
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div style={boxStyle}>
          <div style={headingStyle}>Admin Notes</div>
          <p style={{ fontSize: 13, color: '#334155', margin: 0, lineHeight: 1.5 }}>
            {row.allocationNotes || 'No additional notes provided.'}
          </p>
        </div>

        {history.length > 0 && (
          <div>
            <div style={{ ...headingStyle, marginBottom: 8 }}>Status History</div>
            <ul className="wf-hist">
              {history.map((h, i) => (
                <li key={i}>
                  <StatusBadge status={h.status || h.toStatus} />{' '}
                  <span style={{ color: '#64748b', fontSize: 12 }}>{fmtDateTime(h.changedAt || h.at)}</span>
                  {h.reason && <div style={{ marginTop: 4, fontSize: 13 }}>{h.reason}</div>}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="wf-formfoot" style={{ justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8, paddingTop: 6 }}>
          <Button type="button" variant="outline" onClick={onClose}>Close</Button>
          {row.status === 'assigned' && (
            <>
              <Button type="button" variant="danger" onClick={onReject}>Reject</Button>
              <Button type="button" variant="primary" onClick={onConfirm}>Confirm</Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}
