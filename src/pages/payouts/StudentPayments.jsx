import { useState } from 'react'
import {
  Banknote, CheckCircle2, Clock, Copy, ExternalLink, IndianRupee,
  Link2, Mail, MessageCircle, Percent, QrCode, RefreshCw, Search, Users, X,
} from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import {
  createTuitionPaymentLink, getFinanceSummary, getPaymentStats,
  inr, labelize, recordManualTuitionPayment,
} from '@/services/adminApi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { FormRow, Modal, Notice, StatusBadge } from '@/pages/admin/adminUi'
import { GatewayAlert, PaymentLedger, Stat } from './payoutShared'

const currentMonthIst = () => {
  const ist = new Date(Date.now() + 330 * 60 * 1000)
  return ist.toISOString().slice(0, 7)
}

const CHANNEL_LABEL = {
  razorpay_link: 'Online (Razorpay)',
  cash: 'Cash',
  direct_qr: 'Direct QR',
}

/** Student Payments: collect monthly tuition (Online Link/QR, Cash, Direct QR) and inspect the verified ledger. */
export default function StudentPayments() {
  const [tab, setTab] = useState('monthly_fees')
  const [month, setMonth] = useState(currentMonthIst)
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null) // { type: 'link' | 'cash' | 'direct_qr', row }
  const [banner, setBanner] = useState('')

  const stats = useLoad(getPaymentStats, [])
  const finance = useLoad(() => getFinanceSummary(month), [month])
  const tuition = stats.data?.byCategory?.find((c) => c.key === 'tuition_fee')
  const tuitionCh = stats.data?.tuitionByChannel
  const f = finance.data?.totals
  const rows = finance.data?.allocations || []
  const refresh = () => { stats.reload(); finance.reload() }

  const filteredRows = rows.filter((r) => {
    if (statusFilter === 'paid' && r.paymentStatus !== 'paid') return false
    if (statusFilter === 'pending' && r.paymentStatus === 'paid') return false
    if (statusFilter === 'link_sent' && r.paymentStatus !== 'link_sent') return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      r.studentName?.toLowerCase().includes(q) ||
      r.studentClass?.toLowerCase().includes(q) ||
      r.teacherName?.toLowerCase().includes(q) ||
      r.subject?.toLowerCase().includes(q) ||
      r.status?.toLowerCase().includes(q)
    )
  })

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Student Payments</h1>
          <p className="page__description">Collect monthly tuition via Razorpay Link/QR, Cash, or Direct QR verification.</p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            type="month"
            className={inputCls}
            style={{ width: 160, height: 38 }}
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            aria-label="Billing month"
          />
          <Button variant="outline" onClick={refresh}><RefreshCw size={16} style={{ marginRight: 8 }} />Refresh</Button>
        </div>
      </header>

      <GatewayAlert gw={stats.data?.gateway} />
      {banner && <Notice success={banner} onClose={() => setBanner('')} />}

      {/* Tab-aware KPI cards: update immediately when switching tabs */}
      {tab === 'monthly_fees' ? (
        <div className="wf-stat-grid">
          <Stat
            icon={Percent}
            label="Expected monthly fees"
            value={f ? inr(f.expectedMonthlyFees) : '…'}
            note={f ? `${inr(f.expectedCommission)} Wellfind commission` : ''}
            tone="info"
          />
          <Stat
            icon={CheckCircle2}
            label="Paid this month"
            value={f ? inr(f.paidAmount) : '…'}
            note={f ? `${f.paidCount} student${f.paidCount === 1 ? '' : 's'} paid (${month})` : ''}
            tone="success"
          />
          <Stat
            icon={Clock}
            label="Pending this month"
            value={f ? inr(f.pendingAmount) : '…'}
            note={f ? `${f.pendingCount} pending · ${f.linkSentCount} link sent` : ''}
            tone="warning"
          />
          <Stat
            icon={Users}
            label="Students with live allocation"
            value={f ? f.liveAllocations : '…'}
            note={f?.withoutTerms ? `${f.withoutTerms} without fee terms` : 'All priced'}
          />
        </div>
      ) : (
        <div className="wf-stat-grid">
          <Stat
            icon={IndianRupee}
            label="Total tuition collected"
            value={tuition ? inr(tuition.collected) : '…'}
            note={tuition ? `${tuition.paidCount} verified payments` : ''}
            tone="success"
          />
          <Stat
            icon={Link2}
            label="Online (Razorpay)"
            value={tuitionCh ? inr(tuitionCh.onlineCollected) : '…'}
            note={tuitionCh ? `${tuitionCh.onlineCount} online payments` : ''}
            tone="info"
          />
          <Stat
            icon={Banknote}
            label="Cash & Direct QR"
            value={tuitionCh ? inr((tuitionCh.cashCollected || 0) + (tuitionCh.directQrCollected || 0)) : '…'}
            note={tuitionCh ? `${tuitionCh.cashCount} cash · ${tuitionCh.directQrCount} direct QR` : ''}
          />
          <Stat
            icon={Clock}
            label="Pending / failed links"
            value={tuition ? `${tuition.pendingCount} / ${tuition.failedCount}` : '…'}
            note="Links awaiting payment / declined"
            tone="warning"
          />
        </div>
      )}

      {/* Tabs Categorization: Monthly fees by student | Tuition fee payments */}
      <div
        className="wf-seg"
        role="tablist"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          padding: 4,
          borderRadius: 12,
          background: 'var(--color-surface-2)',
          border: '1px solid var(--color-border)',
          margin: '0 0 20px 0',
        }}
      >
        {[
          ['monthly_fees', 'Monthly fees by student'],
          ['tuition_payments', 'Tuition fee payments'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'is-on' : ''}
            onClick={() => setTab(id)}
            style={{
              padding: '8px 24px',
              borderRadius: 9,
              fontSize: 13.5,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
              border: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              minWidth: 170,
              transition: 'all 0.15s ease',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'monthly_fees' ? (
        <>
          <Card>
            <div
              className="wf-sectionhead"
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}
            >
              <div>
                <h3>Monthly fees by student ({month})</h3>
                <p>Send a Razorpay Link/QR, record Cash (teacher/staff), or verify a Direct QR payment.</p>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <select
                  className={inputCls}
                  style={{ width: 145, height: 36, fontSize: 13 }}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter payment status"
                >
                  <option value="all">All statuses</option>
                  <option value="pending">Pending only</option>
                  <option value="link_sent">Link sent</option>
                  <option value="paid">Paid only</option>
                </select>

                <div style={{ position: 'relative', width: 250, maxWidth: '100%' }}>
                  <Search
                    size={14}
                    style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-muted-foreground)', pointerEvents: 'none' }}
                  />
                  <input
                    type="text"
                    className={inputCls}
                    style={{ paddingLeft: 30, paddingRight: search ? 28 : 10, width: '100%', height: 36, fontSize: 13 }}
                    placeholder="Search student, teacher..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted-foreground)', padding: 2 }}
                      aria-label="Clear search"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="wf-table-wrap">
              <table className="wf-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Teacher</th>
                    <th>Allocation</th>
                    <th className="num">Monthly fee</th>
                    <th className="num">Commission / Payout</th>
                    <th>Payment status</th>
                    <th className="num">Collect / Verify</th>
                  </tr>
                </thead>
                <tbody>
                  {finance.loading && <tr><td colSpan={7} style={{ padding: 0 }}><TableLoader columns={7} /></td></tr>}
                  {!finance.loading && finance.error && <tr><td colSpan={7} className="wf-state is-error">{finance.error}</td></tr>}
                  {!finance.loading && !finance.error && filteredRows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="wf-state">
                        {search ? `No student fee records matching "${search}".` : 'No matching allocations for this filter.'}
                      </td>
                    </tr>
                  )}
                  {!finance.loading && filteredRows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div className="wf-cell-title">{r.studentName}</div>
                        <div className="wf-cell-sub">{r.studentClass} · {r.subject}</div>
                      </td>
                      <td>{r.teacherName}</td>
                      <td><StatusBadge status={r.status} /></td>
                      <td className="num"><b>{r.monthlyFee != null ? inr(r.monthlyFee) : '—'}</b></td>
                      <td className="num">
                        {r.commissionAmount != null ? (
                          <>
                            {inr(r.commissionAmount)} ({r.commissionPercent}%)
                            <div className="wf-cell-sub" style={{ justifyContent: 'flex-end' }}>Payout: {inr(r.teacherPayout)}</div>
                          </>
                        ) : '—'}
                      </td>
                      <td>
                        {r.paymentStatus === 'paid' ? (
                          <div>
                            <Badge variant="success" size="sm">Paid</Badge>
                            <div className="wf-cell-sub" style={{ marginTop: 3 }}>
                              {CHANNEL_LABEL[r.payment?.collectionChannel] || r.payment?.method || 'Verified'}
                              {r.payment?.collectedByName ? ` · ${r.payment.collectedByName}` : ''}
                            </div>
                          </div>
                        ) : r.paymentStatus === 'link_sent' ? (
                          <div>
                            <Badge variant="info" size="sm">Link Sent</Badge>
                            <div className="wf-cell-sub" style={{ marginTop: 3 }}>Awaiting payment</div>
                          </div>
                        ) : (
                          <Badge variant="warning" size="sm">Pending</Badge>
                        )}
                      </td>
                      <td className="num">
                        {r.paymentStatus === 'paid' ? (
                          <span className="wf-muted" style={{ fontSize: 12 }}>
                            <CheckCircle2 size={14} style={{ display: 'inline', marginRight: 4, color: 'var(--color-success)' }} />
                            {r.payment?.referenceNumber ? `Ref: ${r.payment.referenceNumber}` : 'Done'}
                          </span>
                        ) : r.monthlyFee > 0 ? (
                          <div style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' }}>
                            <Button size="sm" variant="outline" onClick={() => setModal({ type: 'link', row: r })}>
                              <Link2 size={13} style={{ marginRight: 4 }} /> Link / QR
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setModal({ type: 'cash', row: r })}>
                              <Banknote size={13} style={{ marginRight: 4 }} /> Cash
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setModal({ type: 'direct_qr', row: r })}>
                              <QrCode size={13} style={{ marginRight: 4 }} /> Verify QR
                            </Button>
                          </div>
                        ) : (
                          <span className="wf-muted" style={{ fontSize: 12 }}>Set fee first</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <p className="wf-muted" style={{ marginTop: 12 }}>
            <CheckCircle2 size={12} style={{ display: 'inline', marginRight: 4 }} />
            Status labels: {labelize('assigned')}, {labelize('accepted')} and {labelize('active')} allocations are counted.
          </p>
        </>
      ) : (
        <PaymentLedger
          category="tuition_fee"
          title="Tuition fee payments"
          emptyText="No tuition payments yet. Online, Cash, and Direct QR payments will appear here."
          onChanged={refresh}
        />
      )}

      {modal?.type === 'link' && (
        <PaymentLinkModal
          row={modal.row}
          month={month}
          onClose={() => setModal(null)}
          onDone={(msg) => { setModal(null); setBanner(msg); refresh() }}
        />
      )}
      {(modal?.type === 'cash' || modal?.type === 'direct_qr') && (
        <ManualPaymentModal
          mode={modal.type}
          row={modal.row}
          month={month}
          onClose={() => setModal(null)}
          onDone={(msg) => { setModal(null); setBanner(msg); refresh() }}
        />
      )}
    </div>
  )
}

