import { useState } from 'react'
import { CheckCircle2, Clock, IndianRupee, Percent, RefreshCw, Search, Users, X } from 'lucide-react'
import { Alert, Button, Card } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import { getFinanceSummary, getPaymentStats, inr, labelize } from '@/services/adminApi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { StatusBadge } from '@/pages/admin/adminUi'
import { GatewayAlert, PaymentLedger, Stat } from './payoutShared'

/** Student Payments: what families pay for tuition. Online tuition collection will land in the ledger below. */
export default function StudentPayments() {
  const [tab, setTab] = useState('monthly_fees')
  const [search, setSearch] = useState('')

  const stats = useLoad(getPaymentStats, [])
  const finance = useLoad(getFinanceSummary, [])
  const tuition = stats.data?.byCategory?.find((c) => c.key === 'tuition_fee')
  const f = finance.data?.totals
  const rows = finance.data?.allocations || []
  const refresh = () => { stats.reload(); finance.reload() }

  const filteredRows = rows.filter((r) => {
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
          <p className="page__description">Tuition fees from families: the monthly fee agreed at allocation, and every online payment received.</p>
        </div>
        <div className="page__action">
          <Button variant="outline" onClick={refresh}><RefreshCw size={16} style={{ marginRight: 8 }} />Refresh</Button>
        </div>
      </header>

      <GatewayAlert gw={stats.data?.gateway} />
      <Alert variant="info" title="Online tuition payments are not collected yet" icon={IndianRupee}>
        Families do not pay through Razorpay yet, so the ledger below stays empty. The table of monthly fees shows what each allocated student is expected to pay.
      </Alert>

      <div className="wf-stat-grid">
        <Stat icon={IndianRupee} label="Collected online" value={tuition ? inr(tuition.collected) : '…'} note={tuition ? `${tuition.paidCount} payments` : ''} tone="success" />
        <Stat icon={Clock} label="Pending / failed" value={tuition ? `${tuition.pendingCount} / ${tuition.failedCount}` : '…'} note="Started but not completed / declined" tone="warning" />
        <Stat icon={Users} label="Students with live allocation" value={f ? f.liveAllocations : '…'} note={f?.withoutTerms ? `${f.withoutTerms} without fee terms` : 'All priced'} />
        <Stat icon={Percent} label="Expected monthly fees" value={f ? inr(f.expectedMonthlyFees) : '…'} note={f ? `${inr(f.expectedCommission)} Wellfind commission` : ''} tone="info" />
      </div>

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
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'monthly_fees'}
          className={tab === 'monthly_fees' ? 'is-on' : ''}
          onClick={() => setTab('monthly_fees')}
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
          Monthly fees by student
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'tuition_payments'}
          className={tab === 'tuition_payments' ? 'is-on' : ''}
          onClick={() => setTab('tuition_payments')}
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
          Tuition fee payments
        </button>
      </div>

      {tab === 'monthly_fees' ? (
        <>
          <Card>
            <div
              className="wf-sectionhead"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div>
                <h3>Monthly fees by student</h3>
                <p>From the fee decided when the teacher was allocated</p>
              </div>

              {/* Live Search Bar */}
              <div style={{ position: 'relative', width: 280, maxWidth: '100%' }}>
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
                  placeholder="Search student, teacher, subject..."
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
            </div>

            <div className="wf-table-wrap">
              <table className="wf-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Teacher</th>
                    <th>Subject</th>
                    <th>Allocation</th>
                    <th className="num">Monthly fee</th>
                    <th className="num">Commission</th>
                    <th className="num">Teacher payout</th>
                  </tr>
                </thead>
                <tbody>
                  {finance.loading && <tr><td colSpan={7} style={{ padding: 0 }}><TableLoader columns={7} /></td></tr>}
                  {!finance.loading && finance.error && <tr><td colSpan={7} className="wf-state is-error">{finance.error}</td></tr>}
                  {!finance.loading && !finance.error && filteredRows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="wf-state">
                        {search ? `No student fee records matching "${search}".` : 'No live allocations yet.'}
                      </td>
                    </tr>
                  )}
                  {!finance.loading && filteredRows.map((r) => (
                    <tr key={r.id}>
                      <td><div className="wf-cell-title">{r.studentName}</div><div className="wf-cell-sub">{r.studentClass}</div></td>
                      <td>{r.teacherName}</td>
                      <td>{r.subject}</td>
                      <td><StatusBadge status={r.status} /></td>
                      <td className="num"><b>{r.monthlyFee != null ? inr(r.monthlyFee) : '—'}</b></td>
                      <td className="num">{r.commissionAmount != null ? <>{inr(r.commissionAmount)}<div className="wf-cell-sub" style={{ justifyContent: 'flex-end' }}>{r.commissionPercent}%</div></> : '—'}</td>
                      <td className="num">{r.teacherPayout != null ? inr(r.teacherPayout) : '—'}</td>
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
          emptyText="No tuition payments yet. Online tuition payments will appear here."
          onChanged={refresh}
        />
      )}
    </div>
  )
}
