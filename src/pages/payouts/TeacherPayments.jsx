import { useState, useEffect } from 'react'
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  IndianRupee,
  Landmark,
  QrCode,
  RefreshCw,
  Smartphone,
  Users,
  Wallet,
  Zap,
  Search,
  X,
} from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import {
  getFinanceSummary,
  getPaymentStats,
  getTeacherPayoutSettings,
  inr,
  listTeacherPayouts,
  payTeacherViaRazorpay,
  recordTeacherPayout,
  undoTeacherPayout,
} from '@/services/adminApi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { usePermissions } from '@/hooks/usePermissions'
import { GatewayAlert, PaymentLedger, Stat } from './payoutShared'

const getThisMonth = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

const getLastMonth = () => {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

const monthLabel = (m) => {
  if (!m) return ''
  const [y, mo] = m.split('-').map(Number)
  return new Date(y, mo - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
}

const fmtDate = (v) => (v ? new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')

/** Teacher Payments: registration fees paid through Razorpay, and what each teacher is due every month. */
export default function TeacherPayments() {
  const [tab, setTab] = useState('registration')
  const [payoutSubTab, setPayoutSubTab] = useState('due')
  const [month, setMonth] = useState(getThisMonth())
  const [monthPreset, setMonthPreset] = useState('this_month')
  const [search, setSearch] = useState('')

  const stats = useLoad(getPaymentStats, [])
  const finance = useLoad(getFinanceSummary, [])
  const reg = stats.data?.byCategory?.find((c) => c.key === 'teacher_registration')
  const f = finance.data?.totals
  const teachers = finance.data?.teachers || []
  const refresh = () => { stats.reload(); finance.reload() }

  const filteredDueTeachers = teachers.filter((t) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return t.teacherName?.toLowerCase().includes(q)
  })

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Teacher Payments</h1>
          <p className="page__description">Yearly registration fees received from teachers, and the monthly payouts owed to them.</p>
        </div>
        <div className="page__action">
          <Button variant="outline" onClick={refresh}><RefreshCw size={16} style={{ marginRight: 8 }} />Refresh</Button>
        </div>
      </header>

      <GatewayAlert gw={stats.data?.gateway} />

      <div className="wf-stat-grid">
        <Stat icon={IndianRupee} label="Registration fees collected" value={reg ? inr(reg.collected) : '…'} note={reg ? `${reg.paidCount} payments` : ''} tone="success" />
        <Stat icon={Clock} label="Pending / failed" value={reg ? `${reg.pendingCount} / ${reg.failedCount}` : '…'} note="Started but not completed / declined" tone="warning" />
        <Stat icon={Users} label="Teachers with students" value={teachers.length || (f ? 0 : '…')} note={f ? `${f.liveAllocations} live allocations` : ''} />
        <Stat icon={Wallet} label="Payouts due per month" value={f ? inr(f.expectedTeacherPayouts) : '…'} note={f ? `${inr(f.expectedCommission)} Wellfind commission` : ''} tone="info" />
      </div>

      <div className="wf-seg" role="tablist" style={{ maxWidth: 420, gridTemplateColumns: 'repeat(2, 1fr)' }}>
        <button type="button" role="tab" aria-selected={tab === 'registration'} className={tab === 'registration' ? 'is-on' : ''} onClick={() => setTab('registration')}>Registration fees</button>
        <button type="button" role="tab" aria-selected={tab === 'payouts'} className={tab === 'payouts' ? 'is-on' : ''} onClick={() => setTab('payouts')}>Teacher payouts</button>
      </div>

      {tab === 'registration' ? (
        <PaymentLedger category="teacher_registration" title="Registration fee payments" emptyText="No registration payments yet. They appear here as soon as a teacher pays." onChanged={refresh} />
      ) : (
        <div style={{ marginTop: 20 }}>
          {/* Subcategory Tabs + Filter Toolbar */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 16,
            }}
          >
            {/* Sub-tabs: Due Payouts (Default) | All Payouts */}
            <div
              className="wf-seg"
              role="tablist"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: 4,
                borderRadius: 10,
                background: 'var(--color-surface-2)',
                border: '1px solid var(--color-border)',
                margin: 0,
              }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={payoutSubTab === 'due'}
                className={payoutSubTab === 'due' ? 'is-on' : ''}
                onClick={() => setPayoutSubTab('due')}
                style={{
                  padding: '7px 20px',
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  border: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: 115,
                  transition: 'all 0.15s ease',
                }}
              >
                Due Payouts
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={payoutSubTab === 'all'}
                className={payoutSubTab === 'all' ? 'is-on' : ''}
                onClick={() => setPayoutSubTab('all')}
                style={{
                  padding: '7px 20px',
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  border: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: 115,
                  transition: 'all 0.15s ease',
                }}
              >
                All Payouts
              </button>
            </div>

            {/* Filter Toolbar: Search + Quick Date Filters (This Month, Last Month, Custom) */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
                flex: 1,
                justifyContent: 'flex-end',
              }}
            >
              {/* Search Box */}
              <div style={{ position: 'relative', width: 260 }}>
                <Search
                  size={14}
                  style={{
                    position: 'absolute',
                    left: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--color-muted-foreground)',
                    pointerEvents: 'none',
                  }}
                />
                <input
                  type="text"
                  className={inputCls}
                  style={{
                    paddingLeft: 30,
                    paddingRight: search ? 28 : 10,
                    width: '100%',
                    height: 36,
                    fontSize: 13,
                  }}
                  placeholder={
                    payoutSubTab === 'due' ? 'Search teacher...' : 'Search teacher, student, UTR...'
                  }
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    style={{
                      position: 'absolute',
                      right: 8,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: 'var(--color-muted-foreground)',
                      padding: 2,
                    }}
                    aria-label="Clear search"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              {/* Quick Date Pills */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Button
                  type="button"
                  size="sm"
                  variant={monthPreset === 'this_month' ? 'primary' : 'outline'}
                  onClick={() => {
                    setMonthPreset('this_month')
                    setMonth(getThisMonth())
                  }}
                >
                  This Month
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={monthPreset === 'last_month' ? 'primary' : 'outline'}
                  onClick={() => {
                    setMonthPreset('last_month')
                    setMonth(getLastMonth())
                  }}
                >
                  Last Month
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={monthPreset === 'custom' ? 'primary' : 'outline'}
                  onClick={() => setMonthPreset('custom')}
                >
                  Custom
                </Button>
                {monthPreset === 'custom' && (
                  <input
                    type="month"
                    className={inputCls}
                    style={{ width: 145, height: 36, fontSize: 13 }}
                    value={month}
                    onChange={(e) => {
                      if (e.target.value) setMonth(e.target.value)
                    }}
                    aria-label="Custom month"
                  />
                )}
              </div>
            </div>
          </div>

          {/* SubTab 1: Due Payouts (Default) */}
          {payoutSubTab === 'due' && (
            <Card>
              <div className="wf-sectionhead">
                <div>
                  <h3>Monthly Payouts Due</h3>
                  <p>
                    Sum of each teacher’s share across their live allocations (for {monthLabel(month)})
                  </p>
                </div>
              </div>
              <div className="wf-table-wrap">
                <table className="wf-table">
                  <thead>
                    <tr>
                      <th>Teacher</th>
                      <th className="num">Students</th>
                      <th className="num">Fees from families</th>
                      <th className="num">Wellfind commission</th>
                      <th className="num">Payout due</th>
                      <th className="num">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {finance.loading && (
                      <tr>
                        <td colSpan={6} style={{ padding: 0 }}>
                          <TableLoader columns={6} />
                        </td>
                      </tr>
                    )}
                    {!finance.loading && finance.error && (
                      <tr>
                        <td colSpan={6} className="wf-state is-error">
                          {finance.error}
                        </td>
                      </tr>
                    )}
                    {!finance.loading &&
                      !finance.error &&
                      filteredDueTeachers.length === 0 && (
                        <tr>
                          <td colSpan={6} className="wf-state">
                            {search
                              ? `No teachers match "${search}".`
                              : 'No teacher has live allocations with fee terms yet.'}
                          </td>
                        </tr>
                      )}
                    {!finance.loading &&
                      filteredDueTeachers.map((t) => (
                        <tr key={t.teacherId}>
                          <td className="wf-cell-title">{t.teacherName}</td>
                          <td className="num">{t.students}</td>
                          <td className="num">{inr(t.monthlyFee)}</td>
                          <td className="num">{inr(t.commission)}</td>
                          <td className="num">
                            <b>{inr(t.payout)}</b>
                          </td>
                          <td>
                            <div className="wf-actions" style={{ justifyContent: 'flex-end' }}>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setSearch(t.teacherName)
                                  setPayoutSubTab('all')
                                }}
                              >
                                View / Pay
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              <div className="wf-pad wf-muted">
                <CheckCircle2 size={12} style={{ display: 'inline', marginRight: 4 }} />
                Emails with each teacher’s monthly summary are sent from the Mail tab (Scheduled mails).
              </div>
            </Card>
          )}

          {/* SubTab 2: All Payouts */}
          {payoutSubTab === 'all' && (
            <PayoutLedger
              month={month}
              search={search}
              onChanged={refresh}
            />
          )}
        </div>
      )}
    </div>
  )
}

