import { Badge, Button, Card, Chart } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { useLoad } from '@/pages/admin/useLoad'
import { Notice } from '@/pages/admin/adminUi'
import { fmtDateIst, fmtInr, getFinanceOverview } from '@/services/financeService'
import { ArrowDownRight, ArrowUpRight, Banknote, Clock, Download, ShieldAlert, Wallet } from 'lucide-react'
import { downloadCSV } from '@/utils/exportData'

function KpiCard({ item }) {
  const delta = item?.changePercent
  const hasDelta = delta !== null && delta !== undefined
  const isUp = hasDelta && delta >= 0
  return (
    <div className="wf-fin-kpi">
      <div className="wf-fin-kpi__top">
        <span className="wf-fin-kpi__label">{item.label}</span>
        {hasDelta && (
          <span className={`wf-fin-delta ${isUp ? 'is-up' : 'is-down'}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 12 }}>
            {isUp ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
            {Math.abs(delta)}%
          </span>
        )}
      </div>
      <div className="wf-fin-kpi__val">{fmtInr(item.amount)}</div>
      <div className="wf-fin-kpi__meta">
        <span>{item.context}</span>
        {item.previousAmount != null && <span>Prev: {fmtInr(item.previousAmount)}</span>}
      </div>
    </div>
  )
}

export default function OverviewTab({ period, from, to, includeTest, refreshTick, onNavigateTab }) {
  const { data, loading, error } = useLoad(
    () => getFinanceOverview({ period, from, to, includeTest }),
    [period, from, to, includeTest, refreshTick],
  )

  if (loading && !data) return <PageLoader label="Loading financial overview…" />
  if (error) return <Notice error={error} />
  if (!data) return null

  const {
    kpis,
    cashFlow,
    revenueSources,
    expenseBreakdown,
    monthlyTrend,
    registrationEscrow,
    deferredRegistrationReceivables,
    businessPosition,
    recentTransactions,
  } = data

  const trendOptions = {
    chart: { type: 'bar', toolbar: { show: false } },
    colors: ['var(--color-primary)', 'var(--color-danger)', 'var(--color-success)'],
    plotOptions: { bar: { borderRadius: 4, columnWidth: '55%' } },
    dataLabels: { enabled: false },
    xaxis: { categories: monthlyTrend.map((m) => m.month) },
    yaxis: { labels: { formatter: (v) => `₹${Math.round(v).toLocaleString('en-IN')}` } },
    grid: { borderColor: 'var(--color-border)', strokeDashArray: 4 },
  }

  const activeSources = revenueSources.filter((s) => s.amount > 0)
  const revPieOptions = {
    chart: { type: 'donut', toolbar: { show: false } },
    labels: activeSources.map((s) => s.label),
    colors: ['#2274e2', '#10b981', '#f59e0b', '#6366f1'],
    legend: { position: 'bottom' },
    dataLabels: { enabled: false },
  }

  const expPieOptions = {
    chart: { type: 'donut', toolbar: { show: false } },
    labels: expenseBreakdown.map((e) => e.category),
    colors: ['#ef4444', '#f97316', '#eab308', '#8b5cf6', '#64748b'],
    legend: { position: 'bottom' },
    dataLabels: { enabled: false },
  }

  const exportOverview = () => {
    const rows = Object.values(kpis)
    downloadCSV(
      `wellfind-finance-overview-${period}.csv`,
      [
        { header: 'Metric', value: (r) => r.label },
        { header: 'Amount (INR)', value: (r) => r.amount },
        { header: 'Previous Period (INR)', value: (r) => r.previousAmount ?? '' },
        { header: 'Change (%)', value: (r) => r.changePercent ?? '' },
        { header: 'Context', value: (r) => r.context },
      ],
      rows,
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div className="wf-muted">
          Reporting period: <strong>{data.period?.label}</strong> (Asia/Kolkata)
        </div>
        <Button size="sm" variant="outline" onClick={exportOverview}>
          <Download size={14} style={{ marginRight: 6 }} />
          Export KPIs (CSV)
        </Button>
      </div>

      {/* Section 2: Main 8 Financial KPI Cards */}
      <div className="wf-fin-kpi-grid">
        <KpiCard item={kpis.totalGrossRevenue} />
        <KpiCard item={kpis.teacherCommissionRevenue} />
        <KpiCard item={kpis.assessmentRevenue} />
        <KpiCard item={kpis.totalExpenses} />
        <KpiCard item={kpis.grossProfit} />
        <KpiCard item={kpis.netOperatingProfit} />
        <KpiCard item={kpis.outstandingReceivables} />
        <KpiCard item={kpis.outstandingPayables} />
      </div>

      {/* Cash Flow vs Accounting Profit Banner */}
      <Card>
        <div className="wf-sectionhead">
          <div>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Banknote size={18} /> Net Cash Flow (Actual Cash Movements)
            </h3>
            <p>Actual settled cash inflows minus actual cash outflows — kept separate from accrued accounting profit.</p>
          </div>
          <Badge variant={cashFlow.netCashFlow >= 0 ? 'success' : 'danger'}>
            Net Cash Flow: {fmtInr(cashFlow.netCashFlow)}
          </Badge>
        </div>
        <div className="wf-fin-pos-grid">
          <div className="wf-fin-pos-item"><small>Actual Cash Inflows</small><b>{fmtInr(cashFlow.inflows)}</b></div>
          <div className="wf-fin-pos-item"><small>Actual Cash Outflows</small><b>{fmtInr(cashFlow.outflows)}</b></div>
          <div className="wf-fin-pos-item"><small>Net Cash Flow</small><b>{fmtInr(cashFlow.netCashFlow)}</b></div>
          <div className="wf-fin-pos-item">
            <small>Current Cash Balance</small>
            <b>{cashFlow.cashConfigured ? fmtInr(cashFlow.currentCashBalance) : 'Not configured'}</b>
          </div>
        </div>
      </Card>

      {/* Section 3: Revenue vs Expense Trend */}
      <Card>
        <div className="wf-sectionhead">
          <div>
            <h3>Revenue vs Expense Trend (Last 6 Months)</h3>
            <p>Recognized Wellfind revenue compared against direct &amp; operating expenses</p>
          </div>
        </div>
        <div className="wf-pad">
          <Chart
            type="bar"
            height={280}
            series={[
              { name: 'Gross Revenue', data: monthlyTrend.map((m) => m.revenue) },
              { name: 'Total Expenses', data: monthlyTrend.map((m) => m.expense) },
              { name: 'Net Profit', data: monthlyTrend.map((m) => m.profit) },
            ]}
            options={trendOptions}
          />
        </div>
      </Card>

      {/* Section 3B: Refund-Protected Registration Deposits (Unallocated Teachers) */}
      {registrationEscrow && (
        <Card>
          <div className="wf-sectionhead">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <ShieldAlert size={18} style={{ color: 'var(--color-warning)' }} />
              <div>
                <h3>Refund-Protected Registration Deposits (Unallocated Teachers)</h3>
                <p>Registration fees become 100% earned revenue only after a teacher receives a student allocation; unallocated deposits stay guarded for the 6-month refund guarantee.</p>
              </div>
            </div>
            <Badge variant={registrationEscrow.refundEligibleCount > 0 ? 'warning' : 'info'}>
              Held: {fmtInr(registrationEscrow.heldAmount)}
            </Badge>
          </div>
          <div className="wf-fin-pos-grid">
            <div className="wf-fin-pos-item">
              <small>Earned Registration Revenue (Allocated)</small>
              <b>{fmtInr(registrationEscrow.earnedAmount)} ({registrationEscrow.earnedCount} teachers)</b>
            </div>
            <div className="wf-fin-pos-item">
              <small>Held Deposit (Unallocated · Excluded from Gross Revenue)</small>
              <b>{fmtInr(registrationEscrow.heldAmount)} ({registrationEscrow.heldCount} teachers)</b>
            </div>
            <div className="wf-fin-pos-item">
              <small>Refund-Eligible Liability (180+ Days)</small>
              <b>{fmtInr(registrationEscrow.refundEligibleAmount)} ({registrationEscrow.refundEligibleCount} teachers)</b>
            </div>
          </div>
          {registrationEscrow.items?.length > 0 && (
            <div className="wf-table-wrap">
              <table className="wf-table">
                <thead>
                  <tr>
                    <th>Teacher</th>
                    <th>Paid Date</th>
                    <th className="num">Held Deposit</th>
                    <th>6-Month Guarantee Deadline</th>
                    <th className="num">Days Left</th>
                    <th>Escrow Status</th>
                  </tr>
                </thead>
                <tbody>
                  {registrationEscrow.items.map((item) => (
                    <tr key={item.paymentId}>
                      <td>
                        <div className="wf-cell-title">{item.teacherName}</div>
                        {item.email && <div className="wf-cell-sub">{item.email}</div>}
                      </td>
                      <td>{fmtDateIst(item.paidAt)}</td>
                      <td className="num"><b>{fmtInr(item.amount)}</b></td>
                      <td>{fmtDateIst(item.guaranteeDeadline)}</td>
                      <td className="num">{item.daysRemaining}d</td>
                      <td>
                        <Badge variant={item.status === 'Refund Eligible' ? 'warning' : 'info'} size="sm">
                          {item.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Section 3C: Deferred Registration Receivables (Skipped Upfront · Deduct on 1st Payout) */}
      {deferredRegistrationReceivables && (deferredRegistrationReceivables.pendingCount > 0 || deferredRegistrationReceivables.collectedCount > 0) && (
        <Card>
          <div className="wf-sectionhead">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Clock size={18} style={{ color: 'var(--color-primary)' }} />
              <div>
                <h3>Skipped Registration Fees (Pending 1st Tuition Payout Deduction)</h3>
                <p>Tracked as Pending Receivables in the onboarding month (excluded from Gross Revenue). Recognized as earned revenue in the month ₹1,000 is deducted from the teacher&apos;s 1st tuition payout.</p>
              </div>
            </div>
            <Badge variant={deferredRegistrationReceivables.pendingCount > 0 ? 'warning' : 'success'}>
              Pending: {fmtInr(deferredRegistrationReceivables.pendingAmount)}
            </Badge>
          </div>
          <div className="wf-fin-pos-grid">
            <div className="wf-fin-pos-item">
              <small>Pending 1st Payout Deduction (Excluded from Gross Revenue)</small>
              <b>{fmtInr(deferredRegistrationReceivables.pendingAmount)} ({deferredRegistrationReceivables.pendingCount} teachers)</b>
            </div>
            <div className="wf-fin-pos-item">
              <small>Deducted &amp; Earned (Recognized in Payout Month)</small>
              <b>{fmtInr(deferredRegistrationReceivables.collectedAmount)} ({deferredRegistrationReceivables.collectedCount} teachers)</b>
            </div>
            <div className="wf-fin-pos-item">
              <small>Awaiting First Student Allocation</small>
              <b>{deferredRegistrationReceivables.awaitingAllocationCount} teachers</b>
            </div>
          </div>
          {deferredRegistrationReceivables.items?.length > 0 && (
            <div className="wf-table-wrap">
              <table className="wf-table">
                <thead>
                  <tr>
                    <th>Teacher</th>
                    <th>Onboarded / Approved</th>
                    <th className="num">Pending Fee</th>
                    <th>Recovery Mode</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {deferredRegistrationReceivables.items.map((item) => (
                    <tr key={item.enquiryId}>
                      <td>
                        <div className="wf-cell-title">{item.teacherName}</div>
                        {item.email && <div className="wf-cell-sub">{item.email}</div>}
                      </td>
                      <td>{fmtDateIst(item.approvedAt)}</td>
                      <td className="num"><b>{fmtInr(item.amount)}</b></td>
                      <td>Deduct from 1st payout</td>
                      <td>
                        <Badge variant={item.status === 'Awaiting 1st Payout' ? 'info' : 'warning'} size="sm">
                          {item.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Section 4: Revenue Source & Expense Breakdown */}
      <div className="wf-fin-grid-2">
        <Card>
          <div className="wf-sectionhead">
            <div><h3>Revenue by Source</h3><p>Active recognized revenue streams</p></div>
            <Button size="sm" variant="outline" onClick={() => onNavigateTab('revenue')}>Details</Button>
          </div>
          <div className="wf-pad">
            {activeSources.length > 0 ? (
              <Chart type="donut" height={250} series={activeSources.map((s) => s.amount)} options={revPieOptions} />
            ) : (
              <div className="wf-empty">No recognized revenue in this period.</div>
            )}
          </div>
        </Card>

        <Card>
          <div className="wf-sectionhead">
            <div><h3>Expense Category Breakdown</h3><p>Operating expenses by category</p></div>
            <Button size="sm" variant="outline" onClick={() => onNavigateTab('expenses')}>Manage</Button>
          </div>
          <div className="wf-pad">
            {expenseBreakdown.length > 0 ? (
              <Chart type="donut" height={250} series={expenseBreakdown.map((e) => e.amount)} options={expPieOptions} />
            ) : (
              <div className="wf-empty">No expenses recorded in this period.</div>
            )}
          </div>
        </Card>
      </div>

      {/* Section 9: Current Business Position Analysis */}
      <Card>
        <div className="wf-sectionhead">
          <div>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Wallet size={18} /> Current Business Position Analysis
            </h3>
            <p>Live operational snapshot — parent tuition, Wellfind commission, teacher payables, and cash kept strictly separate</p>
          </div>
        </div>
        <div className="wf-fin-pos-grid">
          <div className="wf-fin-pos-item"><small>Active Students</small><b>{businessPosition.totalActiveStudents}</b></div>
          <div className="wf-fin-pos-item"><small>Approved Teachers</small><b>{businessPosition.totalActiveTeachers}</b></div>
          <div className="wf-fin-pos-item"><small>Active Allocations</small><b>{businessPosition.totalActiveAllocations}</b></div>
          <div className="wf-fin-pos-item"><small>Monthly Parent Tuition Value</small><b>{fmtInr(businessPosition.totalMonthlyTuitionValue)}</b></div>
          <div className="wf-fin-pos-item"><small>Monthly Teacher Payout Obligation</small><b>{fmtInr(businessPosition.totalMonthlyTeacherPayoutObligation)}</b></div>
          <div className="wf-fin-pos-item"><small>Est. Monthly Wellfind Commission</small><b>{fmtInr(businessPosition.estimatedMonthlyCommission)}</b></div>
          <div className="wf-fin-pos-item"><small>Actual Commission Collected</small><b>{fmtInr(businessPosition.actualCommissionCollected)}</b></div>
          <div className="wf-fin-pos-item"><small>Pending Commission Receivables</small><b>{fmtInr(businessPosition.pendingCommissionReceivables)}</b></div>
          <div className="wf-fin-pos-item"><small>Pending Registration Receivables (1st Payout)</small><b>{fmtInr(businessPosition.pendingRegistrationReceivables || 0)}</b></div>
          <div className="wf-fin-pos-item"><small>Total Assessment Volume</small><b>{businessPosition.totalAssessmentVolume}</b></div>
          <div className="wf-fin-pos-item"><small>Pending Tester Payouts</small><b>{fmtInr(businessPosition.pendingTesterPayouts)}</b></div>
          <div className="wf-fin-pos-item"><small>Monthly Fixed Expenses</small><b>{fmtInr(businessPosition.monthlyFixedExpenses)}</b></div>
          <div className="wf-fin-pos-item"><small>Variable Operating Expenses</small><b>{fmtInr(businessPosition.variableOperatingExpenses)}</b></div>
        </div>
      </Card>

      {/* Section 8: Recent Financial Transactions */}
      <Card>
        <div className="wf-sectionhead">
          <div><h3>Recent Financial Transactions</h3><p>Latest entries from the central immutable ledger</p></div>
          <Button size="sm" variant="outline" onClick={() => onNavigateTab('transactions')}>View Full Ledger</Button>
        </div>
        <div className="wf-table-wrap">
          <table className="wf-table">
            <thead>
              <tr><th>Transaction ID</th><th>Date</th><th>Type</th><th>Description</th><th className="num">Gross</th><th className="num">Net</th><th>Status</th></tr>
            </thead>
            <tbody>
              {recentTransactions.length === 0 ? (
                <tr><td colSpan={7} className="wf-state">No ledger transactions yet.</td></tr>
              ) : (
                recentTransactions.map((t) => (
                  <tr key={t.id}>
                    <td className="wf-cell-title">{t.transactionCode}</td>
                    <td>{fmtDateIst(t.transactionDate)}</td>
                    <td>{String(t.transactionType).replace(/_/g, ' ')}</td>
                    <td>{t.description || '—'}</td>
                    <td className="num">{fmtInr(t.grossAmount)}</td>
                    <td className="num"><b>{fmtInr(t.netAmount)}</b></td>
                    <td><Badge size="sm" variant={t.paymentStatus === 'settled' ? 'success' : 'warning'}>{t.paymentStatus}</Badge></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
