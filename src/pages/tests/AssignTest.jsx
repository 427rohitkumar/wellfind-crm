import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CalendarClock, ChevronLeft, MessageCircle, Users } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { FormRow, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { usePermissions } from '@/hooks/usePermissions'
import { TEST_STATUS_LABEL, assignTest, createOnlineTestLink, listAssignCandidates, listTesters } from '@/services/adminApi'
import { listQuestionPapers } from '@/services/questionPaperService'
import { paperType, subjectLine, typeInfo } from '@/pages/admin/paperMeta'
import { STATUS_VARIANT, fmtWhen } from './testShared'

const modeName = (m) => (m === 'digital' ? 'Online' : 'Offline')

const isPast = (value) => new Date(value).getTime() < Date.now()

/** Why a student cannot be picked for this mode, or '' when they can. */
function blockedReason(row, mode) {
  const t = row.test
  if (!t) return ''
  if (t.status !== 'requested' && t.status !== 'scheduled') return 'Test already conducted'
  if (t.mode !== mode) return `Already has an ${modeName(t.mode).toLowerCase()} test`
  return ''
}

/** Class-wise: pick a published question paper, students, a teacher and a time, and book them together. */
export default function AssignTest() {
  const [params] = useSearchParams()
  const { can } = usePermissions()
  const papers = useLoad(() => listQuestionPapers({ status: 'published', testCategory: 'growth_checkup' }), [])
  const testers = useLoad(() => listTesters(), [])

  const [klass, setKlass] = useState('')
  const [paperId, setPaperId] = useState(params.get('paper') || '')
  const [modeChoice, setModeChoice] = useState('digital')
  const [tester, setTester] = useState('')
  const [when, setWhen] = useState('')
  const [note, setNote] = useState('')
  const [waive, setWaive] = useState(false)
  const [picked, setPicked] = useState({})
  const [venues, setVenues] = useState({})
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState({ ok: '', err: '' })
  const [result, setResult] = useState(null)

  const allPapers = useMemo(() => papers.data?.docs || [], [papers.data])
  const paper = allPapers.find((p) => String(p.id) === paperId)
  // Opened from a paper: its class is preselected until the user picks another.
  const activeClass = klass || (paper && paper.studentClass !== 'All Classes' ? paper.studentClass : '')
  const mode = paper && paper.mode !== 'both' ? paper.mode : modeChoice

  const students = useLoad(() => listAssignCandidates(activeClass ? { class: activeClass } : {}), [activeClass])
  const rows = useMemo(() => students.data?.docs || [], [students.data])
  const classes = [...new Set([...allPapers.map((p) => p.studentClass), activeClass])]
    .filter((c) => c && c !== 'All Classes')
    .sort((x, y) => x.localeCompare(y, undefined, { numeric: true }))
  const paperOptions = allPapers.filter((p) => !activeClass || p.studentClass === activeClass || p.studentClass === 'All Classes')

  const fits = (row) => !paper || paper.studentClass === 'All Classes' || paper.studentClass.toLowerCase() === String(row.studentClass).toLowerCase()
  const reasonFor = (row) => (!fits(row) ? `Paper is for ${paper.studentClass}` : blockedReason(row, mode))
  const selectable = rows.filter((r) => !reasonFor(r))
  const selected = selectable.filter((r) => picked[r.studentEnquiryId])

  if (!can('tests', 'write')) {
    return <div className="page__section"><Notice error="You can view tests but cannot assign them. Switch to a role with Tests write access." /></div>
  }

  const changeClass = (value) => {
    setKlass(value)
    setPaperId('')
    setPicked({})
  }

  const submit = async () => {
    const fail = (err) => setMsg({ ok: '', err })
    if (!paper) return fail('Choose a question paper.')
    if (!tester) return fail('Allocate a teacher.')
    if (!when) return fail('Choose the test date and time.')
    if (isPast(when)) return fail('The test time cannot be in the past.')
    if (!selected.length) return fail('Select at least one student.')
    const missing = mode === 'physical' && selected.find((r) => !(venues[r.studentEnquiryId] ?? r.venue).trim())
    if (missing) return fail(`Add the address for ${missing.name}.`)

    setBusy('assign')
    setMsg({ ok: '', err: '' })
    setResult(null)
    try {
      const res = await assignTest({
        questionPaper: paper.id,
        mode,
        tester: Number(tester),
        scheduledAt: new Date(when).toISOString(),
        schedulingNote: note,
        waivePayment: waive,
        students: selected.map((r) => ({
          studentEnquiryId: r.studentEnquiryId,
          ...(mode === 'physical' ? { venue: (venues[r.studentEnquiryId] ?? r.venue).trim() } : {}),
        })),
      })
      setResult(res)
      setPicked({})
      setMsg({ ok: `${res.scheduled} scheduled, ${res.awaitingPayment} waiting for payment, ${res.failed} failed.`, err: '' })
      students.reload()
    } catch (e) {
      fail(e.message || 'Could not assign the test.')
    } finally {
      setBusy('')
    }
  }

  const sendLink = async (testId) => {
    setBusy(`link-${testId}`)
    try {
      const res = await createOnlineTestLink(testId)
      window.open(res.whatsappUrl, '_blank', 'noopener,noreferrer')
    } catch (e) {
      setMsg({ ok: '', err: e.message || 'Could not create the test link.' })
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <nav className="breadcrumb mb-2">
            <span className="breadcrumb__item">
              <Link to="/admin/tests" className="hover:text-primary transition-colors flex items-center gap-1.5"><ChevronLeft size={14} /> Tests</Link>
            </span>
            <span className="breadcrumb__item" aria-current="page">Assign test</span>
          </nav>
          <h1 className="page__title">Assign &amp; schedule a test</h1>
          <p className="page__description">Pick the class and question paper, choose online or offline, allocate a teacher and set the time for the selected students.</p>
        </div>
      </header>

      <Notice error={msg.err || papers.error || testers.error} success={msg.ok} onClose={() => setMsg({ ok: '', err: '' })} />

      <Card>
        <div className="wf-cardhead"><h3><CalendarClock size={18} />Test details</h3></div>
        <div className="wf-testpad">
          <div className="wf-grid-2">
            <FormRow label="Class">
              <select className={inputCls} value={activeClass} onChange={(e) => changeClass(e.target.value)}>
                <option value="">All classes</option>
                {classes.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </FormRow>
            <FormRow label="Question paper" hint={paper ? [typeInfo(paperType(paper)).label, subjectLine(paper), `${paper.durationMinutes} minutes`, `${paper.totalMarks} marks`].filter(Boolean).join(' · ') : 'Only published Growth Check-up papers are listed.'}>
              <select className={inputCls} value={paperId} onChange={(e) => setPaperId(e.target.value)}>
                <option value="">Select a question paper…</option>
                {paperOptions.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.title} ({[p.studentClass, typeInfo(paperType(p)).label, subjectLine(p)].filter(Boolean).join(', ')})</option>)}
              </select>
            </FormRow>
            <FormRow label="Mode" hint={students.data ? `Fee ₹${students.data.fees[mode]} per student` : ''}>
              <select className={inputCls} value={mode} disabled={Boolean(paper && paper.mode !== 'both')} onChange={(e) => { setModeChoice(e.target.value); setPicked({}) }}>
                <option value="digital">Online</option>
                <option value="physical">Offline (home visit)</option>
              </select>
            </FormRow>
            <FormRow label="Teacher" hint="The test appears on this teacher’s dashboard once scheduled.">
              <select className={inputCls} value={tester} onChange={(e) => setTester(e.target.value)}>
                <option value="">Select a teacher…</option>
                {(testers.data?.docs || []).map((u) => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
              </select>
            </FormRow>
            <FormRow label="Test date & time" hint={mode === 'digital' ? 'The link opens at this time and closes after the paper duration.' : 'The teacher visits at this time.'}>
              <input type="datetime-local" className={inputCls} value={when} onChange={(e) => setWhen(e.target.value)} />
            </FormRow>
            <FormRow label="Note (optional)">
              <input className={inputCls} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
            </FormRow>
          </div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
            <input type="checkbox" checked={waive} onChange={(e) => setWaive(e.target.checked)} />
            Waive the test fee for students who have not paid. Without this, unpaid tests are saved but not scheduled.
          </label>
        </div>
      </Card>

      <Card>
        <div className="wf-sectionhead" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h3><Users size={16} style={{ display: 'inline', marginRight: 6 }} />Students</h3>
            <p>{students.loading ? 'Loading…' : `${selected.length} selected of ${selectable.length} available`}</p>
          </div>
          <Button loading={busy === 'assign'} onClick={submit}>Assign &amp; schedule ({selected.length})</Button>
        </div>
        <div className="wf-table-wrap">
          <table className="wf-table">
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    aria-label="Select all students"
                    checked={selectable.length > 0 && selected.length === selectable.length}
                    onChange={(e) => setPicked(e.target.checked ? Object.fromEntries(selectable.map((r) => [r.studentEnquiryId, true])) : {})}
                  />
                </th>
                <th>Student</th>
                <th>Class</th>
                <th>Current test</th>
                {mode === 'physical' && <th>Address</th>}
              </tr>
            </thead>
            <tbody>
              {students.error && <tr><td colSpan={5} className="wf-state is-error">{students.error}</td></tr>}
              {!students.loading && !students.error && rows.length === 0 && (
                <tr><td colSpan={5} className="wf-state">No students are waiting for a test{activeClass ? ` in ${activeClass}` : ''}. Verified student enquiries (In Progress) appear here.</td></tr>
              )}
              {rows.map((r) => {
                const reason = reasonFor(r)
                return (
                  <tr key={r.studentEnquiryId}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Select ${r.name}`}
                        disabled={Boolean(reason)}
                        checked={!reason && Boolean(picked[r.studentEnquiryId])}
                        onChange={(e) => setPicked({ ...picked, [r.studentEnquiryId]: e.target.checked })}
                      />
                    </td>
                    <td><div className="wf-cell-title">{r.name}</div><div className="wf-cell-sub">{r.phoneNumber} · {r.locality || '—'}</div></td>
                    <td>{r.studentClass}</td>
                    <td>
                      {r.test ? (
                        <>
                          <Link to={`/admin/tests/${r.test.id}`}><Badge size="sm" variant={STATUS_VARIANT[r.test.status] || 'neutral'}>{TEST_STATUS_LABEL[r.test.status]}</Badge></Link>
                          <div className="wf-cell-sub">{modeName(r.test.mode)} · fee {r.test.paymentStatus}{r.test.scheduledAt ? ` · ${fmtWhen(r.test.scheduledAt)}` : ''}</div>
                        </>
                      ) : <span className="wf-muted">No test yet</span>}
                      {reason && <div className="wf-cell-sub">{reason}</div>}
                    </td>
                    {mode === 'physical' && (
                      <td>
                        <input className={inputCls} maxLength={500} disabled={Boolean(reason)} placeholder={r.locality || 'Full address'} value={venues[r.studentEnquiryId] ?? r.venue} onChange={(e) => setVenues({ ...venues, [r.studentEnquiryId]: e.target.value })} />
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {result && (
        <Card>
          <div className="wf-cardhead"><h3>Result</h3></div>
          <div className="wf-table-wrap">
            <table className="wf-table">
              <thead><tr><th>Student</th><th>Outcome</th><th className="num">Action</th></tr></thead>
              <tbody>
                {result.results.map((r) => (
                  <tr key={r.studentEnquiryId}>
                    <td>{r.name || `Enquiry #${r.studentEnquiryId}`}</td>
                    <td>
                      <Badge size="sm" variant={r.outcome === 'scheduled' ? 'success' : r.outcome === 'failed' ? 'danger' : 'warning'}>{r.outcome.replace('_', ' ')}</Badge>
                      {r.message && <div className="wf-cell-sub">{r.message}</div>}
                    </td>
                    <td>
                      <div className="wf-actions" style={{ justifyContent: 'flex-end' }}>
                        {r.testId && <Link to={`/admin/tests/${r.testId}`}>Open test</Link>}
                        {r.outcome === 'scheduled' && mode === 'digital' && (
                          <Button size="sm" variant="outline" loading={busy === `link-${r.testId}`} onClick={() => sendLink(r.testId)}>
                            <MessageCircle size={14} style={{ marginRight: 6 }} />Send link on WhatsApp
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
