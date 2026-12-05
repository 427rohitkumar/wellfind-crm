import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge, Button, Card } from '@/components/ui'
import { Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { testTypeLabel } from '@/pages/admin/paperMeta'
import { getTestHistory } from '@/services/questionPaperService'
import { recordState } from './recordState'
import TestRecordModal from './TestRecordModal'

const percent = (value) => (value === null || value === undefined ? '—' : `${value}%`)
const tone = (value) => (value === null ? 'neutral' : value >= 75 ? 'success' : value >= 40 ? 'warning' : 'danger')
const date = (value) => (value ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')

function Averages({ title, label, rows }) {
  return (
    <Card>
      <div className="wf-cardhead"><h3>{title}</h3></div>
      <div className="wf-table-wrap">
        <table className="wf-table">
          <thead><tr><th>{label}</th><th>Tests</th><th>Marked</th><th className="num">Average</th></tr></thead>
          <tbody>
            {!rows.length && <tr><td colSpan={4} className="wf-state">No test yet.</td></tr>}
            {rows.map((r) => (
              <tr key={r.name}><td>{r.title ?? r.name}</td><td>{r.tests}</td><td>{r.marked}</td><td className="num"><Badge size="sm" variant={tone(r.average)}>{percent(r.average)}</Badge></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

/** Marks of every class test of the teacher's students, with subject-wise and test-type-wise averages. */
export default function TestHistory({ student, onStudent }) {
  const [subject, setSubject] = useState('')
  const [open, setOpen] = useState(null)
  const [msg, setMsg] = useState('')
  const { data, loading, error, reload } = useLoad(() => getTestHistory({ allocationId: student, subject }), [student, subject])
  const rows = data?.docs || []
  const summary = data?.summary

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Notice error={error} success={msg} onClose={() => setMsg('')} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <select className={inputCls} style={{ width: 260 }} aria-label="Student" value={student} onChange={(e) => { setSubject(''); onStudent(e.target.value) }}>
          <option value="">All my students</option>
          {(data?.students || []).map((s) => <option key={s.allocationId} value={s.allocationId}>{[s.name, s.studentClass, s.subject].filter(Boolean).join(' · ')}</option>)}
        </select>
        <select className={inputCls} style={{ width: 180 }} aria-label="History subject" value={subject} onChange={(e) => setSubject(e.target.value)}>
          <option value="">All subjects</option>
          {(data?.subjects || []).map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        {[['Tests', summary?.tests ?? '—'], ['Marked', summary?.marked ?? '—'], ['Average score', percent(summary?.average)]].map(([label, value]) => (
          <Card key={label}>
            <div style={{ padding: '14px 18px' }}>
              <div className="wf-muted" style={{ fontSize: 12 }}>{label}</div>
              <div style={{ fontSize: 22, fontWeight: 700 }}>{value}</div>
            </div>
          </Card>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Averages title="Subject-wise" label="Subject" rows={summary?.bySubject || []} />
        <Averages title="Test type-wise" label="Test type" rows={(summary?.byType || []).map((r) => ({ ...r, title: testTypeLabel(r.name) }))} />
      </div>

      <Card>
        <div className="wf-cardhead"><h3>Test records</h3></div>
        <div className="wf-table-wrap">
          <table className="wf-table">
            <thead><tr><th>Test date</th><th>Student</th><th>Test</th><th>Subject</th><th>Marks</th><th>Score</th><th className="num">Status</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan={7} className="wf-state">Loading…</td></tr>}
              {!loading && !rows.length && <tr><td colSpan={7} className="wf-state">No class test recorded yet.</td></tr>}
              {!loading && rows.map((r) => {
                const state = recordState(r)
                return (
                  <tr key={r.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{date(r.testDate)}</td>
                    <td><Link to={`/teacher/students/${r.allocationId}`}>{r.studentName}</Link><div className="wf-cell-sub">{r.studentClass}</div></td>
                    <td><div className="wf-cell-title">{r.title}</div><div className="wf-cell-sub">{[testTypeLabel(r.testType), r.online ? 'Online' : 'On paper', r.paperCode].filter(Boolean).join(' · ')}</div></td>
                    <td>{r.subject}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{r.marks === null ? '—' : `${r.marks} / ${r.maxMarks ?? '—'}`}</td>
                    <td><Badge size="sm" variant={tone(r.percentage)}>{percent(r.percentage)}</Badge></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', alignItems: 'center' }}>
                        <Badge size="sm" variant={state.variant}>{state.label}</Badge>
                        {r.onlineSubmitted && <Button size="sm" variant="outline" onClick={() => setOpen(r.id)}>Answers</Button>}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {open && <TestRecordModal workId={open} onClose={() => setOpen(null)} onSaved={(text) => { setOpen(null); setMsg(text); reload() }} />}
    </div>
  )
}
