import { useState } from 'react'
import { Link } from 'react-router-dom'
import { IndianRupee, RefreshCw } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import {
  fmtInr,
  generateMonthlyCommissions,
  getTeacherCommissions,
  recordTuitionCollection,
} from '@/services/financeService'

const thisMonth = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export default function TeacherCommissionTab({ refreshTick }) {
  const [month, setMonth] = useState(thisMonth())
  const [subTab, setSubTab] = useState('teachers')
  const [collectModal, setCollectModal] = useState(null)
  const [msg, setMsg] = useState({ error: '', success: '' })

  const { data, loading, error, reload } = useLoad(
    () => getTeacherCommissions({ month }),
    [month, refreshTick],
  )

  const handleGenerate = async () => {
    try {
      const res = await generateMonthlyCommissions(month)
      setMsg({ error: '', success: `Generated ${res.createdCount} record(s) for ${month} (${res.skippedCount} skipped/existing).` })
      reload()
    } catch (e) {
      setMsg({ error: e.message, success: '' })
    }
  }

  const t = data?.totals || {}
  const teachers = data?.teachers || []
  const allocations = data?.allocations || []

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Notice {...msg} onClose={() => setMsg({ error: '', success: '' })} />

      <div className="wf-fin-kpi-grid">
        <div className="wf-fin-kpi"><span className="wf-fin-kpi__label">Parent Monthly Tuition</span><div className="wf-fin-kpi__val">{fmtInr(t.parentMonthlyTuition)}</div><div className="wf-fin-kpi__meta"><span>{t.allocationsCount || 0} allocations</span></div></div>
        <div className="wf-fin-kpi"><span className="wf-fin-kpi__label">Teacher Monthly Payable</span><div className="wf-fin-kpi__val">{fmtInr(t.teacherMonthlyPayable)}</div><div className="wf-fin-kpi__meta"><span>{t.teachersCount || 0} teachers</span></div></div>
        <div className="wf-fin-kpi"><span className="wf-fin-kpi__label">Wellfind Commission</span><div className="wf-fin-kpi__val">{fmtInr(t.wellfindCommission)}</div><div className="wf-fin-kpi__meta"><span>Avg {t.avgCommissionPercent ?? 0}%</span></div></div>
        <div className="wf-fin-kpi"><span className="wf-fin-kpi__label">Outstanding Teacher Payable</span><div className="wf-fin-kpi__val">{fmtInr(t.outstandingPayable)}</div><div className="wf-fin-kpi__meta"><span>Paid: {fmtInr(t.totalPaid)}</span></div></div>
      </div>

      <Card>
        <div className="wf-sectionhead" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Button size="sm" variant={subTab === 'teachers' ? 'primary' : 'outline'} onClick={() => setSubTab('teachers')}>By Teacher ({teachers.length})</Button>
            <Button size="sm" variant={subTab === 'allocations' ? 'primary' : 'outline'} onClick={() => setSubTab('allocations')}>By Allocation ({allocations.length})</Button>
          </div>
          <div className="wf-fin-toolbar">
            <input type="month" className={inputCls} style={{ width: 155 }} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} aria-label="Commission month" />
            <Button size="sm" variant="outline" onClick={handleGenerate}><RefreshCw size={14} style={{ marginRight: 5 }} />Generate Month Records</Button>
            <Link to="/admin/payouts/teacher-payments" className="button button--outline button--sm">Open Payouts Ledger</Link>
          </div>
        </div>

        {subTab === 'teachers' ? (
          <div className="wf-table-wrap">
            <table className="wf-table">
              <thead>
                <tr>
                  <th>Teacher</th>
                  <th className="num">Active Students</th>
                  <th className="num">Parent Tuition</th>
                  <th className="num">Teacher Payout</th>
                  <th className="num">Wellfind Commission</th>
                  <th className="num">Comm %</th>
                  <th className="num">Paid</th>
                  <th className="num">Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {loading && <tr><td colSpan={8} style={{ padding: 0 }}><TableLoader columns={8} /></td></tr>}
                {!loading && error && <tr><td colSpan={8} className="wf-state is-error">{error}</td></tr>}
                {!loading && !error && teachers.length === 0 && <tr><td colSpan={8} className="wf-state">No commission records for {month}.</td></tr>}
                {!loading && teachers.map((row) => (
                  <tr key={row.teacherId}>
                    <td className="wf-cell-title">{row.teacherName}</td>
                    <td className="num">{row.activeStudents}</td>
                    <td className="num">{fmtInr(row.parentMonthlyTuition)}</td>
                    <td className="num">{fmtInr(row.agreedTeacherPayout)}</td>
                    <td className="num"><b>{fmtInr(row.wellfindCommission)}</b></td>
                    <td className="num">{row.commissionPercent}%</td>
                    <td className="num">{fmtInr(row.totalPaid)}</td>
                    <td className="num"><b>{fmtInr(row.outstandingPayable)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="wf-table-wrap">
            <table className="wf-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Teacher</th>
                  <th>Days</th>
                  <th className="num">Parent Fee</th>
                  <th className="num">Teacher Payable</th>
                  <th className="num">Commission</th>
                  <th>Collection</th>
                  <th>Payout</th>
                  <th className="num">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading && <tr><td colSpan={9} style={{ padding: 0 }}><TableLoader columns={9} /></td></tr>}
                {!loading && !error && allocations.length === 0 && <tr><td colSpan={9} className="wf-state">No allocation commission records for {month}.</td></tr>}
                {!loading && allocations.map((r) => (
                  <tr key={r.id}>
                    <td><div className="wf-cell-title">{r.studentName}</div><div className="wf-cell-sub">{r.subject}</div></td>
                    <td>{r.teacherName}</td>
                    <td>{r.activeDays}/{r.totalDaysInMonth}</td>
                    <td className="num">{fmtInr(r.parentFee)}</td>
                    <td className="num">{fmtInr(r.teacherPayable)}</td>
                    <td className="num"><b>{fmtInr(r.commission)}</b> <span className="wf-muted">({r.commissionPercent}%)</span></td>
                    <td>
                      <Badge size="sm" variant={r.tuitionCollectionStatus === 'collected' ? 'success' : 'warning'}>{r.tuitionCollectionStatus}</Badge>
                      <div className="wf-cell-sub">{r.collectionMode}</div>
                    </td>
                    <td><Badge size="sm" variant={r.payoutStatus === 'paid' ? 'success' : 'warning'}>{r.payoutStatus}</Badge></td>
                    <td className="num">
                      {r.tuitionCollectionStatus !== 'collected' && (
                        <Button size="sm" variant="outline" onClick={() => setCollectModal(r)}>
                          <IndianRupee size={13} style={{ marginRight: 4 }} />Collect
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {collectModal && (
        <CollectModal
          row={collectModal}
          onClose={() => setCollectModal(null)}
          onSaved={() => { setCollectModal(null); setMsg({ error: '', success: 'Collection recorded in ledger.' }); reload() }}
        />
      )}
    </div>
  )
}

function CollectModal({ row, onClose, onSaved }) {
  const [mode, setMode] = useState(row.collectionMode || 'platform')
  const [amount, setAmount] = useState(String(mode === 'direct_to_teacher' ? row.commission : row.parentFee))
  const [method, setMethod] = useState('upi')
  const [ref, setRef] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErr('')
    try {
      await recordTuitionCollection({ recordId: row.id, collectionMode: mode, amount: Number(amount), paymentMethod: method, referenceId: ref || undefined })
      onSaved()
    } catch (ex) {
      setErr(ex.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title="Record Tuition / Commission Collection" description={`${row.studentName} ↔ ${row.teacherName} (${row.periodMonth})`} onClose={onClose}>
      <form onSubmit={submit} className="wf-form">
        <Notice error={err} />
        <FormRow label="Collection Mode" hint="Direct-to-teacher records only Wellfind's commission as cash received.">
          <select className={inputCls} value={mode} onChange={(e) => {
            const m = e.target.value
            setMode(m)
            setAmount(String(m === 'direct_to_teacher' ? row.commission : row.parentFee))
          }}>
            <option value="platform">Platform-Collected (Wellfind collects parent fee)</option>
            <option value="direct_to_teacher">Direct-to-Teacher (Wellfind collects commission only)</option>
            <option value="hybrid">Hybrid</option>
          </select>
        </FormRow>
        <div className="wf-grid-2">
          <FormRow label="Amount Collected (₹)"><input required type="number" min="1" step="0.01" className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} /></FormRow>
          <FormRow label="Payment Method">
            <select className={inputCls} value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="upi">UPI</option>
              <option value="razorpay">Razorpay</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cash">Cash</option>
            </select>
          </FormRow>
        </div>
        <FormRow label="Reference / UTR"><input className={inputCls} value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Optional transaction reference" /></FormRow>
        <div className="wf-formfoot">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Record Collection</Button>
        </div>
      </form>
    </Modal>
  )
}
