import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Calendar } from 'lucide-react'
import { Card, Chart } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import { Notice } from '@/pages/admin/adminUi'
import { tdStyle, thStyle } from '@/pages/admin/model2Styles'
import { useLoad } from '@/pages/admin/useLoad'
import { getModel2Finance } from '@/services/adminApi'

function SoftChip({ label, tone = 'slate' }) {
  const map = {
    slate: { bg: '#f1f5f9', border: '#e2e8f0', color: '#475569' },
    green: { bg: '#f0fdf4', border: '#bbf7d0', color: '#15803d' },
    amber: { bg: '#fffbeb', border: '#fde68a', color: '#b45309' },
    teal: { bg: '#f0fdfa', border: '#99f6e4', color: 'var(--color-primary, #338a84)' },
    blue: { bg: '#eff6ff', border: '#bfdbfe', color: '#1d4ed8' },
  }
  const c = map[tone] || map.slate
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 8px',
        borderRadius: 6,
        fontSize: 11.5,
        fontWeight: 600,
        background: c.bg,
        border: `1px solid ${c.border}`,
        color: c.color,
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </span>
  )
}

function KpiTile({ label, value, sub, dot = '#64748b', highlight = null, valueColor = '#0f172a' }) {
  return (
    <div
      style={{
        background: highlight?.bg || '#ffffff',
        border: `1px solid ${highlight?.border || '#e2e8f0'}`,
        borderRadius: 12,
        padding: '14px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ width: 6.5, height: 6.5, borderRadius: 99, background: dot }} />
        <span style={{ fontSize: 11.5, fontWeight: 600, color: highlight?.labelColor || '#64748b' }}>{label}</span>
      </div>
      <span style={{ fontSize: 22, fontWeight: 800, color: valueColor, lineHeight: 1.2 }}>{value}</span>
      {sub ? <span style={{ fontSize: 11.5, color: highlight?.subColor || '#64748b' }}>{sub}</span> : null}
    </div>
  )
}

const fmtINR = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`

const RANGE_OPTIONS = [
  { id: 'lifetime', label: 'Lifetime' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
]

const MONTH_OPTIONS = [
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
]

function currentMonthValue() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export default function Model2FinanceOverview({ refreshTick, onNavigateTab }) {
  const [range, setRange] = useState('lifetime')
  const [monthValue, setMonthValue] = useState(currentMonthValue)
  const [selectedYear, setSelectedYear] = useState(() => String(new Date().getFullYear()))
  const [yearlyMonth, setYearlyMonth] = useState('all')

  const [mYear, mMonth] = monthValue.split('-')
  const queryParams = range === 'monthly'
    ? { range, year: mYear, month: String(Number(mMonth)) }
    : range === 'yearly'
      ? { range, year: selectedYear, month: yearlyMonth }
      : { range }

  const { data, loading, error } = useLoad(
    () => getModel2Finance(queryParams),
    [range, monthValue, selectedYear, yearlyMonth, refreshTick],
  )
  const s = data?.stats || {}
  const rangeLabel = data?.rangeLabel || (range === 'monthly' ? 'This Month' : range === 'yearly' ? `Year ${selectedYear}` : 'Lifetime')
  const availableYears = Array.isArray(data?.availableYears) && data.availableYears.length > 0
    ? data.availableYears.map(String)
    : [String(new Date().getFullYear())]
  const recent = Array.isArray(data?.recentInflows) ? data.recentInflows : []

  const regRev = Number(s.registrationRevenue || 0)
  const saasMargin = Number(s.saasMarginEstimate || 0)
  const heldForTeachers = Number(s.pendingTeacherPayouts || 0)
  const smartPairs = Number(s.activeSmartPairs || 0)
  const normalPairs = Number(s.activeNormalPairs || 0)
  const totalPairs = Number(s.activeTotalPairs ?? (smartPairs + normalPairs))
  const wellfindEarned = Number(s.netEarnedRevenue ?? (regRev + saasMargin))
  const netProfit = Number(s.netBusinessProfit ?? (wellfindEarned - Number(s.totalExpenses || 0)))

  const cashDonutSeries = [regRev, saasMargin, heldForTeachers]
  const hasCashData = cashDonutSeries.some((v) => v > 0)

  const cashDonutOptions = {
    chart: { type: 'donut', toolbar: { show: false } },
    labels: ['Registration Fees (Ours)', 'Smart SaaS Margin (Ours)', 'Hold for Teacher Payout'],
    colors: ['var(--color-primary, #338a84)', '#0284c7', '#d97706'],
    legend: { position: 'bottom', fontSize: '12px' },
    dataLabels: { enabled: true },
    plotOptions: {
      pie: {
        donut: {
          size: '62%',
          labels: {
            show: true,
            total: {
              show: true,
              label: 'Total Cash In',
              formatter: () => fmtINR(s.totalGrossInflow),
            },
          },
        },
      },
    },
    tooltip: { y: { formatter: (val) => fmtINR(val) } },
  }

  const planBarOptions = {
    chart: { type: 'bar', toolbar: { show: false } },
    colors: ['var(--color-primary, #338a84)', '#94a3b8'],
    plotOptions: { bar: { borderRadius: 6, columnWidth: '48%', distributed: true } },
    dataLabels: { enabled: true, style: { fontSize: '13px', fontWeight: 700 } },
    legend: { show: false },
    xaxis: {
      categories: ['Smart Plan (SaaS)', 'Base / Normal Plan'],
      labels: { style: { fontSize: '12px', fontWeight: 600, colors: '#334155' } },
    },
    yaxis: {
      allowDecimals: false,
      title: { text: 'Active Pairs', style: { fontSize: '11.5px', color: '#64748b' } },
    },
    tooltip: { y: { formatter: (val) => `${val} active pair${val === 1 ? '' : 's'}` } },
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Notice error={error} />

      {/* Range Filter Bar: Lifetime / Monthly (+ calendar picker) / Yearly (+ year & month-wise picker) */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ fontSize: 12.5, color: '#64748b' }}>
          Showing <strong style={{ color: '#0f172a' }}>{rangeLabel}</strong> revenue, hold balance &amp; net profit
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'inline-flex', gap: 4, padding: 3, background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: 9 }}>
            {RANGE_OPTIONS.map((opt) => {
              const active = range === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRange(opt.id)}
                  style={{
                    padding: '5px 13px',
                    borderRadius: 6.5,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: active ? '1px solid var(--color-primary, #338a84)' : '1px solid transparent',
                    background: active ? 'var(--color-primary, #338a84)' : 'transparent',
                    color: active ? '#ffffff' : '#475569',
                  }}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>

          {range === 'monthly' && (
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '4px 10px',
                borderRadius: 9,
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                fontSize: 12,
                color: '#334155',
                fontWeight: 600,
              }}
            >
              <Calendar size={14} color="var(--color-primary, #338a84)" />
              <input
                type="month"
                value={monthValue}
                onChange={(e) => {
                  if (e.target.value) setMonthValue(e.target.value)
                }}
                aria-label="Select month"
                style={{
                  border: 'none',
                  outline: 'none',
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#0f172a',
                  background: 'transparent',
                  cursor: 'pointer',
                }}
              />
            </label>
          )}

          {range === 'yearly' && (
            <>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                aria-label="Select year"
                style={{
                  height: 32,
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  padding: '0 10px',
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#0f172a',
                  cursor: 'pointer',
                }}
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>{yr}</option>
                ))}
              </select>

              <select
                value={yearlyMonth}
                onChange={(e) => setYearlyMonth(e.target.value)}
                aria-label="Filter month inside year"
                style={{
                  height: 32,
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  padding: '0 10px',
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#0f172a',
                  cursor: 'pointer',
                }}
              >
                <option value="all">All Months</option>
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </>
          )}
        </div>
      </div>

      {/* Top Row: Clear Cash Flow vs Ours vs Hold Separation */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
        <KpiTile
          label="Total Cash Inflow"
          value={fmtINR(s.totalGrossInflow)}
          sub="Reg Fees + Smart Advances (incl. hold)"
          dot="var(--color-primary, #338a84)"
        />
        <KpiTile
          label="Hold Amount (Teacher Payable)"
          value={fmtINR(heldForTeachers)}
          sub="Not our revenue · Payable on cycle end"
          dot="#d97706"
          highlight={{ bg: '#fffbeb', border: '#fde68a', labelColor: '#92400e', subColor: '#b45309' }}
          valueColor="#b45309"
        />
        <KpiTile
          label="Wellfind Earned Revenue"
          value={fmtINR(wellfindEarned)}
          sub={`Reg ${fmtINR(regRev)} + SaaS ${fmtINR(saasMargin)}`}
          dot="#16a34a"
          highlight={{ bg: '#f0fdf4', border: '#bbf7d0', labelColor: '#166534', subColor: '#15803d' }}
          valueColor="#15803d"
        />
        <KpiTile
          label="Net Business Profit"
          value={fmtINR(netProfit)}
          sub={`Earned minus ${fmtINR(s.totalExpenses)} expenses`}
          dot={netProfit >= 0 ? '#16a34a' : '#dc2626'}
          valueColor={netProfit >= 0 ? '#0f172a' : '#b91c1c'}
        />
      </div>

      {/* Second Row: Stream-wise Breakdown */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
        <KpiTile
          label="Registration Plan Fees"
          value={fmtINR(regRev)}
          sub={`${s.paidTeachersCount ?? 0} paid teachers (${s.threeMonthCount ?? 0}× 3Mo · ${s.sixMonthCount ?? 0}× 6Mo)`}
          dot="var(--color-primary, #338a84)"
        />
        <KpiTile
          label="Smart Plan Collected"
          value={fmtINR(s.smartCollectedTotal)}
          sub={`${s.smartPaymentsCount ?? 0} online advance${(s.smartPaymentsCount ?? 0) === 1 ? '' : 's'} (SaaS + Hold)`}
          dot="#0284c7"
        />
        <KpiTile
          label="Wellfind SaaS Margin"
          value={fmtINR(saasMargin)}
          sub={`${smartPairs} Smart pair${smartPairs === 1 ? '' : 's'} × ₹200`}
          dot="#0284c7"
        />
        <KpiTile
          label="Active Tuition Plans"
          value={`${smartPairs} Smart · ${normalPairs} Base`}
          sub={`${totalPairs} total confirmed · Base = ₹0 fee`}
          dot="#64748b"
        />
      </div>

      {/* Visual Charts Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
        <Card style={{ padding: 16 }}>
          <div style={{ marginBottom: 8 }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: 0 }}>Cash Allocation (Ours vs Hold)</h2>
            <p style={{ fontSize: 12, color: '#64748b', margin: '2px 0 0' }}>
              Shows exact split of total cash inflow between Wellfind revenue and teacher hold amount.
            </p>
          </div>
          {hasCashData ? (
            <Chart type="donut" height={265} series={cashDonutSeries} options={cashDonutOptions} />
          ) : (
            <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: '#64748b' }}>
              No cash inflow data yet.
            </div>
          )}
        </Card>

        <Card style={{ padding: 16 }}>
          <div style={{ marginBottom: 8 }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: 0 }}>Smart Plan vs Base Plan Count</h2>
            <p style={{ fontSize: 12, color: '#64748b', margin: '2px 0 0' }}>
              Smart Plan generates ₹200 SaaS margin; Base / Normal Plan settles directly between parent &amp; teacher (₹0 Wellfind earning).
            </p>
          </div>
          <Chart
            type="bar"
            height={235}
            series={[{ name: 'Active Pairs', data: [smartPairs, normalPairs] }]}
            options={planBarOptions}
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            <SoftChip label={`Smart Plan: ${smartPairs} (SaaS ₹200/mo)`} tone="teal" />
            <SoftChip label={`Base Plan: ${normalPairs} (Direct · ₹0 fee)`} tone="slate" />
          </div>
        </Card>
      </div>

      {/* Payout & Escrow Summary */}
      <Card style={{ padding: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
          <div>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: 0 }}>Smart Plan Payout Pool (Escrow)</h2>
            <p style={{ fontSize: 12, color: '#64748b', margin: '2px 0 0' }}>
              Parent advances are held safely until teacher payout cycle date. Base Plan payments never pass through Wellfind.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() => onNavigateTab?.('revenue')}
              style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-primary, #338a84)', background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 8, padding: '6px 11px', cursor: 'pointer' }}
            >
              View Revenue →
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab?.('expenses')}
              style={{ fontSize: 12, fontWeight: 600, color: '#475569', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '6px 11px', cursor: 'pointer' }}
            >
              Open Expenses →
            </button>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px' }}>
            <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>Active Smart Pool</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>{fmtINR(s.activeSmartPool)}</div>
          </div>
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px' }}>
            <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>Payouts Released</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#15803d', marginTop: 2 }}>{fmtINR(s.teacherPayoutsReleased)}</div>
          </div>
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '12px 14px' }}>
            <div style={{ fontSize: 11.5, color: '#b45309', fontWeight: 600 }}>Hold · Pending Teacher Payout</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#b45309', marginTop: 2 }}>{fmtINR(heldForTeachers)}</div>
          </div>
        </div>
      </Card>

      {/* Recent Model 2 Inflows */}
      <Card style={{ padding: 16 }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: '0 0 12px' }}>Recent Model 2 Inflows</h2>
        <div style={{ overflowX: 'auto' }}>
          {loading ? (
            <TableLoader rows={5} cols={5} />
          ) : recent.length === 0 ? (
            <div style={{ padding: '28px 12px', textAlign: 'center', fontSize: 13, color: '#64748b' }}>
              No Model 2 inflows recorded yet.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Payer</th>
                  <th style={thStyle}>Category</th>
                  <th style={thStyle}>Amount</th>
                  <th style={thStyle}>Reference</th>
                  <th style={thStyle}>Date</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((row) => (
                  <tr key={row.id}>
                    <td style={tdStyle}>
                      {row.teacherId ? (
                        <Link to={`/admin/teachers/${row.teacherId}`} style={{ fontWeight: 700, color: 'var(--color-primary, #338a84)', textDecoration: 'none' }}>
                          {row.name}
                        </Link>
                      ) : (
                        <span style={{ fontWeight: 700, color: '#0f172a' }}>{row.name}</span>
                      )}
                    </td>
                    <td style={tdStyle}>
                      <SoftChip
                        label={row.category}
                        tone={row.category === 'Registration Fee' ? 'teal' : 'blue'}
                      />
                    </td>
                    <td style={{ ...tdStyle, fontWeight: 700, color: '#15803d' }}>{fmtINR(row.amount)}</td>
                    <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{row.ref || row.receiptNumber || '—'}</td>
                    <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{row.date || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  )
}
