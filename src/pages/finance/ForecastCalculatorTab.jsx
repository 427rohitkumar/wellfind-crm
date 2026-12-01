import { useMemo, useState } from 'react'
import { AlertTriangle, RotateCcw, Save, Trash2 } from 'lucide-react'
import { Badge, Button, Card, Chart } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import {
  deleteScenario,
  fmtInr,
  getForecastBaseline,
  listScenarios,
  saveScenario,
} from '@/services/financeService'

const PERIOD_CHOICES = [
  { id: '1m', label: 'Current Month', months: 1 },
  { id: '3m', label: 'Next 3 Months', months: 3 },
  { id: '6m', label: 'Next 6 Months', months: 6 },
  { id: '12m', label: 'Next 12 Months', months: 12 },
  { id: 'custom', label: 'Custom Projection', months: null },
]

function projectLocally(raw, forecastMonths = 1) {
  const students0 = Math.max(0, Number(raw.activeStudents || 0))
  const fee = Math.max(0, Number(raw.avgMonthlyTuitionFee || 0))
  const commPct = Math.max(0, Math.min(100, Number(raw.commissionPercent || 0)))
  const physVol = Math.max(0, Number(raw.physicalAssessmentVolume || 0))
  const onlineVol = Math.max(0, Number(raw.onlineAssessmentVolume || 0))
  const physPrice = Math.max(0, Number(raw.physicalAssessmentPrice || 0))
  const onlinePrice = Math.max(0, Number(raw.onlineAssessmentPrice || 0))
  const physTesterPct = Math.max(0, Math.min(100, Number(raw.physicalTesterSharePercent ?? 50)))
  const onlineTesterPct = Math.max(0, Math.min(100, Number(raw.onlineTesterSharePercent ?? 20)))
  const opEx = Math.max(0, Number(raw.operatingExpenses || 0))
  const churnPct = Math.max(0, Math.min(100, Number(raw.monthlyChurnPercent || 0)))
  const newPerMonth = Math.max(0, Number(raw.monthlyNewStudents || 0))

  const months = []
  let curStudents = students0

  for (let m = 1; m <= forecastMonths; m++) {
    if (m > 1) {
      curStudents = Math.max(0, Math.round(curStudents * (1 - churnPct / 100) + newPerMonth))
    }
    const tuitionGross = Math.round(curStudents * fee * 100) / 100
    const commission = Math.round(tuitionGross * (commPct / 100) * 100) / 100
    const teacherPayout = Math.round((tuitionGross - commission) * 100) / 100

    const physGross = Math.round(physVol * physPrice * 100) / 100
    const physShare = Math.round(physGross * (1 - physTesterPct / 100) * 100) / 100
    const onlineGross = Math.round(onlineVol * onlinePrice * 100) / 100
    const onlineShare = Math.round(onlineGross * (1 - onlineTesterPct / 100) * 100) / 100

    const grossRevenue = Math.round((commission + physShare + onlineShare) * 100) / 100
    const netProfit = Math.round((grossRevenue - opEx) * 100) / 100
    months.push({
      monthLabel: `M${m}`,
      activeStudents: curStudents,
      tuitionGross,
      teacherPayout,
      commission,
      physShare,
      onlineShare,
      grossRevenue,
      opEx,
      netProfit,
    })
  }

  const sum = (k) => Math.round(months.reduce((s, r) => s + r[k], 0) * 100) / 100
  return {
    months,
    totals: {
      tuitionGross: sum('tuitionGross'),
      teacherPayout: sum('teacherPayout'),
      commission: sum('commission'),
      physShare: sum('physShare'),
      onlineShare: sum('onlineShare'),
      grossRevenue: sum('grossRevenue'),
      opEx: sum('opEx'),
      netProfit: sum('netProfit'),
    },
  }
}

