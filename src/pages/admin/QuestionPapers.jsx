import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { BookOpen, CalendarClock, ChevronLeft, ChevronRight, Eye, MonitorPlay, Pencil, Plus, Printer, RefreshCw, Search, Trash2, UserPlus, X } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { usePermissions } from '@/hooks/usePermissions'
import { deleteQuestionPaper, listQuestionPapers } from '@/services/questionPaperService'
import LibraryModal from './LibraryModal'
import ReviewModal from './ReviewModal'
import AssignTeachersModal from './AssignTeachersModal'
import PaperContent from './PaperContent'
import { openWebPreview } from './openWebPreview'
import { ACADEMIC_CLASSES, BOARDS, LIBRARY_STATUS, MODE_LABELS, PAPER_TYPES, TEST_CATEGORIES, TEST_TYPES, PAPER_STATUS, categoryInfo, categoryOf, chapterLine, detailLabel, paperType, statusInfo, subjectLine } from './paperMeta'
import { printQuestionPaper } from './printQuestionPaper'

const CLASS_OPTIONS = [...ACADEMIC_CLASSES, 'All Classes']
const PAGE_SIZE = 25
const SORTS = [
  { value: 'recent', label: 'Recently updated' },
  { value: 'class', label: 'Class' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'code', label: 'Code' },
]
const compare = (a, b) => String(a || '').localeCompare(String(b || ''), undefined, { numeric: true })
const unique = (list) => [...new Set(list.filter(Boolean))].sort(compare)

