import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Copy, Eye, Library, MessageCircle, PenLine, Pencil, Plus, Printer, RefreshCw, Trash2 } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import PaperContent from '@/pages/admin/PaperContent'
import { BOARDS, LIBRARY_STATUS, TEST_CATEGORIES, TEST_TYPES, categoryInfo, categoryOf, chapterLine, detailLabel, statusInfo, subjectLine } from '@/pages/admin/paperMeta'
import { printQuestionPaper } from '@/pages/admin/printQuestionPaper'
import { conductPaper, deleteMyPaper, gradePaperRecord, listMyPapers, sendToLibrary, setStudentBoard } from '@/services/questionPaperService'
import { recordState } from './recordState'
import TestHistory from './TestHistory'
import TestRecordModal from './TestRecordModal'

const unique = (list) => [...new Set(list.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
const today = () => new Date().toLocaleDateString('en-CA')
const when = (iso) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
/** Answers submitted online are marked from the answers, not typed in here. */
const isSubmittedOnline = (record) => record.online?.submitted

/** Link and PIN of an online test, to send to the student. */
function OnlineLink({ online, onCopied, onError }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`Test link: ${online.testUrl}\nRegistered mobile: ${online.studentPhone}\nAccess PIN: ${online.accessPin}`)
      onCopied('Link and PIN copied.')
    } catch {
      onError(`Could not copy. Link: ${online.testUrl} · PIN: ${online.accessPin}`)
    }
  }
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: 12, marginTop: 4 }}>
      <span className="wf-muted">Online{online.window ? ` · ${when(online.window.startsAt)}` : ''} · PIN {online.accessPin}{online.window?.state === 'expired' ? ' · time over' : ''}</span>
      <Button size="sm" variant="ghost" onClick={copy}><Copy size={13} style={{ marginRight: 4 }} />Copy link</Button>
      <Button size="sm" variant="ghost" onClick={() => window.open(online.whatsappUrl, '_blank', 'noopener,noreferrer')}><MessageCircle size={13} style={{ marginRight: 4 }} />WhatsApp</Button>
    </div>
  )
}

/** One recorded test: marks typed in for a paper test, saved by itself for an online one. */
function Record({ record, name, onSaved, onError, onNote, onAnswers }) {
  const [marks, setMarks] = useState(record.marks ?? '')
  const [saving, setSaving] = useState(false)

  const state = recordState({ ...record, online: Boolean(record.online), onlineSubmitted: record.online?.submitted })

  const save = async () => {
    const value = Number(marks)
    if (marks === '' || Number.isNaN(value) || value < 0 || (record.maxMarks && value > record.maxMarks)) {
      return onError(`Enter marks between 0 and ${record.maxMarks}.`)
    }
    setSaving(true)
    try {
      await gradePaperRecord(record.allocationId, record.id, value)
      onSaved(`Marks saved for ${name}.`)
    } catch (e) {
      onError(e.message || 'Could not save the marks.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <tr>
      <td>
        <Link to={`/teacher/students/${record.allocationId}`}>{name}</Link>
        {record.online && !record.online.submitted && record.status !== 'graded' && <OnlineLink online={record.online} onCopied={onNote} onError={onError} />}
      </td>
      <td>{record.testDate || '—'}</td>
      <td><Badge size="sm" variant={state.variant}>{state.label}</Badge></td>
      <td>{record.percentage === null ? '—' : <b>{record.percentage}%</b>}</td>
      <td>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'flex-end' }}>
          {isSubmittedOnline(record) ? (
            <>
              <span>{record.marks === null ? '—' : record.marks} <span className="wf-muted">/ {record.maxMarks}</span></span>
              <Button size="sm" variant={record.status === 'graded' ? 'outline' : 'primary'} onClick={() => onAnswers(record.id)}>{record.status === 'graded' ? 'Answers' : 'Check answers'}</Button>
            </>
          ) : (
            <>
              <input type="number" min="0" max={record.maxMarks || undefined} className={inputCls} style={{ width: 90 }} aria-label={`Marks for ${name}`} value={marks} onChange={(e) => setMarks(e.target.value)} />
              <span className="wf-muted">/ {record.maxMarks}</span>
              <Button size="sm" variant="outline" loading={saving} onClick={save}>Save</Button>
            </>
          )}
        </div>
      </td>
    </tr>
  )
}