/** What each teacher is owed for each student in a month, with "Mark paid" for the finance team. */
function PayoutLedger({ month, search = '', onChanged }) {
  const { can } = usePermissions()
  const [state, setState] = useState('all')
  const [msg, setMsg] = useState({ error: '', success: '' })
  const [pay, setPay] = useState(null)
  const { data, loading, error, reload } = useLoad(() => listTeacherPayouts({ month }), [month])

  const rows = (data?.rows || []).filter((r) => {
    if (state !== 'all' && r.status !== state) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      r.teacherName?.toLowerCase().includes(q) ||
      r.teacherMobile?.toLowerCase().includes(q) ||
      r.studentName?.toLowerCase().includes(q) ||
      r.subject?.toLowerCase().includes(q) ||
      r.reference?.toLowerCase().includes(q) ||
      r.utr?.toLowerCase().includes(q)
    )
  })
  const t = data?.totals

  const undo = async (r) => {
    if (!window.confirm(`Remove the "paid" mark for ${r.studentName}?`)) return
    try {
      await undoTeacherPayout(r.payoutId)
      setMsg({ error: '', success: 'Payment mark removed.' })
      reload()
      onChanged?.()
    } catch (e) {
      setMsg({ error: e.message, success: '' })
    }
  }

  return (
    <Card>
      <div className="wf-sectionhead" style={{ flexWrap: 'wrap' }}>
        <div>
          <h3>Monthly payouts ledger</h3>
          <p>
            {t
              ? `${inr(t.received)} paid · ${inr(t.pending)} still to pay in ${monthLabel(month)}`
              : 'Per teacher, per student'}
          </p>
        </div>
        <div className="wf-filterbar">
          <select
            className={inputCls}
            style={{ width: 170 }}
            value={state}
            onChange={(e) => setState(e.target.value)}
            aria-label="Filter status"
          >
            <option value="all">All (Paid &amp; pending)</option>
            <option value="pending">Pending only</option>
            <option value="paid">Paid only</option>
          </select>
        </div>
      </div>
      <div className="wf-testpad" style={{ paddingBottom: 0 }}>
        <Notice {...msg} onClose={() => setMsg({ error: '', success: '' })} />
      </div>
      <div className="wf-table-wrap">
        <table className="wf-table">
          <thead>
            <tr>
              <th>Teacher</th>
              <th>Student</th>
              <th>Payout Destination</th>
              <th>Subject</th>
              <th className="num">Amount</th>
              <th>Status</th>
              <th>Paid on</th>
              <th>Reference</th>
              <th className="num">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={9} style={{ padding: 0 }}><TableLoader columns={9} /></td></tr>}
            {!loading && error && <tr><td colSpan={9} className="wf-state is-error">{error}</td></tr>}
            {!loading && !error && rows.length === 0 && <tr><td colSpan={9} className="wf-state">No teaching recorded for this month.</td></tr>}
            {!loading && rows.map((r) => {
              const methods = r.teacherPayoutSettings?.methods || []
              const pm = methods.find((m) => m.isPrimary) || methods[0]
              return (
                <tr key={`${r.allocationId}-${r.month}`}>
                  <td className="wf-cell-title">
                    <div>{r.teacherName}</div>
                    {r.teacherMobile && <div className="wf-cell-sub">{r.teacherMobile}</div>}
                  </td>
                  <td>{r.studentName}<div className="wf-cell-sub">{r.studentClass}</div></td>
                  <td>
                    {!pm ? (
                      <span className="wf-muted" style={{ fontSize: 12 }}>Not configured</span>
                    ) : pm.type === 'upi' ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Badge size="xs" variant="primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <Smartphone size={10} /> UPI
                        </Badge>
                        <span style={{ fontSize: 11, fontFamily: 'monospace' }} title={pm.upiId}>
                          {pm.upiId || 'QR Available'}
                        </span>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Badge size="xs" variant="outline" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <Landmark size={10} /> Bank
                        </Badge>
                        <span style={{ fontSize: 11 }} title={pm.bankName}>
                          {pm.bankName || 'Bank'} (••••{pm.accountNumber?.slice(-4) || ''})
                        </span>
                      </div>
                    )}
                  </td>
                  <td>{r.subject}</td>
                  <td className="num">
                    <b>{inr(r.status === 'paid' ? r.amount : r.due)}</b>
                    {r.status !== 'paid' && Number(r.pendingTestEarnings || 0) > 0 && (
                      <div style={{ marginTop: 2 }}>
                        <Badge size="xs" variant="info">+ ₹{r.pendingTestEarnings} ({r.pendingTestCount} test{r.pendingTestCount === 1 ? '' : 's'})</Badge>
                      </div>
                    )}
                    {r.status !== 'paid' && Number(r.registrationFeeRecovery?.remainingToDeduct || 0) > 0 && r.registrationFeeRecovery?.recoveryMode === 'deduct_from_first_payout' && (
                      <div style={{ marginTop: 2 }}>
                        <Badge size="xs" variant="warning">Reg Fee Due: {inr(r.registrationFeeRecovery.remainingToDeduct)}</Badge>
                      </div>
                    )}
                  </td>
                  <td>{r.status === 'paid' ? <Badge size="sm" variant="success">Paid</Badge> : <Badge size="sm" variant="warning">Pending</Badge>}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(r.paidAt)}</td>
                  <td>
                    <span style={{ fontSize: 12, fontFamily: 'monospace' }}>{r.reference || r.utr || '—'}</span>
                  </td>
                  <td>
                    <div className="wf-actions" style={{ justifyContent: 'flex-end' }}>
                      {can('payments', 'write') && (r.status === 'pending'
                        ? <Button size="sm" onClick={() => setPay(r)}>Pay Teacher</Button>
                        : <Button size="sm" variant="outline" onClick={() => undo(r)}>Undo</Button>)}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {pay && (
        <MarkPaidModal
          row={pay}
          onClose={() => setPay(null)}
          onDone={(successText) => {
            setPay(null)
            setMsg({ error: '', success: successText || 'Payment recorded successfully.' })
            reload()
            onChanged?.()
          }}
        />
      )}
    </Card>
  )
}