export default function QuestionPapers() {
  const navigate = useNavigate()
  const { can } = usePermissions()
  const { data, loading, error, reload } = useLoad(() => listQuestionPapers(), [])
  // Filters live in the address, so dashboard links open filtered and Back keeps them.
  const [params, setParams] = useSearchParams()
  const get = (key) => params.get(key) || 'all'
  const q = params.get('q') || ''
  const category = get('category')
  const klass = get('class')
  const subject = get('subject')
  const testType = get('testType')
  const session = get('session')
  const area = get('type')
  const status = get('status')
  const board = get('board')
  const library = get('library')
  const teacher = get('teacher')
  const sort = params.get('sort') || 'recent'
  const page = Math.max(1, Number(params.get('page') || 1))

  const update = (changes) => {
    const next = new URLSearchParams(params)
    if (!('page' in changes)) next.delete('page')
    for (const [key, value] of Object.entries(changes)) {
      if (!value || value === 'all') next.delete(key)
      else next.set(key, String(value))
    }
    setParams(next, { replace: true })
  }

  const [preview, setPreview] = useState(null)
  const [assigning, setAssigning] = useState(null)
  const [reviewing, setReviewing] = useState(null)
  const [shelving, setShelving] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [msg, setMsg] = useState({ error: '', success: '' })

  const all = useMemo(() => data?.docs || [], [data])
  const subjects = unique(all.map((d) => d.subject))
  const sessions = unique(all.map((d) => d.academicSession))
  const waiting = all.filter((d) => d.status === 'pending_review')
  const requests = all.filter((d) => d.libraryStatus === 'requested')
  const teachers = [...new Map(all.flatMap((d) => d.teachers || []).map((t) => [String(t.id), t])).values()].sort((a, b) => compare(a.name, b.name))

  const matchesExceptCategory = (d) => {
    if (klass !== 'all' && d.studentClass !== klass) return false
    if (status !== 'all' && d.status !== status) return false
    if (board !== 'all' && d.board !== board) return false
    if (library === 'in' && !d.inLibrary) return false
    if (library === 'requested' && d.libraryStatus !== 'requested') return false
    if (library === 'teacher' && !(d.owner && !d.inLibrary)) return false
    if (subject !== 'all' && d.subject !== subject) return false
    if (testType !== 'all' && !(categoryOf(d) === 'academic' && d.testType === testType)) return false
    if (session !== 'all' && d.academicSession !== session) return false
    if (area !== 'all' && !(categoryOf(d) === 'growth_checkup' && paperType(d) === area)) return false
    if (teacher === 'none' && d.teachers?.length) return false
    if (teacher === 'any' && !d.teachers?.length) return false
    if (!['all', 'none', 'any'].includes(teacher) && !d.teachers?.some((t) => String(t.id) === teacher)) return false
    const haystack = `${d.code} ${d.title} ${d.studentClass} ${d.board || ''} ${d.subject || ''} ${chapterLine(d)} ${d.topic || ''} ${d.owner?.name || ''} ${detailLabel(d)} ${(d.teachers || []).map((t) => t.name).join(' ')}`.toLowerCase()
    return q.trim().toLowerCase().split(/\s+/).every((word) => haystack.includes(word))
  }
  const base = all.filter(matchesExceptCategory)
  const docs = base.filter((d) => category === 'all' || categoryOf(d) === category)
  if (sort === 'class') docs.sort((a, b) => compare(a.studentClass, b.studentClass) || compare(a.subject, b.subject))
  if (sort === 'title') docs.sort((a, b) => compare(a.title, b.title))
  if (sort === 'code') docs.sort((a, b) => compare(a.code, b.code))
  const pages = Math.max(1, Math.ceil(docs.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const visible = docs.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const filtered = [...params.keys()].some((k) => k !== 'sort' && k !== 'page')

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteQuestionPaper(deleteTarget.id)
      setMsg({ error: '', success: `Deleted ${deleteTarget.code}.` })
      setDeleteTarget(null)
      reload()
    } catch (err) {
      setDeleteTarget(null)
      setMsg({ error: err?.message || 'Failed to delete question paper.', success: '' })
    } finally {
      setDeleting(false)
    }
  }

  const webPreview = (doc) => {
    if (!openWebPreview(doc)) setMsg({ error: 'The browser blocked the new tab. Allow pop-ups for the CRM and try again.', success: '' })
  }

  const select = (key, value, label, options, width = 150) => (
    <select className={inputCls} style={{ width }} aria-label={label} value={value} onChange={(e) => update({ [key]: e.target.value })}>
      <option value="all">{label}: All</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
  const plain = (list) => list.map((x) => ({ value: x, label: x }))

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Question Papers</h1>
          <p className="page__description">Published academic papers form the library: teachers see the ones that match their students, without assigning.</p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="outline" onClick={reload} disabled={loading}>
            <RefreshCw size={15} style={{ marginRight: 6 }} />Refresh
          </Button>
          <Button variant="outline" onClick={() => navigate('/admin/question-papers/syllabus')}><BookOpen size={15} style={{ marginRight: 6 }} />Chapters</Button>
          {can('question_papers', 'write') && (
            <>
              <Button variant="outline" onClick={() => navigate('/admin/question-papers/create?category=growth_checkup')}>
                <Plus size={15} style={{ marginRight: 6 }} />Growth Check-up Paper
              </Button>
              <Button variant="primary" onClick={() => navigate('/admin/question-papers/create?category=academic')}>
                <Plus size={15} style={{ marginRight: 6 }} />Academic Paper
              </Button>
            </>
          )}
        </div>
      </header>

      <Notice error={error || msg.error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />

      {waiting.length > 0 && status !== 'pending_review' && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', marginBottom: 14, borderRadius: 10, background: '#eff6ff', border: '1px solid #bfdbfe', fontSize: 13 }}>
          <span><b>{waiting.length}</b> teacher paper{waiting.length === 1 ? ' is' : 's are'} waiting for approval.</span>
          {can('question_papers', 'write') && <Button size="sm" onClick={() => setParams({ status: 'pending_review' }, { replace: true })}>Show them</Button>}
        </div>
      )}

      {requests.length > 0 && library !== 'requested' && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', marginBottom: 14, borderRadius: 10, background: '#f0fdf4', border: '1px solid #bbf7d0', fontSize: 13 }}>
          <span><b>{requests.length}</b> teacher paper{requests.length === 1 ? ' was' : 's were'} sent to the library.</span>
          {can('question_papers', 'write') && <Button size="sm" onClick={() => setParams({ library: 'requested' }, { replace: true })}>Show them</Button>}
        </div>
      )}

      <div className="wf-tabsbar" role="tablist" aria-label="Paper category">
        {[{ value: 'all', label: 'All Papers' }, ...TEST_CATEGORIES].map((c) => (
          <button
            key={c.value}
            type="button"
            role="tab"
            aria-selected={category === c.value}
            className={category === c.value ? 'is-on' : ''}
            onClick={() => update({ category: c.value, ...(c.value === 'academic' ? { type: '' } : {}), ...(c.value === 'growth_checkup' ? { subject: '', testType: '', session: '' } : {}) })}
          >
            {c.label} ({base.filter((d) => c.value === 'all' || categoryOf(d) === c.value).length})
          </button>
        ))}
      </div>

      <Card>
        <div className="wf-sectionhead" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', width: '100%' }}>
            <div style={{ position: 'relative', flex: '1 1 100%' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
              <input
                type="search"
                className={inputCls}
                style={{ paddingLeft: 32, width: '100%' }}
                placeholder="Search by code, title, class, subject, topic, test type or teacher…"
                value={q}
                onChange={(e) => update({ q: e.target.value })}
              />
            </div>
            {select('class', klass, 'Class', plain(CLASS_OPTIONS))}
            {category !== 'growth_checkup' && select('board', board, 'Board', plain(BOARDS))}
            {category !== 'growth_checkup' && select('subject', subject, 'Subject', plain(subjects), 170)}
            {category !== 'growth_checkup' && select('library', library, 'Library', [{ value: 'in', label: 'In library' }, { value: 'requested', label: 'Waiting for library' }, { value: 'teacher', label: 'Teacher’s own' }], 190)}
            {category !== 'growth_checkup' && select('testType', testType, 'Test type', TEST_TYPES, 170)}
            {category !== 'growth_checkup' && select('session', session, 'Session', plain(sessions))}
            {category !== 'academic' && select('type', area, 'Area', PAPER_TYPES, 160)}
            {select('status', status, 'Status', Object.entries(PAPER_STATUS).map(([value, info]) => ({ value, label: info.label })), 200)}
            {select('teacher', teacher, 'Teacher', [{ value: 'any', label: 'Assigned' }, { value: 'none', label: 'Not assigned' }, ...teachers.map((t) => ({ value: String(t.id), label: t.name }))], 180)}
            <select className={inputCls} style={{ width: 175 }} aria-label="Sort by" value={sort} onChange={(e) => update({ sort: e.target.value === 'recent' ? '' : e.target.value })}>
              {SORTS.map((x) => <option key={x.value} value={x.value}>Sort: {x.label}</option>)}
            </select>
            {filtered && (
              <Button size="sm" variant="ghost" onClick={() => setParams({}, { replace: true })}><X size={14} style={{ marginRight: 4 }} />Clear filters</Button>
            )}
          </div>
        </div>

        <div className="wf-table-wrap">
          <table className="wf-table">
            <thead>
              <tr>
                <th>Paper</th>
                <th>Class</th>
                <th>Category</th>
                <th>Teachers</th>
                <th>Status</th>
                <th className="num">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={6} className="wf-state">Loading…</td></tr>}
              {!loading && docs.length === 0 && (
                <tr><td colSpan={6} className="wf-state">{all.length ? 'No paper matches these filters.' : 'No question papers yet.'}</td></tr>
              )}
              {!loading && visible.map((doc) => {
                const growth = categoryOf(doc) === 'growth_checkup'
                const names = (doc.teachers || []).map((t) => t.name)
                return (
                  <tr key={doc.id}>
                    <td style={{ minWidth: 210 }}>
                      <div className="wf-cell-title">{doc.title}</div>
                      <div className="wf-cell-sub" style={{ display: 'block' }}>{[doc.code, doc.board, subjectLine(doc), chapterLine(doc)].filter(Boolean).join(' · ')}</div>
                      {doc.owner && <div className="wf-cell-sub" style={{ display: 'block' }}>By teacher: {doc.owner.name}</div>}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{doc.studentClass}<div className="wf-cell-sub" style={{ display: 'block' }}>{doc.totalMarks} marks</div></td>
                    <td>
                      <Badge size="sm" variant={categoryInfo(categoryOf(doc)).variant}>{categoryInfo(categoryOf(doc)).label}</Badge>
                      <div className="wf-cell-sub">{detailLabel(doc)}{growth ? ` · ${MODE_LABELS[doc.mode] || 'Both'}` : doc.academicSession ? ` · ${doc.academicSession}` : ''}</div>
                    </td>
                    <td title={names.join(', ')}>
                      {names.length ? <span>{names.slice(0, 2).join(', ')}{names.length > 2 ? ` +${names.length - 2}` : ''}</span> : <span className="wf-muted">—</span>}
                    </td>
                    <td>
                      <Badge size="sm" variant={statusInfo(doc.status).variant}>{statusInfo(doc.status).label}</Badge>
                      {doc.owner && LIBRARY_STATUS[doc.libraryStatus] && <div style={{ marginTop: 4 }}><Badge size="sm" variant={LIBRARY_STATUS[doc.libraryStatus].variant}>{LIBRARY_STATUS[doc.libraryStatus].label}</Badge></div>}
                      {!doc.owner && doc.inLibrary && <div className="wf-cell-sub" style={{ display: 'block' }}>In library</div>}
                    </td>
                    <td>
                      <div className="wf-actions" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap', gap: 2 }}>
                        {doc.status === 'pending_review' && can('question_papers', 'write') && (
                          <Button size="sm" onClick={() => setReviewing(doc)}>Review</Button>
                        )}
                        {doc.libraryStatus === 'requested' && can('question_papers', 'write') && (
                          <Button size="sm" onClick={() => setShelving(doc)}>Library request</Button>
                        )}
                        {doc.owner && doc.libraryStatus === 'shared' && can('question_papers', 'write') && (
                          <Button size="sm" variant="ghost" title="Manage in library" aria-label={`Library: ${doc.code}`} onClick={() => setShelving(doc)}><BookOpen size={15} /></Button>
                        )}
                        {doc.status === 'published' && can('question_papers', 'write') && (
                          categoryOf(doc) === 'growth_checkup'
                            ? <Button size="sm" title="Assign to teacher" onClick={() => setAssigning(doc)}><UserPlus size={14} style={{ marginRight: 4 }} />Assign<span className="sr-only"> to teacher</span></Button>
                            : <Button size="sm" variant="ghost" title="Give to a particular teacher (optional)" aria-label="Assign to teacher" onClick={() => setAssigning(doc)}><UserPlus size={15} /></Button>
                        )}
                        {growth && doc.status === 'published' && can('tests', 'write') && (
                          <Button size="sm" variant="ghost" title="Book check-up" aria-label="Book check-up" onClick={() => navigate(`/admin/tests/assign?paper=${doc.id}`)}><CalendarClock size={15} /></Button>
                        )}
                        {growth && (
                          <Button size="sm" variant="ghost" title="Web Preview" aria-label="Web Preview" onClick={() => webPreview(doc)}><MonitorPlay size={15} /></Button>
                        )}
                        <Button size="sm" variant="ghost" title="Print View" aria-label="Print View" onClick={() => setPreview(doc)}><Eye size={15} /></Button>
                        {can('question_papers', 'write') && (
                          <>
                            <Button size="sm" variant="ghost" title="Edit" aria-label="Edit" onClick={() => navigate(`/admin/question-papers/${doc.id}/edit`)}><Pencil size={15} /></Button>
                            <Button size="sm" variant="ghost" title="Delete" aria-label={`Delete ${doc.code}`} onClick={() => setDeleteTarget(doc)}><Trash2 size={15} style={{ color: '#dc2626' }} /></Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {docs.length > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '10px 18px', fontSize: 12.5 }}>
            <span className="wf-muted">Showing {(current - 1) * PAGE_SIZE + 1}–{(current - 1) * PAGE_SIZE + visible.length} of {docs.length}</span>
            {pages > 1 && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Button size="sm" variant="outline" disabled={current === 1} aria-label="Previous page" onClick={() => update({ page: current - 1 })}><ChevronLeft size={14} /></Button>
                <span>Page {current} of {pages}</span>
                <Button size="sm" variant="outline" disabled={current === pages} aria-label="Next page" onClick={() => update({ page: current + 1 })}><ChevronRight size={14} /></Button>
              </div>
            )}
          </div>
        )}
      </Card>

      {reviewing && (
        <ReviewModal paper={reviewing} onClose={() => setReviewing(null)} onSaved={(success) => { setReviewing(null); setMsg({ error: '', success }); reload() }} />
      )}

      {shelving && (
        <LibraryModal paper={shelving} onClose={() => setShelving(null)} onSaved={(success) => { setShelving(null); setMsg({ error: '', success }); reload() }} />
      )}

      {assigning && (
        <AssignTeachersModal paper={assigning} onClose={() => setAssigning(null)} onSaved={(success) => { setAssigning(null); setMsg({ error: '', success }); reload() }} />
      )}

      {preview && (
        <Modal
          wide
          title={`${preview.code} — ${preview.title}`}
          description={[preview.studentClass, subjectLine(preview), `${preview.durationMinutes} mins`, `${preview.totalMarks} marks`].filter(Boolean).join(' · ')}
          onClose={() => setPreview(null)}
        >
          <PaperContent paper={preview} />
          <div className="wf-formfoot" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            {categoryOf(preview) === 'growth_checkup' && (
              <Button type="button" variant="outline" onClick={() => webPreview(preview)}><MonitorPlay size={14} style={{ marginRight: 6 }} />Web Preview</Button>
            )}
            <Button type="button" variant="outline" onClick={() => printQuestionPaper(preview)}><Printer size={14} style={{ marginRight: 6 }} />Print</Button>
            <Button type="button" variant="primary" onClick={() => setPreview(null)}>Close</Button>
          </div>
        </Modal>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Question Paper"
        message={deleteTarget ? `Delete ${deleteTarget.code} (${deleteTarget.title})?` : ''}
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
