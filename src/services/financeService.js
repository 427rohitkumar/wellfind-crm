import { apiRequest } from './apiClient'

const unwrap = (res) => (res && typeof res === 'object' && 'success' in res && 'data' in res ? res.data : res)

function qs(params = {}) {
  const sp = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== 'all') sp.set(k, String(v))
  })
  const s = sp.toString()
  return s ? `?${s}` : ''
}

const json = (method, body) => ({
  method,
  ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
})

const call = async (path, options) => unwrap(await apiRequest(path, options))

export const getFinanceOverview = (params) => call(`/api/business-finance/overview${qs(params)}`)
export const getFinanceRevenue = (params) => call(`/api/business-finance/revenue${qs(params)}`)

export const listFinanceExpenses = (params) => call(`/api/business-finance/expenses${qs(params)}`)
export const createFinanceExpense = (body) => call('/api/business-finance/expenses', json('POST', body))
export const updateFinanceExpense = (id, body) => call(`/api/business-finance/expenses/${id}`, json('PATCH', body))
export const deleteFinanceExpense = (id) => call(`/api/business-finance/expenses/${id}`, { method: 'DELETE' })
export const runRecurringExpenses = () => call('/api/business-finance/expenses/recurring', json('POST', {}))

export const getTeacherCommissions = (params) => call(`/api/business-finance/teacher-commissions${qs(params)}`)
export const generateMonthlyCommissions = (month) =>
  call('/api/business-finance/teacher-commissions', json('POST', { action: 'generate_month', month }))
export const recordTuitionCollection = (body) =>
  call('/api/business-finance/teacher-commissions', json('POST', { action: 'record_collection', ...body }))

export const getAssessmentRevenue = (params) => call(`/api/business-finance/assessment-revenue${qs(params)}`)
export const updateAssessmentFinance = (body) => call('/api/business-finance/assessment-revenue', json('POST', body))

export const listFinanceTransactions = (params) => call(`/api/business-finance/transactions${qs(params)}`)
export const postLedgerAction = (body) => call('/api/business-finance/transactions', json('POST', body))

export const getForecastBaseline = () => call('/api/business-finance/forecast')
export const calculateForecast = (body) => call('/api/business-finance/forecast', json('POST', body))
export const listScenarios = () => call('/api/business-finance/scenarios')
export const saveScenario = (body) => call('/api/business-finance/scenarios', json('POST', body))
export const deleteScenario = (id) => call(`/api/business-finance/scenarios/${id}`, { method: 'DELETE' })

export const getFinancialReport = (params) => call(`/api/business-finance/reports${qs(params)}`)

export const getFinancialSettings = () => call('/api/business-finance/settings')
export const updateFinancialSettings = (body) => call('/api/business-finance/settings', json('PATCH', body))

export const fmtInr = (v) => {
  if (v === null || v === undefined || v === '') return '—'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(v))
}

export const fmtDateIst = (v) => {
  if (!v) return '—'
  const d = new Date(v)
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
}
