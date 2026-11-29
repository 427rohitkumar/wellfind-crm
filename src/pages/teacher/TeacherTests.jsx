import { useMemo, useState } from 'react'
import { Eye, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { STATUS_VARIANT, fmtWhen } from '@/pages/tests/testShared'
import { LEVEL_LABEL, TEST_STATUS_LABEL } from '@/services/adminApi'
import { listMyTests, saveMyTestResult } from '@/services/teachingService'

const MAIN_SCORES = [['iqScore', 'Mental ability (IQ)'], ['creativityScore', 'Creativity'], ['academicScore', 'Academic level']]
const actionLabel = (t) => (!t.canEnterResult ? 'View result' : t.report ? 'Continue result' : 'Enter result')
const CONFIRMED_KEY = 'wf_confirmed_entry_tests'

const readConfirmedIds = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(CONFIRMED_KEY) || '[]')
    return Array.isArray(raw) ? raw.map(String) : []
  } catch {
    return []
  }
}

const isOnlineTest = (t) => String(t?.mode || '').toLowerCase() === 'online'
const modeLabel = (t) => (isOnlineTest(t) ? 'Online' : 'Offline')

/** Entry (capability) tests allocated to the signed-in teacher: confirm tests, inspect mode details, and record results. */
export default function TeacherTests() {
  const { data, loading, error, reload } = useLoad(() => listMyTests(), [])
  const [tab, setTab] = useState('pending') // 'pending' (Entry Tests) | 'confirmed' (Confirmed)
  const [modeFilter, setModeFilter] = useState('all') // 'all' | 'offline' | 'online'
  const [confirmedIds, setConfirmedIds] = useState(readConfirmedIds)
  const [detail, setDetail] = useState(null)
  const [open, setOpen] = useState(null)
  const [success, setSuccess] = useState('')

  const allRows = useMemo(() => data?.docs || [], [data])

  const isConfirmed = (t) =>
    t.status === 'conducted' || t.status === 'report_ready' || confirmedIds.includes(String(t.id))

  const confirmTest = (t) => {
    const next = Array.from(new Set([...confirmedIds, String(t.id)]))
    setConfirmedIds(next)
    try { localStorage.setItem(CONFIRMED_KEY, JSON.stringify(next)) } catch { /* ignore */ }
    setDetail(null)
    setSuccess(`Test #${t.id} confirmed and moved to Confirmed tab.`)
  }

  const pendingTests = useMemo(() => allRows.filter((t) => !isConfirmed(t)), [allRows, confirmedIds])
  const confirmedTests = useMemo(() => allRows.filter((t) => isConfirmed(t)), [allRows, confirmedIds])

  const rows = useMemo(() => {
    const base = tab === 'confirmed' ? confirmedTests : pendingTests
    if (modeFilter === 'online') return base.filter(isOnlineTest)
    if (modeFilter === 'offline') return base.filter((t) => !isOnlineTest(t))
    return base
  }, [tab, pendingTests, confirmedTests, modeFilter])

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Entry tests</h1>
          <p className="page__description">Offline &amp; online assessment tests allocated to you. Confirm a test to move it to Confirmed and enter results.</p>
        </div>
        <div className="page__action"><Button variant="outline" onClick={reload}><RefreshCw size={16} style={{ marginRight: 8 }} />Refresh</Button></div>
      </header>

      <Notice success={success} onClose={() => setSuccess('')} />

      <Card>
        <div className="wf-sectionhead" style={{ flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="wf-tabsbar" role="tablist" aria-label="Entry test tabs">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'pending'}
              className={tab === 'pending' ? 'is-on' : ''}
              onClick={() => setTab('pending')}
            >
              Entry Tests ({pendingTests.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'confirmed'}
              className={tab === 'confirmed' ? 'is-on' : ''}
              onClick={() => setTab('confirmed')}
            >
              Confirmed ({confirmedTests.length})
            </button>
          </div>

          <div className="wf-filterbar">
            <select
              className={inputCls}
              style={{ width: 140 }}
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              aria-label="Filter tests by mode"
            >
              <option value="all">All Modes</option>
              <option value="offline">Offline</option>
              <option value="online">Online</option>
            </select>
          </div>
        </div>

        <div className="wf-table-wrap">
          <table className="wf-table wf-table--click">
            <thead>
              <tr>
                <th>Student</th>
                <th>Mode</th>
                <th>When &amp; where</th>
                <th>Contact</th>
                <th>Status</th>
                <th className="num">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={6} className="wf-state">Loading…</td></tr>}
              {!loading && error && <tr><td colSpan={6} className="wf-state is-error">{error}</td></tr>}
              {!loading && !error && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="wf-state">
                    {tab === 'pending' ? 'No pending entry tests.' : 'No confirmed entry tests yet.'}
                  </td>
                </tr>
              )}
              {!loading && rows.map((t) => (
                <tr key={t.id} tabIndex={0} onClick={() => setDetail(t)} onKeyDown={(e) => e.key === 'Enter' && setDetail(t)}>
                  <td>
                    <div className="wf-cell-title">{t.student?.name || '—'}</div>
                    <div className="wf-cell-sub">{t.student?.studentClass} · {(t.student?.subjects || []).join(', ')}</div>
                  </td>
                  <td>
                    <Badge size="sm" variant={isOnlineTest(t) ? 'info' : 'neutral'}>{modeLabel(t)}</Badge>
                  </td>
                  <td>
                    <div className="wf-cell-title">{fmtWhen(t.scheduledAt)}</div>
                    <div className="wf-cell-sub" style={{ maxWidth: 280 }}>
                      {isOnlineTest(t) ? (t.schedulingNote || 'Online session') : (t.venue || t.student?.locality || '—')}
                    </div>
                  </td>
                  <td>{t.student?.phoneNumber ? <a href={`tel:${t.student.phoneNumber}`} onClick={(e) => e.stopPropagation()}>{t.student.phoneNumber}</a> : <span className="wf-muted">—</span>}</td>
                  <td><Badge size="sm" variant={STATUS_VARIANT[t.status] || 'neutral'}>{TEST_STATUS_LABEL[t.status] || t.status}</Badge></td>
                  <td>
                    <div className="wf-actions" style={{ justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
                      <Button size="sm" variant="outline" onClick={() => setDetail(t)}>
                        <Eye size={14} style={{ marginRight: 4 }} />Details
                      </Button>
                      {tab === 'pending' ? (
                        <Button size="sm" variant="primary" onClick={() => confirmTest(t)}>Confirm</Button>
                      ) : (
                        <Button size="sm" variant={t.canEnterResult ? 'primary' : 'outline'} onClick={() => setOpen(t)}>{actionLabel(t)}</Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {detail && (
        <TestDetailModal
          test={detail}
          confirmed={isConfirmed(detail)}
          onClose={() => setDetail(null)}
          onConfirm={() => confirmTest(detail)}
          onEnterResult={() => { const t = detail; setDetail(null); setOpen(t) }}
        />
      )}

      {open?.canEnterResult && <ResultForm test={open} onClose={() => setOpen(null)} onSaved={(text) => { setOpen(null); setSuccess(text); reload() }} />}
      {open && !open.canEnterResult && <ResultView test={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

function TestDetailModal({ test, confirmed, onClose, onConfirm, onEnterResult }) {
  const online = isOnlineTest(test)
  const boxStyle = { background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '14px 16px' }
  const headingStyle = { fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748b', marginBottom: 10 }
  const rowStyle = { display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13, padding: '4px 0' }

  return (
    <Modal wide title={`Entry Test #${test.id}`} description={`${test.student?.name || 'Student'} · ${modeLabel(test)} Test`} onClose={onClose}>
      <div className="wf-form" style={{ gap: 14 }}>
        <div className="wf-summary" style={{ marginBottom: 2 }}>
          <Badge size="sm" variant={online ? 'info' : 'neutral'}>{modeLabel(test)} Test</Badge>
          <Badge size="sm" variant={STATUS_VARIANT[test.status] || 'neutral'}>{TEST_STATUS_LABEL[test.status] || test.status}</Badge>
          <span>Scheduled: {fmtWhen(test.scheduledAt)}</span>
        </div>

        <div className="wf-grid-2" style={{ gap: 14 }}>
          <div style={boxStyle}>
            <div style={headingStyle}>Student Information</div>
            <div style={rowStyle}><span style={{ color: '#64748b' }}>Name</span><strong>{test.student?.name || '—'}</strong></div>
            <div style={rowStyle}><span style={{ color: '#64748b' }}>Class</span><strong>{test.student?.studentClass || '—'}</strong></div>
            <div style={rowStyle}><span style={{ color: '#64748b' }}>Subjects</span><strong>{(test.student?.subjects || []).join(', ') || '—'}</strong></div>
            <div style={rowStyle}><span style={{ color: '#64748b' }}>Contact</span><strong>{test.student?.phoneNumber || '—'}</strong></div>
          </div>

          <div style={boxStyle}>
            <div style={headingStyle}>{online ? 'Online Test Details' : 'Offline Visit Details'}</div>
            <div style={rowStyle}><span style={{ color: '#64748b' }}>Mode</span><strong>{online ? 'Online Assessment' : 'Offline (In-Person)'}</strong></div>
            <div style={rowStyle}><span style={{ color: '#64748b' }}>Date &amp; Time</span><strong>{fmtWhen(test.scheduledAt)}</strong></div>
            {online ? (
              <div style={rowStyle}><span style={{ color: '#64748b' }}>Session Note</span><strong>{test.schedulingNote || 'Conduct test online as scheduled'}</strong></div>
            ) : (
              <>
                <div style={rowStyle}><span style={{ color: '#64748b' }}>Venue / Address</span><strong>{test.venue || test.student?.locality || '—'}</strong></div>
                {test.schedulingNote && <div style={rowStyle}><span style={{ color: '#64748b' }}>Visit Note</span><strong>{test.schedulingNote}</strong></div>}
              </>
            )}
          </div>
        </div>

        <div className="wf-formfoot" style={{ justifyContent: 'flex-end', gap: 8, paddingTop: 6 }}>
          <Button type="button" variant="outline" onClick={onClose}>Close</Button>
          {!confirmed ? (
            <Button type="button" variant="primary" onClick={onConfirm}>Confirm</Button>
          ) : (
            <Button type="button" variant={test.canEnterResult ? 'primary' : 'outline'} onClick={onEnterResult}>
              {actionLabel(test)}
            </Button>
          )}
        </div>
      </div>
    </Modal>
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
