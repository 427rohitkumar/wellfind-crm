import { useEffect, useMemo, useState } from 'react'
import { CalendarClock, CheckCircle2, Clock, Hash, IndianRupee, RefreshCw, Search, ShieldCheck, Timer, Wallet } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import { Notice, Pager, StatusBadge } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { Stat } from '@/pages/payouts/payoutShared'
import { fmtDateTime } from '@/services/adminApi'
import { apiRequest } from '@/services/apiClient'
import { getMyApplication, getMyProfile, listMyAllocations } from '@/services/teacherPortalService'
import RegistrationRenewalCard from './RegistrationRenewalCard'
import { formatDate } from './teacherPortalUtils'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const money = (amount, currency = 'INR') =>
  amount == null ? '—' : new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)

const monthLabel = (m) => {
  const [y, mo] = m.split('-').map(Number)
  return new Date(y, mo - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
}

const getPayouts = async () => {
  const res = await apiRequest('/api/teachers/me/payouts')
  return res && typeof res === 'object' && 'data' in res ? res.data : res
}

const CONFIRMED_STATUSES = ['accepted', 'active', 'completed']

function addMonths(date, months) {
  const d = new Date(date)
  d.setMonth(d.getMonth() + months)
  return d
}

function splitCountdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const days = Math.floor(s / 86400)
  const hours = Math.floor((s % 86400) / 3600)
  const minutes = Math.floor((s % 3600) / 60)
  const seconds = s % 60
  return { days, hours, minutes, seconds }
}

