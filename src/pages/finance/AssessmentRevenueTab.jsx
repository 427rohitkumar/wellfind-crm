import { useState } from 'react'
import { Check, RotateCcw } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import { Notice, Pager } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { fmtDateIst, fmtInr, getAssessmentRevenue, updateAssessmentFinance } from '@/services/financeService'

export default function AssessmentRevenueTab({ period, from, to, refreshTick }) {
  const [page, setPage] = useState(1)
  const [mode, setMode] = useState('all')
  const [payStatus, setPayStatus] = useState('all')
  const [msg, setMsg] = useState({ error: '', success: '' })

  const { data, loading, error, reload } = useLoad(
    () => getAssessmentRevenue({ page, limit: 15, mode, paymentStatus: payStatus, from, to }),
    [page, mode, payStatus, from, to, period, refreshTick],
  )

  const phys = data?.physical || {}
  const online = data?.online || {}
  const txns = data?.transactions || {}
  const rows = txns.docs || []

  const handleMarkTesterPaid = async (row) => {
    try {
      await updateAssessmentFinance({ testId: row.assessmentId, action: 'mark_tester_paid' })
      setMsg({ error: '', success: `Tester payout marked paid for #${row.assessmentId}.` })
      reload()
    } catch (e) {
      setMsg({ error: e.message, success: '' })
    }
  }

  const handleRefund = async (row) => {
    const reason = window.prompt(`Enter refund reason for Assessment #${row.assessmentId}:`)
    if (!reason) return
    try {
      await updateAssessmentFinance({ testId: row.assessmentId, action: 'refund', reason })
      setMsg({ error: '', success: `Refund recorded for Assessment #${row.assessmentId}.` })
      reload()
    } catch (e) {
      setMsg({ error: e.message, success: '' })
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Notice {...msg} onClose={() => setMsg({ error: '', success: '' })} />

      <div className="wf-fin-grid-2">
        <Card>
          <div className="wf-sectionhead">
            <div><h3>Physical Assessments</h3><p>Home visit tests (default ₹99 · 50% tester / 50% Wellfind)</p></div>
            <Badge variant="primary">{phys.paidTests ?? 0} / {phys.totalTests ?? 0} paid</Badge>
          </div>
          <div className="wf-fin-pos-grid">
            <div className="wf-fin-pos-item"><small>Total Collection</small><b>{fmtInr(phys.totalCollection)}</b></div>
            <div className="wf-fin-pos-item"><small>Tester Payout</small><b>{fmtInr(phys.testerPayout)}</b></div>
            <div className="wf-fin-pos-item"><small>Wellfind Share</small><b>{fmtInr(phys.wellfindShare)}</b></div>
            <div className="wf-fin-pos-item"><small>Pending Tester Payout</small><b>{fmtInr(phys.pendingTesterPayout)}</b></div>
          </div>
        </Card>

        <Card>
          <div className="wf-sectionhead">
            <div><h3>Online Assessments</h3><p>Digital tests (default ₹49 · 20% tester / 80% Wellfind)</p></div>
            <Badge variant="info">{online.paidTests ?? 0} / {online.totalTests ?? 0} paid</Badge>
          </div>
          <div className="wf-fin-pos-grid">
            <div className="wf-fin-pos-item"><small>Total Collection</small><b>{fmtInr(online.totalCollection)}</b></div>
            <div className="wf-fin-pos-item"><small>Tester Payout</small><b>{fmtInr(online.testerPayout)}</b></div>
            <div className="wf-fin-pos-item"><small>Wellfind Share</small><b>{fmtInr(online.wellfindShare)}</b></div>
            <div className="wf-fin-pos-item"><small>Pending Tester Payout</small><b>{fmtInr(online.pendingTesterPayout)}</b></div>
          </div>
        </Card>
      </div>

      <Card>
        <div className="wf-sectionhead" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div><h3>Assessment Transactions</h3><p>Rates snapshotted at creation; refunds create immutable reversals</p></div>
          <div className="wf-fin-toolbar">
            <select className={inputCls} style={{ width: 150 }} value={mode} onChange={(e) => { setPage(1); setMode(e.target.value) }}>
              <option value="all">All types</option>
              <option value="physical">Physical</option>
              <option value="digital">Online</option>
            </select>
            <select className={inputCls} style={{ width: 150 }} value={payStatus} onChange={(e) => { setPage(1); setPayStatus(e.target.value) }}>
              <option value="all">All payment statuses</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
              <option value="refunded">Refunded</option>
              <option value="failed">Failed</option>
              <option value="waived">Waived</option>
            </select>
          </div>
        </div>

        <div className="wf-table-wrap">
          <table className="wf-table">
            <thead>
              <tr>
                <th>Transaction ID</th>
                <th>Student</th>
                <th>Assessment</th>
                <th className="num">Student Paid</th>
                <th className="num">Tester Share</th>
                <th className="num">Wellfind Share</th>
                <th>Payment</th>
                <th>Tester Payout</th>
                <th>Date</th>
                <th className="num">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={10} style={{ padding: 0 }}><TableLoader columns={10} /></td></tr>}
              {!loading && error && <tr><td colSpan={10} className="wf-state is-error">{error}</td></tr>}
              {!loading && !error && rows.length === 0 && <tr><td colSpan={10} className="wf-state">No assessment records match filters.</td></tr>}
              {!loading && rows.map((r) => (
                <tr key={r.id}>
                  <td className="wf-cell-title">{r.transactionId}</td>
                  <td>{r.studentName}</td>
                  <td>#{r.assessmentId} · {r.assessmentType}</td>
                  <td className="num">{fmtInr(r.studentPayment)}</td>
                  <td className="num">{fmtInr(r.testerShare)} <span className="wf-muted">({r.testerSharePercent}%)</span></td>
                  <td className="num"><b>{fmtInr(r.wellfindShare)}</b></td>
                  <td><Badge size="sm" variant={r.paymentStatus === 'paid' ? 'success' : r.paymentStatus === 'refunded' ? 'danger' : 'warning'}>{r.paymentStatus}</Badge></td>
                  <td><Badge size="sm" variant={r.testerPayoutStatus === 'paid' ? 'success' : 'neutral'}>{r.testerPayoutStatus}</Badge></td>
                  <td>{fmtDateIst(r.paymentDate)}</td>
                  <td className="num">
                    <div className="wf-actions">
                      {r.paymentStatus === 'paid' && r.testerPayoutStatus !== 'paid' && (
                        <Button size="sm" variant="outline" onClick={() => handleMarkTesterPaid(r)}><Check size={13} style={{ marginRight: 4 }} />Pay Tester</Button>
                      )}
                      {r.paymentStatus === 'paid' && (
                        <Button size="sm" variant="outline" onClick={() => handleRefund(r)}><RotateCcw size={13} style={{ marginRight: 4 }} />Refund</Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager data={txns} page={page} onPage={setPage} />
      </Card>
    </div>
  )
}
