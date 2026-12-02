import { useState } from 'react'
import { Plus, Save } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { FormRow, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { getFinancialSettings, updateFinancialSettings } from '@/services/financeService'

export default function FinancialSettingsTab({ refreshTick }) {
  const { data, loading, error, reload } = useLoad(getFinancialSettings, [refreshTick])
  const [draft, setDraft] = useState(null)
  const [newCat, setNewCat] = useState('')
  const [newSub, setNewSub] = useState('')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState({ error: '', success: '' })

  const form = draft ?? data
  const setForm = (updater) => setDraft((prev) => {
    const base = prev ?? data
    return typeof updater === 'function' ? updater(base) : updater
  })

  if (loading && !form) return <PageLoader label="Loading financial settings…" />
  if (error) return <Notice error={error} />
  if (!form) return null

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    setMsg({ error: '', success: '' })
    try {
      const updated = await updateFinancialSettings(form)
      setDraft(updated)
      setMsg({ error: '', success: 'Financial settings saved and audited. Historical transactions remain unchanged.' })
      reload()
    } catch (ex) {
      setMsg({ error: ex.message, success: '' })
    } finally {
      setSaving(false)
    }
  }

  const addCategory = () => {
    const cat = newCat.trim()
    const sub = newSub.trim()
    if (!cat) return
    setForm((prev) => {
      const list = [...(prev.customExpenseCategories || [])]
      const idx = list.findIndex((c) => c.category.toLowerCase() === cat.toLowerCase())
      if (idx >= 0 && sub) {
        if (!list[idx].subcategories.includes(sub)) {
          list[idx] = { ...list[idx], subcategories: [...list[idx].subcategories, sub] }
        }
      } else if (idx < 0) {
        list.push({ category: cat, subcategories: sub ? [sub] : ['General'] })
      }
      return { ...prev, customExpenseCategories: list }
    })
    setNewCat('')
    setNewSub('')
  }

  return (
    <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Notice {...msg} onClose={() => setMsg({ error: '', success: '' })} />

      <Card>
        <div className="wf-sectionhead">
          <div><h3>Commission &amp; Assessment Pricing</h3><p>Changes apply to new agreements &amp; tests only; historical rates are preserved</p></div>
          <Button type="submit" loading={saving}><Save size={14} style={{ marginRight: 6 }} />Save Settings</Button>
        </div>
        <div className="wf-pad">
          <div className="wf-grid-2">
            <FormRow label="Minimum Commission (%)"><input type="number" step="0.1" className={inputCls} value={form.minCommissionPercent} onChange={(e) => setForm({ ...form, minCommissionPercent: Number(e.target.value) })} /></FormRow>
            <FormRow label="Maximum Commission (%)"><input type="number" step="0.1" className={inputCls} value={form.maxCommissionPercent} onChange={(e) => setForm({ ...form, maxCommissionPercent: Number(e.target.value) })} /></FormRow>
            <FormRow label="Default Commission (%)"><input type="number" step="0.1" className={inputCls} value={form.defaultCommissionPercent} onChange={(e) => setForm({ ...form, defaultCommissionPercent: Number(e.target.value) })} /></FormRow>
            <FormRow label="Super Admin Override">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <input type="checkbox" checked={form.allowCommissionOverride} onChange={(e) => setForm({ ...form, allowCommissionOverride: e.target.checked })} />
                Allow override outside 5%–25% with audit reason
              </label>
            </FormRow>
            <FormRow label="Physical Assessment Price (₹)"><input type="number" min="0" className={inputCls} value={form.physicalAssessmentFee} onChange={(e) => setForm({ ...form, physicalAssessmentFee: Number(e.target.value) })} /></FormRow>
            <FormRow label="Physical Tester Share (%)"><input type="number" min="0" max="100" className={inputCls} value={form.physicalTesterSharePercent} onChange={(e) => setForm({ ...form, physicalTesterSharePercent: Number(e.target.value) })} /></FormRow>
            <FormRow label="Online Assessment Price (₹)"><input type="number" min="0" className={inputCls} value={form.onlineAssessmentFee} onChange={(e) => setForm({ ...form, onlineAssessmentFee: Number(e.target.value) })} /></FormRow>
            <FormRow label="Online Tester Share (%)"><input type="number" min="0" max="100" className={inputCls} value={form.onlineTesterSharePercent} onChange={(e) => setForm({ ...form, onlineTesterSharePercent: Number(e.target.value) })} /></FormRow>
          </div>
        </div>
      </Card>

      <Card>
        <div className="wf-sectionhead"><div><h3>Accounting Policies &amp; Locale</h3></div></div>
        <div className="wf-pad">
          <div className="wf-grid-2">
            <FormRow label="Currency"><input className={inputCls} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} /></FormRow>
            <FormRow label="Business Timezone"><input className={inputCls} value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} /></FormRow>
            <FormRow label="Payment Collection Mode">
              <select className={inputCls} value={form.paymentCollectionMode} onChange={(e) => setForm({ ...form, paymentCollectionMode: e.target.value })}>
                <option value="hybrid">Hybrid (Platform + Direct-to-Teacher)</option>
                <option value="platform">Platform-Collected Only</option>
                <option value="direct_to_teacher">Direct-to-Teacher Only</option>
              </select>
            </FormRow>
            <FormRow label="Revenue Recognition Policy">
              <select className={inputCls} value={form.revenueRecognitionPolicy} onChange={(e) => setForm({ ...form, revenueRecognitionPolicy: e.target.value })}>
                <option value="accrual_on_active">Accrual on Active Allocation</option>
                <option value="cash_on_collection">Cash on Collection</option>
              </select>
            </FormRow>
            <FormRow label="Tuition Billing & Proration Policy">
              <select className={inputCls} value={form.prorationPolicy} onChange={(e) => setForm({ ...form, prorationPolicy: e.target.value })}>
                <option value="anniversary_date">Start-Date Cycle (e.g. 2 Dec → 2 Jan, Full Month)</option>
                <option value="calendar_days">Calendar Month Prorated (activeDays / daysInMonth)</option>
                <option value="exact_30_days">30-Day Standard Prorated (activeDays / 30)</option>
                <option value="calendar_full_carryforward">Calendar Month Full + Next-Month Credit</option>
                <option value="no_proration">Full Month (No Proration)</option>
              </select>
            </FormRow>
            <FormRow label="Default Reporting Period">
              <select className={inputCls} value={form.defaultReportingPeriod} onChange={(e) => setForm({ ...form, defaultReportingPeriod: e.target.value })}>
                <option value="this_month">This Month</option>
                <option value="last_30_days">Last 30 Days</option>
                <option value="this_quarter">This Quarter</option>
                <option value="this_year">This Year</option>
              </select>
            </FormRow>
          </div>
        </div>
      </Card>

      <Card>
        <div className="wf-sectionhead"><div><h3>Expense Categories &amp; Future Revenue Sources</h3></div></div>
        <div className="wf-pad" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <input className={inputCls} style={{ width: 200 }} placeholder="Category name…" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
            <input className={inputCls} style={{ width: 220 }} placeholder="Subcategory name…" value={newSub} onChange={(e) => setNewSub(e.target.value)} />
            <Button type="button" size="sm" variant="outline" onClick={addCategory}><Plus size={14} style={{ marginRight: 4 }} />Add Category</Button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            {(form.customExpenseCategories || []).map((c) => (
              <div key={c.category} className="wf-fin-pos-item" style={{ minWidth: 220 }}>
                <small>{c.category}</small>
                <div className="wf-muted" style={{ fontSize: 12 }}>{(c.subcategories || []).join(', ')}</div>
              </div>
            ))}
          </div>

          <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 12 }}>
            <strong style={{ display: 'block', marginBottom: 8 }}>Future Revenue Sources (Inactive until operational)</strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
              {[
                ['onlineCoursesEnabled', 'Online Courses'],
                ['educationalContentEnabled', 'Educational Content Monetization'],
                ['googleAdsenseEnabled', 'Google AdSense'],
                ['futureAcademicServicesEnabled', 'Future Academic Services'],
              ].map(([k, label]) => (
                <label key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.futureRevenueSources?.[k])}
                    onChange={(e) => setForm({ ...form, futureRevenueSources: { ...form.futureRevenueSources, [k]: e.target.checked } })}
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
        </div>
      </Card>
    </form>
  )
}
