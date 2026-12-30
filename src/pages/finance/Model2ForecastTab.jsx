import { useMemo, useState } from 'react'
import { AlertTriangle, Calculator, ChevronDown, ChevronUp, Info, RotateCcw } from 'lucide-react'
import { Button, Card, Chart } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { Notice } from '@/pages/admin/adminUi'
import { tdStyle, thStyle } from '@/pages/admin/model2Styles'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { getModel2Finance } from '@/services/adminApi'
import { fmtInr } from '@/services/financeService'

const PERIOD_CHOICES = [
  { id: '1m', label: 'Current Month', months: 1 },
  { id: '3m', label: 'Next 3 Months', months: 3 },
  { id: '6m', label: 'Next 6 Months', months: 6 },
  { id: '12m', label: 'Next 12 Months', months: 12 },
  { id: 'custom', label: 'Custom Projection', months: null },
]

function projectModel2(raw, forecastMonths = 6) {
  const new3Mo = Math.max(0, Number(raw.newThreeMonthPlans || 0))
  const new6Mo = Math.max(0, Number(raw.newSixMonthPlans || 0))
  const price3Mo = Math.max(0, Number(raw.threeMonthPrice ?? 299))
  const price6Mo = Math.max(0, Number(raw.sixMonthPrice ?? 499))

  const startSmartPairs = Math.max(0, Number(raw.activeSmartPairs || 0))
  const newSmartPerMonth = Math.max(0, Number(raw.newSmartPairsPerMonth || 0))
  const saasFee = Math.max(0, Number(raw.saasFeePerPair ?? 200))
  const avgTuition = Math.max(0, Number(raw.avgMonthlyTuitionFee ?? 3500))
  const churnPct = Math.max(0, Math.min(100, Number(raw.monthlyPairChurnPercent || 0)))

  const testSeriesVol = Math.max(0, Number(raw.testSeriesVolume || 0))
  const testSeriesPrice = Math.max(0, Number(raw.testSeriesPrice ?? 199))

  const opEx = Math.max(0, Number(raw.operatingExpenses || 0))

  const months = []
  let curSmartPairs = startSmartPairs
  let curTeachers = Math.max(0, Number(raw.activePaidTeachers || 0))

  for (let m = 1; m <= forecastMonths; m++) {
    if (m > 1) {
      curSmartPairs = Math.max(0, Math.round(curSmartPairs * (1 - churnPct / 100) + newSmartPerMonth))
      curTeachers += new3Mo + new6Mo
    } else {
      curTeachers += new3Mo + new6Mo
    }

    const regRev = Math.round((new3Mo * price3Mo + new6Mo * price6Mo) * 100) / 100
    const saasRev = Math.round(curSmartPairs * saasFee * 100) / 100
    const testRev = Math.round(testSeriesVol * testSeriesPrice * 100) / 100
    const smartTuitionPool = Math.round(curSmartPairs * avgTuition * 100) / 100
    const teacherPayoutPool = Math.max(0, smartTuitionPool - saasRev)

    const grossRevenue = Math.round((regRev + saasRev + testRev) * 100) / 100
    const netProfit = Math.round((grossRevenue - opEx) * 100) / 100

    months.push({
      monthLabel: `M${m}`,
      activePaidTeachers: curTeachers,
      activeSmartPairs: curSmartPairs,
      regRev,
      saasRev,
      testRev,
      smartTuitionPool,
      teacherPayoutPool,
      grossRevenue,
      opEx,
      netProfit,
    })
  }

  const sum = (k) => Math.round(months.reduce((s, r) => s + r[k], 0) * 100) / 100
  return {
    months,
    totals: {
      regRev: sum('regRev'),
      saasRev: sum('saasRev'),
      testRev: sum('testRev'),
      smartTuitionPool: sum('smartTuitionPool'),
      teacherPayoutPool: sum('teacherPayoutPool'),
      grossRevenue: sum('grossRevenue'),
      opEx: sum('opEx'),
      netProfit: sum('netProfit'),
      endSmartPairs: curSmartPairs,
      endTeachers: curTeachers,
    },
  }
}