/** Fees & History: separate Registration Fee and Tuition Fee tabs with dedicated tables and filters. */
export default function TeacherFees() {
  const profile = useLoad(getMyProfile, [])
  const appState = useLoad(getMyApplication, [])
  const payouts = useLoad(getPayouts, [])
  const allocs = useLoad(() => listMyAllocations({ limit: 100, sort: 'allocatedAt' }), [])
  const [msg, setMsg] = useState({ error: '', success: '' })
  const [tab, setTab] = useState('tuition')

  // Tuition fee filters (search + year + month + status + 10/page pagination)
  const [tuitionSearch, setTuitionSearch] = useState('')
  const [tuitionYear, setTuitionYear] = useState('all')
  const [tuitionMonth, setTuitionMonth] = useState('all')
  const [tuitionState, setTuitionState] = useState('all')
  const [tuitionPage, setTuitionPage] = useState(1)

  // Registration fee filter (year)
  const [regYear, setRegYear] = useState('all')

  const fee = profile.data?.registrationFee
  const rows = useMemo(() => payouts.data?.rows || [], [payouts.data])
  const totals = payouts.data?.totals
  const testEarnings = payouts.data?.testEarnings || {
    pendingAmount: 0,
    paidAmount: 0,
    onlinePendingAmount: 0,
    physicalPendingAmount: 0,
    pendingCount: 0,
    paidCount: 0,
    items: [],
  }

  const tuitionYears = useMemo(
    () => [...new Set([String(new Date().getFullYear()), ...rows.map((r) => r.month.slice(0, 4))])].sort().reverse(),
    [rows],
  )

  const shownTuition = useMemo(
    () => {
      const q = tuitionSearch.trim().toLowerCase()
      return rows.filter((r) => {
        const [ry, rm] = r.month.split('-')
        if (tuitionYear !== 'all' && ry !== tuitionYear) return false
        if (tuitionMonth !== 'all' && Number(rm) - 1 !== Number(tuitionMonth)) return false
        if (tuitionState !== 'all' && r.status !== tuitionState) return false
        if (q) {
          const hay = `${r.studentName || ''} ${r.studentClass || ''} ${r.subject || ''} ${r.reference || ''} ${monthLabel(r.month)}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
    },
    [rows, tuitionSearch, tuitionYear, tuitionMonth, tuitionState],
  )

  const PAGE_SIZE = 10
  const tuitionTotalPages = Math.max(1, Math.ceil(shownTuition.length / PAGE_SIZE))
  const safeTuitionPage = Math.min(tuitionPage, tuitionTotalPages)
  const pagedTuition = shownTuition.slice((safeTuitionPage - 1) * PAGE_SIZE, safeTuitionPage * PAGE_SIZE)
  const tuitionPagerData = {
    page: safeTuitionPage,
    totalPages: tuitionTotalPages,
    totalDocs: shownTuition.length,
    hasPrevPage: safeTuitionPage > 1,
    hasNextPage: safeTuitionPage < tuitionTotalPages,
  }

  const regRows = useMemo(() => {
    const appPayments = Array.isArray(appState.data?.payments) ? appState.data.payments : []
    if (appPayments.length > 0) {
      return appPayments.map((p, idx) => {
        const dt = p.paidAt || p.createdAt || ''
        const yr = p.year || (dt ? String(new Date(dt).getFullYear()) : fee?.year || '—')
        return {
          id: p.id || `reg-${idx}`,
          year: String(yr),
          amount: p.amount ?? fee?.amount,
          currency: p.currency || fee?.currency || 'INR',
          status: p.status || fee?.status || 'paid',
          paidOn: dt,
          method: p.method || p.channel || '—',
          reference: p.reference || p.transactionId || p.razorpayPaymentId || '—',
        }
      })
    }
    if (!fee) return []
    return [{
      id: 'reg-current',
      year: String(fee.year || (fee.paymentDate && fee.paymentDate !== 'Pending' ? new Date(fee.paymentDate).getFullYear() : new Date().getFullYear())),
      amount: fee.amount,
      currency: fee.currency || 'INR',
      status: fee.status,
      paidOn: fee.paymentDate && fee.paymentDate !== 'Pending' ? fee.paymentDate : null,
      method: 'Razorpay',
      reference: fee.transactionRef && fee.transactionRef !== 'None' ? fee.transactionRef : '—',
    }]
  }, [appState.data, fee])

  const regYears = useMemo(() => [...new Set(regRows.map((r) => r.year).filter(Boolean))].sort().reverse(), [regRows])
  const shownReg = useMemo(
    () => regRows.filter((r) => regYear === 'all' || r.year === regYear),
    [regRows, regYear],
  )

  const refreshAll = () => { profile.reload(); appState.reload(); payouts.reload(); allocs.reload() }

  // First paid registration payment starts the 6-month 100% refund guarantee for new teachers.
  const firstPaidReg = useMemo(() => {
    const paid = regRows.filter((r) => r.status === 'paid' && r.paidOn)
    return paid.length > 0 ? paid[paid.length - 1] : null
  }, [regRows])

  const firstConfirmed = useMemo(() => {
    const list = (allocs.data?.docs || [])
      .filter((a) => CONFIRMED_STATUSES.includes(a.status))
      .sort((a, b) => new Date(a.allocatedAt || a.createdAt) - new Date(b.allocatedAt || b.createdAt))
    return list[0] || null
  }, [allocs.data])

  const feeCard = (
    <Card>
      <div className="wf-cardhead"><h3><IndianRupee size={18} />Registration fee</h3>{fee && <StatusBadge status={fee.status} />}</div>
      {!fee ? (
        <div className="wf-testpad"><p className="wf-muted" style={{ margin: 0 }}>{profile.loading ? 'Loading…' : 'No registration fee record found.'}</p></div>
      ) : (
        <dl className="wf-info">
          <div><dt>Amount</dt><dd>{money(fee.amount, fee.currency)}</dd></div>
          <div><dt>Validity</dt><dd><CalendarClock size={14} />Academic year {fee.year || '—'}</dd></div>
          <div><dt>Paid on</dt><dd>{fee.paymentDate && fee.paymentDate !== 'Pending' ? formatDate(fee.paymentDate) : fee.paymentDate || '—'}</dd></div>
          <div><dt>Reference</dt><dd><Hash size={14} />{fee.transactionRef && fee.transactionRef !== 'None' ? fee.transactionRef : '—'}</dd></div>
        </dl>
      )}
      {fee?.status === 'pending' && (
        <div className="wf-testpad" style={{ paddingTop: 0 }}>
          <div className="wf-lock">Your registration fee is pending. Pay it from Application Status.</div>
        </div>
      )}
    </Card>
  )

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Fees &amp; History</h1>
          <p className="page__description">Track your student tuition payouts and yearly registration fee separately.</p>
        </div>
        <div className="page__action">
          <Button variant="outline" onClick={refreshAll}><RefreshCw size={16} style={{ marginRight: 8 }} />Refresh</Button>
        </div>
      </header>

      <Notice error={profile.error || payouts.error || msg.error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />

      <div className="wf-tabsbar" role="tablist" aria-label="Fee categories" style={{ marginBottom: 16 }}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'tuition'}
          className={tab === 'tuition' ? 'is-on' : ''}
          onClick={() => setTab('tuition')}
        >
          Tuition Fees
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'tests'}
          className={tab === 'tests' ? 'is-on' : ''}
          onClick={() => setTab('tests')}
        >
          Test Earnings ({testEarnings.pendingCount})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'registration'}
          className={tab === 'registration' ? 'is-on' : ''}
          onClick={() => setTab('registration')}
        >
          Registration Fee
        </button>
      </div>

      {tab === 'tuition' && (
        <>
          <div style={{ marginBottom: 14, padding: '12px 16px', borderRadius: 10, background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e3a8a', fontSize: 13 }}>
            <b>Fixed Cycle-Wise Payout Policy:</b> Payouts are calculated per student from their joining date to the same date next month (e.g., 10th → 10th or 15th → 15th, not 30th-to-30th). Each student&apos;s payout is released only after that student&apos;s 1-month cycle completes — no advance payouts.
          </div>

          <div className="wf-stat-grid">
            <Stat icon={CheckCircle2} label="Total received" value={totals ? money(totals.received) : '…'} note={totals ? `${totals.paidCount} payment${totals.paidCount === 1 ? '' : 's'}` : ''} tone="success" />
            <Stat icon={Clock} label="Yet to receive" value={totals ? money(totals.pending) : '…'} note={totals ? `${totals.pendingCount} month${totals.pendingCount === 1 ? '' : 's'} pending` : ''} tone="warning" />
            <Stat
              icon={IndianRupee}
              label="Test earnings (pending)"
              value={payouts.loading ? '…' : `₹${testEarnings.pendingAmount}`}
              note={testEarnings.pendingCount > 0 ? `Offline ₹${testEarnings.physicalPendingAmount} · Online ₹${testEarnings.onlinePendingAmount} (paid with tuition)` : 'Resets to ₹0 when paid out'}
              tone="info"
            />
            <Stat icon={Wallet} label="Students paid for" value={payouts.loading ? '…' : new Set(rows.map((r) => r.studentName)).size} note="Across all months" tone="info" />
          </div>

          <Card>
            <div className="wf-sectionhead" style={{ flexWrap: 'wrap' }}>
              <div><h3>Tuition fee history</h3><p>What you were paid for each student, month by month</p></div>
              <div className="wf-filterbar" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <Search size={14} style={{ position: 'absolute', left: 10, color: '#64748b', pointerEvents: 'none' }} />
                  <input
                    type="search"
                    className={inputCls}
                    style={{ width: 210, paddingLeft: 30 }}
                    placeholder="Search student, subject…"
                    value={tuitionSearch}
                    onChange={(e) => { setTuitionSearch(e.target.value); setTuitionPage(1) }}
                    aria-label="Search tuition fee history"
                  />
                </div>
                <select className={inputCls} style={{ width: 130 }} value={tuitionYear} onChange={(e) => { setTuitionYear(e.target.value); setTuitionPage(1) }} aria-label="Filter tuition fees by year">
                  <option value="all">All years</option>
                  {tuitionYears.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
                <select className={inputCls} style={{ width: 145 }} value={tuitionMonth} onChange={(e) => { setTuitionMonth(e.target.value); setTuitionPage(1) }} aria-label="Filter tuition fees by month">
                  <option value="all">All months</option>
                  {MONTHS.map((m, idx) => <option key={m} value={String(idx)}>{m}</option>)}
                </select>
                <select className={inputCls} style={{ width: 150 }} value={tuitionState} onChange={(e) => { setTuitionState(e.target.value); setTuitionPage(1) }} aria-label="Filter tuition fees by status">
                  <option value="all">Paid &amp; pending</option>
                  <option value="paid">Paid</option>
                  <option value="pending">Pending</option>
                </select>
              </div>
            </div>
            <div className="wf-table-wrap">
              <table className="wf-table">
                <thead><tr><th>Month</th><th>Student</th><th>Subject</th><th>Student Cycle</th><th>Payout Release</th><th className="num">Amount</th><th>Status</th><th>Paid on</th><th>Reference</th></tr></thead>
                <tbody>
                  {payouts.loading && <tr><td colSpan={9} style={{ padding: 0 }}><TableLoader columns={9} /></td></tr>}
                  {!payouts.loading && !payouts.error && shownTuition.length === 0 && (
                    <tr><td colSpan={9} className="wf-state">{rows.length === 0 ? 'No tuition payments yet. A row appears for every month you teach a student.' : 'Nothing matches these filters.'}</td></tr>
                  )}
                  {!payouts.loading && pagedTuition.map((r) => (
                    <tr key={`${r.allocationId}-${r.month}`}>
                      <td className="wf-cell-title">{monthLabel(r.month)}</td>
                      <td>{r.studentName}<div className="wf-cell-sub">{r.studentClass}</div></td>
                      <td>{r.subject}</td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>
                        {r.cycleStart && r.cycleEnd ? `${formatDate(r.cycleStart)} – ${formatDate(r.cycleEnd)}` : '—'}
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>
                        {r.payoutReleaseDate ? (
                          <div>
                            <b>{formatDate(r.payoutReleaseDate)}</b>
                            <div className="wf-cell-sub">{r.cycleCompleted ? 'Cycle complete' : 'On completion'}</div>
                          </div>
                        ) : '—'}
                      </td>
                      <td className="num"><b>{money(r.status === 'paid' ? r.amount : r.due)}</b></td>
                      <td>{r.status === 'paid' ? <Badge size="sm" variant="success">Paid</Badge> : <Badge size="sm" variant="warning">Pending</Badge>}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{r.paidAt ? formatDate(r.paidAt) : '—'}</td>
                      <td>{r.reference || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager data={tuitionPagerData} page={safeTuitionPage} onPage={setTuitionPage} />
          </Card>
        </>
      )}

      {tab === 'registration' && (
        <>
          {appState.data ? (
            <div className="wf-portal-grid" style={{ marginBottom: 18 }}>
              <div className="wf-portal-main">
                <RegistrationRenewalCard app={appState.data} onDone={refreshAll} onSuccess={(text) => setMsg({ error: '', success: text })} onError={(text) => setMsg({ error: text, success: '' })} />
              </div>
              <div className="wf-portal-side">{feeCard}</div>
            </div>
          ) : (
            <div style={{ marginBottom: 18 }}>{feeCard}</div>
          )}

          {firstPaidReg && (
            <div style={{ marginBottom: 18 }}>
              <RefundGuaranteeCard firstReg={firstPaidReg} firstConfirmed={firstConfirmed} />
            </div>
          )}

          <Card>
            <div className="wf-sectionhead" style={{ flexWrap: 'wrap' }}>
              <div><h3>Registration fee history</h3><p>Yearly registration and renewal payments</p></div>
              <div className="wf-filterbar">
                <select className={inputCls} style={{ width: 150 }} value={regYear} onChange={(e) => setRegYear(e.target.value)} aria-label="Filter registration fee by year">
                  <option value="all">All years</option>
                  {regYears.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            </div>
            <div className="wf-table-wrap">
              <table className="wf-table">
                <thead><tr><th>Academic Year</th><th className="num">Amount</th><th>Status</th><th>Paid on</th><th>Method</th><th>Reference</th></tr></thead>
                <tbody>
                  {profile.loading && <tr><td colSpan={6} style={{ padding: 0 }}><TableLoader columns={6} /></td></tr>}
                  {!profile.loading && shownReg.length === 0 && (
                    <tr><td colSpan={6} className="wf-state">No registration fee records found for this filter.</td></tr>
                  )}
                  {!profile.loading && shownReg.map((r) => (
                    <tr key={r.id}>
                      <td className="wf-cell-title">{r.year}</td>
                      <td className="num"><b>{money(r.amount, r.currency)}</b></td>
                      <td><StatusBadge status={r.status} /></td>
                      <td style={{ whiteSpace: 'nowrap' }}>{r.paidOn ? formatDate(r.paidOn) : '—'}</td>
                      <td>{r.method}</td>
                      <td>{r.reference}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {tab === 'tests' && (
        <>
          <div className="wf-stat-grid">
            <Stat
              icon={Clock}
              label="Pending test earnings"
              value={payouts.loading ? '…' : `₹${testEarnings.pendingAmount}`}
              note={testEarnings.pendingCount > 0 ? `Offline ₹${testEarnings.physicalPendingAmount} · Online ₹${testEarnings.onlinePendingAmount}` : 'No pending test earnings (₹0)'}
              tone="warning"
            />
            <Stat
              icon={CheckCircle2}
              label="Total test payouts received"
              value={payouts.loading ? '…' : `₹${testEarnings.paidAmount}`}
              note={`${testEarnings.paidCount} test${testEarnings.paidCount === 1 ? '' : 's'} settled`}
              tone="success"
            />
          </div>

          <Card>
            <div className="wf-sectionhead">
              <div>
                <h3>Assessment test earnings</h3>
                <p>Credited only after you complete the test and submit the report (80% Offline · 20% Online). Resets to ₹0 when paid out with your monthly tuition fee.</p>
              </div>
            </div>
            <div className="wf-table-wrap">
              <table className="wf-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Mode</th>
                    <th className="num">Test Fee</th>
                    <th className="num">Your Share</th>
                    <th className="num">Earning</th>
                    <th>Status</th>
                    <th>Completed</th>
                    <th>Paid On / Ref</th>
                  </tr>
                </thead>
                <tbody>
                  {payouts.loading && <tr><td colSpan={8} style={{ padding: 0 }}><TableLoader columns={8} /></td></tr>}
                  {!payouts.loading && testEarnings.items.length === 0 && (
                    <tr><td colSpan={8} className="wf-state">No completed assessment tests yet. Complete a test to earn your share.</td></tr>
                  )}
                  {!payouts.loading && testEarnings.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="wf-cell-title">{item.studentName || `Test #${item.id}`}</div>
                        <div className="wf-cell-sub">{item.studentClass || ''}</div>
                      </td>
                      <td>
                        <Badge size="sm" variant={item.mode === 'physical' ? 'neutral' : 'info'}>
                          {item.mode === 'physical' ? 'Offline' : 'Online'}
                        </Badge>
                      </td>
                      <td className="num">₹{item.fee}</td>
                      <td className="num">{item.sharePercent}%</td>
                      <td className="num"><b>₹{item.earning}</b></td>
                      <td>
                        <Badge size="sm" variant={item.payoutStatus === 'paid' ? 'success' : 'warning'}>
                          {item.payoutStatus === 'paid' ? 'Paid' : 'Pending Payout'}
                        </Badge>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{item.completedAt ? formatDate(item.completedAt) : '—'}</td>
                      <td>
                        {item.payoutStatus === 'paid'
                          ? `${item.paidAt ? formatDate(item.paidAt) : 'Paid'}${item.reference ? ` · ${item.reference}` : ''}`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}

function RefundGuaranteeCard({ firstReg, firstConfirmed }) {
  const [now, setNow] = useState(() => Date.now())
  const startMs = new Date(firstReg.paidOn).getTime()
  const deadlineMs = addMonths(firstReg.paidOn, 6).getTime()

  useEffect(() => {
    if (firstConfirmed || Number.isNaN(deadlineMs)) return undefined
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [firstConfirmed, deadlineMs])

  if (Number.isNaN(startMs) || Number.isNaN(deadlineMs)) return null

  const totalSpan = Math.max(1, deadlineMs - startMs)
  const confirmedHistory = Array.isArray(firstConfirmed?.statusHistory)
    ? firstConfirmed.statusHistory.find((h) => h.toStatus === 'accepted' || h.toStatus === 'active')
    : null
  const confirmedAt = confirmedHistory?.changedAt || firstConfirmed?.updatedAt || firstConfirmed?.allocatedAt
  const allocatedMs = firstConfirmed ? new Date(firstConfirmed.allocatedAt || firstConfirmed.createdAt).getTime() : null
  const confirmedMs = confirmedAt ? new Date(confirmedAt).getTime() : null

  const daysToReceive = allocatedMs != null ? Math.max(0, Math.floor((allocatedMs - startMs) / 86400000)) : null
  const daysToConfirm = confirmedMs != null ? Math.max(0, Math.floor((confirmedMs - startMs) / 86400000)) : null

  const freezeMs = confirmedMs || now
  const remainingMs = Math.max(0, deadlineMs - freezeMs)
  const elapsedPct = Math.min(100, Math.max(0, Math.round(((freezeMs - startMs) / totalSpan) * 100)))
  const cd = splitCountdown(remainingMs)
  const expiredUnallocated = !firstConfirmed && now >= deadlineMs

  const unitBox = {
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: 10,
    padding: '10px 14px',
    minWidth: 74,
    textAlign: 'center',
  }

  return (
    <Card>
      <div className="wf-cardhead">
        <h3><ShieldCheck size={18} />6-Month Allocation Guarantee &amp; 100% Refund</h3>
        {firstConfirmed ? (
          <Badge size="sm" variant="success">Countdown Stopped · Student Confirmed</Badge>
        ) : expiredUnallocated ? (
          <Badge size="sm" variant="success">Eligible for 100% Refund</Badge>
        ) : (
          <Badge size="sm" variant="info">Guarantee Active</Badge>
        )}
      </div>

      <div className="wf-testpad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <p style={{ margin: 0, fontSize: 13, color: '#475569', lineHeight: 1.5 }}>
          {firstConfirmed
            ? 'Your first student allocation was confirmed within the 6-month guarantee window, so the refund countdown has stopped.'
            : expiredUnallocated
              ? '6 months have elapsed since your first ₹1,000 registration payment without a confirmed student. You are eligible for a 100% refund.'
              : 'New teacher guarantee: if no student is allocated and confirmed within 6 months of your first ₹1,000 registration payment, you get a 100% refund.'}
        </p>

        {!firstConfirmed && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <Timer size={18} style={{ color: expiredUnallocated ? '#16a34a' : '#2563eb' }} />
              {[
                [cd.days, 'Days'],
                [String(cd.hours).padStart(2, '0'), 'Hours'],
                [String(cd.minutes).padStart(2, '0'), 'Minutes'],
                [String(cd.seconds).padStart(2, '0'), 'Seconds'],
              ].map(([val, lbl]) => (
                <div key={lbl} style={unitBox}>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{val}</div>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>{lbl}</div>
                </div>
              ))}
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748b', marginBottom: 6 }}>
                <span>Started: {formatDate(firstReg.paidOn)}</span>
                <span>{elapsedPct}% elapsed</span>
                <span>6-Month Deadline: {formatDate(deadlineMs)}</span>
              </div>
              <div style={{ height: 8, borderRadius: 999, background: '#e2e8f0', overflow: 'hidden' }}>
                <div style={{ width: `${elapsedPct}%`, height: '100%', background: expiredUnallocated ? '#16a34a' : '#2563eb', borderRadius: 999 }} />
              </div>
            </div>
          </>
        )}

        {firstConfirmed && (
          <div
            style={{
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              borderRadius: 12,
              padding: '14px 16px',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 12,
              fontSize: 13,
            }}
          >
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#166534', textTransform: 'uppercase' }}>First Student Allocated</div>
              <strong style={{ color: '#0f172a' }}>{firstConfirmed.student?.name || 'Student'}</strong>
              <div style={{ fontSize: 12, color: '#475569' }}>{firstConfirmed.student?.studentClass} · {firstConfirmed.subject}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#166534', textTransform: 'uppercase' }}>Allocated On</div>
              <strong style={{ color: '#0f172a' }}>{fmtDateTime(firstConfirmed.allocatedAt)}</strong>
              <div style={{ fontSize: 12, color: '#475569' }}>Day {daysToReceive} after registration</div>
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#166534', textTransform: 'uppercase' }}>Confirmed On</div>
              <strong style={{ color: '#0f172a' }}>{fmtDateTime(confirmedAt)}</strong>
              <div style={{ fontSize: 12, color: '#475569' }}>Confirmed on Day {daysToConfirm}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#166534', textTransform: 'uppercase' }}>Teaching Fee Agreed</div>
              <strong style={{ color: '#047857' }}>
                {firstConfirmed.teacherPayout != null ? `${money(firstConfirmed.teacherPayout)} / mo` : '—'}
              </strong>
              <div style={{ fontSize: 12, color: '#475569' }}>Countdown stopped at {cd.days}d left</div>
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
