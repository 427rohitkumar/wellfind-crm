import { useMemo, useState } from 'react'
import { Calendar, Download, FileSpreadsheet, Printer } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { Notice } from '@/pages/admin/adminUi'
import { tdStyle, thStyle } from '@/pages/admin/model2Styles'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { getModel2Finance } from '@/services/adminApi'
import { fmtInr } from '@/services/financeService'
import { downloadCSV, downloadExcelXML, printFinancialReport } from '@/utils/exportData'

const MODEL2_REPORTS = [
  { id: 'm2_pnl', label: '1. Profit & Loss Statement (Model 2)' },
  { id: 'm2_cashflow', label: '2. Cash Flow & Hold Escrow Report' },
  { id: 'm2_registrations', label: '3. Teacher Registration Plan Fees' },
  { id: 'm2_smart_advances', label: '4. Smart Plan Online Advances' },
]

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
        fontSize: 11,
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

function ReportKpi({ label, value, tone = 'default' }) {
  const styleMap = {
    default: { bg: '#ffffff', border: '#e2e8f0', label: '#64748b', val: '#0f172a' },
    green: { bg: '#f0fdf4', border: '#bbf7d0', label: '#166534', val: '#15803d' },
    amber: { bg: '#fffbeb', border: '#fde68a', label: '#92400e', val: '#b45309' },
    teal: { bg: '#f0fdfa', border: '#99f6e4', label: '#115e59', val: 'var(--color-primary, #338a84)' },
  }
  const t = styleMap[tone] || styleMap.default
  return (
    <div style={{ background: t.bg, border: `1px solid ${t.border}`, borderRadius: 11, padding: '13px 15px', display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: 11.5, fontWeight: 600, color: t.label }}>{label}</span>
      <span style={{ fontSize: 20, fontWeight: 800, color: t.val }}>{value}</span>
    </div>
  )
}