export default function ForecastCalculatorTab({ refreshTick }) {
  const baselineLoad = useLoad(getForecastBaseline, [refreshTick])
  const scenariosLoad = useLoad(listScenarios, [refreshTick])

  const [draftAssumptions, setDraftAssumptions] = useState(null)
  const [simulationMode, setSimulationMode] = useState(false)
  const [periodChoice, setPeriodChoice] = useState('1m')
  const [customMonths, setCustomMonths] = useState(6)
  const [scenarioName, setScenarioName] = useState('')
  const [compareIds, setCompareIds] = useState([])
  const [msg, setMsg] = useState({ error: '', success: '' })

  const baseAssumptions = useMemo(() => {
    const b = baselineLoad.data?.baseline
    if (!b) return null
    return {
      activeStudents: b.activeStudents ?? 0,
      avgMonthlyTuitionFee: b.avgMonthlyTuitionFee ?? 0,
      commissionPercent: b.commissionPercent ?? 15,
      physicalAssessmentVolume: b.physicalAssessmentVolume ?? 0,
      onlineAssessmentVolume: b.onlineAssessmentVolume ?? 0,
      physicalAssessmentPrice: b.physicalAssessmentPrice ?? 99,
      onlineAssessmentPrice: b.onlineAssessmentPrice ?? 49,
      physicalTesterSharePercent: b.physicalTesterSharePercent ?? 50,
      onlineTesterSharePercent: b.onlineTesterSharePercent ?? 20,
      operatingExpenses: b.operatingExpenses ?? 0,
      monthlyChurnPercent: 0,
      monthlyNewStudents: 0,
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
    () => (assumptions ? projectLocally(assumptions, forecastMonths) : null),
    [assumptions, forecastMonths],
  )

  if (baselineLoad.loading && !assumptions) return <PageLoader label="Loading operational baseline…" />
  if (baselineLoad.error) return <Notice error={baselineLoad.error} />
  if (!assumptions || !projection) return null

  const avail = baselineLoad.data?.availability || {}

  const updateField = (key, value) => {
    setSimulationMode(true)
    setAssumptions((prev) => ({ ...prev, [key]: Number(value) || 0 }))
  }

  const resetToActual = async () => {
    setSimulationMode(false)
    await baselineLoad.reload()
    setMsg({ error: '', success: 'Restored latest actual operational assumptions.' })
  }

  const handleSaveScenario = async () => {
    const name = scenarioName.trim() || `Scenario ${new Date().toLocaleDateString('en-IN')}`
    try {
      await saveScenario({ name, forecastMonths, assumptions })
      setScenarioName('')
      setMsg({ error: '', success: `Saved scenario "${name}".` })
      scenariosLoad.reload()
    } catch (e) {
      setMsg({ error: e.message, success: '' })
    }
  }

  const handleDeleteScenario = async (id) => {
    try {
      await deleteScenario(id)
      setCompareIds((ids) => ids.filter((x) => x !== id))
      scenariosLoad.reload()
    } catch (e) {
      setMsg({ error: e.message, success: '' })
    }
  }

  const sliders = [
    { key: 'activeStudents', label: 'Active Students', min: 0, max: 500, step: 1, unavailable: !avail.activeStudents },
    { key: 'avgMonthlyTuitionFee', label: 'Avg Monthly Tuition Fee (₹)', min: 0, max: 20000, step: 100, unavailable: !avail.avgMonthlyTuitionFee },
    { key: 'commissionPercent', label: 'Commission Percentage (%)', min: 0, max: 40, step: 0.5, unavailable: !avail.commissionPercent },
    { key: 'physicalAssessmentVolume', label: 'Physical Assessment Volume / mo', min: 0, max: 300, step: 1, unavailable: !avail.assessmentVolume },
    { key: 'onlineAssessmentVolume', label: 'Online Assessment Volume / mo', min: 0, max: 500, step: 1, unavailable: !avail.assessmentVolume },
    { key: 'physicalAssessmentPrice', label: 'Physical Assessment Price (₹)', min: 0, max: 500, step: 1, unavailable: false },
    { key: 'onlineAssessmentPrice', label: 'Online Assessment Price (₹)', min: 0, max: 500, step: 1, unavailable: false },
    { key: 'operatingExpenses', label: 'Operating Expenses / mo (₹)', min: 0, max: 500000, step: 500, unavailable: !avail.operatingExpenses },
  ]

  const chartOpts = {
    chart: { type: 'area', toolbar: { show: false } },
    colors: ['var(--color-primary)', 'var(--color-success)', 'var(--color-danger)'],
    stroke: { curve: 'smooth', width: 2 },
    dataLabels: { enabled: false },
    xaxis: { categories: projection.months.map((m) => m.monthLabel) },
  }

  const saved = scenariosLoad.data || []
  const compared = saved.filter((s) => compareIds.includes(s.id))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Notice {...msg} onClose={() => setMsg({ error: '', success: '' })} />

      {simulationMode && (
        <div className="wf-fin-sim-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <AlertTriangle size={18} style={{ color: 'var(--color-warning)' }} />
            <span>Simulated Projection — Not Actual Financial Data</span>
          </div>
          <Button size="sm" variant="outline" onClick={resetToActual}>
            <RotateCcw size={14} style={{ marginRight: 5 }} />Reset to Actual Values
          </Button>
        </div>
      )}

      <Card>
        <div className="wf-sectionhead" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div><h3>Forecast Horizon &amp; Growth / Churn Assumptions</h3><p>Baseline loaded from actual CRM operational data</p></div>
          <div className="wf-fin-toolbar">
            <select className={inputCls} style={{ width: 175 }} value={periodChoice} onChange={(e) => setPeriodChoice(e.target.value)}>
              {PERIOD_CHOICES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            {periodChoice === 'custom' && (
              <input type="number" min="1" max="60" className={inputCls} style={{ width: 90 }} value={customMonths} onChange={(e) => setCustomMonths(e.target.value)} aria-label="Custom months" />
            )}
            <Button size="sm" variant="outline" onClick={resetToActual}><RotateCcw size={14} style={{ marginRight: 5 }} />Reset to Actual</Button>
          </div>
        </div>
        <div className="wf-pad">
          <div className="wf-fin-grid-2">
            {sliders.map((s) => (
              <div key={s.key} className="wf-fin-slider-row">
                <div className="wf-fin-slider-row__head">
                  <span>
                    {s.label}{' '}
                    {s.unavailable && <Badge size="sm" variant="neutral">Unavailable in DB</Badge>}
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
              </div>
            ))}
            <div className="wf-fin-slider-row">
              <div className="wf-fin-slider-row__head">
                <span>Monthly Student Churn (%)</span>
                <input type="number" min="0" max="50" step="0.5" className={inputCls} style={{ width: 110, textAlign: 'right' }} value={assumptions.monthlyChurnPercent} onChange={(e) => updateField('monthlyChurnPercent', e.target.value)} />
              </div>
              <input type="range" min="0" max="50" step="0.5" value={assumptions.monthlyChurnPercent} onChange={(e) => updateField('monthlyChurnPercent', e.target.value)} />
            </div>
            <div className="wf-fin-slider-row">
              <div className="wf-fin-slider-row__head">
                <span>New Students Acquired / Month</span>
                <input type="number" min="0" max="200" step="1" className={inputCls} style={{ width: 110, textAlign: 'right' }} value={assumptions.monthlyNewStudents} onChange={(e) => updateField('monthlyNewStudents', e.target.value)} />
              </div>
              <input type="range" min="0" max="200" step="1" value={assumptions.monthlyNewStudents} onChange={(e) => updateField('monthlyNewStudents', e.target.value)} />
            </div>
          </div>
        </div>
      </Card>

      <div className="wf-fin-kpi-grid">
        <div className="wf-fin-kpi"><span className="wf-fin-kpi__label">Projected Tuition Collection</span><div className="wf-fin-kpi__val">{fmtInr(projection.totals.tuitionGross)}</div><div className="wf-fin-kpi__meta"><span>Over {forecastMonths} mo</span></div></div>
        <div className="wf-fin-kpi"><span className="wf-fin-kpi__label">Projected Teacher Payout</span><div className="wf-fin-kpi__val">{fmtInr(projection.totals.teacherPayout)}</div><div className="wf-fin-kpi__meta"><span>Direct teacher earnings</span></div></div>
        <div className="wf-fin-kpi"><span className="wf-fin-kpi__label">Projected Wellfind Gross Revenue</span><div className="wf-fin-kpi__val">{fmtInr(projection.totals.grossRevenue)}</div><div className="wf-fin-kpi__meta"><span>Commission + Assessment shares</span></div></div>
        <div className="wf-fin-kpi"><span className="wf-fin-kpi__label">Projected Net Operating Profit</span><div className="wf-fin-kpi__val">{fmtInr(projection.totals.netProfit)}</div><div className="wf-fin-kpi__meta"><span>After {fmtInr(projection.totals.opEx)} OpEx</span></div></div>
      </div>

      <Card>
        <div className="wf-sectionhead"><div><h3>Projected Trajectory ({forecastMonths} Month{forecastMonths > 1 ? 's' : ''})</h3></div></div>
        <div className="wf-pad">
          <Chart
            type="area"
            height={260}
            series={[
              { name: 'Gross Revenue', data: projection.months.map((m) => m.grossRevenue) },
              { name: 'Net Profit', data: projection.months.map((m) => m.netProfit) },
              { name: 'Operating Expenses', data: projection.months.map((m) => m.opEx) },
            ]}
            options={chartOpts}
          />
        </div>
      </Card>

      <Card>
        <div className="wf-sectionhead" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div><h3>Saved Scenarios &amp; Comparison</h3><p>Saved scenarios never overwrite actual accounting records</p></div>
          <div className="wf-fin-toolbar">
            <input className={inputCls} style={{ width: 210 }} placeholder="Scenario name…" value={scenarioName} onChange={(e) => setScenarioName(e.target.value)} />
            <Button size="sm" onClick={handleSaveScenario}><Save size={14} style={{ marginRight: 5 }} />Save Scenario</Button>
          </div>
        </div>
        <div className="wf-table-wrap">
          <table className="wf-table">
            <thead><tr><th>Compare</th><th>Name</th><th>Horizon</th><th className="num">Projected Gross Revenue</th><th className="num">Projected Net Profit</th><th className="num">Action</th></tr></thead>
            <tbody>
              {saved.length === 0 ? (
                <tr><td colSpan={6} className="wf-state">No saved scenarios yet.</td></tr>
              ) : (
                saved.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={compareIds.includes(s.id)}
                        onChange={(e) => setCompareIds((ids) => (e.target.checked ? [...ids, s.id] : ids.filter((x) => x !== s.id)))}
                      />
                    </td>
                    <td className="wf-cell-title">{s.name}</td>
                    <td>{s.forecastMonths} mo</td>
                    <td className="num">{fmtInr(s.projections?.totals?.projectedGrossRevenue)}</td>
                    <td className="num"><b>{fmtInr(s.projections?.totals?.projectedNetOperatingProfit)}</b></td>
                    <td className="num">
                      <div className="wf-actions">
                        <Button size="sm" variant="outline" onClick={() => { setSimulationMode(true); setAssumptions(s.assumptions) }}>Load</Button>
                        <Button size="sm" variant="outline" onClick={() => handleDeleteScenario(s.id)}><Trash2 size={13} /></Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {compared.length > 0 && (
          <div className="wf-pad">
            <h4 style={{ margin: '0 0 10px' }}>Scenario Comparison</h4>
            <div className="wf-fin-kpi-grid">
              {compared.map((c) => (
                <div key={c.id} className="wf-fin-kpi">
                  <span className="wf-fin-kpi__label">{c.name} ({c.forecastMonths}m)</span>
                  <div className="wf-fin-kpi__val">{fmtInr(c.projections?.totals?.projectedNetOperatingProfit)}</div>
                  <div className="wf-fin-kpi__meta"><span>Rev: {fmtInr(c.projections?.totals?.projectedGrossRevenue)}</span></div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}
