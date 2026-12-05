import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarClock, Copy, Eye, KeyRound, Link2, Lock, MessageCircle, Plus, Printer, RefreshCw, Trash2 } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { printQuestionPaper } from '@/pages/admin/printQuestionPaper'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { STATUS_VARIANT, fmtWhen } from '@/pages/tests/testShared'
import { LEVEL_LABEL, TEST_STATUS_LABEL } from '@/services/adminApi'
import { evaluateOnlineTest, generateOnlineTestLink, listMyTests, saveMyTestResult } from '@/services/teachingService'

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

const isOnlineTest = (t) => ['online', 'digital'].includes(String(t?.mode || '').toLowerCase())
const modeLabel = (t) => (isOnlineTest(t) ? 'Online' : 'Offline')
const hasSubmission = (t) => isOnlineTest(t) && t.onlineTest?.submissionStatus === 'submitted'
const earningAmount = (t) => {
  if (typeof t?.teacherEarning === 'number') return t.teacherEarning
  return isOnlineTest(t) ? 9.8 : 79.2
}
const sharePercent = (t) => (typeof t?.testerSharePercent === 'number' ? t.testerSharePercent : isOnlineTest(t) ? 20 : 80)

/** Entry (capability) tests allocated to the signed-in teacher: confirm tests, inspect mode details, and record results. */
export default function TeacherTests() {
  const { data, loading, error, reload } = useLoad(() => listMyTests(), [])
  const [tab, setTab] = useState('pending') // 'pending' (Entry Tests) | 'confirmed' (Confirmed)
  const [modeFilter, setModeFilter] = useState('all') // 'all' | 'offline' | 'online'
  const [confirmedIds, setConfirmedIds] = useState(readConfirmedIds)
  const [detail, setDetail] = useState(null)
  const [open, setOpen] = useState(null)
  const [evalOpen, setEvalOpen] = useState(null)
  const [success, setSuccess] = useState('')
  const { user, switchActiveRole } = useAuth()
  const navigate = useNavigate()

  // A teacher who is also an Assessment Manager can assign tests: that screen lives under the other role.
  const assignAsManager = () => {
    switchActiveRole('assessment_manager')
    // After the role change has redirected out of the teacher routes, otherwise that redirect wins.
    setTimeout(() => navigate('/admin/tests/assign'), 0)
  }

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
        <div className="page__action" style={{ display: 'flex', gap: 8 }}>
          {user?.roles?.includes('assessment_manager') && <Button onClick={assignAsManager}><CalendarClock size={16} style={{ marginRight: 8 }} />Assign test</Button>}
          <Button variant="outline" onClick={reload}><RefreshCw size={16} style={{ marginRight: 8 }} />Refresh</Button>
        </div>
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
                <th>Your Earning</th>
                <th>When &amp; where</th>
                <th>Contact</th>
                <th>Status</th>
                <th className="num">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={7} className="wf-state">Loading…</td></tr>}
              {!loading && error && <tr><td colSpan={7} className="wf-state is-error">{error}</td></tr>}
              {!loading && !error && rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="wf-state">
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
                    <div className="wf-cell-title" style={{ color: t.earningCredited ? '#059669' : '#0f172a' }}>
                      ₹{earningAmount(t)} <span className="wf-muted" style={{ fontWeight: 400 }}>({sharePercent(t)}%)</span>
                    </div>
                    <div className="wf-cell-sub">
                      {t.earningCredited
                        ? (t.testerPayoutStatus === 'paid' ? 'Paid out' : 'Credited · Pending payout')
                        : 'On test completion'}
                    </div>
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
                        <Button size="sm" variant={t.canEnterResult ? 'primary' : 'outline'} onClick={() => (hasSubmission(t) && t.canEnterResult ? setEvalOpen(t) : setOpen(t))}>{hasSubmission(t) && t.canEnterResult ? 'Evaluate answers' : actionLabel(t)}</Button>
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
          onEnterResult={() => {
            const t = detail
            setDetail(null)
            if (hasSubmission(t)) setEvalOpen(t)
            else setOpen(t)
          }}
          onReload={(updatedLink) => {
            if (updatedLink) {
              setDetail((prev) => (prev ? { ...prev, onlineTest: { ...(prev.onlineTest || {}), hasLink: true, token: updatedLink.token, accessPin: updatedLink.accessPin } } : prev))
            }
            reload()
          }}
        />
      )}

      {evalOpen && (
        <OnlineEvaluationModal
          test={evalOpen}
          onClose={() => setEvalOpen(null)}
          onSaved={(text) => { setEvalOpen(null); setSuccess(text); reload() }}
        />
      )}

      {open?.canEnterResult && <ResultForm test={open} onClose={() => setOpen(null)} onSaved={(text) => { setOpen(null); setSuccess(text); reload() }} />}
      {open && !open.canEnterResult && <ResultView test={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

function TestDetailModal({ test, confirmed, onClose, onConfirm, onEnterResult, onReload }) {
  const online = isOnlineTest(test)
  const [linkBusy, setLinkBusy] = useState(false)
  const [linkErr, setLinkErr] = useState('')
  const [copied, setCopied] = useState(false)

  const boxStyle = { background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '14px 16px' }
  const headingStyle = { fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748b', marginBottom: 10 }
  const rowStyle = { display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13, padding: '4px 0' }

  const ot = test.onlineTest || {}
  const webBase = (import.meta.env.VITE_PUBLIC_WEB_URL || (typeof window !== 'undefined' && window.location.hostname === 'localhost' ? 'http://localhost:3000' : 'https://wellfindacademic.com')).replace(/\/+$/, '')
  const testUrl = ot.token ? `${webBase}/test/${ot.token}` : ''
  const phoneDigits = String(test.student?.phoneNumber || '').replace(/\D/g, '')
  const waPhone = phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits

  const handleGenerateLink = async () => {
    setLinkBusy(true)
    setLinkErr('')
    try {
      const res = await generateOnlineTestLink(test.id)
      onReload?.(res)
    } catch (err) {
      setLinkErr(err?.message || 'Could not generate online test link.')
    } finally {
      setLinkBusy(false)
    }
  }

  const handleCopy = () => {
    if (!testUrl) return
    const text = `Wellfind Academic Online Test\nLink: ${testUrl}\nRegistered Mobile: ${test.student?.phoneNumber || ''}\n4-Digit PIN: ${ot.accessPin || ''}`
    navigator.clipboard?.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleWhatsApp = () => {
    if (!testUrl) return
    const msg = `Namaste ${test.student?.name || ''},\nYour Wellfind Academic Online Assessment Test is ready.\n\nTest Time: ${fmtWhen(test.scheduledAt)}\nTest Link: ${testUrl}\nRegistered Mobile: ${test.student?.phoneNumber || ''}\n4-Digit Access PIN: ${ot.accessPin || ''}\n\nNote: The test opens only at the test time and can be submitted once.`
    const url = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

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
            <div style={rowStyle}><span style={{ color: '#64748b' }}>Registered Mobile</span><strong>{test.student?.phoneNumber || '—'}</strong></div>
          </div>

          <div style={boxStyle}>
            <div style={headingStyle}>{online ? 'Online Test Details' : 'Offline Visit Details'}</div>
            <div style={rowStyle}><span style={{ color: '#64748b' }}>Mode</span><strong>{online ? 'Online Assessment' : 'Offline (In-Person)'}</strong></div>
            <div style={rowStyle}>
              <span style={{ color: '#64748b' }}>Your Earning</span>
              <strong style={{ color: '#059669' }}>
                ₹{earningAmount(test)} ({sharePercent(test)}% of ₹{test.fee ?? (online ? 49 : 99)})
              </strong>
            </div>
            <div style={rowStyle}>
              <span style={{ color: '#64748b' }}>Payout Rule</span>
              <span>{test.earningCredited ? (test.testerPayoutStatus === 'paid' ? 'Paid out' : 'Credited — settles with monthly payout') : 'Credited after completing test'}</span>
            </div>
            <div style={rowStyle}><span style={{ color: '#64748b' }}>Date &amp; Time</span><strong>{fmtWhen(test.scheduledAt)}</strong></div>
            {online && ot.window && <div style={rowStyle}><span style={{ color: '#64748b' }}>Link closes</span><strong>{fmtWhen(ot.window.endsAt)} ({ot.window.durationMinutes} min)</strong></div>}
            {online ? (
              <div style={rowStyle}><span style={{ color: '#64748b' }}>Session Note</span><strong>{test.schedulingNote || 'Share secure link & PIN with student'}</strong></div>
            ) : (
              <>
                <div style={rowStyle}><span style={{ color: '#64748b' }}>Venue / Address</span><strong>{test.venue || test.student?.locality || '—'}</strong></div>
                {test.schedulingNote && <div style={rowStyle}><span style={{ color: '#64748b' }}>Visit Note</span><strong>{test.schedulingNote}</strong></div>}
              </>
            )}
          </div>
        </div>

        {/* Question Paper / Online Test Link Section (Teacher Owned) */}
        <div style={boxStyle}>
          <div style={headingStyle}>
            {online ? 'Secure Online Test Link & Student PIN' : 'Assigned Question Paper (Offline Print)'}
          </div>
          {test.questionPaper ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={rowStyle}>
                <span style={{ color: '#64748b' }}>Question Paper</span>
                <strong>{test.questionPaper.code} — {test.questionPaper.title}</strong>
              </div>
              {!confirmed ? (
                <div style={{ fontSize: 12.5, color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '8px 10px' }}>
                  Confirm this test first to unlock {online ? 'the online test link & PIN' : 'question paper printing'}.
                </div>
              ) : !online ? (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Button type="button" size="sm" variant="primary" onClick={() => printQuestionPaper(test.questionPaper)}>
                    <Printer size={14} style={{ marginRight: 6 }} />Print Question Paper
                  </Button>
                </div>
              ) : (
                <>
                  {ot.submissionStatus !== 'submitted' && (
                    <div style={{ fontSize: 12, color: '#475569', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}>
                      Online test questions stay locked until the student submits the test. Share the secure link &amp; PIN below.
                    </div>
                  )}
                  {linkErr && <div style={{ color: '#dc2626', fontSize: 12 }}>{linkErr}</div>}
                  {!ot.token ? (
                    <div>
                      <Button type="button" size="sm" variant="primary" loading={linkBusy} onClick={handleGenerateLink}>
                        <Link2 size={14} style={{ marginRight: 6 }} />Generate Online Test Link &amp; PIN
                      </Button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', background: '#fff', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <KeyRound size={15} style={{ color: '#1f6feb' }} />
                          <span style={{ fontSize: 12, color: '#64748b' }}>4-Digit PIN:</span>
                          <Badge size="sm" variant="info">{ot.accessPin}</Badge>
                        </div>
                        <div style={{ fontSize: 12 }}>
                          <span style={{ color: '#64748b' }}>Student Mobile: </span>
                          <strong>{test.student?.phoneNumber || '—'}</strong>
                        </div>
                        <Badge size="sm" variant={ot.submissionStatus === 'submitted' ? 'success' : 'warning'}>
                          {ot.submissionStatus === 'submitted' ? 'Submitted by Student' : ot.submissionStatus === 'in_progress' ? 'In Progress' : 'Waiting for Student'}
                        </Badge>
                      </div>
                      <div style={{ fontSize: 12, wordBreak: 'break-all', color: '#334155' }}>
                        Link: <a href={testUrl} target="_blank" rel="noreferrer" style={{ color: '#1f6feb', textDecoration: 'underline' }}>{testUrl}</a>
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <Button type="button" size="sm" variant="primary" onClick={handleWhatsApp}>
                          <MessageCircle size={14} style={{ marginRight: 6 }} />Send Link &amp; PIN on WhatsApp
                        </Button>
                        <Button type="button" size="sm" variant="outline" onClick={handleCopy}>
                          <Copy size={14} style={{ marginRight: 6 }} />{copied ? 'Copied!' : 'Copy Link & PIN'}
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: 12.5, color: '#64748b' }}>
              No question paper assigned yet. Admin can assign a published question paper on this test.
            </p>
          )}
        </div>

        <div className="wf-formfoot" style={{ justifyContent: 'flex-end', gap: 8, paddingTop: 6 }}>
          <Button type="button" variant="outline" onClick={onClose}>Close</Button>
          {!confirmed ? (
            <Button type="button" variant="primary" onClick={onConfirm}>Confirm</Button>
          ) : (
            <Button type="button" variant={test.canEnterResult ? 'primary' : 'outline'} onClick={onEnterResult}>
              {online && ot.submissionStatus === 'submitted'
                ? (test.canEnterResult ? 'View & Evaluate Answers' : 'View Submitted Paper')
                : actionLabel(test)}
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

function OnlineEvaluationModal({ test, onClose, onSaved }) {
  const ot = test.onlineTest || {}
  const paper = test.questionPaper || {}
  const sections = Array.isArray(paper.sections) ? paper.sections : []
  const answers = ot.answers || {}
  const locked = test.status === 'report_ready'

  const [marksMap, setMarksMap] = useState(() => ({ ...(ot.subjectiveMarks || {}) }))
  const [result, setResult] = useState(() => ({
    iqScore: asText(test.report?.iqScore), creativityScore: asText(test.report?.creativityScore),
    academicScore: asText(test.report?.academicScore), recommendation: test.report?.recommendation || '',
  }))
  const setField = (k) => (e) => setResult((prev) => ({ ...prev, [k]: e.target.value }))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const save = async (submit) => {
    if (submit && (MAIN_SCORES.some(([k]) => result[k] === '') || !result.recommendation.trim())) {
      return setErr('Enter all three scores and the guidance before finishing the report.')
    }
    if (submit && !window.confirm('Submit this result? It cannot be changed afterwards.')) return
    const report = { recommendation: result.recommendation }
    for (const [k] of MAIN_SCORES) if (result[k] !== '') report[k] = Number(result[k])
    setBusy(true)
    setErr('')
    try {
      await evaluateOnlineTest(test.id, { subjectiveMarks: marksMap, report, submit })
      onSaved(submit ? 'Online test evaluated & report finalized. Your earning is credited!' : 'Evaluation draft saved.')
    } catch (e) {
      setErr(e?.message || 'Failed to save evaluation.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      wide
      title={`Submitted Online Paper — ${test.student?.name || 'Student'}`}
      description={`${paper.code || ''} · Read-only student answers (Objective auto-graded; enter marks for Subjective only)`}
      onClose={onClose}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Notice error={err} onClose={() => setErr('')} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', padding: '10px 14px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 13 }}>
          <Lock size={14} style={{ color: '#475569' }} />
          <span>Student answers are <b>Read-Only</b>.</span>
          <span>Objective Auto-Score: <b>{ot.objectiveScore ?? 0}</b></span>
          {ot.totalScore != null && <span>Total Score: <b>{ot.totalScore} / {ot.maxScore || paper.totalMarks}</b></span>}
        </div>

        <div style={{ maxHeight: '40vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {sections.map((sec, sIdx) => (
            <div key={sIdx} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14 }}>
              <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 10 }}>{sec.title}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {(sec.questions || []).map((qItem, qIdx) => {
                  const key = `${sIdx}_${qIdx}`
                  const isSubj =
                    qItem.questionType === 'subjective' ||
                    ['short_answer', 'long_answer', 'practical'].includes(qItem.subType || qItem.pattern)
                  const given = answers[key]
                  const expected = Array.isArray(qItem.correctOptions) ? qItem.correctOptions : []

                  return (
                    <div key={key} style={{ padding: 10, borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 13 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 6 }}>
                        <div dangerouslySetInnerHTML={{ __html: `<b>Q${qIdx + 1}.</b> ${qItem.prompt || ''}` }} />
                        <Badge size="xs" variant={isSubj ? 'warning' : 'info'}>
                          {isSubj ? `Subjective (${qItem.marks}m)` : `Objective (${qItem.marks}m)`}
                        </Badge>
                      </div>

                      {!isSubj ? (
                        <div style={{ fontSize: 12.5, color: '#334155' }}>
                          <div>
                            Student Answer:{' '}
                            <b>
                              {Array.isArray(given)
                                ? given.map((i) => qItem.options?.[i] ?? i).join(', ') || 'Not answered'
                                : given !== undefined && given !== '' && given !== null
                                  ? (qItem.options?.[Number(given)] ?? given)
                                  : 'Not answered'}
                            </b>
                          </div>
                          {expected.length > 0 && (
                            <div style={{ color: '#059669', marginTop: 2 }}>
                              Correct Answer: {expected.map((i) => qItem.options?.[i] ?? i).join(', ')}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          <div style={{ background: '#fff', padding: '8px 10px', borderRadius: 6, border: '1px solid #cbd5e1', whiteSpace: 'pre-wrap', color: '#0f172a' }}>
                            {given ? String(given) : <span style={{ color: '#94a3b8' }}>No written answer submitted.</span>}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: 12, fontWeight: 600 }}>Marks Given (0–{qItem.marks}):</span>
                            <input
                              type="number"
                              min="0"
                              max={qItem.marks}
                              step="0.5"
                              disabled={locked}
                              className={inputCls}
                              style={{ width: 90 }}
                              value={marksMap[key] ?? ''}
                              onChange={(e) => setMarksMap((prev) => ({ ...prev, [key]: e.target.value }))}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        {!locked && (
          <>
            <div className="wf-grid-2" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
              {MAIN_SCORES.map(([k, label]) => (
                <FormRow key={k} label={`${label} (0-100)`}><input type="number" min="0" max="100" step="any" className={inputCls} value={result[k]} onChange={setField(k)} /></FormRow>
              ))}
            </div>
            <FormRow label="Guidance for the teacher" hint="Needed to finish the report.">
              <textarea className={inputCls} rows={2} maxLength={2000} value={result.recommendation} onChange={setField('recommendation')} />
            </FormRow>
          </>
        )}

        <div className="wf-formfoot" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <Button type="button" variant="outline" onClick={onClose}>Close</Button>
          {!locked && (
            <>
              <Button type="button" variant="outline" loading={busy} onClick={() => save(false)}>Save Marks</Button>
              <Button type="button" variant="primary" loading={busy} onClick={() => save(true)}>Finalize &amp; Submit Report</Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}