/** Students without a school board see papers of every board, so ask for it once. */
function MissingBoards({ students, onSaved, onError }) {
  const missing = students.filter((s) => s.canRecord && !s.board)
  if (!missing.length) return null
  const save = async (student, board) => {
    try {
      await setStudentBoard(student.allocationId, board)
      onSaved(`${student.name}: ${board} saved.`)
    } catch (e) {
      onError(e.message || 'Could not save the board.')
    }
  }
  return (
    <div style={{ padding: '10px 14px', marginBottom: 14, borderRadius: 10, background: '#fffbeb', border: '1px solid #fde68a', fontSize: 13 }}>
      <b>Choose the school board</b> so you see the right papers for each student.
      {missing.map((s) => (
        <div key={s.allocationId} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginTop: 8 }}>
          <span style={{ minWidth: 220 }}>{[s.name, s.studentClass, s.subject].filter(Boolean).join(' · ')}</span>
          <select className={inputCls} style={{ width: 160 }} aria-label={`Board of ${s.name}`} value="" onChange={(e) => e.target.value && save(s, e.target.value)}>
            <option value="">Choose board</option>
            {BOARDS.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
      ))}
    </div>
  )
}

const madeBy = (p) => (p.mine ? 'My paper' : p.inLibrary ? 'Library' : 'From Wellfind')

function TakeTestModal({ paper, students, onClose, onDone }) {
  const [picked, setPicked] = useState({})
  const [date, setDate] = useState(today)
  const [mode, setMode] = useState('offline')
  const [at, setAt] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const pending = new Set(paper.records.filter((r) => r.status === 'assigned').map((r) => r.allocationId))
  // A library paper is only for the students it suits; own and given papers can go to anyone, suited ones first.
  const anyStudent = paper.mine || paper.assigned
  const fits = new Set(paper.fits)
  const list = students.filter((s) => s.canRecord && (anyStudent || fits.has(s.allocationId))).sort((a, b) => Number(fits.has(b.allocationId)) - Number(fits.has(a.allocationId)))
  const takenOn = (id) => paper.records.find((r) => r.allocationId === id && r.status !== 'assigned')
  const ids = list.filter((s) => picked[s.allocationId]).map((s) => s.allocationId)

  const submit = async () => {
    if (!ids.length) return setError('Choose at least one student.')
    if (mode === 'online' && !at) return setError('Choose the date and time of the online test.')
    setSaving(true)
    setError('')
    try {
      const res = await conductPaper(paper.id, mode === 'online' ? { allocationIds: ids, mode, scheduledAt: new Date(at).toISOString() } : { allocationIds: ids, testDate: date || null })
      const added = `Test added for ${res.created} student${res.created === 1 ? '' : 's'}.`
      onDone(mode === 'online' ? `${added} Send each student the link and PIN below.` : `${added} Print the paper, then enter the marks after checking.`)
    } catch (e) {
      setError(e.message || 'Could not add the test.')
      setSaving(false)
    }
  }

  return (
    <Modal title="Take this test" description={`${paper.title} · ${paper.studentClass} · ${paper.totalMarks} marks`} onClose={onClose}>
      <Notice error={error} onClose={() => setError('')} />
      {categoryOf(paper) === 'academic' && (
        <div className="wf-presets" style={{ marginTop: 0, marginBottom: 10 }}>
          {[['offline', 'On paper (printed)'], ['online', 'Online']].map(([k, l]) => <button key={k} type="button" aria-pressed={mode === k} className={mode === k ? 'is-on' : ''} onClick={() => setMode(k)}>{l}</button>)}
        </div>
      )}
      {mode === 'online' ? (
        <FormRow label="Opens at" hint={`The link opens at this time for ${paper.durationMinutes} minutes. Marks of choice questions are saved automatically.`}>
          <input type="datetime-local" className={inputCls} value={at} onChange={(e) => setAt(e.target.value)} />
        </FormRow>
      ) : (
        <FormRow label="Test date"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></FormRow>
      )}
      <div style={{ fontSize: 12, fontWeight: 700, margin: '12px 0 6px' }}>Your students</div>
      <div style={{ maxHeight: 260, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 10 }}>
        {!list.length && <p className="wf-muted" style={{ padding: 12, margin: 0 }}>You have no accepted or active student yet.</p>}
        {list.map((s) => (
          <label key={s.allocationId} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '9px 12px', borderBottom: '1px solid #f1f5f9' }}>
            <input type="checkbox" disabled={pending.has(s.allocationId)} checked={Boolean(picked[s.allocationId])} onChange={(e) => setPicked({ ...picked, [s.allocationId]: e.target.checked })} />
            <span>
              <span style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>{s.name}</span>
              <span className="wf-muted" style={{ fontSize: 12 }}>{[s.studentClass, s.board, s.subject].filter(Boolean).join(' · ')}{pending.has(s.allocationId) ? ' · already added, marks pending' : ''}</span>
              {!pending.has(s.allocationId) && takenOn(s.allocationId) && <span style={{ display: 'block', fontSize: 12, color: '#b45309' }}>Already took this paper{takenOn(s.allocationId).testDate ? ` on ${takenOn(s.allocationId).testDate}` : ''}. The questions are the same.</span>}
            </span>
          </label>
        ))}
      </div>
      <div className="wf-formfoot" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="button" loading={saving} onClick={submit}>Add test ({ids.length})</Button>
      </div>
    </Modal>
  )
}