function MarkPaidModal({ row, onClose, onDone }) {
  const regDue = Number(row.registrationFeeRecovery?.remainingToDeduct || 0)
  const hasRegRecovery = regDue > 0 && row.registrationFeeRecovery?.recoveryMode === 'deduct_from_first_payout'
  const [deductRegistrationFee, setDeductRegistrationFee] = useState(hasRegRecovery)
  const [amount, setAmount] = useState(() =>
    hasRegRecovery ? Math.max(0, Number(row.due || 0) - regDue) : (row.due ?? '')
  )
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10))
  const [paymentMethod, setPaymentMethod] = useState('upi')
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [copiedKey, setCopiedKey] = useState('')
  const [showQr, setShowQr] = useState(false)
  const [rzpLoading, setRzpLoading] = useState(false)
  const [rzpMsg, setRzpMsg] = useState({ error: '', info: '' })

  const [payoutSettings, setPayoutSettings] = useState(row.teacherPayoutSettings || null)
  const [loadingSettings, setLoadingSettings] = useState(!row.teacherPayoutSettings)

  // Fetch live settings if not in row
  useEffect(() => {
    let active = true
    if (row.teacherId) {
      getTeacherPayoutSettings(row.teacherId)
        .then((res) => {
          if (active && res && res.methods) {
            setPayoutSettings(res)
          }
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingSettings(false)
        })
    } else {
      setLoadingSettings(false)
    }
    return () => {
      active = false
    }
  }, [row.teacherId])

  const methods = Array.isArray(payoutSettings?.methods) ? payoutSettings.methods : []
  const primaryMethod =
    methods.find((m) => m.isPrimary) ||
    methods[0] ||
    (payoutSettings?.accountNumber || payoutSettings?.upiId ? payoutSettings : null)

  const copy = (text, key) => {
    if (!text) return
    navigator.clipboard.writeText(text)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(''), 2000)
  }

  // UPI deep-link URL for payment app
  const upiIntentUrl =
    primaryMethod?.upiId
      ? `upi://pay?pa=${encodeURIComponent(primaryMethod.upiId)}&pn=${encodeURIComponent(
          row.teacherName || 'Teacher'
        )}&am=${amount}&cu=INR&tn=${encodeURIComponent(`Wellfind Tuition Payout ${row.month}`)}`
      : ''

  // The API sends automatic payouts only for the amount due; other amounts are recorded by hand.
  const isDueAmount = Number(row.due) > 0 && Math.round(Number(amount) * 100) === Math.round(Number(row.due) * 100)

  // Automated Razorpay UPI Payout
  const handleRazorpayPayout = async () => {
    if (!primaryMethod?.upiId) {
      setRzpMsg({
        error: 'Teacher does not have a UPI ID saved. Please check Bank Details below.',
        info: '',
      })
      return
    }
    setRzpLoading(true)
    setRzpMsg({ error: '', info: '' })
    try {
      const res = await payTeacherViaRazorpay({
        allocationId: row.allocationId,
        month: row.month,
        amount: Number(amount),
        upiId: primaryMethod.upiId,
        teacherName: row.teacherName,
      })

      if (res?.success) {
        onDone(res.message || 'Payment disbursed & recorded via Razorpay UPI successfully!')
      } else if (res?.pending) {
        // Money may be on its way: never suggest a manual payment here.
        setRzpMsg({
          error: res.message,
          info: 'Press the Razorpay button again later to check. It is marked paid only after Razorpay confirms.',
        })
      } else if (res?.fallbackToManual) {
        setRzpMsg({
          error: res.message || 'RazorpayX current account not linked for automated API payouts.',
          info:
            'You can pay instantly using the UPI QR / App link above, and save the transaction UTR below for tracking.',
        })
        setPaymentMethod('upi')
      }
    } catch (err) {
      const error = err.message || 'Razorpay payout initiation failed.'
      if (err.status === 400 || err.status === 503) {
        // Rejected before anything was sent.
        setRzpMsg({
          error,
          info:
            'Please scan teacher’s UPI QR / UPI App link above and enter the UTR below to record the payment.',
        })
        setPaymentMethod('upi')
      } else if (err.status >= 400 && err.status < 500) {
        setRzpMsg({ error, info: '' })
      } else {
        setRzpMsg({
          error,
          info: 'The payout could not be confirmed. Press the Razorpay button again to check before paying manually.',
        })
      }
    } finally {
      setRzpLoading(false)
    }
  }

  // Manual or UTR-tracked submission
  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await recordTeacherPayout({
        allocationId: row.allocationId,
        month: row.month,
        amount: Number(amount),
        paidAt,
        reference,
        paymentMethod,
        note,
        payoutDetails: primaryMethod,
        deductRegistrationFee: hasRegRecovery ? deductRegistrationFee : false,
      })
      onDone(`Payout of ₹${amount} recorded successfully under ${paymentMethod.toUpperCase()}.`)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      title="Teacher Payout Disbursal"
      description={`${row.teacherName} · ${row.studentName} (${row.subject}) · Month: ${row.month}`}
      onClose={onClose}
      wide
    >
      <form onSubmit={submit} className="wf-form">
        <Notice error={error} />
        {rzpMsg.error && (
          <div style={{ background: 'var(--color-danger-subtle, #fef2f2)', border: '1px solid var(--color-danger, #ef4444)', padding: '10px 14px', borderRadius: 8, fontSize: 13, color: 'var(--color-danger, #b91c1c)' }}>
            <b>Razorpay Notice: </b>{rzpMsg.error}
            {rzpMsg.info && <div style={{ marginTop: 4, color: 'var(--color-foreground)' }}>{rzpMsg.info}</div>}
          </div>
        )}

        {/* Teacher Payout Destination Card */}
        <div
          style={{
            background: 'var(--color-surface-2)',
            border: '1px solid var(--color-border)',
            borderRadius: 12,
            padding: '14px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 14, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Landmark size={16} color="var(--color-primary)" /> Teacher Payout Destination
            </span>
            {primaryMethod && (
              <Badge variant="primary" size="sm">
                {primaryMethod.type === 'upi' ? 'UPI Method' : 'Bank Account'}
              </Badge>
            )}
          </div>

          {loadingSettings ? (
            <div className="wf-muted" style={{ fontSize: 13 }}>Fetching teacher payout details from database...</div>
          ) : primaryMethod ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
              {/* UPI Option */}
              {(primaryMethod.upiId || primaryMethod.qrCodeUrl || primaryMethod.type === 'upi') && (
                <div
                  style={{
                    background: 'var(--color-surface)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 10,
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Smartphone size={16} color="var(--color-success)" />
                      {primaryMethod.upiId ? (
                        <span>
                          UPI ID: <code style={{ fontWeight: 700, fontSize: 13 }}>{primaryMethod.upiId}</code>
                        </span>
                      ) : (
                        <span className="wf-muted">UPI QR Code uploaded</span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {primaryMethod.upiId && (
                        <Button type="button" size="sm" variant="outline" onClick={() => copy(primaryMethod.upiId, 'upi')}>
                          {copiedKey === 'upi' ? <Check size={12} /> : <Copy size={12} />} {copiedKey === 'upi' ? 'Copied' : 'Copy UPI'}
                        </Button>
                      )}
                      {primaryMethod.qrCodeUrl && (
                        <Button type="button" size="sm" variant="outline" onClick={() => setShowQr(!showQr)}>
                          <QrCode size={13} style={{ marginRight: 4 }} /> {showQr ? 'Hide QR' : 'Scan QR'}
                        </Button>
                      )}
                      {upiIntentUrl && (
                        <a
                          href={upiIntentUrl}
                          className="btn btn--sm btn--outline"
                          style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        >
                          <ExternalLink size={12} /> Pay in UPI App
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Automated Razorpay Payout Button */}
                  {primaryMethod.upiId && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px dashed var(--color-border)' }}>
                      <span className="wf-muted" style={{ fontSize: 12 }}>
                        {isDueAmount
                          ? 'Automated payout via your Razorpay connected account:'
                          : Number(row.due) > 0
                            ? `Automated payout sends only the amount due (₹${row.due}). Record any other amount manually.`
                            : 'No payout amount is set for this allocation. Record the payment manually.'}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        loading={rzpLoading}
                        disabled={!isDueAmount}
                        onClick={handleRazorpayPayout}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <Zap size={13} /> Pay ₹{amount} via Razorpay UPI
                      </Button>
                    </div>
                  )}

                  {/* QR Preview (Cloudinary) */}
                  {showQr && primaryMethod.qrCodeUrl && (
                    <div style={{ textAlign: 'center', padding: '12px 0', borderTop: '1px solid var(--color-border)', background: 'var(--color-surface-2)', borderRadius: 8, marginTop: 4 }}>
                      <p className="wf-muted" style={{ fontSize: 12, margin: '0 0 8px' }}>
                        Scan using Google Pay, PhonePe, Paytm, or BHIM connected to your business account:
                      </p>
                      <img
                        src={primaryMethod.qrCodeUrl}
                        alt="Teacher UPI QR"
                        style={{
                          maxWidth: 220,
                          maxHeight: 220,
                          borderRadius: 8,
                          border: '1px solid var(--color-border)',
                          background: '#fff',
                          padding: 10,
                          boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
                        }}
                      />
                      <div style={{ marginTop: 6, fontSize: 11, color: 'var(--color-success)' }}>
                        ✓ Cloudinary Verified QR Asset
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Bank Details */}
              {primaryMethod.accountNumber && (
                <div
                  style={{
                    background: 'var(--color-surface)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 10,
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <div>
                      <span className="wf-muted">Bank: </span>
                      <b>{primaryMethod.bankName || 'Bank'}</b> · A/C:{' '}
                      <code style={{ fontWeight: 700 }}>{primaryMethod.accountNumber}</code>
                      {primaryMethod.ifscCode && (
                        <> · IFSC: <code>{primaryMethod.ifscCode}</code></>
                      )}
                      {primaryMethod.accountHolderName && (
                        <div className="wf-cell-sub">A/C Holder: {primaryMethod.accountHolderName}</div>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Button type="button" size="sm" variant="outline" onClick={() => copy(primaryMethod.accountNumber, 'acc')}>
                        {copiedKey === 'acc' ? <Check size={12} /> : <Copy size={12} />} {copiedKey === 'acc' ? 'Copied' : 'Copy A/C'}
                      </Button>
                      {primaryMethod.ifscCode && (
                        <Button type="button" size="sm" variant="outline" onClick={() => copy(primaryMethod.ifscCode, 'ifsc')}>
                          {copiedKey === 'ifsc' ? <Check size={12} /> : <Copy size={12} />} {copiedKey === 'ifsc' ? 'Copied' : 'Copy IFSC'}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="wf-muted" style={{ fontSize: 13 }}>
              No custom payout details recorded yet for this teacher. Teacher can provide their Bank A/C &amp; UPI in the Teacher Portal under Payment Details.
            </div>
          )}
        </div>

        {/* Payout Tracking Fields */}
        <div className="wf-grid-2">
          {hasRegRecovery && (
            <div style={{ marginBottom: 12, padding: '10px 12px', borderRadius: 8, background: '#fffbeb', border: '1px solid #fcd34d', fontSize: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontWeight: 700, color: '#92400e' }}>
                Skipped Registration Fee Recovery (1-Year Fee: {inr(regDue)})
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', color: '#78350f' }}>
                <input
                  type="radio"
                  name="deduct-reg-fee"
                  checked={deductRegistrationFee}
                  onChange={() => {
                    setDeductRegistrationFee(true)
                    setAmount(Math.max(0, Number(row.due || 0) - regDue))
                  }}
                />
                <span>
                  Deduct {inr(regDue)} from this payout (Net Pay: <b>{inr(Math.max(0, Number(row.due || 0) - regDue))}</b>)
                </span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', color: '#78350f' }}>
                <input
                  type="radio"
                  name="deduct-reg-fee"
                  checked={!deductRegistrationFee}
                  onChange={() => {
                    setDeductRegistrationFee(false)
                    setAmount(row.due ?? '')
                  }}
                />
                <span>
                  Pay full {inr(row.due)} now (ask separate payment / deduct later)
                </span>
              </label>
            </div>
          )}

          <FormRow label="Payout Amount (₹)">
            <input
              type="number"
              min="0"
              step="any"
              required
              className={inputCls}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </FormRow>
          <FormRow label="Disbursal Date">
            <input
              type="date"
              required
              className={inputCls}
              value={paidAt}
              onChange={(e) => setPaidAt(e.target.value)}
            />
          </FormRow>
        </div>

        <div className="wf-grid-2">
          <FormRow label="Payment Mode">
            <select
              className={inputCls}
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              <option value="upi">UPI (GPay / PhonePe / Paytm / BHIM)</option>
              <option value="razorpay">Razorpay Connected Account</option>
              <option value="bank_transfer">Bank Transfer (IMPS / NEFT)</option>
              <option value="other">Other</option>
            </select>
          </FormRow>
          <FormRow label="Transaction Reference / UTR" hint="UTR or Razorpay transaction ID">
            <input
              className={inputCls}
              maxLength={120}
              placeholder="e.g. 423456789012 or rzp_pout_..."
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </FormRow>
        </div>

        <FormRow label="Internal Note (optional)">
          <input
            className={inputCls}
            maxLength={300}
            placeholder="e.g. Disbursed via UPI to teacher personal VPA"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </FormRow>

        <div className="wf-formfoot" style={{ marginTop: 12 }}>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Confirm &amp; Record Payout
          </Button>
        </div>
      </form>
    </Modal>
  )
}
