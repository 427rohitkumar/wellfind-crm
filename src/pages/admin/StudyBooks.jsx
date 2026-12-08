import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, Plus, Search } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { addStudyChapters, listBooks } from '@/services/studyMaterialService'
import BookCover from './BookCover'
import { SUBJECT_SUGGESTIONS } from './paperMeta'
import { STUDY_BOARDS, STUDY_CLASSES } from './studyMaterialsData'

const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`

const place = (b) => new URLSearchParams({ board: b.board, studentClass: b.studentClass, subject: b.subject }).toString()

/**
 * The books: one per board, class and subject. Content Managers build and manage them; teachers read the
 * books of their students' class, board and subject.
 */
export default function StudyBooks({ teacher = false }) {
  const base = teacher ? '/teacher/study-books' : '/admin/study-books'
  const { data, loading, error } = useLoad(() => listBooks(), [])
  const [creating, setCreating] = useState(false)
  const [filter, setFilter] = useState({ q: '', board: '', studentClass: '' })
  if (loading) return <PageLoader label="Loading books…" />
  const all = data?.docs || []
  const boards = [...new Set(all.map((b) => b.board))]
  const classes = STUDY_CLASSES.filter((c) => all.some((b) => b.studentClass === c))
  const words = filter.q.trim().toLowerCase().split(/s+/).filter(Boolean)
  const books = all.filter((b) => (!filter.board || b.board === filter.board) && (!filter.studentClass || b.studentClass === filter.studentClass) && words.every((w) => `${b.title} ${b.description || ''}`.toLowerCase().includes(w)))
  const filtered = Boolean(words.length || filter.board || filter.studentClass)

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">{teacher ? 'Class Books' : 'Study Books'}</h1>
          <p className="page__description">
            {teacher
              ? 'The books for the class, board and subject of your students. Pick a book, read it topic by topic and teach from it.'
              : 'One book for each board, class and subject: chapters in order, topics inside each chapter, practice questions at the end. Class 1 to 10.'}
          </p>
        </div>
        {!teacher && <div className="page__action"><Button onClick={() => setCreating(true)}><Plus size={15} /> New book</Button></div>}
      </header>
      <Notice error={error} />

      {all.length > 0 && (
        <div className="wf-bookfilter">
          <label className="wf-bookfilter__search">
            <Search size={16} aria-hidden="true" />
            <input type="search" value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} placeholder="Search books by subject, class or board" aria-label="Search books" />
          </label>
          <select className={inputCls} value={filter.board} onChange={(e) => setFilter({ ...filter, board: e.target.value })} aria-label="Board">
            <option value="">All boards</option>
            {boards.map((b) => <option key={b}>{b}</option>)}
          </select>
          <select className={inputCls} value={filter.studentClass} onChange={(e) => setFilter({ ...filter, studentClass: e.target.value })} aria-label="Class">
            <option value="">All classes</option>
            {classes.map((c) => <option key={c}>{c}</option>)}
          </select>
          {filtered && <Button variant="ghost" size="sm" onClick={() => setFilter({ q: '', board: '', studentClass: '' })}>Clear</Button>}
          <span className="wf-muted wf-bookfilter__count">{plural(books.length, 'book')}</span>
        </div>
      )}

      {books.length === 0 ? (
        <Card>
          <p className="wf-muted" style={{ padding: 28, textAlign: 'center', margin: 0 }}>
            {filtered ? 'No book matches your search or filters.' : teacher ? 'No published book fits the class, subject and board of your students yet.' : 'No book yet. Use New book to start one.'}
          </p>
        </Card>
      ) : (
        <div className="wf-books">
          {books.map((b) => (
            <div key={b.key} className="wf-bookcard">
              <Link to={`${base}/read?${place(b)}`} aria-label={`Read ${b.title}`}><BookCover book={b} /></Link>
              <div className="wf-bookcard__body">
                <h3 className="wf-bookcard__title">{b.title}</h3>
                <p className="wf-bookcard__desc">{b.description || (teacher ? '' : 'No description yet.')}</p>
                <div className="wf-bookcard__meta"><span>{plural(b.chapterCount, 'chapter')}</span><span>{plural(b.topicCount, 'topic')}</span></div>
                {!teacher && (
                  <div className="wf-progress" role="img" aria-label={`${b.progress}% of topics published`}>
                    <div className="wf-progress__bar"><span style={{ width: `${b.progress}%` }} /></div>
                    <span>{b.progress}%</span>
                  </div>
                )}
                <div className="wf-bookcard__actions">
                  <Link to={`${base}/read?${place(b)}`}><Button size="sm" variant="outline"><BookOpen size={14} /> Read</Button></Link>
                  {!teacher && b.canManage && <Link to={`${base}/book?${place(b)}`}><Button size="sm">Manage</Button></Link>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {creating && <NewBook allocated={data?.allocatedClasses} onClose={() => setCreating(false)} />}
    </div>
  )
}

/** A book starts with its chapter names; topics are added from the book page. */
function NewBook({ allocated, onClose }) {
  const navigate = useNavigate()
  const classes = allocated ? STUDY_CLASSES.filter((c) => allocated.includes(c)) : STUDY_CLASSES
  const [form, setForm] = useState({ board: STUDY_BOARDS[0], studentClass: classes[0] || 'Class 1', subject: '', names: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const save = async () => {
    if (!form.subject.trim()) return setError('Write the subject.')
    const names = form.names.split('\n').map((n) => n.trim()).filter(Boolean)
    if (!names.length) return setError('Write at least one chapter name, one on each line.')
    setBusy(true)
    setError('')
    try {
      await addStudyChapters({ board: form.board, studentClass: form.studentClass, subject: form.subject.trim(), names })
      navigate(`/admin/study-books/book?${place({ ...form, subject: form.subject.trim() })}`)
    } catch (e) {
      setError(e.message || 'Could not create the book.')
      setBusy(false)
    }
  }

  return (
    <Modal title="New book" description="Chapter names are shared with the question papers, so they match." onClose={onClose}>
      <Notice error={error} />
      <div className="wf-fields">
        <FormRow label="Board"><select className={inputCls} value={form.board} onChange={set('board')}>{STUDY_BOARDS.map((b) => <option key={b}>{b}</option>)}</select></FormRow>
        <FormRow label="Class"><select className={inputCls} value={form.studentClass} onChange={set('studentClass')}>{classes.map((c) => <option key={c}>{c}</option>)}</select></FormRow>
      </div>
      <FormRow label="Subject">
        <input className={inputCls} list="book-subjects" value={form.subject} onChange={set('subject')} placeholder="e.g. Science" />
        <datalist id="book-subjects">{SUBJECT_SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
      </FormRow>
      <FormRow label="Chapters" hint="One chapter name on each line, in the order of the book.">
        <textarea className={inputCls} style={{ height: 140, resize: 'vertical' }} value={form.names} onChange={set('names')} placeholder={'Light and Shadows\nWater Around Us'} />
      </FormRow>
      <div className="wf-formfoot">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button loading={busy} onClick={save}>Create book</Button>
      </div>
    </Modal>
  )
}
