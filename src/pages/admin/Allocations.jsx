import { TableLoader } from '@/components/ui/Loaders'
import { usePermissions } from '@/hooks/usePermissions'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Clock, Eye, Plus, RefreshCw, ShieldCheck, UserPlus } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { Stat } from '@/pages/payouts/payoutShared'
import {
  ALLOCATION_STATUSES, ALLOCATION_TRANSITIONS, DEFAULT_COMMISSION_PERCENT, calcAllocationTerms, createAllocation,
  docsOf, fmtDateTime, inr, labelize, listAllocations, listStudentRecords, listTeacherProfiles,
  updateAllocation, updateAllocationJoining, updateAllocationStatus,
} from '@/services/adminApi'
import { FormRow, Modal, Notice, Pager, StatusBadge } from './adminUi'
import { inputCls, useLoad } from './useLoad'

const LIVE_STATUSES = ['assigned', 'accepted', 'active']
const CONFIRMED_STATUSES = ['accepted', 'active', 'completed']
const addMonths = (date, months) => {
  const d = new Date(date)
  d.setMonth(d.getMonth() + months)
  return d
}
const adminTransitions = (status) =>
  status === 'assigned'
    ? []
    : (ALLOCATION_TRANSITIONS[status] || []).filter((s) => s !== 'accepted' && s !== 'rejected')

