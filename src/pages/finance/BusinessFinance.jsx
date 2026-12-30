import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Calculator,
  FileSpreadsheet,
  IndianRupee,
  LayoutDashboard,
  ListOrdered,
  Receipt,
  RefreshCw,
  RotateCcw,
  Settings,
  Trash2,
  TrendingUp,
} from 'lucide-react'
import { Button } from '@/components/ui'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { inputCls } from '@/pages/admin/useLoad'
import { apiRequest } from '@/services/apiClient'
import Model2FinanceOverview from './Model2FinanceOverview'
import Model2RevenueTab from './Model2RevenueTab'
import ExpensesTab from './ExpensesTab'
import TransactionsTab from './TransactionsTab'
import ForecastCalculatorTab from './ForecastCalculatorTab'
import Model2ForecastTab from './Model2ForecastTab'
import FinancialReportsTab from './FinancialReportsTab'
import FinancialSettingsTab from './FinancialSettingsTab'

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'revenue', label: 'Model 2 Revenue', icon: TrendingUp },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'transactions', label: 'Transactions', icon: ListOrdered },
  { id: 'forecast', label: 'Forecast & Calculator', icon: Calculator },
  { id: 'reports', label: 'Financial Reports', icon: FileSpreadsheet },
  { id: 'settings', label: 'Financial Settings', icon: Settings },
]

const PERIOD_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last_7_days', label: 'Last 7 Days' },
  { value: 'last_30_days', label: 'Last 30 Days' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'this_quarter', label: 'This Quarter' },
  { value: 'this_year', label: 'This Year' },
  { value: 'custom', label: 'Custom Date Range' },
]

export default function BusinessFinance() {
  const { tab } = useParams()
  const navigate = useNavigate()
  const activeTab = TABS.some((t) => t.id === tab) ? tab : 'overview'

  const [period, setPeriod] = useState('this_month')
  const [forecastModel, setForecastModel] = useState('model2')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [includeTest, setIncludeTest] = useState(false)
  const [refreshTick, setRefreshTick] = useState(0)
  const [testSummary, setTestSummary] = useState(null)
  const [clearingTests, setClearingTests] = useState(false)
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false)
  const [clearAlert, setClearAlert] = useState(null)

  useEffect(() => {
    let active = true
    apiRequest('/api/admin/test-records')
      .then((res) => {
        if (active) setTestSummary(res?.data || res || null)
      })
      .catch(() => {})
    return () => { active = false }
  }, [refreshTick])

  const handleClearTestRecords = async () => {
    const count = testSummary?.totalTagged || 0
    if (!count) return
    setClearingTests(true)
    try {
      await apiRequest('/api/admin/test-records', { method: 'DELETE' })
      setClearConfirmOpen(false)
      setClearAlert({ title: 'Test Records Cleared', message: `${count} tagged test record(s) and their linked data were removed.`, variant: 'success' })
      setRefreshTick((n) => n + 1)
    } catch (err) {
      setClearConfirmOpen(false)
      setClearAlert({ title: 'Cleanup Failed', message: err?.message || 'Failed to clear test records.', variant: 'danger' })
    } finally {
      setClearingTests(false)
    }
  }

  const setTab = (next) => navigate(next === 'overview' ? '/admin/business-finance' : `/admin/business-finance/${next}`)

  const resetPeriod = () => {
    setPeriod('this_month')
    setFrom('')
    setTo('')
    setRefreshTick((n) => n + 1)
  }

  const filterProps = { period, from, to, includeTest, refreshTick }

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <IndianRupee size={24} style={{ color: 'var(--color-primary)' }} />
            Business Finance &amp; Revenue Analytics
          </h1>
          <p className="page__description">
            Central financial control room for Wellfind Academic — revenue, commissions, expenses, cash flow, forecasts, and reports (IST).
          </p>
        </div>

        <div className="wf-fin-toolbar">
          <select
            className={inputCls}
            style={{ width: 175 }}
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            aria-label="Global reporting period"
          >
            {PERIOD_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          {period === 'custom' && (
            <>
              <input type="date" className={inputCls} style={{ width: 145 }} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
              <input type="date" className={inputCls} style={{ width: 145 }} value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
            </>
          )}

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--color-muted-foreground)', cursor: 'pointer' }}>
            <input type="checkbox" checked={includeTest} onChange={(e) => setIncludeTest(e.target.checked)} />
            Include Razorpay Test (Simulation)
          </label>

          {period !== 'this_month' && (
            <Button size="sm" variant="outline" onClick={resetPeriod}>
              <RotateCcw size={14} style={{ marginRight: 5 }} />
              Reset to Current Period
            </Button>
          )}
          {testSummary?.totalTagged > 0 && (
            <Button size="sm" variant="warning" onClick={() => setClearConfirmOpen(true)} disabled={clearingTests}>
              <Trash2 size={14} style={{ marginRight: 5 }} />
              {clearingTests ? 'Clearing…' : `Clear Test Records (${testSummary.totalTagged})`}
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => setRefreshTick((n) => n + 1)}>
            <RefreshCw size={14} style={{ marginRight: 5 }} />
            Refresh
          </Button>
        </div>
      </header>

      <nav className="wf-fin-tabs" role="tablist" aria-label="Business Finance Sections">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            className={`wf-fin-tab ${activeTab === id ? 'is-on' : ''}`}
            onClick={() => setTab(id)}
          >
            <Icon size={15} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {activeTab === 'overview' && <Model2FinanceOverview refreshTick={refreshTick} onNavigateTab={setTab} />}
      {activeTab === 'revenue' && <Model2RevenueTab refreshTick={refreshTick} />}
      {activeTab === 'expenses' && <ExpensesTab {...filterProps} />}
      {activeTab === 'transactions' && <TransactionsTab {...filterProps} />}
      {activeTab === 'forecast' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'inline-flex', alignSelf: 'flex-start', gap: 6, padding: 4, background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: 10 }}>
            {[
              { id: 'model2', label: 'Model 2 Forecast (Current)' },
              { id: 'model1', label: 'Model 1 Forecast (Legacy)' },
            ].map((m) => {
              const active = forecastModel === m.id
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setForecastModel(m.id)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 7,
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: active ? '1px solid var(--color-primary, #338a84)' : '1px solid transparent',
                    background: active ? 'var(--color-primary, #338a84)' : 'transparent',
                    color: active ? '#ffffff' : '#475569',
                  }}
                >
                  {m.label}
                </button>
              )
            })}
          </div>

          {forecastModel === 'model2'
            ? <Model2ForecastTab refreshTick={refreshTick} />
            : <ForecastCalculatorTab refreshTick={refreshTick} />}
        </div>
      )}
      {activeTab === 'reports' && <FinancialReportsTab {...filterProps} />}
      {activeTab === 'settings' && <FinancialSettingsTab refreshTick={refreshTick} />}

      <ConfirmModal
        open={clearConfirmOpen}
        title="Clear All Tagged Test Records?"
        message={`Clear ${testSummary?.totalTagged || 0} tagged Test Record(s) and their linked test allocations, payments, and ledger entries? Real data will not be touched.`}
        confirmLabel="Yes, Clear Test Data"
        variant="warning"
        loading={clearingTests}
        onConfirm={handleClearTestRecords}
        onClose={() => !clearingTests && setClearConfirmOpen(false)}
      />

      <ConfirmModal
        open={Boolean(clearAlert)}
        title={clearAlert?.title || 'Notice'}
        message={clearAlert?.message || ''}
        variant={clearAlert?.variant || 'success'}
        alertOnly
        onClose={() => setClearAlert(null)}
      />
    </div>
  )
}
