import { useState } from 'react'
import { Badge, Card } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import { Pager } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { listAcademicTests } from '@/services/adminApi'
import { TEST_PERIODS, WORK_STATUS } from '@/services/teachingService'

const STATUS_TONE = { assigned: 'info', submitted: 'warning', graded: 'success', missed: 'neutral' }
const day = (v) => (v ? new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')

/** Weekly, monthly and other academic tests recorded by teaching teachers. Read only for staff. */
export default function AcademicTests() {
  const [period, setPeriod] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const { data, error, loading } = useLoad(() => listAcademicTests({ period, status, page, limit: 10 }), [period, status, page])
  const rows = data?.docs || []

  return (
    <Card>
      <div className="wf-sectionhead" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div><h3>Academic tests</h3><p>{data ? `${data.totalDocs} total · entered by the teaching teacher` : 'Loading…'}</p></div>
        <div className="wf-filterbar" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <select className={inputCls} style={{ width: 'auto' }} value={period} onChange={(e) => { setPeriod(e.target.value); setPage(1) }} aria-label="Period">
            <option value="">All periods</option>
            {TEST_PERIODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <select className={inputCls} style={{ width: 'auto' }} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} aria-label="Status">
            <option value="">All statuses</option>
            {Object.entries(WORK_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
      </div>
      <div className="wf-table-wrap">
        <table className="wf-table">
          <thead><tr><th>Student</th><th>Teacher</th><th>Test</th><th>Period</th><th>Test date</th><th>Status</th><th className="num">Marks</th></tr></thead>
          <tbody>
            {loading && <tr><td colSpan={7} style={{ padding: 0 }}><TableLoader columns={7} /></td></tr>}
            {!loading && error && <tr><td colSpan={7} className="wf-state is-error">{error}</td></tr>}
            {!loading && !error && rows.length === 0 && <tr><td colSpan={7} className="wf-state">No academic tests yet. Teachers add them from the student’s “Assignments &amp; tests” tab.</td></tr>}
            {!loading && rows.map((t) => (
              <tr key={t.id}>
                <td><div className="wf-cell-title">{t.student?.name || '—'}</div><div className="wf-cell-sub">{t.student?.studentClass}</div></td>
                <td>{t.teacher?.name || '—'}</td>
                <td>
                  <div className="wf-cell-title">{t.title}</div>
                  <div className="wf-cell-sub" style={{ maxWidth: 280 }}>{[t.subject, t.description].filter(Boolean).join(' · ')}</div>
                  {t.feedback && <div className="wf-cell-sub" style={{ maxWidth: 280 }}>Feedback: {t.feedback}</div>}
                </td>
                <td style={{ textTransform: 'capitalize' }}>{t.period}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{day(t.testDate)}</td>
                <td><Badge size="sm" variant={STATUS_TONE[t.status] || 'neutral'}>{WORK_STATUS[t.status] || t.status}</Badge></td>
                <td className="num">{t.marks != null ? <><b>{t.marks}{t.maxMarks ? ` / ${t.maxMarks}` : ''}</b>{t.percentage != null && <div className="wf-cell-sub">{t.percentage}%</div>}</> : <span className="wf-muted">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager data={data} page={page} onPage={setPage} />
    </Card>
  )
}
