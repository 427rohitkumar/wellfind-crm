import { useState } from 'react'
import { Plus, RefreshCw, Trash2 } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { STATUS_VARIANT, fmtWhen } from '@/pages/tests/testShared'
import { LEVEL_LABEL, TEST_STATUS_LABEL } from '@/services/adminApi'
import { listMyTests, saveMyTestResult } from '@/services/teachingService'

const MAIN_SCORES = [['iqScore', 'Mental ability (IQ)'], ['creativityScore', 'Creativity'], ['academicScore', 'Academic level']]
const actionLabel = (t) => (!t.canEnterResult ? 'View result' : t.report ? 'Continue result' : 'Enter result')

/** Entry (capability) tests allocated to the signed-in teacher: visit the student, then record the scores here. */
export default function TeacherTests() {
  const { data, loading, error, reload } = useLoad(() => listMyTests(), [])
  const [open, setOpen] = useState(null)
  const [success, setSuccess] = useState('')
  const rows = data?.docs || []

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Entry tests</h1>
          <p className="page__description">Assessment tests Wellfind has allocated to you. Visit the student, take the test on paper, then enter the result here.</p>
        </div>
        <div className="page__action"><Button variant="outline" onClick={reload}><RefreshCw size={16} style={{ marginRight: 8 }} />Refresh</Button></div>
      </header>

      <Notice success={success} onClose={() => setSuccess('')} />

      <Card>
        <div className="wf-table-wrap">
          <table className="wf-table">
            <thead><tr><th>Student</th><th>When &amp; where</th><th>Contact</th><th>Status</th><th className="num">Result</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan={5} className="wf-state">Loading…</td></tr>}
              {!loading && error && <tr><td colSpan={5} className="wf-state is-error">{error}</td></tr>}
              {!loading && !error && rows.length === 0 && <tr><td colSpan={5} className="wf-state">No tests are allocated to you yet.</td></tr>}
              {!loading && rows.map((t) => (
                <tr key={t.id}>
                  <td>
                    <div className="wf-cell-title">{t.student?.name || '—'}</div>
                    <div className="wf-cell-sub">{t.student?.studentClass} · {(t.student?.subjects || []).join(', ')}</div>
                  </td>
                  <td>
                    <div className="wf-cell-title">{fmtWhen(t.scheduledAt)}</div>
                    <div className="wf-cell-sub" style={{ maxWidth: 280 }}>{t.venue || t.student?.locality || '—'}</div>
                    {t.schedulingNote && <div className="wf-cell-sub" style={{ maxWidth: 280 }}>{t.schedulingNote}</div>}
                  </td>
                  <td>{t.student?.phoneNumber ? <a href={`tel:${t.student.phoneNumber}`}>{t.student.phoneNumber}</a> : <span className="wf-muted">—</span>}</td>
                  <td><Badge size="sm" variant={STATUS_VARIANT[t.status] || 'neutral'}>{TEST_STATUS_LABEL[t.status] || t.status}</Badge></td>
                  <td>
                    <div className="wf-actions" style={{ justifyContent: 'flex-end' }}>
                      <Button size="sm" variant={t.canEnterResult ? 'primary' : 'outline'} onClick={() => setOpen(t)}>{actionLabel(t)}</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {open?.canEnterResult && <ResultForm test={open} onClose={() => setOpen(null)} onSaved={(text) => { setOpen(null); setSuccess(text); reload() }} />}
      {open && !open.canEnterResult && <ResultView test={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

const asText = (v) => (v === null || v === undefined ? '' : String(v))

function ResultForm({ test, onClose, onSaved }) {
  const r = test.report || {}
  const [form, setForm] = useState({
    iqScore: asText(r.iqScore), creativityScore: asText(r.creativityScore), academicScore: asText(r.academicScore),
    strengths: r.strengths || '', improvementAreas: r.improvementAreas || '', recommendation: r.recommendation || '',
    hoursPerWeek: asText(r.hoursPerWeek), testerNotes: r.testerNotes || '',
  })
  const [extra, setExtra] = useState((r.extraScores || []).map((x) => ({ label: x.label, score: asText(x.score) })))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const setRow = (i, k, v) => setExtra((list) => list.map((x, n) => (n === i ? { ...x, [k]: v } : x)))

  const save = async (submit) => {
    const filled = extra.filter((x) => x.label.trim() || x.score !== '')
    if (filled.some((x) => !x.label.trim() || x.score === '')) return setError('Give every other score both a name and a number.')
    if (submit && !window.confirm('Submit this result? It cannot be changed afterwards.')) return
    setSaving(submit ? 'submit' : 'draft')
    setError('')
    const report = {
      strengths: form.strengths,
      improvementAreas: form.improvementAreas,
      recommendation: form.recommendation,
      testerNotes: form.testerNotes,
      hoursPerWeek: form.hoursPerWeek === '' ? null : Number(form.hoursPerWeek),
      extraScores: filled.map((x) => ({ label: x.label.trim(), score: Number(x.score) })),
    }
    for (const [k] of MAIN_SCORES) if (form[k] !== '') report[k] = Number(form[k])
    try {
      await saveMyTestResult(test.id, { report, submit })
      onSaved(submit ? 'Result submitted.' : 'Draft saved. Submit it when it is complete.')
    } catch (e) {
      setError(e.message)
      setSaving('')
    }
  }

  return (
    <Modal wide title="Entry test result" description={`${test.student?.name || 'Student'} · ${test.student?.studentClass || ''}`} onClose={onClose}>
      <form className="wf-form" onSubmit={(e) => { e.preventDefault(); save(true) }}>
        <Notice error={error} />
        <div className="wf-grid-2" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          {MAIN_SCORES.map(([k, label]) => (
            <FormRow key={k} label={`${label} (0-100)`}><input type="number" min="0" max="100" step="any" required className={inputCls} value={form[k]} onChange={set(k)} /></FormRow>
          ))}
        </div>

        <div className="wf-field">
          <span className="wf-field__label">Other scores (optional)</span>
          {extra.map((x, i) => (
            <div key={i} className="wf-actions" style={{ marginBottom: 8, flexWrap: 'nowrap' }}>
              <input className={inputCls} style={{ flex: 1, minWidth: 0 }} maxLength={60} aria-label="Score name" placeholder="e.g. Memory" value={x.label} onChange={(e) => setRow(i, 'label', e.target.value)} />
              <input type="number" min="0" max="100" step="any" className={inputCls} style={{ width: 120, flex: '0 0 120px' }} aria-label="Score out of 100" placeholder="0-100" value={x.score} onChange={(e) => setRow(i, 'score', e.target.value)} />
              <Button type="button" size="sm" variant="ghost" title="Remove" onClick={() => setExtra((list) => list.filter((_, n) => n !== i))}><Trash2 size={14} /></Button>
            </div>
          ))}
          {extra.length < 10 && <div><Button type="button" size="sm" variant="outline" onClick={() => setExtra((list) => [...list, { label: '', score: '' }])}><Plus size={14} style={{ marginRight: 6 }} />Add a score</Button></div>}
        </div>

        <FormRow label="Guidance for the teacher" hint="Required. Focus areas and how much effort this student needs.">
          <textarea className={inputCls} rows={3} maxLength={2000} required value={form.recommendation} onChange={set('recommendation')} />
        </FormRow>
        <div className="wf-grid-2">
          <FormRow label="Strengths"><textarea className={inputCls} rows={2} maxLength={2000} value={form.strengths} onChange={set('strengths')} /></FormRow>
          <FormRow label="Areas to improve"><textarea className={inputCls} rows={2} maxLength={2000} value={form.improvementAreas} onChange={set('improvementAreas')} /></FormRow>
        </div>
        <div className="wf-grid-2">
          <FormRow label="Suggested hours per week"><input type="number" min="0" max="40" className={inputCls} value={form.hoursPerWeek} onChange={set('hoursPerWeek')} /></FormRow>
          <FormRow label="Your notes"><input className={inputCls} maxLength={2000} value={form.testerNotes} onChange={set('testerNotes')} /></FormRow>
        </div>
        <div className="wf-formfoot">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="button" variant="outline" loading={saving === 'draft'} onClick={() => save(false)}>Save draft</Button>
          <Button type="submit" loading={saving === 'submit'}>Submit result</Button>
        </div>
      </form>
    </Modal>
  )
}

function ResultView({ test, onClose }) {
  const r = test.report || {}
  const scores = [...MAIN_SCORES.map(([k, label]) => ({ label, score: r[k], level: r[k.replace('Score', 'Level')] })), ...(r.extraScores || [])]
  return (
    <Modal wide title="Submitted result" description={`${test.student?.name || 'Student'} · ${test.student?.studentClass || ''}`} onClose={onClose}>
      <dl className="wf-info">
        {scores.map((s) => <div key={s.label}><dt>{s.label}</dt><dd><b>{s.score ?? '—'}</b>{s.level && <span className={`wf-lvl is-${s.level}`}>{LEVEL_LABEL[s.level]}</span>}</dd></div>)}
        {r.hoursPerWeek != null && <div><dt>Suggested effort</dt><dd>{r.hoursPerWeek} hours / week</dd></div>}
      </dl>
      {r.recommendation && <div className="wf-note"><b>Guidance for the teacher</b><p>{r.recommendation}</p></div>}
      {r.strengths && <div className="wf-note"><b>Strengths</b><p>{r.strengths}</p></div>}
      {r.improvementAreas && <div className="wf-note"><b>Areas to improve</b><p>{r.improvementAreas}</p></div>}
      {r.testerNotes && <div className="wf-note"><b>Your notes</b><p>{r.testerNotes}</p></div>}
    </Modal>
  )
}
