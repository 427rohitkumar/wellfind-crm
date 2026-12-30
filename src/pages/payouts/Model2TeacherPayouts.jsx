import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Calendar, RefreshCw, Search } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import { Notice } from '@/pages/admin/adminUi'
import { tdStyle, thStyle } from '@/pages/admin/model2Styles'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { getModel2Finance } from '@/services/adminApi'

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

const fmtINR = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`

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

export default function Model2TeacherPayouts() {
  const [tab, setTab] = useState('payouts')
  const [search, setSearch] = useState('')
  const [range, setRange] = useState('lifetime')
  const [monthValue, setMonthValue] = useState(currentMonthValue)
  const [selectedYear, setSelectedYear] = useState(() => String(new Date().getFullYear()))
  const [yearlyMonth, setYearlyMonth] = useState('all')
  const [refreshTick, setRefreshTick] = useState(0)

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

  const smartRows = Array.isArray(data?.smartPaymentRows) ? data.smartPaymentRows : []
  const regRows = Array.isArray(data?.registrationRows) ? data.registrationRows : []

  const q = search.trim().toLowerCase()
  const filteredSmart = q
    ? smartRows.filter((r) => r.name.toLowerCase().includes(q) || (r.receiptNumber || '').toLowerCase().includes(q) || (r.monthKey || '').toLowerCase().includes(q))
    : smartRows
  const filteredReg = q
    ? regRows.filter((r) => r.name.toLowerCase().includes(q) || (r.ref || '').toLowerCase().includes(q) || (r.plan || '').toLowerCase().includes(q))
    : regRows

  return (
    <div className="page__section" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Teacher Payouts</h1>
          <p className="page__description">
            Model 2 post-paid teacher payouts from Smart Plan advances and paid teacher registration plans. Base Plan tuitions settle directly (₹0 fee).
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/admin/payouts/reports" style={{ textDecoration: 'none' }}>
            <Button variant="outline" size="sm">Expense Payouts →</Button>
          </Link>
          <Button variant="outline" size="sm" onClick={() => setRefreshTick((n) => n + 1)}>
            <RefreshCw size={14} style={{ marginRight: 6 }} />Refresh
          </Button>
        </div>
      </header>

      <Notice error={error} />

      {/* Period Filter Bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ fontSize: 12.5, color: '#64748b' }}>
          Showing <strong style={{ color: '#0f172a' }}>{rangeLabel}</strong> teacher payout pool &amp; registration fees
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
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '4px 10px', borderRadius: 9, border: '1px solid #cbd5e1', background: '#ffffff' }}>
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
                style={{ height: 32, borderRadius: 8, border: '1px solid #cbd5e1', background: '#ffffff', padding: '0 10px', fontSize: 12, fontWeight: 600, color: '#0f172a', cursor: 'pointer' }}
              >
                {availableYears.map((yr) => <option key={yr} value={yr}>{yr}</option>)}
              </select>
              <select
                value={yearlyMonth}
                onChange={(e) => setYearlyMonth(e.target.value)}
                aria-label="Filter month inside year"
                style={{ height: 32, borderRadius: 8, border: '1px solid #cbd5e1', background: '#ffffff', padding: '0 10px', fontSize: 12, fontWeight: 600, color: '#0f172a', cursor: 'pointer' }}
              >
                <option value="all">All Months</option>
                {MONTH_OPTIONS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
        <KpiTile
          label="Hold · Pending Teacher Payout"
          value={fmtINR(s.pendingTeacherPayouts)}
          sub="Payable on cycle end (not our revenue)"
          dot="#d97706"
          highlight={{ bg: '#fffbeb', border: '#fde68a', labelColor: '#92400e', subColor: '#b45309' }}
          valueColor="#b45309"
        />
        <KpiTile
          label="Payouts Released"
          value={fmtINR(s.teacherPayoutsReleased)}
          sub="Completed teacher transfers"
          dot="#16a34a"
          highlight={{ bg: '#f0fdf4', border: '#bbf7d0', labelColor: '#166534', subColor: '#15803d' }}
          valueColor="#15803d"
        />
        <KpiTile
          label="Smart Plan Advances"
          value={fmtINR(s.smartCollectedTotal)}
          sub={`${s.smartPaymentsCount ?? 0} online payment${(s.smartPaymentsCount ?? 0) === 1 ? '' : 's'} · ${s.activeSmartPairs ?? 0} Smart pair${(s.activeSmartPairs ?? 0) === 1 ? '' : 's'}`}
          dot="#0284c7"
        />
        <KpiTile
          label="Wellfind SaaS Margin"
          value={fmtINR(s.saasMarginEstimate)}
          sub={`Reg Fees: ${fmtINR(s.registrationRevenue)} (${s.paidTeachersCount ?? 0} teachers)`}
          dot="var(--color-primary, #338a84)"
        />
      </div>

      {/* Tab Switcher + Search */}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'inline-flex', gap: 6 }}>
            <button
              type="button"
              onClick={() => setTab('payouts')}
              style={{
                padding: '6px 14px',
                borderRadius: 99,
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                border: tab === 'payouts' ? '1px solid var(--color-primary, #338a84)' : '1px solid #e2e8f0',
                background: tab === 'payouts' ? 'var(--color-primary, #338a84)' : '#f8fafc',
                color: tab === 'payouts' ? '#ffffff' : '#475569',
              }}
            >
              {`Smart Plan Payout Pool (${filteredSmart.length})`}
            </button>
            <button
              type="button"
              onClick={() => setTab('registration')}
              style={{
                padding: '6px 14px',
                borderRadius: 99,
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                border: tab === 'registration' ? '1px solid var(--color-primary, #338a84)' : '1px solid #e2e8f0',
                background: tab === 'registration' ? 'var(--color-primary, #338a84)' : '#f8fafc',
                color: tab === 'registration' ? '#ffffff' : '#475569',
              }}
            >
              {`Registration Plan Fees (${filteredReg.length})`}
            </button>
          </div>

          <div className="wf-searchbox" style={{ width: 250 }}>
            <Search size={14} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'payouts' ? 'Search parent, receipt, month…' : 'Search teacher, ref, plan…'}
              className={inputCls}
            />
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: 18 }}><TableLoader rows={5} cols={6} /></div>
          ) : tab === 'payouts' ? (
            filteredSmart.length === 0 ? (
              <div style={{ padding: '40px 16px', textAlign: 'center', fontSize: 13, color: '#64748b' }}>
                No Smart Plan advance payments found for {rangeLabel}.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Parent / Student</th>
                    <th style={thStyle}>Receipt #</th>
                    <th style={thStyle}>Cycle Month</th>
                    <th style={thStyle}>Collected</th>
                    <th style={thStyle}>SaaS Fee</th>
                    <th style={thStyle}>Teacher Hold</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSmart.map((r) => {
                    const saasFee = 200
                    const teacherPayable = Math.max(0, Number(r.amount || 0) - saasFee)
                    return (
                      <tr key={r.id}>
                        <td style={{ ...tdStyle, fontWeight: 700, color: '#0f172a' }}>{r.name}</td>
                        <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{r.receiptNumber || '—'}</td>
                        <td style={tdStyle}>{r.monthKey || '—'}</td>
                        <td style={{ ...tdStyle, fontWeight: 700, color: '#0f172a' }}>{fmtINR(r.amount)}</td>
                        <td style={{ ...tdStyle, color: '#0284c7', fontWeight: 600 }}>{fmtINR(saasFee)}</td>
                        <td style={{ ...tdStyle, color: '#b45309', fontWeight: 700 }}>{fmtINR(teacherPayable)}</td>
                        <td style={tdStyle}><SoftChip label="Hold · Pending Payout" tone="amber" /></td>
                        <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{r.date || '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )
          ) : filteredReg.length === 0 ? (
            <div style={{ padding: '40px 16px', textAlign: 'center', fontSize: 13, color: '#64748b' }}>
              No teacher registration plan payments found for {rangeLabel}.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Teacher</th>
                  <th style={thStyle}>Plan</th>
                  <th style={thStyle}>Amount</th>
                  <th style={thStyle}>Method</th>
                  <th style={thStyle}>Reference</th>
                  <th style={thStyle}>Status</th>
                  <th style={thStyle}>Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredReg.map((r) => (
                  <tr key={r.id}>
                    <td style={tdStyle}>
                      <Link to={`/admin/teachers/${r.teacherId}`} style={{ fontWeight: 700, color: 'var(--color-primary, #338a84)', textDecoration: 'none' }}>
                        {r.name}
                      </Link>
                    </td>
                    <td style={tdStyle}><SoftChip label={r.plan} tone="teal" /></td>
                    <td style={{ ...tdStyle, fontWeight: 700, color: '#15803d' }}>{fmtINR(r.amount)}</td>
                    <td style={{ ...tdStyle, textTransform: 'capitalize', color: '#475569' }}>{r.method || 'online'}</td>
                    <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{r.ref || '—'}</td>
                    <td style={tdStyle}><SoftChip label="Paid" tone="green" /></td>
                    <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{r.date || '—'}</td>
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
