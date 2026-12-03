import { useState } from 'react'
import { Check, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { Badge, Button, Card, Chart } from '@/components/ui'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { TableLoader } from '@/components/ui/Loaders'
import { FormRow, Modal, Notice, Pager } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import {
  createFinanceExpense,
  deleteFinanceExpense,
  fmtDateIst,
  fmtInr,
  getFinancialSettings,
  listFinanceExpenses,
  runRecurringExpenses,
  updateFinanceExpense,
} from '@/services/financeService'

function parseYearlyPaid(row) {
  const m = String(row?.description || '').match(/\[Yearly:\s*₹?([\d,]+(?:\.\d+)?)\/yr/i)
  if (!m) return null
  const n = Number(m[1].replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

export default function ExpensesTab({ period, from, to, refreshTick }) {
  const [page, setPage] = useState(1)
  const [category, setCategory] = useState('all')
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [successAlert, setSuccessAlert] = useState(null)
  const [msg, setMsg] = useState({ error: '', success: '' })

  const settingsLoad = useLoad(getFinancialSettings, [refreshTick])
  const categories = settingsLoad.data?.customExpenseCategories || []

  const { data, loading, error, reload } = useLoad(
    () => listFinanceExpenses({ page, limit: 15, category, status, search, from, to }),
    [page, category, status, search, from, to, period, refreshTick],
  )

  const summary = data?.summary
  const rows = data?.docs || []
  const yearlyActualTotal = rows.reduce((s, r) => s + (parseYearlyPaid(r) || 0), 0)

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteFinanceExpense(deleteTarget.id)
      const deletedTitle = deleteTarget.title
      setDeleteTarget(null)
      setSuccessAlert({
        title: 'Expense Deleted',
        message: `"${deletedTitle}" and its ledger entry have been removed successfully.`,
      })
      reload()
    } catch (ex) {
      setDeleteTarget(null)
      setMsg({ error: ex.message || 'Failed to delete expense.', success: '' })
    } finally {
      setDeleting(false)
    }
  }

  const handleMarkPaid = async (row) => {
    try {
      await updateFinanceExpense(row.id, { paymentStatus: 'paid' })
      setMsg({ error: '', success: `Marked "${row.title}" as paid.` })
      reload()
    } catch (e) {
      setMsg({ error: e.message, success: '' })
    }
  }

  const handleGenerateRecurring = async () => {
    try {
      const res = await runRecurringExpenses()
      setMsg({ error: '', success: `Generated ${res.generated || 0} recurring expense obligation(s).` })
      reload()
    } catch (e) {
      setMsg({ error: e.message, success: '' })
    }
  }

  const trendOpts = {
    chart: { type: 'bar', toolbar: { show: false } },
    colors: ['var(--color-danger)'],
    dataLabels: { enabled: false },
    xaxis: { categories: (summary?.monthlyTrend || []).map((m) => m.month) },
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Notice {...msg} onClose={() => setMsg({ error: '', success: '' })} />

      <div className="wf-fin-kpi-grid">
        <div className="wf-fin-kpi"><span className="wf-fin-kpi__label">Total Expenses</span><div className="wf-fin-kpi__val">{fmtInr(summary?.totalExpenses)}</div><div className="wf-fin-kpi__sub">Monthly amortized view</div></div>
        <div className="wf-fin-kpi"><span className="wf-fin-kpi__label">Paid Expenses</span><div className="wf-fin-kpi__val">{fmtInr(summary?.paidExpenses)}</div></div>
        <div className="wf-fin-kpi"><span className="wf-fin-kpi__label">Pending Expenses</span><div className="wf-fin-kpi__val">{fmtInr(summary?.pendingExpenses)}</div></div>
        <div className="wf-fin-kpi"><span className="wf-fin-kpi__label">Overdue Expenses</span><div className="wf-fin-kpi__val">{fmtInr(summary?.overdueExpenses)}</div></div>
        {yearlyActualTotal > 0 && (
          <div className="wf-fin-kpi">
            <span className="wf-fin-kpi__label">Actual Yearly Cash Paid</span>
            <div className="wf-fin-kpi__val">{fmtInr(yearlyActualTotal)}</div>
            <div className="wf-fin-kpi__sub">Full 1-year outflow (÷ 12/mo above)</div>
          </div>
        )}
      </div>

      {summary?.monthlyTrend?.length > 0 && (
        <Card>
          <div className="wf-sectionhead"><div><h3>Monthly Expense Trend</h3></div></div>
          <div className="wf-pad">
            <Chart type="bar" height={220} series={[{ name: 'Expenses', data: summary.monthlyTrend.map((m) => m.amount) }]} options={trendOpts} />
          </div>
        </Card>
      )}

      <Card>
        <div className="wf-sectionhead" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div><h3>Business Expenses</h3><p>{data?.totalDocs ?? 0} expense records</p></div>
          <div className="wf-fin-toolbar">
            <input className={inputCls} style={{ width: 190 }} placeholder="Search title, vendor, invoice…" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value) }} />
            <select className={inputCls} style={{ width: 150 }} value={category} onChange={(e) => { setPage(1); setCategory(e.target.value) }}>
              <option value="all">All categories</option>
              {categories.map((c) => <option key={c.category} value={c.category}>{c.category}</option>)}
            </select>
            <select className={inputCls} style={{ width: 135 }} value={status} onChange={(e) => { setPage(1); setStatus(e.target.value) }}>
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <Button size="sm" variant="outline" onClick={handleGenerateRecurring}><RefreshCw size={14} style={{ marginRight: 5 }} />Run Recurring</Button>
            <Button size="sm" onClick={() => setModal({ mode: 'create' })}><Plus size={14} style={{ marginRight: 5 }} />Add Expense</Button>
          </div>
        </div>

        <div className="wf-table-wrap">
          <table className="wf-table">
            <thead>
              <tr><th>Title</th><th>Category</th><th>Vendor</th><th>Due / Paid Date</th><th>Recurrence</th><th className="num">Amount</th><th>Status</th><th className="num">Action</th></tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={8} style={{ padding: 0 }}><TableLoader columns={8} /></td></tr>}
              {!loading && error && <tr><td colSpan={8} className="wf-state is-error">{error}</td></tr>}
              {!loading && !error && rows.length === 0 && <tr><td colSpan={8} className="wf-state">No expenses recorded yet.</td></tr>}
              {!loading && rows.map((r) => {
                const yearlyPaid = parseYearlyPaid(r)
                return (
                <tr key={r.id}>
                  <td><div className="wf-cell-title">{r.title}</div><div className="wf-cell-sub">{r.invoiceNumber || r.paymentMethod}</div></td>
                  <td><div>{r.category}</div><div className="wf-cell-sub">{r.subcategory}</div></td>
                  <td>{r.vendor || '—'}</td>
                  <td>{fmtDateIst(r.paymentDate || r.dueDate || r.createdAt)}</td>
                  <td>{r.isRecurring ? r.recurrenceFrequency : (yearlyPaid ? 'Yearly (÷ 12)' : 'One-time')}</td>
                  <td className="num">
                    <b>{fmtInr(r.amount)}{yearlyPaid ? '/mo' : ''}</b>
                    {yearlyPaid && (
                      <div className="wf-cell-sub" style={{ color: '#b45309', fontWeight: 600 }}>
                        Actual Paid: {fmtInr(yearlyPaid)}/yr
                      </div>
                    )}
                  </td>
                  <td><Badge size="sm" variant={r.paymentStatus === 'paid' ? 'success' : r.paymentStatus === 'overdue' ? 'danger' : 'warning'}>{r.paymentStatus}</Badge></td>
                  <td className="num">
                    <div className="wf-actions">
                      {r.paymentStatus !== 'paid' && r.paymentStatus !== 'cancelled' && (
                        <Button size="sm" variant="outline" onClick={() => handleMarkPaid(r)}><Check size={13} style={{ marginRight: 4 }} />Mark Paid</Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => setModal({ mode: 'edit', row: r })}>Edit</Button>
                      <Button size="sm" variant="outline" onClick={() => setDeleteTarget(r)}>
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  </td>
                </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <Pager data={data} page={page} onPage={setPage} />
      </Card>

      {modal && (
        <ExpenseModal
          mode={modal.mode}
          row={modal.row}
          categories={categories}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null)
            setSuccessAlert({
              title: 'Expense Saved',
              message: 'The business expense has been saved and reflected in your financial ledger.',
            })
            reload()
          }}
        />
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Business Expense?"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.title}" (${fmtInr(deleteTarget.amount)})? This will also remove its linked ledger transaction.`
            : ''
        }
        confirmLabel="Yes, Delete Expense"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => !deleting && setDeleteTarget(null)}
      />

      <ConfirmModal
        open={Boolean(successAlert)}
        title={successAlert?.title || 'Success'}
        message={successAlert?.message || ''}
        variant="success"
        alertOnly
        onClose={() => setSuccessAlert(null)}
      />
    </div>
  )
}

function ExpenseModal({ mode, row, categories, onClose, onSaved }) {
  const firstCat = categories[0]?.category || 'Infrastructure'
  const [form, setForm] = useState({
    title: row?.title || '',
    category: row?.category || firstCat,
    subcategory: row?.subcategory || (categories[0]?.subcategories?.[0] || 'VPS / Server'),
    amount: row?.amount != null ? String(row.amount) : '',
    paymentStatus: row?.paymentStatus || 'pending',
    paymentMethod: row?.paymentMethod || 'bank_transfer',
    vendor: row?.vendor || '',
    invoiceNumber: row?.invoiceNumber || '',
    dueDate: row?.dueDate ? String(row.dueDate).slice(0, 10) : '',
    description: row?.description || '',
    isRecurring: Boolean(row?.isRecurring),
    recurrenceFrequency: row?.recurrenceFrequency || 'monthly',
  })
  const [billingPeriod, setBillingPeriod] = useState('monthly')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  const activeSubs = categories.find((c) => c.category === form.category)?.subcategories || []
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const numericAmount = Number(form.amount || 0)
  const monthlyEquivalent = billingPeriod === 'yearly' && Number.isFinite(numericAmount)
    ? Number((numericAmount / 12).toFixed(2))
    : numericAmount

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErr('')
    try {
      const cleanDesc = String(form.description || '').trim()
      const yearlyTag = billingPeriod === 'yearly'
        ? `[Yearly: ₹${numericAmount.toLocaleString('en-IN')}/yr → ₹${monthlyEquivalent.toLocaleString('en-IN')}/mo]`
        : ''
      const finalDescription = yearlyTag
        ? (cleanDesc.includes('[Yearly:') ? cleanDesc : [cleanDesc, yearlyTag].filter(Boolean).join(' '))
        : cleanDesc
      const payload = {
        ...form,
        amount: monthlyEquivalent,
        isRecurring: billingPeriod === 'yearly' ? false : form.isRecurring,
        description: finalDescription,
        dueDate: form.dueDate ? `${form.dueDate}T00:00:00.000Z` : undefined,
      }
      if (mode === 'create') await createFinanceExpense(payload)
      else await updateFinanceExpense(row.id, payload)
      onSaved()
    } catch (ex) {
      setErr(ex.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal wide title={mode === 'create' ? 'Add Business Expense' : 'Edit Business Expense'} onClose={onClose}>
      <form onSubmit={submit} className="wf-form">
        <Notice error={err} />
        <div className="wf-grid-2">
          <FormRow label="Expense Title"><input required className={inputCls} value={form.title} onChange={set('title')} /></FormRow>
          <FormRow label="Billing Basis">
            <select
              className={inputCls}
              value={billingPeriod}
              onChange={(e) => {
                const next = e.target.value
                setBillingPeriod(next)
                if (next === 'yearly') {
                  setForm((f) => ({ ...f, isRecurring: false }))
                }
              }}
            >
              <option value="monthly">Monthly (1 Month Amount)</option>
              <option value="yearly">Yearly (1 Year → Auto Monthly ÷ 12)</option>
            </select>
          </FormRow>
          <FormRow label={billingPeriod === 'yearly' ? 'Yearly Total Amount (₹)' : 'Amount (₹)'}>
            <input required type="number" min="0" step="0.01" className={inputCls} value={form.amount} onChange={set('amount')} />
          </FormRow>
          <FormRow label="Category">
            <select className={inputCls} value={form.category} onChange={(e) => {
              const nextCat = e.target.value
              const subs = categories.find((c) => c.category === nextCat)?.subcategories || []
              setForm((f) => ({ ...f, category: nextCat, subcategory: subs[0] || '' }))
            }}>
              {categories.map((c) => <option key={c.category} value={c.category}>{c.category}</option>)}
            </select>
          </FormRow>
          <FormRow label="Subcategory">
            {activeSubs.length > 0 ? (
              <select className={inputCls} value={form.subcategory} onChange={set('subcategory')}>
                {activeSubs.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            ) : (
              <input required className={inputCls} value={form.subcategory} onChange={set('subcategory')} />
            )}
          </FormRow>
          <FormRow label="Payment Status">
            <select className={inputCls} value={form.paymentStatus} onChange={set('paymentStatus')}>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </FormRow>
          <FormRow label="Payment Method">
            <select className={inputCls} value={form.paymentMethod} onChange={set('paymentMethod')}>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
              <option value="razorpay">Razorpay</option>
              <option value="cash">Cash</option>
              <option value="other">Other</option>
            </select>
          </FormRow>
          <FormRow label="Vendor / Recipient"><input className={inputCls} value={form.vendor} onChange={set('vendor')} /></FormRow>
          <FormRow label="Invoice Number"><input className={inputCls} value={form.invoiceNumber} onChange={set('invoiceNumber')} /></FormRow>
          <FormRow label="Due Date"><input type="date" className={inputCls} value={form.dueDate} onChange={set('dueDate')} /></FormRow>
          {billingPeriod === 'monthly' ? (
            <FormRow label="Recurring Schedule">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <input type="checkbox" checked={form.isRecurring} onChange={(e) => setForm((f) => ({ ...f, isRecurring: e.target.checked }))} />
                {form.isRecurring && (
                  <select className={inputCls} value={form.recurrenceFrequency} onChange={set('recurrenceFrequency')}>
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="annual">Annual</option>
                  </select>
                )}
              </div>
            </FormRow>
          ) : (
            <div style={{ gridColumn: '1 / -1', padding: '10px 12px', borderRadius: 8, background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e3a8a', fontSize: 12.5 }}>
              <b>Yearly → Monthly Auto-Calculation:</b> Total Yearly Paid <b>₹{numericAmount.toLocaleString('en-IN')}</b> ÷ 12 = <b>₹{monthlyEquivalent.toLocaleString('en-IN', { maximumFractionDigits: 2 })}/month</b> will be recorded (Recurring is disabled automatically for 1-year paid expenses).
            </div>
          )}
        </div>
        <FormRow label="Description"><textarea rows={2} className={inputCls} value={form.description} onChange={set('description')} /></FormRow>
        <div className="wf-formfoot">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Save Expense</Button>
        </div>
      </form>
    </Modal>
  )
}