export default function Model2ForecastTab({ refreshTick }) {
  const baselineLoad = useLoad(() => getModel2Finance(), [refreshTick])

  const [draftAssumptions, setDraftAssumptions] = useState(null)
  const [simulationMode, setSimulationMode] = useState(false)
  const [periodChoice, setPeriodChoice] = useState('6m')
  const [customMonths, setCustomMonths] = useState(6)
  const [openInfoKey, setOpenInfoKey] = useState(null)
  const [showOverviewInfo, setShowOverviewInfo] = useState(false)
  const [calculatorOpen, setCalculatorOpen] = useState(false)
  const [msg, setMsg] = useState({ error: '', success: '' })

  const baseAssumptions = useMemo(() => {
    const s = baselineLoad.data?.stats
    if (!s) return null
    return {
      activePaidTeachers: s.paidTeachersCount ?? 0,
      newThreeMonthPlans: s.threeMonthCount ?? 0,
      newSixMonthPlans: s.sixMonthCount ?? 0,
      threeMonthPrice: 299,
      sixMonthPrice: 499,
      activeSmartPairs: s.activeSmartPairs ?? 0,
      newSmartPairsPerMonth: 0,
      saasFeePerPair: 200,
      avgMonthlyTuitionFee: 3500,
      monthlyPairChurnPercent: 5,
      testSeriesVolume: 0,
      testSeriesPrice: 199,
      operatingExpenses: s.totalExpenses ?? 0,
    }
  }, [baselineLoad.data])

  const assumptions = simulationMode && draftAssumptions ? draftAssumptions : baseAssumptions
  const setAssumptions = (updater) => setDraftAssumptions((prev) => {
    const base = prev ?? baseAssumptions
    return typeof updater === 'function' ? updater(base) : updater
  })

  const forecastMonths = useMemo(() => {
    const found = PERIOD_CHOICES.find((p) => p.id === periodChoice)
    return found?.months ?? Math.max(1, Math.min(60, Number(customMonths || 1)))
  }, [periodChoice, customMonths])

  const projection = useMemo(
    () => (assumptions ? projectModel2(assumptions, forecastMonths) : null),
    [assumptions, forecastMonths],
  )

  if (baselineLoad.loading && !assumptions) return <PageLoader label="Loading Model 2 finance baseline…" />
  if (baselineLoad.error) return <Notice error={baselineLoad.error} />
  if (!assumptions || !projection) return null

  const updateField = (key, value) => {
    setSimulationMode(true)
    setAssumptions((prev) => ({ ...prev, [key]: Number(value) || 0 }))
  }

  const resetToActual = async () => {
    setSimulationMode(false)
    setDraftAssumptions(null)
    await baselineLoad.reload()
    setMsg({ error: '', success: 'Restored latest actual Model 2 baseline.' })
  }

  const sliders = [
    {
      key: 'activePaidTeachers',
      label: 'Current Paid Teachers (Base)',
      min: 0,
      max: 2000,
      step: 1,
      info: 'Number of teachers currently live on the map with an active registration plan.',
    },
    {
      key: 'newThreeMonthPlans',
      label: 'New 3-Month Plans / mo (₹299)',
      min: 0,
      max: 500,
      step: 1,
      info: 'Expected new teachers subscribing to the 3-month registration plan each month.',
    },
    {
      key: 'newSixMonthPlans',
      label: 'New 6-Month Plans / mo (₹499)',
      min: 0,
      max: 500,
      step: 1,
      info: 'Expected new teachers subscribing to the 6-month registration plan each month.',
    },
    {
      key: 'activeSmartPairs',
      label: 'Current Active Smart Pairs',
      min: 0,
      max: 2000,
      step: 1,
      info: 'Number of student-teacher pairs currently using the Smart Tracking Plan.',
    },
    {
      key: 'newSmartPairsPerMonth',
      label: 'New Smart Pairs / mo',
      min: 0,
      max: 500,
      step: 1,
      info: 'Additional Smart Plan student-teacher pairs onboarded every month.',
    },
    {
      key: 'saasFeePerPair',
      label: 'Wellfind SaaS Fee / Pair / mo (₹)',
      min: 0,
      max: 1000,
      step: 25,
      info: 'Monthly platform/SaaS fee Wellfind earns per active Smart Tracking pair (default ₹200).',
    },
    {
      key: 'avgMonthlyTuitionFee',
      label: 'Avg Monthly Tuition Fee (₹)',
      min: 0,
      max: 20000,
      step: 100,
      info: 'Average monthly tuition collected online from Smart Plan parents (used to project total payout pool).',
    },
    {
      key: 'monthlyPairChurnPercent',
      label: 'Monthly Smart Pair Churn (%)',
      min: 0,
      max: 50,
      step: 0.5,
      info: 'Percentage of Smart Tracking pairs expected to stop or switch to Normal each month.',
    },
    {
      key: 'testSeriesVolume',
      label: 'Test Series Students / mo',
      min: 0,
      max: 2000,
      step: 5,
      info: 'Expected Class 10 Pre-Board Test Series enrollments per month (launching February).',
    },
    {
      key: 'testSeriesPrice',
      label: 'Test Series Price / Student (₹)',
      min: 0,
      max: 1500,
      step: 10,
      info: 'Subscription price per student for the Test Series.',
    },
    {
      key: 'operatingExpenses',
      label: 'Operating Expenses / mo (₹)',
      min: 0,
      max: 500000,
      step: 500,
      info: 'Fixed and variable monthly business costs (servers, ads, salaries, tools).',
    },
  ]

  const chartOpts = {
    chart: { type: 'area', toolbar: { show: false } },
    colors: ['var(--color-primary, #338a84)', '#16a34a', '#0284c7', '#d97706'],
    stroke: { curve: 'smooth', width: 2 },
    dataLabels: { enabled: false },
    xaxis: { categories: projection.months.map((m) => m.monthLabel) },
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Notice {...msg} onClose={() => setMsg({ error: '', success: '' })} />

      {simulationMode && (
        <div className="wf-fin-sim-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <AlertTriangle size={18} style={{ color: 'var(--color-warning)' }} />
            <span>Model 2 Simulation — Not Actual Financial Data</span>
          </div>
          <Button size="sm" variant="outline" onClick={resetToActual}>
            <RotateCcw size={14} style={{ marginRight: 5 }} />Reset to Actual Values
          </Button>
        </div>
      )}

      <Card>
        <div
          className="wf-sectionhead"
          style={{
            flexWrap: 'wrap',
            gap: 10,
            borderBottom: calculatorOpen || showOverviewInfo ? undefined : 'none',
          }}
        >
          <div>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              Model 2 Forecast — Registration Plans, Smart SaaS &amp; Test Series
              <button
                type="button"
                onClick={() => setShowOverviewInfo((v) => !v)}
                aria-label="Explain Model 2 forecast"
                aria-expanded={showOverviewInfo}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 24,
                  height: 24,
                  borderRadius: 999,
                  border: '1px solid var(--color-border)',
                  background: showOverviewInfo ? 'var(--color-primary, #338a84)' : 'var(--color-surface-2)',
                  color: showOverviewInfo ? '#fff' : 'var(--color-muted-foreground)',
                  cursor: 'pointer',
                }}
              >
                <Info size={14} />
              </button>
            </h3>
            <p>
              {calculatorOpen
                ? 'Adjust any slider below to recalculate projected revenue, payouts & profit live'
                : 'Showing forecast from live baseline. Click "Forecast Calculator" to adjust assumptions.'}
            </p>
          </div>
          <div className="wf-fin-toolbar">
            <select className={inputCls} style={{ width: 175 }} value={periodChoice} onChange={(e) => setPeriodChoice(e.target.value)}>
              {PERIOD_CHOICES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            {periodChoice === 'custom' && (
              <input
                type="number"
                min="1"
                max="60"
                className={inputCls}
                style={{ width: 90 }}
                value={customMonths}
                onChange={(e) => setCustomMonths(e.target.value)}
                aria-label="Custom months"
              />
            )}
            <button
              type="button"
              onClick={() => setCalculatorOpen((v) => !v)}
              aria-expanded={calculatorOpen}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '7px 13px',
                borderRadius: 9,
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                border: calculatorOpen ? '1px solid var(--color-primary, #338a84)' : '1px solid var(--color-primary, #338a84)',
                background: calculatorOpen ? 'var(--color-primary, #338a84)' : '#f0fdfa',
                color: calculatorOpen ? '#ffffff' : 'var(--color-primary, #338a84)',
                transition: 'all 0.15s ease',
              }}
            >
              <Calculator size={15} />
              <span>{calculatorOpen ? 'Hide Calculator' : 'Forecast Calculator'}</span>
              {calculatorOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
            {simulationMode && (
              <Button size="sm" variant="outline" onClick={resetToActual}>
                <RotateCcw size={14} style={{ marginRight: 5 }} />Reset to Actual
              </Button>
            )}
          </div>
        </div>

        {showOverviewInfo && (
          <div
            style={{
              margin: '0 20px 14px',
              padding: '12px 14px',
              borderRadius: 10,
              border: '1px solid #99f6e4',
              background: '#f0fdfa',
              fontSize: 13,
              lineHeight: 1.5,
              color: '#134e4a',
            }}
          >
            <strong>Model 2 Revenue Formula:</strong> Monthly Earned Revenue = <strong>Teacher Registration Plans</strong> (3Mo × ₹299 + 6Mo × ₹499) + <strong>Smart Plan SaaS Margin</strong> (Active Smart Pairs × SaaS Fee) + <strong>Test Series Revenue</strong> (Students × Price). Net Operating Profit subtracts monthly Operating Expenses.
          </div>
        )}

        {calculatorOpen && (
          <div className="wf-pad" style={{ borderTop: '1px solid #e2e8f0', background: '#f8fafc' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontWeight: 700, color: '#0f172a' }}>
                <Calculator size={14} color="var(--color-primary, #338a84)" />
                <span>Interactive Assumptions — changes reflect live below</span>
              </div>
              <Button size="sm" variant="outline" onClick={resetToActual}>
                <RotateCcw size={13} style={{ marginRight: 5 }} />Reset to Actual
              </Button>
            </div>
            <div className="wf-fin-grid-2">
              {sliders.map((s) => {
                const isOpen = openInfoKey === s.key
                return (
                  <div key={s.key} className="wf-fin-slider-row">
                    <div className="wf-fin-slider-row__head">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span>{s.label}</span>
                        <button
                          type="button"
                          onClick={() => setOpenInfoKey((prev) => (prev === s.key ? null : s.key))}
                          aria-label={`Info about ${s.label}`}
                          aria-expanded={isOpen}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: 20,
                            height: 20,
                            borderRadius: 999,
                            border: '1px solid var(--color-border)',
                            background: isOpen ? 'var(--color-primary, #338a84)' : 'var(--color-surface)',
                            color: isOpen ? '#fff' : 'var(--color-muted-foreground)',
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          <Info size={12} />
                        </button>
                      </span>
                      <input
                        type="number"
                        min={s.min}
                        max={s.max}
                        step={s.step}
                        className={inputCls}
                        style={{ width: 110, textAlign: 'right' }}
                        value={assumptions[s.key]}
                        onChange={(e) => updateField(s.key, e.target.value)}
                      />
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      value={Math.min(s.max, Number(assumptions[s.key] || 0))}
                      onChange={(e) => updateField(s.key, e.target.value)}
                    />
                    {isOpen && (
                      <div
                        style={{
                          marginTop: 4,
                          padding: '8px 10px',
                          borderRadius: 8,
                          background: 'var(--color-surface)',
                          border: '1px solid var(--color-border)',
                          fontSize: 12.5,
                          lineHeight: 1.45,
                          color: 'var(--color-muted-foreground)',
                        }}
                      >
                        {s.info}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </Card>

      <div className="wf-fin-kpi-grid">
        <div className="wf-fin-kpi">
          <span className="wf-fin-kpi__label">Projected Wellfind Revenue</span>
          <div className="wf-fin-kpi__val">{fmtInr(projection.totals.grossRevenue)}</div>
          <div className="wf-fin-kpi__meta"><span>Reg Plans + Smart SaaS + Tests ({forecastMonths}m)</span></div>
        </div>
        <div className="wf-fin-kpi">
          <span className="wf-fin-kpi__label">Registration Plan Revenue</span>
          <div className="wf-fin-kpi__val">{fmtInr(projection.totals.regRev)}</div>
          <div className="wf-fin-kpi__meta"><span>Ends with {projection.totals.endTeachers} paid teachers</span></div>
        </div>
        <div className="wf-fin-kpi">
          <span className="wf-fin-kpi__label">Smart Plan SaaS Margin</span>
          <div className="wf-fin-kpi__val">{fmtInr(projection.totals.saasRev)}</div>
          <div className="wf-fin-kpi__meta"><span>Ends with {projection.totals.endSmartPairs} active Smart pairs</span></div>
        </div>
        <div className="wf-fin-kpi">
          <span className="wf-fin-kpi__label">Projected Net Operating Profit</span>
          <div className="wf-fin-kpi__val" style={{ color: projection.totals.netProfit >= 0 ? '#15803d' : '#b91c1c' }}>
            {fmtInr(projection.totals.netProfit)}
          </div>
          <div className="wf-fin-kpi__meta"><span>After {fmtInr(projection.totals.opEx)} OpEx</span></div>
        </div>
      </div>

      {/* Payout Pool & Test Series Strip */}
      <Card style={{ padding: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px' }}>
            <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>Smart Plan GMV (Parent Advances)</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>{fmtInr(projection.totals.smartTuitionPool)}</div>
          </div>
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px' }}>
            <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>Projected Teacher Payout Pool</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--color-primary, #338a84)', marginTop: 2 }}>{fmtInr(projection.totals.teacherPayoutPool)}</div>
          </div>
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px' }}>
            <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>Projected Test Series Revenue</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#0284c7', marginTop: 2 }}>{fmtInr(projection.totals.testRev)}</div>
          </div>
        </div>
      </Card>

      <Card>
        <div className="wf-sectionhead">
          <div>
            <h3>Model 2 Revenue Trajectory ({forecastMonths} Month{forecastMonths > 1 ? 's' : ''})</h3>
          </div>
        </div>
        <div className="wf-pad">
          <Chart
            type="area"
            height={270}
            series={[
              { name: 'Total Wellfind Revenue', data: projection.months.map((m) => m.grossRevenue) },
              { name: 'Net Operating Profit', data: projection.months.map((m) => m.netProfit) },
              { name: 'Smart SaaS Margin', data: projection.months.map((m) => m.saasRev) },
              { name: 'Operating Expenses', data: projection.months.map((m) => m.opEx) },
            ]}
            options={chartOpts}
          />
        </div>
      </Card>

      <Card style={{ padding: 16 }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: '0 0 12px' }}>Month-by-Month Projection</h3>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={thStyle}>Month</th>
                <th style={thStyle}>Paid Teachers</th>
                <th style={thStyle}>Smart Pairs</th>
                <th style={thStyle}>Reg Plans</th>
                <th style={thStyle}>Smart SaaS</th>
                <th style={thStyle}>Test Series</th>
                <th style={thStyle}>Gross Revenue</th>
                <th style={thStyle}>OpEx</th>
                <th style={thStyle}>Net Profit</th>
              </tr>
            </thead>
            <tbody>
              {projection.months.map((m) => (
                <tr key={m.monthLabel}>
                  <td style={{ ...tdStyle, fontWeight: 700, color: '#0f172a' }}>{m.monthLabel}</td>
                  <td style={tdStyle}>{m.activePaidTeachers}</td>
                  <td style={tdStyle}>{m.activeSmartPairs}</td>
                  <td style={tdStyle}>{fmtInr(m.regRev)}</td>
                  <td style={tdStyle}>{fmtInr(m.saasRev)}</td>
                  <td style={tdStyle}>{fmtInr(m.testRev)}</td>
                  <td style={{ ...tdStyle, fontWeight: 700, color: 'var(--color-primary, #338a84)' }}>{fmtInr(m.grossRevenue)}</td>
                  <td style={{ ...tdStyle, color: '#64748b' }}>{fmtInr(m.opEx)}</td>
                  <td style={{ ...tdStyle, fontWeight: 700, color: m.netProfit >= 0 ? '#15803d' : '#b91c1c' }}>{fmtInr(m.netProfit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
