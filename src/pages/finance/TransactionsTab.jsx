import { useState } from 'react'
import { Plus, RotateCcw } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import { FormRow, Modal, Notice, Pager } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { fmtDateIst, fmtInr, listFinanceTransactions, postLedgerAction } from '@/services/financeService'

export default function TransactionsTab({ period, from, to, includeTest, refreshTick }) {
  const [page, setPage] = useState(1)
  const [type, setType] = useState('all')
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [adjModal, setAdjModal] = useState(false)
  const [msg, setMsg] = useState({ error: '', success: '' })

  const { data, loading, error, reload } = useLoad(
    () => listFinanceTransactions({ page, limit: 20, type, status, search, from, to, includeTest }),
    [page, type, status, search, from, to, includeTest, period, refreshTick],
  )

  const rows = data?.docs || []

  const handleReverse = async (row) => {
    const reason = window.prompt(`Reverse transaction ${row.transactionCode}? Enter reason:`)
    if (!reason) return
    try {
      await postLedgerAction({ action: 'reverse', transactionId: row.id, reason })
      setMsg({ error: '', success: `Posted reversal for ${row.transactionCode}.` })
      reload()
    } catch (e) {
      setMsg({ error: e.message, success: '' })
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Notice {...msg} onClose={() => setMsg({ error: '', success: '' })} />

      <Card>
        <div className="wf-sectionhead" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div><h3>Immutable Transaction Ledger</h3><p>{data?.totalDocs ?? 0} ledger entries · no deletions allowed; use reversals/adjustments</p></div>
          <div className="wf-fin-toolbar">
            <input className={inputCls} style={{ width: 200 }} placeholder="Search code, ref, description…" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value) }} />
            <select className={inputCls} style={{ width: 170 }} value={type} onChange={(e) => { setPage(1); setType(e.target.value) }}>
              <option value="all">All types</option>
              <option value="tuition_collection">Tuition Collection</option>
              <option value="teacher_commission">Teacher Commission</option>
              <option value="physical_assessment_collection">Physical Assessment</option>
              <option value="online_assessment_collection">Online Assessment</option>
              <option value="teacher_registration_fee">Teacher Registration</option>
              <option value="teacher_payout">Teacher Payout</option>
              <option value="tester_payout">Tester Payout</option>
              <option value="marketing_expense">Marketing Expense</option>
              <option value="server_expense">Server Expense</option>
              <option value="application_expense">Application Expense</option>
              <option value="operational_expense">Operational Expense</option>
              <option value="refund">Refund</option>
              <option value="reversal">Reversal</option>
              <option value="adjustment">Adjustment</option>
            </select>
            <select className={inputCls} style={{ width: 135 }} value={status} onChange={(e) => { setPage(1); setStatus(e.target.value) }}>
              <option value="all">All statuses</option>
              <option value="settled">Settled</option>
              <option value="pending">Pending</option>
              <option value="refunded">Refunded</option>
              <option value="reversed">Reversed</option>
              <option value="failed">Failed</option>
            </select>
            <Button size="sm" onClick={() => setAdjModal(true)}><Plus size={14} style={{ marginRight: 5 }} />Post Adjustment</Button>
          </div>
        </div>

        <div className="wf-table-wrap">
          <table className="wf-table">
            <thead>
              <tr>
                <th>Txn ID</th>
                <th>Date</th>
                <th>Type</th>
                <th>Source / Mode</th>
                <th>Description</th>
                <th className="num">Gross</th>
                <th className="num">Direct Cost</th>
                <th className="num">Net</th>
                <th>Status</th>
                <th className="num">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={10} style={{ padding: 0 }}><TableLoader columns={10} /></td></tr>}
              {!loading && error && <tr><td colSpan={10} className="wf-state is-error">{error}</td></tr>}
              {!loading && !error && rows.length === 0 && <tr><td colSpan={10} className="wf-state">No ledger transactions found.</td></tr>}
              {!loading && rows.map((r) => (
                <tr key={r.id}>
                  <td className="wf-cell-title">{r.transactionCode} {r.isTestMode && <Badge size="sm" variant="warning">TEST</Badge>}</td>
                  <td>{fmtDateIst(r.transactionDate)}</td>
                  <td>{String(r.transactionType).replace(/_/g, ' ')}</td>
                  <td><div>{r.sourceModule}</div><div className="wf-cell-sub">{r.collectionMode}</div></td>
                  <td><div>{r.description || '—'}</div>{r.referenceId && <div className="wf-cell-sub">Ref: {r.referenceId}</div>}</td>
                  <td className="num">{fmtInr(r.grossAmount)}</td>
                  <td className="num">{fmtInr(r.directCost)}</td>
                  <td className="num"><b>{fmtInr(r.netAmount)}</b></td>
                  <td><Badge size="sm" variant={r.paymentStatus === 'settled' ? 'success' : r.paymentStatus === 'reversed' || r.paymentStatus === 'refunded' ? 'danger' : 'warning'}>{r.paymentStatus}</Badge></td>
                  <td className="num">
                    {r.paymentStatus === 'settled' && r.transactionType !== 'reversal' && (
                      <Button size="sm" variant="outline" onClick={() => handleReverse(r)}><RotateCcw size={13} style={{ marginRight: 4 }} />Reverse</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager data={data} page={page} onPage={setPage} />
      </Card>

      {adjModal && (
        <AdjustmentModal
          onClose={() => setAdjModal(false)}
          onSaved={() => { setAdjModal(false); setMsg({ error: '', success: 'Adjustment entry posted.' }); reload() }}
        />
      )}
    </div>
  )
}

function AdjustmentModal({ onClose, onSaved }) {
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [referenceId, setReferenceId] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErr('')
    try {
      await postLedgerAction({ action: 'adjustment', amount: Number(amount), description, referenceId: referenceId || undefined })
      onSaved()
    } catch (ex) {
      setErr(ex.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title="Post Manual Ledger Adjustment" onClose={onClose}>
      <form onSubmit={submit} className="wf-form">
        <Notice error={err} />
        <FormRow label="Amount (₹, positive or negative)"><input required type="number" step="0.01" className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} /></FormRow>
        <FormRow label="Reference ID"><input className={inputCls} value={referenceId} onChange={(e) => setReferenceId(e.target.value)} /></FormRow>
        <FormRow label="Description / Reason"><textarea required rows={3} className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} /></FormRow>
        <div className="wf-formfoot">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Post Entry</Button>
        </div>
      </form>
    </Modal>
  )
}