/** The teacher's own papers and the ones Wellfind gave them, with the results of their students. */
export default function TeacherTestPapers() {
  const navigate = useNavigate()
  const { state: routeState } = useLocation()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'results' ? 'results' : 'papers'
  const [answers, setAnswers] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const { data, loading, error, reload } = useLoad(() => listMyPapers(), [])
  const papers = useMemo(() => data?.docs || [], [data])
  const students = data?.students || []
  const [filters, setFilters] = useState({ q: '', from: 'all', category: 'all', klass: 'all', subject: 'all', testType: 'all' })
  const [view, setView] = useState(null)
  const [take, setTake] = useState(null)
  const [open, setOpen] = useState(null)
  const [msg, setMsg] = useState({ error: '', success: routeState?.success || '' })
  const [sharing, setSharing] = useState(null)
  // "Use this paper" from the editor opens the test dialog here.
  const [asked, setAsked] = useState(routeState?.take || null)
  const taking = take || papers.find((p) => p.id === asked && p.status === 'published') || null
  const closeTake = () => { setTake(null); setAsked(null) }

  const set = (key) => (e) => setFilters((prev) => ({ ...prev, [key]: e.target.value }))
  const shown = papers.filter((p) =>
    (filters.from === 'all' || (filters.from === 'mine' ? p.mine : filters.from === 'library' ? !p.mine && p.inLibrary : !p.mine && !p.inLibrary)) &&
    (filters.category === 'all' || categoryOf(p) === filters.category) &&
    (filters.klass === 'all' || p.studentClass === filters.klass) &&
    (filters.subject === 'all' || p.subject === filters.subject) &&
    (filters.testType === 'all' || (categoryOf(p) === 'academic' && p.testType === filters.testType)) &&
    `${p.code} ${p.title} ${p.studentClass} ${p.board} ${p.subject} ${chapterLine(p)} ${p.topic}`.toLowerCase().includes(filters.q.trim().toLowerCase()))
  const nameOf = (id) => students.find((s) => s.allocationId === id)?.name || 'Student'

  const share = async (paper) => {
    setSharing(paper.id)
    try {
      await sendToLibrary(paper.id)
      done(`“${paper.title}” sent to the Assessment Manager for the library.`)
    } catch (e) {
      setMsg({ error: e.message || 'Could not send the paper.', success: '' })
    } finally {
      setSharing(null)
    }
  }

  const done = (success) => {
    closeTake()
    setMsg({ error: '', success })
    reload()
  }
  const remove = async () => {
    setDeleting(true)
    try {
      await deleteMyPaper(removing.id)
      done(`Deleted “${removing.title}”.`)
    } catch (e) {
      setMsg({ error: e.message || 'Could not delete the paper.', success: '' })
    } finally {
      setDeleting(false)
      setRemoving(null)
    }
  }

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Test Papers</h1>
          <p className="page__description">Library papers for your students’ classes are here already. Take a test on paper or online, or make your own paper.</p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="outline" onClick={reload} disabled={loading}><RefreshCw size={15} style={{ marginRight: 6 }} />Refresh</Button>
          <Button onClick={() => navigate('/teacher/test-papers/create')}><Plus size={15} style={{ marginRight: 6 }} />Create Question Paper</Button>
        </div>
      </header>

      <Notice error={msg.error || error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />

      <div className="wf-tabsbar" role="tablist" aria-label="Test papers">
        {[['papers', 'Question papers'], ['results', 'Results & history']].map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setParams(k === 'results' ? { tab: k } : {}, { replace: true })}>{l}</button>
        ))}
      </div>

      {tab === 'results' && <TestHistory student={params.get('student') || ''} onStudent={(id) => setParams(id ? { tab: 'results', student: id } : { tab: 'results' }, { replace: true })} />}

      {tab === 'papers' && <>

      <MissingBoards students={students} onSaved={done} onError={(text) => setMsg({ error: text, success: '' })} />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
        <input type="search" className={inputCls} style={{ flex: '1 1 220px', width: 'auto' }} placeholder="Search title, code, subject or topic…" value={filters.q} onChange={set('q')} />
        <select className={inputCls} style={{ width: 160 }} aria-label="Made by" value={filters.from} onChange={set('from')}>
          <option value="all">All papers</option>
          <option value="mine">My papers</option>
          <option value="library">Library</option>
          <option value="wellfind">Given by Wellfind</option>
        </select>
        <select className={inputCls} style={{ width: 170 }} aria-label="Category" value={filters.category} onChange={set('category')}>
          <option value="all">All categories</option>
          {TEST_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        <select className={inputCls} style={{ width: 140 }} aria-label="Class" value={filters.klass} onChange={set('klass')}>
          <option value="all">All classes</option>
          {unique(papers.map((p) => p.studentClass)).map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className={inputCls} style={{ width: 150 }} aria-label="Subject" value={filters.subject} onChange={set('subject')}>
          <option value="all">All subjects</option>
          {unique(papers.map((p) => p.subject)).map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className={inputCls} style={{ width: 150 }} aria-label="Test type" value={filters.testType} onChange={set('testType')}>
          <option value="all">All test types</option>
          {TEST_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>

      {loading && <p className="wf-muted">Loading…</p>}
      {!loading && !shown.length && (
        <Card><p className="wf-muted" style={{ padding: 18, margin: 0 }}>{papers.length ? 'No paper matches these filters.' : 'No question paper yet. Create your first one.'}</p></Card>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {shown.map((p) => (
          <Card key={p.id}>
            <div style={{ padding: '14px 18px', display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  <strong>{p.title}</strong>
                  <Badge size="sm" variant={categoryInfo(categoryOf(p)).variant}>{categoryInfo(categoryOf(p)).label}</Badge>
                  <Badge size="sm" variant="neutral">{detailLabel(p)}</Badge>
                  <Badge size="sm" variant={!p.mine && p.inLibrary ? 'success' : 'neutral'}>{madeBy(p)}</Badge>
                  {p.mine && LIBRARY_STATUS[p.libraryStatus] && <Badge size="sm" variant={LIBRARY_STATUS[p.libraryStatus].variant}>{LIBRARY_STATUS[p.libraryStatus].label}</Badge>}
                  {p.status !== 'published' && <Badge size="sm" variant={statusInfo(p.status).variant}>{statusInfo(p.status).label}</Badge>}
                </div>
                <div className="wf-muted" style={{ fontSize: 12.5, marginTop: 4 }}>
                  {[p.code, p.board, p.studentClass, subjectLine(p), chapterLine(p), p.academicSession, `${p.durationMinutes} mins`, `${p.totalMarks} marks`].filter(Boolean).join(' · ')}
                </div>
                {p.mine && p.libraryStatus === 'declined' && p.libraryNote && <div style={{ fontSize: 12.5, marginTop: 4, color: '#b45309' }}>Library: {p.libraryNote}</div>}
                {p.status === 'rejected' && p.reviewNote && <div style={{ fontSize: 12.5, marginTop: 4, color: '#b91c1c' }}>Sent back: {p.reviewNote}</div>}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <Button size="sm" variant="outline" onClick={() => setView(p)}><Eye size={14} style={{ marginRight: 4 }} />View &amp; answers</Button>
                <Button size="sm" variant="outline" onClick={() => printQuestionPaper(p)}><Printer size={14} style={{ marginRight: 4 }} />Print</Button>
                {p.status === 'published' && <Button size="sm" onClick={() => setTake(p)}><PenLine size={14} style={{ marginRight: 4 }} />Take test</Button>}
                {p.mine && !p.locked && (
                  <>
                    <Button size="sm" variant="ghost" title="Edit" aria-label={`Edit ${p.title}`} onClick={() => navigate(`/teacher/test-papers/${p.id}/edit`)}><Pencil size={15} /></Button>
                    <Button size="sm" variant="ghost" title="Delete" aria-label={`Delete ${p.title}`} onClick={() => setRemoving(p)}><Trash2 size={15} style={{ color: '#dc2626' }} /></Button>
                  </>
                )}
                {p.mine && p.status === 'published' && p.testCategory === 'academic' && ['none', 'declined'].includes(p.libraryStatus) && (
                  <Button size="sm" variant="outline" loading={sharing === p.id} onClick={() => share(p)}><Library size={14} style={{ marginRight: 4 }} />Send to library</Button>
                )}
                {categoryOf(p) === 'academic' && <Button size="sm" variant="ghost" title="Copy and edit" aria-label={`Copy ${p.title}`} onClick={() => navigate('/teacher/test-papers/create', { state: { copy: p } })}><Copy size={15} /></Button>}
                {p.records.length > 0 && (
                  <Button size="sm" variant="ghost" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
                    Marks ({p.records.filter((r) => r.status === 'graded').length}/{p.records.length})
                  </Button>
                )}
              </div>
            </div>
            {open === p.id && (
              <div className="wf-table-wrap">
                <table className="wf-table">
                  <thead><tr><th>Student</th><th>Test date</th><th>Status</th><th>Score</th><th className="num">Marks</th></tr></thead>
                  <tbody>
                    {p.records.map((r) => (
                      <Record key={`${r.id}-${r.marks}`} record={r} name={nameOf(r.allocationId)} onSaved={done} onError={(text) => setMsg({ error: text, success: '' })} onNote={(text) => setMsg({ error: '', success: text })} onAnswers={setAnswers} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        ))}
      </div>
      </>}

      {answers && <TestRecordModal workId={answers} onClose={() => setAnswers(null)} onSaved={(text) => { setAnswers(null); done(text) }} />}
      <ConfirmModal
        open={Boolean(removing)}
        title="Delete question paper"
        message={removing ? `Delete “${removing.title}”?` : ''}
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={remove}
        onCancel={() => setRemoving(null)}
      />

      {view && (
        <Modal wide title={`${view.code} — ${view.title}`} description={[view.studentClass, subjectLine(view), `${view.durationMinutes} mins`, `${view.totalMarks} marks`].filter(Boolean).join(' · ')} onClose={() => setView(null)}>
          <PaperContent paper={view} answers />
        </Modal>
      )}
      {taking && <TakeTestModal key={taking.id} paper={taking} students={students} onClose={closeTake} onDone={(text) => { setOpen(taking.id); done(text) }} />}
    </div>
  )
}