export default function Allocations() {
  const { can } = usePermissions()
  const canEdit = can('allocation', 'write')
  const [searchParams, setSearchParams] = useSearchParams()
  const presetStudent = searchParams.get('student') || ''
  const presetEnquiry = searchParams.get('enquiry') || ''

  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('all')
  const [tab, setTab] = useState('awaiting')
  const [guaranteeFilter, setGuaranteeFilter] = useState('pending')
  const [msg, setMsg] = useState({ error: '', success: '' })
  // {type:'create', studentId?, teacherId?} | {type:'status'|'detail'|'guarantee', row}
  const [modal, setModal] = useState(presetStudent || presetEnquiry ? { type: 'create', studentId: presetStudent, enquiryId: presetEnquiry } : null)

  const { data, loading, error, reload } = useLoad(
    () => listAllocations({ page, limit: 10, status, sort: '-allocatedAt' }),
    [page, status],
  )
  const rows = docsOf(data)

  // Students waiting for a teacher: active student records without a live allocation.
  const queue = useLoad(async () => {
    const [students, live] = await Promise.all([
      listStudentRecords({ status: 'active', limit: 100, sort: '-createdAt' }),
      listAllocations({ limit: 100 }),
    ])
    const allocated = new Set(
      docsOf(live).filter((a) => LIVE_STATUSES.includes(a.status)).map((a) => String(a.studentId)),
    )
    return docsOf(students).filter((s) => !allocated.has(String(s.id)))
  }, [])
  const waiting = queue.data || []

  // Approved teachers with paid registration fee: track their 6-month allocation guarantee.
  const guarantee = useLoad(async () => {
    const [teachersRes, allocRes] = await Promise.all([
      listTeacherProfiles({ limit: 100 }),
      listAllocations({ limit: 100 }),
    ])
    const allAllocs = docsOf(allocRes)
    const now = Date.now()
    return docsOf(teachersRes)
      .filter((t) => t.approvalStatus === 'approved' && t.registrationFee?.status === 'paid')
      .map((t) => {
        const paidAt =
          t.registrationFee?.paymentDate && t.registrationFee.paymentDate !== 'Pending'
            ? t.registrationFee.paymentDate
            : t.createdAt
        const startMs = new Date(paidAt).getTime()
        const deadlineDate = addMonths(paidAt, 6)
        const deadlineMs = deadlineDate.getTime()
        const mine = allAllocs
          .filter((a) => String(a.teacherId) === String(t.id))
          .sort((a, b) => new Date(a.allocatedAt || a.createdAt) - new Date(b.allocatedAt || b.createdAt))
        const firstConfirmed = mine.find((a) => CONFIRMED_STATUSES.includes(a.status)) || null
        const pendingRequest = mine.find((a) => a.status === 'assigned') || null
        const daysLeft = Number.isNaN(deadlineMs) ? 180 : Math.ceil((deadlineMs - now) / 86400000)
        return {
          teacher: t,
          paidAt,
          startMs,
          deadlineAt: deadlineDate.toISOString(),
          deadlineMs,
          daysLeft,
          firstConfirmed,
          pendingRequest,
        }
      })
      .sort((a, b) => {
        if (Boolean(a.firstConfirmed) !== Boolean(b.firstConfirmed)) return a.firstConfirmed ? 1 : -1
        return a.daysLeft - b.daysLeft
      })
  }, [])
  const guaranteeRows = useMemo(() => guarantee.data || [], [guarantee.data])
  const unallocatedGuarantee = useMemo(() => guaranteeRows.filter((g) => !g.firstConfirmed), [guaranteeRows])
  const endingSoonGuarantee = useMemo(() => unallocatedGuarantee.filter((g) => g.daysLeft <= 30), [unallocatedGuarantee])
  const refundDueGuarantee = useMemo(() => unallocatedGuarantee.filter((g) => g.daysLeft <= 0), [unallocatedGuarantee])
  const fulfilledGuarantee = useMemo(() => guaranteeRows.filter((g) => Boolean(g.firstConfirmed)), [guaranteeRows])

  const shownGuarantee = useMemo(() => {
    if (guaranteeFilter === 'pending') return unallocatedGuarantee
    if (guaranteeFilter === 'soon') return endingSoonGuarantee
    if (guaranteeFilter === 'refund') return refundDueGuarantee
    if (guaranteeFilter === 'fulfilled') return fulfilledGuarantee
    return guaranteeRows
  }, [guaranteeFilter, guaranteeRows, unallocatedGuarantee, endingSoonGuarantee, refundDueGuarantee, fulfilledGuarantee])

  const closeModal = () => {
    setModal(null)
    if (searchParams.has('student') || searchParams.has('enquiry')) setSearchParams({}, { replace: true })
  }
  const done = (text) => {
    closeModal()
    setMsg({ error: '', success: text })
    reload()
    queue.reload()
    guarantee.reload()
  }
  const refreshAll = () => { reload(); queue.reload(); guarantee.reload() }

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Teacher Allocation</h1>
          <p className="page__description">Match verified students with approved teachers, decide the fee and Wellfind commission, and track each allocation.</p>
        </div>
        <div className="page__action">
          <Button variant="outline" onClick={refreshAll}><RefreshCw size={16} style={{ marginRight: 8 }} />Refresh</Button>
          {canEdit && <Button onClick={() => setModal({ type: 'create' })}><Plus size={16} style={{ marginRight: 8 }} />New allocation</Button>}
        </div>
      </header>

      <Notice {...msg} onClose={() => setMsg({ error: '', success: '' })} />

      <div className="wf-stat-grid">
        <Stat icon={UserPlus} label="Students awaiting" value={queue.loading ? '…' : waiting.length} note="Need a teacher" tone="info" />
        <Stat icon={Clock} label="In 6-mo guarantee" value={guarantee.loading ? '…' : unallocatedGuarantee.length} note="Approved, no confirmed student" tone="warning" />
        <Stat icon={AlertTriangle} label="Ending soon (≤30d)" value={guarantee.loading ? '…' : endingSoonGuarantee.length} note={`${refundDueGuarantee.length} refund due now`} tone={endingSoonGuarantee.length > 0 ? 'danger' : 'info'} />
        <Stat icon={ShieldCheck} label="Guarantee fulfilled" value={guarantee.loading ? '…' : fulfilledGuarantee.length} note="First student confirmed" tone="success" />
      </div>

      <div className="wf-tabsbar" role="tablist" aria-label="Allocation categories">
        <button type="button" role="tab" aria-selected={tab === 'awaiting'} className={tab === 'awaiting' ? 'is-on' : ''} onClick={() => setTab('awaiting')}>
          Awaiting allocation ({queue.loading ? '…' : waiting.length})
        </button>
        <button type="button" role="tab" aria-selected={tab === 'allocated'} className={tab === 'allocated' ? 'is-on' : ''} onClick={() => setTab('allocated')}>
          Allocated ({data ? data.totalDocs ?? rows.length : '…'})
        </button>
        <button type="button" role="tab" aria-selected={tab === 'guarantee'} className={tab === 'guarantee' ? 'is-on' : ''} onClick={() => setTab('guarantee')}>
          Teacher Guarantee ({guarantee.loading ? '…' : unallocatedGuarantee.length})
        </button>
      </div>

      {tab === 'awaiting' && (
        <Card>
          <div className="wf-sectionhead">
            <div>
              <h3>Awaiting teacher allocation</h3>
              <p>Students sent from Inquiries (after the call and optional test). Click a row to allocate a teacher.</p>
            </div>
          </div>
          <div className="wf-table-wrap">
            <table className="wf-table wf-table--click">
              <thead>
                <tr><th>Student</th><th>Class &amp; locality</th><th>Subjects</th><th>Timing</th><th>Budget</th><th className="num">Action</th></tr>
              </thead>
              <tbody>
                {queue.loading && <tr><td colSpan={6} style={{ padding: 0 }}><TableLoader columns={6} /></td></tr>}
                {!queue.loading && queue.error && <tr><td colSpan={6} className="wf-state is-error">{queue.error}</td></tr>}
                {!queue.loading && !queue.error && waiting.length === 0 && <tr><td colSpan={6} className="wf-state">No students are waiting. Move a verified enquiry to Students from the Inquiries tab.</td></tr>}
                {!queue.loading && waiting.map((s) => (
                  <tr key={s.id} tabIndex={0} onClick={() => canEdit && setModal({ type: 'create', studentId: String(s.id) })} onKeyDown={(e) => e.key === 'Enter' && canEdit && setModal({ type: 'create', studentId: String(s.id) })}>
                    <td className="wf-cell-title">{s.name}</td>
                    <td>{s.studentClass}<div className="wf-cell-sub">{s.locality}</div></td>
                    <td>{[...(s.subjects || []), s.customSubject].filter(Boolean).join(', ') || '—'}</td>
                    <td>{s.preferredTiming || '—'}</td>
                    <td>{s.budgetRange || '—'}</td>
                    <td className="num">
                      {canEdit && <Button size="sm" onClick={(e) => { e.stopPropagation(); setModal({ type: 'create', studentId: String(s.id) }) }}>
                        <UserPlus size={14} style={{ marginRight: 4 }} />Allocate
                      </Button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'allocated' && (
        <Card>
          <div className="wf-sectionhead">
            <div><h3>Allocated students</h3><p>Click a row for the fee, commission and status history.</p></div>
            <select className={inputCls} style={{ width: 200 }} value={status} onChange={(e) => { setPage(1); setStatus(e.target.value) }} aria-label="Status">
              <option value="all">All statuses</option>
              {ALLOCATION_STATUSES.map((s) => <option key={s} value={s}>{labelize(s)}</option>)}
            </select>
          </div>
          <div className="wf-table-wrap">
            <table className="wf-table wf-table--click">
              <thead>
                <tr>
                  <th>Student</th><th>Teacher</th>
                  <th>Subject</th><th>Status</th>
                  <th className="num">Monthly fee</th>
                  <th className="num">Wellfind commission</th>
                  <th className="num">Teacher payout</th>
                  <th>Allocated</th><th className="num">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && <tr><td colSpan={9} style={{ padding: 0 }}><TableLoader columns={9} /></td></tr>}
                {!loading && error && <tr><td colSpan={9} className="wf-state is-error">{error}</td></tr>}
                {!loading && !error && rows.length === 0 && <tr><td colSpan={9} className="wf-state">No allocations yet.</td></tr>}
                {!loading && rows.map((a) => (
                  <tr key={a.id} tabIndex={0} onClick={() => setModal({ type: 'detail', row: a })} onKeyDown={(e) => e.key === 'Enter' && setModal({ type: 'detail', row: a })}>
                    <td className="wf-cell-title">{a.student?.name || `#${a.studentId}`}<div className="wf-cell-sub">{a.student?.studentClass} · {a.student?.locality}</div></td>
                    <td>{a.teacher?.name || `#${a.teacherId}`}</td>
                    <td>{a.subject}</td>
                    <td><StatusBadge status={a.status} /></td>
                    <td className="num">{inr(a.monthlyFee)}</td>
                    <td className="num">
                      {inr(a.commissionAmount)}
                      {a.commissionPercent != null && <div className="wf-cell-sub" style={{ justifyContent: 'flex-end' }}>{a.commissionPercent}%</div>}
                    </td>
                    <td className="num">{inr(a.teacherPayout)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {fmtDateTime(a.allocatedAt)}
                      <div className="wf-cell-sub">
                        {a.effectiveStartDate
                          ? `Joining: ${String(a.effectiveStartDate).slice(0, 10)} · ${a.joiningConfirmedByTeacher ? 'Confirmed' : 'Pending teacher'}`
                          : 'Joining not set'}
                      </div>
                    </td>
                    <td>
                      <div className="wf-actions" onClick={(e) => e.stopPropagation()}>
                        {a.status === 'assigned' ? (
                          <span className="text-xs text-muted-foreground">Awaiting teacher</span>
                        ) : (
                          canEdit && adminTransitions(a.status).length > 0 && (
                            <Button size="sm" onClick={() => setModal({ type: 'status', row: a })}>Update status</Button>
                          )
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
      )}

      {tab === 'guarantee' && (
        <Card>
          <div className="wf-sectionhead" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h3>Teacher 6-Month Allocation Guarantee</h3>
              <p>Approved teachers who paid ₹1,000 registration fee, sorted by closest 6-month refund deadline.</p>
            </div>
            <select
              className={inputCls}
              style={{ width: 220 }}
              value={guaranteeFilter}
              onChange={(e) => setGuaranteeFilter(e.target.value)}
              aria-label="Filter teacher guarantee list"
            >
              <option value="pending">Pending Allocation ({unallocatedGuarantee.length})</option>
              <option value="soon">Ending Soon ≤ 30d ({endingSoonGuarantee.length})</option>
              <option value="refund">Refund Due ({refundDueGuarantee.length})</option>
              <option value="fulfilled">Fulfilled ({fulfilledGuarantee.length})</option>
              <option value="all">All Teachers ({guaranteeRows.length})</option>
            </select>
          </div>
          <div className="wf-table-wrap">
            <table className="wf-table wf-table--click">
              <thead>
                <tr>
                  <th>Teacher</th>
                  <th>Reg. Paid On</th>
                  <th>6-Mo Deadline</th>
                  <th>Countdown</th>
                  <th>Allocation State</th>
                  <th className="num">Actions</th>
                </tr>
              </thead>
              <tbody>
                {guarantee.loading && <tr><td colSpan={6} style={{ padding: 0 }}><TableLoader columns={6} /></td></tr>}
                {!guarantee.loading && guarantee.error && <tr><td colSpan={6} className="wf-state is-error">{guarantee.error}</td></tr>}
                {!guarantee.loading && !guarantee.error && shownGuarantee.length === 0 && (
                  <tr><td colSpan={6} className="wf-state">No teachers in this list.</td></tr>
                )}
                {!guarantee.loading && shownGuarantee.map((g) => {
                  const t = g.teacher
                  const isFulfilled = Boolean(g.firstConfirmed)
                  const badgeVariant = isFulfilled ? 'success' : g.daysLeft <= 30 ? 'danger' : g.daysLeft <= 90 ? 'warning' : 'success'
                  const rowBg = isFulfilled
                    ? '#f0fdf4'
                    : g.daysLeft <= 30
                      ? '#fef2f2'
                      : g.daysLeft <= 90
                        ? '#fff7ed'
                        : '#f0fdf4'
                  const rowAccent = isFulfilled
                    ? '#22c55e'
                    : g.daysLeft <= 30
                      ? '#ef4444'
                      : g.daysLeft <= 90
                        ? '#f97316'
                        : '#22c55e'
                  const countdownLabel = isFulfilled
                    ? 'Fulfilled · Stopped'
                    : g.daysLeft <= 0
                      ? 'Expired · Refund Due'
                      : `${g.daysLeft} day${g.daysLeft === 1 ? '' : 's'} left`
                  return (
                    <tr
                      key={t.id}
                      tabIndex={0}
                      style={{ backgroundColor: rowBg, boxShadow: `inset 4px 0 0 ${rowAccent}` }}
                      onClick={() => setModal({ type: 'guarantee', row: g })}
                      onKeyDown={(e) => e.key === 'Enter' && setModal({ type: 'guarantee', row: g })}
                    >
                      <td>
                        <div className="wf-cell-title">{t.name || t.fullName}</div>
                        <div className="wf-cell-sub">{t.primarySubject || '—'}{t.locality ? ` · ${t.locality}` : ''}</div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(g.paidAt)}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(g.deadlineAt)}</td>
                      <td><Badge size="sm" variant={badgeVariant}>{countdownLabel}</Badge></td>
                      <td>
                        {isFulfilled ? (
                          <Badge size="sm" variant="success">Confirmed ({g.firstConfirmed.student?.name || 'Student'})</Badge>
                        ) : g.pendingRequest ? (
                          <Badge size="sm" variant="warning">Request Sent</Badge>
                        ) : (
                          <Badge size="sm" variant="neutral">No Student Yet</Badge>
                        )}
                      </td>
                      <td className="num">
                        <div className="wf-actions" style={{ justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
                          <Button size="sm" variant="outline" onClick={() => setModal({ type: 'guarantee', row: g })}>
                            <Eye size={14} style={{ marginRight: 4 }} />Details
                          </Button>
                          {canEdit && !isFulfilled && (
                            <Button size="sm" onClick={() => setModal({ type: 'create', teacherId: String(t.id) })}>
                              <UserPlus size={14} style={{ marginRight: 4 }} />Allocate
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {modal?.type === 'create' && <CreateAllocation presetStudentId={modal.studentId} presetEnquiryId={modal.enquiryId} presetTeacherId={modal.teacherId} onClose={closeModal} onSaved={() => done('Teacher allocated. The enquiry is now marked Allocated.')} />}
      {modal?.type === 'status' && <StatusForm row={modal.row} onClose={closeModal} onSaved={() => done('Status updated.')} />}
      {modal?.type === 'detail' && <Detail row={modal.row} onClose={closeModal} onSaved={() => done('Allocation updated.')} />}
      {modal?.type === 'guarantee' && (
        <GuaranteeDetailModal
          row={modal.row}
          canEdit={canEdit}
          onClose={closeModal}
          onAllocate={() => setModal({ type: 'create', teacherId: String(modal.row.teacher.id) })}
        />
      )}
    </div>
  )
}

/** Fee, commission %, rounding strategy and live preview of commission & teacher payout. */
function TermsFields({
  fee,
  pct,
  setFee,
  setPct,
  roundingRule = 'round100',
  setRoundingRule,
  customPayout = '',
  setCustomPayout,
  studentBudget = '',
  required = false,
}) {
  const terms = calcAllocationTerms(fee, pct, roundingRule, customPayout)
  // With a custom payout the commission % is an output: keep the field in step with the real split.
  const customActive = roundingRule === 'custom' && customPayout !== '' && terms
  const effective = customActive ? String(terms.effectivePct) : null
  useEffect(() => {
    if (effective !== null && effective !== String(pct)) setPct(effective)
  }, [effective, pct, setPct])

  const COMMISSION_PRESETS = [5, 10, 15, 20, 25]
  const ROUNDING_OPTIONS = [
    { value: 'round100', label: 'Nearest ₹100 (Recommended, e.g. ₹2,625 → ₹2,600)' },
    { value: 'round50', label: 'Nearest ₹50 (e.g. ₹2,625 → ₹2,650)' },
    { value: 'floor100', label: 'Round down to ₹100 (Floor, e.g. ₹2,675 → ₹2,600)' },
    { value: 'floor50', label: 'Round down to ₹50 (Floor, e.g. ₹2,640 → ₹2,600)' },
    { value: 'none', label: 'Exact (No rounding, e.g. ₹2,625.00)' },
    { value: 'custom', label: 'Custom teacher payout amount…' },
  ]

  return (
    <div className="wf-terms">
      <div className="wf-callout">
        {studentBudget ? <><b>Parent&apos;s stated budget: {studentBudget}</b><span>Enter the final monthly fee agreed with the parent below.</span></> : <span>The parent gave no budget. Enter the agreed monthly fee below.</span>}
      </div>

      <div className="wf-grid-2">
        <FormRow label="Final agreed monthly fee (₹)" hint="Charged to the parent per month">
          <input type="number" min="1" step="any" required={required} className={inputCls} placeholder="e.g. 3500" value={fee} onChange={(e) => setFee(e.target.value)} />
        </FormRow>
        <FormRow label="Wellfind commission (%)" hint={customActive ? 'Calculated from the custom teacher payout' : 'Platform commission share'}>
          <input type="number" min="0" max="100" step="any" required={required} disabled={Boolean(customActive)} className={inputCls} placeholder="e.g. 25" value={pct} onChange={(e) => setPct(e.target.value)} />
        </FormRow>
      </div>
      <div className="wf-presets">
        <span>Quick pick</span>
        {COMMISSION_PRESETS.map((p) => (
          <button key={p} type="button" disabled={Boolean(customActive)} className={Number(pct) === p ? 'is-on' : ''} onClick={() => setPct(String(p))}>{p}%</button>
        ))}
      </div>

      <FormRow label="Teacher payout rounding" hint="The payout is rounded to a clean amount; the balance goes to Wellfind.">
        <select className={inputCls} value={roundingRule} onChange={(e) => setRoundingRule?.(e.target.value)}>
          {ROUNDING_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
        </select>
      </FormRow>

      {roundingRule === 'custom' && (
        <FormRow label="Custom monthly teacher payout (₹)" hint="Wellfind gets fee minus payout">
          <input type="number" min="0" max={fee || 100000} step="any" className={inputCls} placeholder="e.g. 2600" value={customPayout} onChange={(e) => setCustomPayout?.(e.target.value)} />
        </FormRow>
      )}

      {terms ? (
        <div className="wf-breakdown">
          <div className="wf-breakdown__rows">
            <div><span>Parent pays</span><b>{inr(terms.fee)}</b></div>
            <div><span>Commission ({terms.pct}%)</span><span>− {inr(terms.rawCommission)}</span></div>
            <div><span>Teacher share before rounding</span><span>{inr(terms.rawPayout)}</span></div>
            {terms.diffFromRaw !== 0 && (
              <div className="is-adjust">
                <span>Rounding adjustment</span>
                <span>{terms.diffFromRaw < 0 ? `${inr(terms.diffFromRaw)} to teacher, ${inr(Math.abs(terms.diffFromRaw))} to Wellfind` : `+${inr(terms.diffFromRaw)} to teacher, taken from Wellfind`}</span>
              </div>
            )}
          </div>
          <div className="wf-breakdown__cards">
            <div className="is-teacher">
              <small>Teacher receives</small>
              <b>{inr(terms.payout)}</b>
              <span>{Math.round((terms.payout / terms.fee) * 1000) / 10}% of the fee, per month</span>
            </div>
            <div className="is-wellfind">
              <small>Wellfind commission</small>
              <b>{inr(terms.commission)}</b>
              <span>Effective {terms.effectivePct}%</span>
            </div>
          </div>
          <p className="wf-breakdown__check"><CheckCircle2 size={13} /> {inr(terms.payout)} + {inr(terms.commission)} = {inr(terms.fee)}</p>
        </div>
      ) : (
        <div className="wf-callout"><span>Enter the fee and commission to see the live payout split.</span></div>
      )}
    </div>
  )
}

function CreateAllocation({ presetStudentId = '', presetEnquiryId = '', presetTeacherId = '', onClose, onSaved }) {
  const [students, setStudents] = useState([])
  const [teachers, setTeachers] = useState([])
  const [form, setForm] = useState({ studentId: presetStudentId, teacherId: presetTeacherId, subject: '', allocationNotes: '' })
  const [fee, setFee] = useState('')
  const [pct, setPct] = useState(String(DEFAULT_COMMISSION_PERCENT))
  const [roundingRule, setRoundingRule] = useState('round100')
  const [customPayout, setCustomPayout] = useState('')
  const [overrideCommission, setOverrideCommission] = useState(false)
  const [overrideReason, setOverrideReason] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  useEffect(() => {
    let alive = true
    Promise.all([
      listStudentRecords({ status: 'active', limit: 100, sort: 'name' }),
      listTeacherProfiles({ limit: 100 }),
    ])
      .then(([s, t]) => {
        if (!alive) return
        const list = docsOf(s)
        setStudents(list)
        setTeachers(docsOf(t))
        // Opened from "Allocate": prefill only when the student has a single subject so multi-subject students show all choices.
        const preset = list.find((x) => String(x.id) === presetStudentId || (presetEnquiryId && String(x.studentEnquiry) === presetEnquiryId))
        if (preset) {
          const allSubj = [...(preset.subjects || []), ...(preset.customSubject ? [preset.customSubject] : [])]
          const onlyOne = allSubj.length === 1 ? allSubj[0] : ''
          setForm((f) => ({ ...f, studentId: String(preset.id), subject: f.subject || onlyOne }))
        }
      })
      .catch((e) => alive && setError(e.message))
    return () => { alive = false }
  }, [presetStudentId, presetEnquiryId])

  const student = students.find((s) => String(s.id) === form.studentId)
  const subjects = useMemo(
    () => [...(student?.subjects || []), ...(student?.customSubject ? [student.customSubject] : [])],
    [student],
  )
  const subjectKey = form.subject.trim().toLowerCase()
  const isMatch = (t) => {
    if (!subjectKey) return false
    const tp = String(t.primarySubject || '').toLowerCase()
    if (tp.includes('all school subjects') || tp.includes('all subjects')) return true
    if (subjectKey === 'all subjects' || subjectKey === 'all school subjects') {
      return subjects.some((s) => tp.includes(s.trim().toLowerCase()))
    }
    return tp.includes(subjectKey)
  }
  const orderedTeachers = [...teachers].sort((a, b) => Number(isMatch(b)) - Number(isMatch(a)))

  const pickStudent = (e) => {
    const id = e.target.value
    const picked = students.find((s) => String(s.id) === id)
    const allSubj = [...(picked?.subjects || []), ...(picked?.customSubject ? [picked.customSubject] : [])]
    const onlyOne = allSubj.length === 1 ? allSubj[0] : ''
    setForm((f) => ({ ...f, studentId: id, subject: onlyOne, teacherId: '' }))
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    const terms = calcAllocationTerms(fee, pct, roundingRule, customPayout)
    if (!terms) {
      setError('Enter a valid monthly fee and a commission between 0 and 100.')
      return
    }
    if ((terms.effectivePct < 5 || terms.effectivePct > 25) && (!overrideCommission || overrideReason.trim().length < 5)) {
      setError('Commission outside 5%–25% requires Super Admin Override and an audit reason (min 5 chars).')
      return
    }
    setSaving(true)
    try {
      await createAllocation({
        studentId: Number(form.studentId),
        teacherId: Number(form.teacherId),
        subject: form.subject.trim(),
        monthlyFee: Number(fee),
        commissionPercent: Number(pct),
        teacherPayout: terms.payout,
        commissionAmount: terms.commission,
        ...(overrideCommission ? { overrideCommission: true, overrideReason: overrideReason.trim() } : {}),
        ...(form.allocationNotes.trim() ? { allocationNotes: form.allocationNotes.trim() } : {}),
      })
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal wide title="New allocation" description="Pick the student, match a teacher, then decide the fee and commission." onClose={onClose}>
      <form onSubmit={submit} className="wf-form">
        <Notice error={error} />

        <section className="wf-section">
          <h4 className="wf-section__title"><span>1</span>Student &amp; subject</h4>
          <div className="wf-grid-2">
            <FormRow label="Student">
              <select required className={inputCls} value={form.studentId} onChange={pickStudent}>
                <option value="">Select student…</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.studentClass}</option>)}
              </select>
            </FormRow>
            <FormRow label="Subject to teach">
              {subjects.length > 0 ? (
                <select required className={inputCls} value={form.subject} onChange={set('subject')}>
                  <option value="">{subjects.length > 1 ? `Select subject (${subjects.length} requested)…` : 'Select subject…'}</option>
                  {subjects.length > 1 && <option value="All Subjects">All Subjects ({subjects.length})</option>}
                  {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              ) : (
                <input required className={inputCls} maxLength={100} value={form.subject} onChange={set('subject')} placeholder="Select a student first" />
              )}
            </FormRow>
          </div>
          {student && (
            <>
              {subjects.length > 0 && (
                <div className="wf-summary" style={{ marginTop: 8 }}>
                  <span style={{ fontWeight: 600 }}>Required subjects:</span>
                  {subjects.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, subject: 'All Subjects' }))}
                      className={form.subject === 'All Subjects' ? 'is-accent' : ''}
                      style={{ cursor: 'pointer', border: 'none', fontWeight: 600 }}
                      title="Select All Subjects"
                    >
                      All Subjects
                    </button>
                  )}
                  {subjects.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, subject: s }))}
                      className={form.subject === s ? 'is-accent' : ''}
                      style={{ cursor: 'pointer', border: 'none' }}
                      title={`Select ${s}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              <div className="wf-summary">
                <span>{student.studentClass}</span>
                <span>{student.locality}</span>
                <span>{student.preferredTiming}</span>
                {student.budgetRange && <span className="is-accent">Parent budget {student.budgetRange}</span>}
              </div>
            </>
          )}
        </section>

        <section className="wf-section">
          <h4 className="wf-section__title"><span>2</span>Teacher</h4>
          <FormRow label="Assign teacher" hint="Teachers matching the subject are listed first (★). Must be approved & active and cover the class.">
            <select required className={inputCls} value={form.teacherId} onChange={set('teacherId')} disabled={teachers.length === 0}>
              <option value="">{teachers.length === 0 ? 'No approved teachers available' : 'Select teacher…'}</option>
              {orderedTeachers.map((t) => {
                const regNote =
                  t.registrationFee?.status === 'waived' &&
                  t.registrationFee?.recoveryMode === 'deduct_from_first_payout' &&
                  Number(t.registrationFee?.deductedAmount || 0) === 0
                    ? ' [Fee: Deduct on 1st Payout]'
                    : ''
                return (
                  <option key={t.id} value={t.id}>{isMatch(t) ? '★ ' : ''}{t.name || t.fullName} — {t.primarySubject}{regNote}</option>
                )
              })}
            </select>
          </FormRow>
          {teachers.length === 0 && (
            <p className="wf-muted">Approve a teacher application first (Inquiries → Teacher Inquiries), then come back to allocate.</p>
          )}
        </section>

        <section className="wf-section">
          <h4 className="wf-section__title"><span>3</span>Fee &amp; commission</h4>
          <TermsFields
            fee={fee}
            pct={pct}
            setFee={setFee}
            setPct={setPct}
            roundingRule={roundingRule}
            setRoundingRule={setRoundingRule}
            customPayout={customPayout}
            setCustomPayout={setCustomPayout}
            studentBudget={student?.budgetRange}
            required
          />
          <div style={{ marginTop: 10, padding: '10px 12px', border: '1px solid var(--color-border)', borderRadius: 10, background: 'var(--color-surface-2)' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
              <input type="checkbox" checked={overrideCommission} onChange={(e) => setOverrideCommission(e.target.checked)} />
              Super Admin Commission Override (if outside 5%–25%)
            </label>
            {overrideCommission && (
              <input className={inputCls} style={{ marginTop: 8 }} placeholder="Mandatory audit reason (min 5 chars)..." value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} />
            )}
          </div>
        </section>

        <FormRow label="Notes (optional)">
          <textarea className={inputCls} rows={2} maxLength={2000} value={form.allocationNotes} onChange={set('allocationNotes')} />
        </FormRow>
        <div className="wf-formfoot">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Allocate</Button>
        </div>
      </form>
    </Modal>
  )
}

function StatusForm({ row, onClose, onSaved }) {
  const options = adminTransitions(row.status)
  const [status, setStatus] = useState(options[0] || '')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (status === 'rejected' && !reason.trim()) {
      setError('Please provide a reason for rejecting this allocation.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await updateAllocationStatus(row.id, status, reason.trim())
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title="Update allocation status" description={`${row.student?.name} ↔ ${row.teacher?.name} · ${row.subject}`} onClose={onClose}>
      <form onSubmit={submit} className="wf-form">
        <Notice error={error} />
        <p className="text-sm">Current: <StatusBadge status={row.status} /></p>
        <FormRow label="New status">
          <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
            {options.map((s) => <option key={s} value={s}>{labelize(s)}</option>)}
          </select>
        </FormRow>
        <FormRow label={status === 'rejected' ? 'Reason (required)' : 'Reason (optional)'}>
          <textarea
            className={inputCls}
            rows={3}
            maxLength={2000}
            required={status === 'rejected'}
            placeholder={status === 'rejected' ? 'Enter reason for rejection...' : ''}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </FormRow>
        <div className="wf-formfoot">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Update</Button>
        </div>
      </form>
    </Modal>
  )
}

function Detail({ row, onClose, onSaved }) {
  const [notes, setNotes] = useState(row.allocationNotes || '')
  const [fee, setFee] = useState(row.monthlyFee != null ? String(row.monthlyFee) : '')
  const [pct, setPct] = useState(row.commissionPercent != null ? String(row.commissionPercent) : String(DEFAULT_COMMISSION_PERCENT))
  const [roundingRule, setRoundingRule] = useState('round100')
  const [customPayout, setCustomPayout] = useState(row.teacherPayout != null ? String(row.teacherPayout) : '')
  const [joiningDate, setJoiningDate] = useState(row.effectiveStartDate ? String(row.effectiveStartDate).slice(0, 10) : '')
  const [joiningNotes, setJoiningNotes] = useState(row.joiningNotes || '')
  const [joiningSaving, setJoiningSaving] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const history = Array.isArray(row.statusHistory) ? row.statusHistory : []

  const saveJoining = async () => {
    if (!joiningDate) {
      setError('Select a tuition joining date first.')
      return
    }
    setJoiningSaving(true)
    setError('')
    try {
      await updateAllocationJoining(row.id, { joiningDate, joiningNotes })
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setJoiningSaving(false)
    }
  }

  const save = async () => {
    setSaving(true)
    setError('')
    try {
      const body = { allocationNotes: notes }
      if (fee !== '') {
        const terms = calcAllocationTerms(fee, pct, roundingRule, customPayout)
        if (!terms) throw new Error('Enter a valid monthly fee and a commission between 0 and 100.')
        body.monthlyFee = Number(fee)
        body.commissionPercent = Number(pct)
        body.teacherPayout = terms.payout
        body.commissionAmount = terms.commission
      }
      await updateAllocation(row.id, body)
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal wide title={`Allocation #${row.id}`} description={`${row.student?.name} ↔ ${row.teacher?.name} · ${row.subject}`} onClose={onClose}>
      <Notice error={error} />
      <div className="wf-summary" style={{ marginBottom: 14 }}>
        <StatusBadge status={row.status} />
        <span>Requested: {fmtDateTime(row.allocatedAt || row.createdAt)}</span>
        {history.length > 0 && (
          <span>Last updated: {fmtDateTime(history[history.length - 1].changedAt || history[history.length - 1].at)}</span>
        )}
      </div>
      <TermsFields
        fee={fee}
        pct={pct}
        setFee={setFee}
        setPct={setPct}
        roundingRule={roundingRule}
        setRoundingRule={setRoundingRule}
        customPayout={customPayout}
        setCustomPayout={setCustomPayout}
        studentBudget={row.student?.budgetRange}
      />
      <FormRow label="Allocation notes">
        <textarea className={inputCls} rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </FormRow>
      <div className="wf-formfoot"><Button size="sm" loading={saving} onClick={save}>Save changes</Button></div>
      <div style={{ marginTop: 16, padding: '12px 14px', borderRadius: 10, border: '1px solid var(--color-border)', background: 'var(--color-surface-2)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>Tuition Joining Date &amp; Monthly Cycle</h3>
          <span className="wf-chip" style={{ fontSize: 11 }}>
            {row.joiningConfirmedByTeacher ? 'Confirmed by teacher' : row.effectiveStartDate ? 'Pending teacher confirmation' : 'Not set'}
          </span>
        </div>
        <p className="wf-muted" style={{ fontSize: 12, margin: '0 0 10px' }}>
          Billing cycle starts from the actual joining date (e.g. 2 Dec → 2 Jan). Setting or changing this asks the teacher to confirm.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 10 }}>
          <FormRow label="Joining / Class Start Date">
            <input type="date" className={inputCls} value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} />
          </FormRow>
          <FormRow label="Joining Note (optional)">
            <input type="text" className={inputCls} maxLength={500} placeholder="e.g. First class started at 5 PM" value={joiningNotes} onChange={(e) => setJoiningNotes(e.target.value)} />
          </FormRow>
        </div>
        {row.billingCycle && (
          <div className="wf-muted" style={{ fontSize: 12, marginTop: 6 }}>
            Cycle day: <strong>{row.billingCycle.billingDay}th of every month</strong> · Next cycle due: <strong>{row.billingCycle.nextDueDate}</strong>
          </div>
        )}
        <div className="wf-formfoot" style={{ marginTop: 10 }}>
          <Button size="sm" variant="outline" loading={joiningSaving} onClick={saveJoining}>Save joining date</Button>
        </div>
      </div>
      <div>
        <h3 style={{ fontSize: 14, fontWeight: 700, margin: "4px 0 10px" }}>Status history</h3>
        {history.length === 0 ? <p className="wf-muted">No history.</p> : (
          <ul className="wf-hist">
            {history.map((h, i) => (
              <li key={i}>
                <StatusBadge status={h.status || h.toStatus} /> <span className="text-muted-foreground">{fmtDateTime(h.changedAt || h.at)}</span>
                {h.reason && <div className="mt-1">{h.reason}</div>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  )
}

function GuaranteeDetailModal({ row, canEdit, onClose, onAllocate }) {
  const [nowMs] = useState(() => Date.now())
  const { teacher, paidAt, startMs, deadlineAt, deadlineMs, daysLeft, firstConfirmed, pendingRequest } = row
  const confirmedHistory = Array.isArray(firstConfirmed?.statusHistory)
    ? firstConfirmed.statusHistory.find((h) => h.toStatus === 'accepted' || h.toStatus === 'active')
    : null
  const confirmedAt = confirmedHistory?.changedAt || firstConfirmed?.updatedAt || firstConfirmed?.allocatedAt
  const freezeMs = confirmedAt ? new Date(confirmedAt).getTime() : nowMs
  const totalSpan = Math.max(1, deadlineMs - startMs)
  const elapsedPct = Math.min(100, Math.max(0, Math.round(((freezeMs - startMs) / totalSpan) * 100)))
  const daysToConfirm = confirmedAt ? Math.max(0, Math.floor((new Date(confirmedAt).getTime() - startMs) / 86400000)) : null

  return (
    <Modal
      wide
      title={`6-Month Guarantee · ${teacher.name || teacher.fullName}`}
      description={`${teacher.primarySubject || 'Teacher'} · ${teacher.locality || 'Patna'}`}
      onClose={onClose}
    >
      <div className="wf-form" style={{ gap: 14 }}>
        <div className="wf-summary" style={{ marginBottom: 2 }}>
          {firstConfirmed ? (
            <Badge size="sm" variant="success">Guarantee Fulfilled</Badge>
          ) : daysLeft <= 0 ? (
            <Badge size="sm" variant="danger">Expired · 100% Refund Due</Badge>
          ) : (
            <Badge size="sm" variant={daysLeft <= 30 ? 'warning' : 'info'}>{daysLeft} days remaining</Badge>
          )}
          <span>Reg. Paid: {fmtDateTime(paidAt)}</span>
          <span>Deadline: {fmtDateTime(deadlineAt)}</span>
        </div>

        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748b', marginBottom: 6 }}>
            <span>6-Month Timeline Progress</span>
            <strong>{elapsedPct}% elapsed</strong>
          </div>
          <div style={{ height: 8, borderRadius: 999, background: '#e2e8f0', overflow: 'hidden' }}>
            <div
              style={{
                width: `${elapsedPct}%`,
                height: '100%',
                borderRadius: 999,
                background: firstConfirmed ? '#16a34a' : daysLeft <= 0 ? '#dc2626' : daysLeft <= 30 ? '#d97706' : '#2563eb',
              }}
            />
          </div>
        </div>

        {firstConfirmed ? (
          <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: '14px 16px', fontSize: 13, lineHeight: 1.7 }}>
            <div><strong>First Confirmed Student:</strong> {firstConfirmed.student?.name || 'Student'} ({firstConfirmed.student?.studentClass || '—'})</div>
            <div><strong>Subject:</strong> {firstConfirmed.subject}</div>
            <div><strong>Allocated On:</strong> {fmtDateTime(firstConfirmed.allocatedAt)}</div>
            <div><strong>Confirmed On:</strong> {fmtDateTime(confirmedAt)} (Day {daysToConfirm} after registration)</div>
          </div>
        ) : (
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 12, padding: '14px 16px', fontSize: 13 }}>
            {pendingRequest
              ? `An allocation request for ${pendingRequest.student?.name || 'a student'} (${pendingRequest.subject}) is currently awaiting teacher confirmation.`
              : 'No student has been confirmed for this teacher yet. Allocate a matching student before the 6-month deadline to fulfill the guarantee.'}
          </div>
        )}

        <div className="wf-formfoot" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <Button type="button" variant="outline" onClick={onClose}>Close</Button>
          {canEdit && !firstConfirmed && (
            <Button type="button" onClick={onAllocate}>
              <UserPlus size={14} style={{ marginRight: 6 }} />Allocate Student to This Teacher
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}