function Model2ReportsView({ refreshTick }) {
  const [reportType, setReportType] = useState('m2_pnl')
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

  const rangeLabel = data?.rangeLabel || (range === 'monthly' ? 'This Month' : range === 'yearly' ? `Year ${selectedYear}` : 'Lifetime')
  const availableYears = Array.isArray(data?.availableYears) && data.availableYears.length > 0
    ? data.availableYears.map(String)
    : [String(new Date().getFullYear())]

  const built = useMemo(() => {
    const s = data?.stats || {}
    const regRev = Number(s.registrationRevenue || 0)
    const saasMargin = Number(s.saasMarginEstimate || 0)
    const smartCollected = Number(s.smartCollectedTotal || 0)
    const released = Number(s.teacherPayoutsReleased || 0)
    const holdAmount = Number(s.pendingTeacherPayouts || 0)
    const totalExpenses = Number(s.totalExpenses || 0)
    const earned = Number(s.netEarnedRevenue ?? (regRev + saasMargin))
    const netProfit = Number(s.netBusinessProfit ?? (earned - totalExpenses))
    const totalInflow = Number(s.totalGrossInflow ?? (regRev + smartCollected))
    const regRows = Array.isArray(data?.registrationRows) ? data.registrationRows : []
    const smartRows = Array.isArray(data?.smartPaymentRows) ? data.smartPaymentRows : []

    if (reportType === 'm2_cashflow') {
      return {
        summary: [
          { label: 'Total Cash Inflow', value: fmtInr(totalInflow), tone: 'teal' },
          { label: 'Hold (Teacher Payable)', value: fmtInr(holdAmount), tone: 'amber' },
          { label: 'Payouts Released', value: fmtInr(released), tone: 'default' },
          { label: 'Wellfind Net Cash', value: fmtInr(totalInflow - released - totalExpenses), tone: 'green' },
        ],
        columns: [
          { key: 'item', label: 'Line Item' },
          { key: 'category', label: 'Category', chip: true },
          { key: 'amount', label: 'Amount (INR)', money: true },
        ],
        rows: [
          { item: 'Teacher Registration Plan Fees (3Mo & 6Mo)', category: 'Inflow (Ours)', amount: regRev, tone: 'teal' },
          { item: 'Smart Plan Online Advances Collected', category: 'Inflow (SaaS + Hold)', amount: smartCollected, tone: 'blue' },
          { item: 'Total Cash Inflow', category: 'Subtotal', amount: totalInflow, tone: 'slate', bold: true },
          { item: 'Teacher Payouts Released', category: 'Outflow', amount: released, tone: 'slate' },
          { item: 'Operating Expenses (Expenses Tab)', category: 'Outflow', amount: totalExpenses, tone: 'slate' },
          { item: 'Hold Amount Payable to Teachers (Escrow)', category: 'Escrow Hold', amount: holdAmount, tone: 'amber', bold: true },
          { item: 'Wellfind Net Cash After Hold & Expenses', category: 'Net Balance', amount: earned - totalExpenses, tone: 'green', bold: true },
        ],
      }
    }

    if (reportType === 'm2_registrations') {
      return {
        summary: [
          { label: 'Total Registration Revenue', value: fmtInr(regRev), tone: 'teal' },
          { label: 'Paid Teachers', value: String(regRows.length), tone: 'default' },
          { label: '3-Month Plans (₹299)', value: String(s.threeMonthCount ?? 0), tone: 'default' },
          { label: '6-Month Plans (₹499)', value: String(s.sixMonthCount ?? 0), tone: 'default' },
        ],
        columns: [
          { key: 'name', label: 'Teacher' },
          { key: 'plan', label: 'Plan', chip: true },
          { key: 'amount', label: 'Amount', money: true },
          { key: 'ref', label: 'Payment Ref' },
          { key: 'date', label: 'Date' },
        ],
        rows: regRows.map((r) => ({
          name: r.name,
          plan: r.plan,
          amount: r.amount,
          ref: r.ref || '—',
          date: r.date || '—',
          tone: 'teal',
        })),
      }
    }

    if (reportType === 'm2_smart_advances') {
      return {
        summary: [
          { label: 'Smart Advances Collected', value: fmtInr(smartCollected), tone: 'teal' },
          { label: 'Wellfind SaaS Margin', value: fmtInr(saasMargin), tone: 'green' },
          { label: 'Hold for Teacher Payout', value: fmtInr(holdAmount), tone: 'amber' },
          { label: 'Payments Count', value: String(smartRows.length), tone: 'default' },
        ],
        columns: [
          { key: 'name', label: 'Parent / Student' },
          { key: 'receiptNumber', label: 'Receipt #' },
          { key: 'monthKey', label: 'Cycle Month' },
          { key: 'amount', label: 'Amount', money: true },
          { key: 'date', label: 'Date' },
        ],
        rows: smartRows.map((r) => ({
          name: r.name,
          receiptNumber: r.receiptNumber || '—',
          monthKey: r.monthKey || '—',
          amount: r.amount,
          date: r.date || '—',
        })),
      }
    }

    // Default: Model 2 Profit & Loss Statement
    return {
      summary: [
        { label: 'Earned Revenue (Ours)', value: fmtInr(earned), tone: 'teal' },
        { label: 'Total Expenses', value: fmtInr(totalExpenses), tone: 'default' },
        { label: 'Net Business Profit', value: fmtInr(netProfit), tone: netProfit >= 0 ? 'green' : 'amber' },
        { label: 'Hold Amount (Excluded)', value: fmtInr(holdAmount), tone: 'amber' },
      ],
      columns: [
        { key: 'item', label: 'Line Item' },
        { key: 'category', label: 'Category', chip: true },
        { key: 'amount', label: 'Amount (INR)', money: true },
      ],
      rows: [
        { item: `Teacher Registration Plan Fees (${s.threeMonthCount ?? 0}× 3Mo · ${s.sixMonthCount ?? 0}× 6Mo)`, category: 'Earned Revenue', amount: regRev, tone: 'teal' },
        { item: `Smart Plan SaaS Margin (${s.activeSmartPairs ?? 0} active Smart pair${(s.activeSmartPairs ?? 0) === 1 ? '' : 's'} × ₹200)`, category: 'Earned Revenue', amount: saasMargin, tone: 'blue' },
        { item: `Base / Normal Plan Tuitions (${s.activeNormalPairs ?? 0} active pair${(s.activeNormalPairs ?? 0) === 1 ? '' : 's'} · Direct settlement)`, category: 'Direct (₹0 Fee)', amount: 0, tone: 'slate' },
        { item: 'Total Wellfind Earned Revenue', category: 'Subtotal', amount: earned, tone: 'teal', bold: true },
        { item: 'Operating & Direct Expenses (Expenses Tab)', category: 'Expense', amount: totalExpenses, tone: 'slate' },
        { item: 'Net Business Profit / Loss', category: 'Net Result', amount: netProfit, tone: netProfit >= 0 ? 'green' : 'amber', bold: true },
        { item: 'Hold Amount — Payable to Teachers (Excluded from Revenue)', category: 'Escrow Hold', amount: holdAmount, tone: 'amber' },
      ],
    }
  }, [data, reportType])

  const reportTitle = MODEL2_REPORTS.find((r) => r.id === reportType)?.label || 'Model 2 Financial Report'
  const exportCols = built.columns.map((c) => ({ header: c.label, value: (r) => r[c.key] ?? '' }))

  const handleCsv = () => downloadCSV(`wellfind-${reportType}-${range}.csv`, exportCols, built.rows)
  const handleExcel = () => downloadExcelXML(`wellfind-${reportType}-${range}.xls`, reportTitle, exportCols, built.rows)
  const handlePdf = () => {
    const summaryEntries = built.summary.map((s) => [s.label, s.value])
    printFinancialReport(reportTitle, rangeLabel, summaryEntries, exportCols, built.rows)
  }

  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', margin: 0 }}>Wellfind Academic — Model 2 Financial Reports</h3>
          <p style={{ fontSize: 12.5, color: '#64748b', margin: '3px 0 0' }}>
            Period: <strong style={{ color: '#0f172a' }}>{rangeLabel}</strong> · Earned revenue separated from Teacher Hold Escrow
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <select
            className={inputCls}
            style={{ width: 280 }}
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            aria-label="Model 2 report type"
          >
            {MODEL2_REPORTS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
          <Button size="sm" variant="outline" onClick={handleCsv}><Download size={14} style={{ marginRight: 5 }} />CSV</Button>
          <Button size="sm" variant="outline" onClick={handleExcel}><FileSpreadsheet size={14} style={{ marginRight: 5 }} />Excel</Button>
          <Button size="sm" variant="outline" onClick={handlePdf}><Printer size={14} style={{ marginRight: 5 }} />PDF</Button>
        </div>
      </div>

      {/* Period Filter Bar */}
      <div style={{ padding: '10px 20px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'inline-flex', gap: 4, padding: 3, background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 9 }}>
          {RANGE_OPTIONS.map((opt) => {
            const active = range === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                style={{
                  padding: '4px 12px',
                  borderRadius: 6,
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
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#ffffff' }}>
            <Calendar size={14} color="var(--color-primary, #338a84)" />
            <input
              type="month"
              value={monthValue}
              onChange={(e) => { if (e.target.value) setMonthValue(e.target.value) }}
              aria-label="Select month"
              style={{ border: 'none', outline: 'none', fontSize: 12, fontWeight: 600, color: '#0f172a', background: 'transparent', cursor: 'pointer' }}
            />
          </label>
        )}

        {range === 'yearly' && (
          <>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              aria-label="Select year"
              style={{ height: 31, borderRadius: 8, border: '1px solid #cbd5e1', background: '#ffffff', padding: '0 10px', fontSize: 12, fontWeight: 600, color: '#0f172a', cursor: 'pointer' }}
            >
              {availableYears.map((yr) => <option key={yr} value={yr}>{yr}</option>)}
            </select>
            <select
              value={yearlyMonth}
              onChange={(e) => setYearlyMonth(e.target.value)}
              aria-label="Filter month inside year"
              style={{ height: 31, borderRadius: 8, border: '1px solid #cbd5e1', background: '#ffffff', padding: '0 10px', fontSize: 12, fontWeight: 600, color: '#0f172a', cursor: 'pointer' }}
            >
              <option value="all">All Months</option>
              {MONTH_OPTIONS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </>
        )}
      </div>

      {loading && !data ? (
        <PageLoader label="Generating Model 2 report…" />
      ) : error ? (
        <div style={{ padding: 20 }}><Notice error={error} /></div>
      ) : (
        <>
          <div style={{ padding: '16px 20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
            {built.summary.map((k) => <ReportKpi key={k.label} {...k} />)}
          </div>

          <div style={{ overflowX: 'auto', borderTop: '1px solid #e2e8f0' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {built.columns.map((c) => <th key={c.key} style={thStyle}>{c.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {built.rows.length === 0 ? (
                  <tr>
                    <td colSpan={built.columns.length} style={{ ...tdStyle, textAlign: 'center', padding: '32px 16px', color: '#64748b' }}>
                      No records found for {rangeLabel}.
                    </td>
                  </tr>
                ) : (
                  built.rows.map((r, idx) => (
                    <tr key={idx} style={{ background: r.bold ? '#f8fafc' : '#ffffff' }}>
                      {built.columns.map((c) => (
                        <td
                          key={c.key}
                          style={{
                            ...tdStyle,
                            fontWeight: r.bold || c.money ? 700 : 500,
                            color: c.money ? '#0f172a' : '#334155',
                          }}
                        >
                          {c.chip ? (
                            <SoftChip label={String(r[c.key] ?? '—')} tone={r.tone || 'slate'} />
                          ) : c.money ? (
                            fmtInr(r[c.key])
                          ) : (
                            String(r[c.key] ?? '—')
                          )}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  )
}

export default function FinancialReportsTab({ refreshTick }) {
  return <Model2ReportsView refreshTick={refreshTick} />
}