function PaymentLinkModal({ row, month, onClose, onDone }) {
  const [amount, setAmount] = useState(String(row.monthlyFee || ''))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [linkData, setLinkData] = useState(null)
  const [copied, setCopied] = useState(false)

  const generate = async (sendEmail = false) => {
    setBusy(true)
    setError('')
    try {
      const res = await createTuitionPaymentLink(row.id, {
        billingMonth: month,
        amount: Number(amount),
        sendEmail,
      })
      setLinkData(res)
      if (sendEmail && res.emailSent) {
        onDone(`Payment link generated and emailed to ${res.parentEmail}.`)
      }
    } catch (err) {
      setError(err.message || 'Could not generate payment link.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Send Tuition Payment Link / QR"
      description={`${row.studentName} · ${row.subject} · ${month}`}
      onClose={onClose}
    >
      <Notice error={error} />
      <FormRow label="Amount (INR)">
        <input type="number" min="1" className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} disabled={Boolean(linkData)} />
      </FormRow>
      <p className="wf-muted" style={{ fontSize: 12, marginTop: 6 }}>
        Parent can pay via Razorpay UPI QR, UPI app, Card, or Netbanking. Status updates to Paid automatically.
      </p>

      {!linkData ? (
        <div className="wf-formfoot" style={{ marginTop: 14 }}>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={busy} onClick={() => generate(false)}>
            <Link2 size={14} style={{ marginRight: 6 }} /> Generate Link
          </Button>
        </div>
      ) : (
        <div style={{ marginTop: 14, display: 'grid', gap: 10 }}>
          <div style={{ padding: 10, borderRadius: 8, background: 'var(--color-surface-2)', border: '1px solid var(--color-border)', fontSize: 12, wordBreak: 'break-all' }}>
            {linkData.paymentUrl}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <Button
              size="sm"
              style={{ background: '#16a34a', borderColor: '#16a34a', color: '#fff' }}
              onClick={() => window.open(linkData.whatsappUrl, '_blank', 'noopener,noreferrer')}
            >
              <MessageCircle size={14} style={{ marginRight: 5 }} /> Share on WhatsApp
            </Button>
            {row.parentEmail && (
              <Button size="sm" variant="outline" loading={busy} onClick={() => generate(true)}>
                <Mail size={14} style={{ marginRight: 5 }} /> Send Email
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard?.writeText(linkData.paymentUrl)
                setCopied(true)
                setTimeout(() => setCopied(false), 1800)
              }}
            >
              <Copy size={14} style={{ marginRight: 5 }} /> {copied ? 'Copied!' : 'Copy Link'}
            </Button>
            <Button size="sm" variant="outline" onClick={() => window.open(linkData.paymentUrl, '_blank', 'noopener,noreferrer')}>
              <ExternalLink size={14} style={{ marginRight: 5 }} /> Open Page
            </Button>
          </div>
          <div className="wf-formfoot" style={{ marginTop: 6 }}>
            <Button size="sm" onClick={() => onDone('Payment link ready to share.')}>Done</Button>
          </div>
        </div>
      )}
    </Modal>
  )
}

function ManualPaymentModal({ mode, row, month, onClose, onDone }) {
  const isCash = mode === 'cash'
  const [collectedByRole, setCollectedByRole] = useState('teacher')
  const [collectedByName, setCollectedByName] = useState(isCash ? (row.teacherName || '') : (row.parentName || row.studentName || ''))
  const [amount, setAmount] = useState(String(row.monthlyFee || ''))
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10))
  const [referenceNumber, setReferenceNumber] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await recordManualTuitionPayment(row.id, {
        collectionChannel: isCash ? 'cash' : 'direct_qr',
        billingMonth: month,
        amount: Number(amount),
        paidAt,
        collectedByRole: isCash ? collectedByRole : 'parent_direct',
        collectedByName: collectedByName.trim(),
        referenceNumber: referenceNumber.trim(),
        notes: notes.trim() || undefined,
      })
      onDone(`${isCash ? 'Cash' : 'Direct QR'} payment of ${inr(Number(amount))} confirmed for ${row.studentName}.`)
    } catch (err) {
      setError(err.message || 'Could not record payment.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={isCash ? 'Record Cash Tuition Payment' : 'Verify Direct QR / UPI Payment'}
      description={`${row.studentName} · ${row.subject} · ${month}`}
      onClose={onClose}
    >
      <Notice error={error} />
      <div style={{ display: 'grid', gap: 12 }}>
        {isCash && (
          <FormRow label="Collected By">
            <select
              className={inputCls}
              value={collectedByRole}
              onChange={(e) => {
                const role = e.target.value
                setCollectedByRole(role)
                if (role === 'teacher') setCollectedByName(row.teacherName || '')
                else setCollectedByName('')
              }}
            >
              <option value="teacher">Teacher ({row.teacherName})</option>
              <option value="admin">Admin / Field Staff</option>
            </select>
          </FormRow>
        )}
        <FormRow label={isCash ? 'Collector Name *' : 'Payer Name'}>
          <input
            type="text"
            className={inputCls}
            placeholder={isCash ? 'Enter teacher or staff name' : 'Parent / Payer name'}
            value={collectedByName}
            onChange={(e) => setCollectedByName(e.target.value)}
          />
        </FormRow>
        {!isCash && (
          <FormRow label="UTR / UPI Transaction Reference *">
            <input
              type="text"
              className={inputCls}
              placeholder="e.g. 432198765432"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
            />
          </FormRow>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <FormRow label="Amount (INR) *">
            <input type="number" min="1" className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </FormRow>
          <FormRow label="Payment Date *">
            <input type="date" className={inputCls} value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
          </FormRow>
        </div>
        <FormRow label="Notes (optional)">
          <input type="text" className={inputCls} placeholder="Receipt or verification note" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </FormRow>
      </div>
      <div className="wf-formfoot" style={{ marginTop: 14 }}>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button variant="success" loading={busy} onClick={submit}>
          <CheckCircle2 size={14} style={{ marginRight: 6 }} /> Confirm &amp; Mark Paid
        </Button>
      </div>
    </Modal>
  )
}
