import { Badge, Card, Chart } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { Notice } from '@/pages/admin/adminUi'
import { useLoad } from '@/pages/admin/useLoad'
import { fmtInr, getFinanceRevenue } from '@/services/financeService'

export default function RevenueTab({ period, from, to, includeTest, refreshTick }) {
  const { data, loading, error } = useLoad(
    () => getFinanceRevenue({ period, from, to, includeTest }),
    [period, from, to, includeTest, refreshTick],
  )

  if (loading && !data) return <PageLoader label="Loading revenue analytics…" />
  if (error) return <Notice error={error} />
  if (!data) return null

  const { totals, categories, monthlyTrend, collectionStatus } = data

  const barOpts = {
    chart: { type: 'area', toolbar: { show: false } },
    colors: ['var(--color-primary)'],
    stroke: { curve: 'smooth', width: 3 },
    dataLabels: { enabled: false },
    xaxis: { categories: monthlyTrend.map((m) => m.month) },
    yaxis: { labels: { formatter: (v) => `₹${Math.round(v).toLocaleString('en-IN')}` } },
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="wf-fin-kpi-grid">
        <div className="wf-fin-kpi">
          <span className="wf-fin-kpi__label">Total Gross Revenue</span>
          <div className="wf-fin-kpi__val">{fmtInr(totals.totalGrossRevenue)}</div>
          <div className="wf-fin-kpi__meta"><span>Growth: {totals.revenueGrowthPercent ?? 0}%</span></div>
        </div>
        <div className="wf-fin-kpi">
          <span className="wf-fin-kpi__label">Avg Revenue / Active Student</span>
          <div className="wf-fin-kpi__val">{fmtInr(totals.avgRevenuePerActiveStudent)}</div>
          <div className="wf-fin-kpi__meta"><span>Actual recognized revenue</span></div>
        </div>
        <div className="wf-fin-kpi">
          <span className="wf-fin-kpi__label">Avg Commission / Allocation</span>
          <div className="wf-fin-kpi__val">{fmtInr(totals.avgCommissionPerActiveAllocation)}</div>
          <div className="wf-fin-kpi__meta"><span>Active monthly run-rate</span></div>
        </div>
        <div className="wf-fin-kpi">
          <span className="wf-fin-kpi__label">Collected vs Pending Commission</span>
          <div className="wf-fin-kpi__val">{fmtInr(collectionStatus.collectedCommission)}</div>
          <div className="wf-fin-kpi__meta"><span>Pending: {fmtInr(collectionStatus.pendingReceivables)}</span></div>
        </div>
      </div>

      <Card>
        <div className="wf-sectionhead">
          <div><h3>Monthly Revenue Trend</h3><p>Recognized revenue across the last 6 months</p></div>
        </div>
        <div className="wf-pad">
          <Chart type="area" height={260} series={[{ name: 'Revenue', data: monthlyTrend.map((m) => m.revenue) }]} options={barOpts} />
        </div>
      </Card>

      <Card>
        <div className="wf-sectionhead">
          <div><h3>Revenue by Category</h3><p>Future revenue sources remain inactive until enabled in Financial Settings</p></div>
        </div>
        <div className="wf-table-wrap">
          <table className="wf-table">
            <thead>
              <tr><th>Revenue Category</th><th>Status</th><th className="num">Amount</th><th className="num">Contribution</th></tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.key}>
                  <td className="wf-cell-title">{c.label}</td>
                  <td><Badge size="sm" variant={c.inactive ? 'neutral' : 'success'}>{c.inactive ? 'Inactive (Future)' : 'Active'}</Badge></td>
                  <td className="num"><b>{fmtInr(c.amount)}</b></td>
                  <td className="num">{c.sharePercent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
