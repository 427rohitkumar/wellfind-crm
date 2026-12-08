import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, BookOpen, ChevronLeft, ExternalLink, Plus } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { addStudyChapters, getBook, reorderBook, setBookInfo } from '@/services/studyMaterialService'
import { WEB_BASE } from './openWebPreview'
import CoverEditor from './CoverEditor'
import { statusOf } from './studyMaterialsData'

const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`

/** Build one book: add and reorder chapters, add and reorder topics, see what is published and what is missing. */
export default function StudyBookManage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const place = { board: params.get('board') || '', studentClass: params.get('studentClass') || '', subject: params.get('subject') || '' }
  const { data, loading, error, reload } = useLoad(() => getBook(place), [place.board, place.studentClass, place.subject])
  const [msg, setMsg] = useState({ error: '', success: '' })
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)

  if (loading) return <PageLoader label="Loading book…" />
  if (!data) return <div className="page__section"><Notice error={error || 'Book not found.'} /><Link to="/admin/study-books">Back to books</Link></div>
  const { book, chapters, totals } = data
  const listed = chapters.filter((c) => c.id)
  const readQuery = new URLSearchParams(place).toString()

  const run = async (fn) => {
    setBusy(true)
    setMsg({ error: '', success: '' })
    try {
      await fn()
      reload()
    } catch (e) {
      setMsg({ error: e.message || 'Could not save.', success: '' })
    } finally {
      setBusy(false)
    }
  }
  const moved = (ids, i, step) => {
    const next = [...ids]
    const [item] = next.splice(i, 1)
    next.splice(i + step, 0, item)
    return next
  }
  const moveChapter = (i, step) => run(() => reorderBook({ ...place, chapterIds: moved(listed.map((c) => c.id), i, step) }))
  const moveTopic = (chapter, i, step) => run(() => reorderBook({ chapterId: chapter.id, topicIds: moved(chapter.topics.map((t) => t.id), i, step) }))
  const topicUrl = (chapter) => `/admin/study-materials/new?${new URLSearchParams({ ...place, ...(chapter.id ? { chapterId: chapter.id } : {}), chapterTitle: chapter.title })}`

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <Link to="/admin/study-books" className="wf-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><ChevronLeft size={14} /> Books</Link>
          <h1 className="page__title">{book.title}</h1>
          <p className="page__description">{plural(totals.chapters, 'chapter')} · {plural(totals.topics, 'topic')} · {totals.published} published{totals.emptyChapters ? ` · ${plural(totals.emptyChapters, 'chapter')} still without topics` : ''}</p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="outline" onClick={() => navigate(`/admin/study-books/read?${readQuery}`)}><BookOpen size={15} /> Read</Button>
          {totals.published > 0 && <a href={`${WEB_BASE}${book.path}`} target="_blank" rel="noreferrer"><Button variant="outline"><ExternalLink size={15} /> On website</Button></a>}
          <Button onClick={() => setAdding(true)}><Plus size={15} /> Add chapters</Button>
        </div>
      </header>
      <Notice error={msg.error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />
      {book.canManage && <CoverEditor key={book.description || ''} cover={book} what="book" save={(patch) => setBookInfo({ ...place, ...patch })} onChange={(m) => { setMsg(m); reload() }} />}

      {chapters.length === 0 && <Card><p className="wf-muted" style={{ padding: 24, textAlign: 'center', margin: 0 }}>No chapters yet. Use Add chapters.</p></Card>}
      {chapters.map((c) => {
        const at = listed.findIndex((x) => x.id === c.id)
        const questions = c.practice.reduce((n, p) => n + p.questions.length, 0)
        return (
          <section key={c.number} className="wf-chapter">
            <div className="wf-chapter__head">
              <strong>Chapter {c.number}: {c.title}</strong>
              {c.topics.length === 0 && <Badge size="sm" variant="danger">No topics yet</Badge>}
              <span className="wf-muted">{plural(c.topics.length, 'topic')} · {plural(questions, 'practice question')}</span>
              <span style={{ flex: 1 }} />
              {c.id && <Button size="sm" variant="ghost" aria-label={`Move chapter ${c.number} up`} disabled={busy || at <= 0} onClick={() => moveChapter(at, -1)}><ArrowUp size={14} /></Button>}
              {c.id && <Button size="sm" variant="ghost" aria-label={`Move chapter ${c.number} down`} disabled={busy || at < 0 || at === listed.length - 1} onClick={() => moveChapter(at, 1)}><ArrowDown size={14} /></Button>}
              <Button size="sm" variant="outline" onClick={() => navigate(topicUrl(c))}><Plus size={14} /> Add topic</Button>
            </div>
            {c.topics.map((t, i) => (
              <div key={t.id} className="wf-chapter__row">
                <span className="wf-muted" style={{ width: 22 }}>{i + 1}.</span>
                <Link to={`/admin/study-materials/${t.id}`} style={{ flex: 1, minWidth: 180, fontWeight: 600 }}>{t.title}</Link>
                <Badge size="sm" variant={statusOf(t.status).variant}>{statusOf(t.status).label}</Badge>
                {t.access === 'private' && <Badge size="sm" variant="info">Private</Badge>}
                {t.readingMinutes && <span className="wf-muted">{t.readingMinutes} min</span>}
                <Button size="sm" variant="ghost" aria-label={`Move ${t.title} up`} disabled={busy || i === 0} onClick={() => moveTopic(c, i, -1)}><ArrowUp size={14} /></Button>
                <Button size="sm" variant="ghost" aria-label={`Move ${t.title} down`} disabled={busy || i === c.topics.length - 1} onClick={() => moveTopic(c, i, 1)}><ArrowDown size={14} /></Button>
                {t.canEdit && <Link to={`/admin/study-materials/${t.id}/edit`}><Button size="sm" variant="outline">Edit</Button></Link>}
              </div>
            ))}
          </section>
        )
      })}
      <p className="wf-muted">Chapter names are shared with the question papers: rename or delete them in <Link to="/admin/study-materials/chapters">Chapter Names</Link>. A chapter's practice page is made from the questions of its topics. Moving a chapter changes the web address of its topics.</p>
      {adding && <AddChapters place={place} onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload() }} />}
    </div>
  )
}

function AddChapters({ place, onClose, onDone }) {
  const [names, setNames] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async () => {
    const list = names.split('\n').map((n) => n.trim()).filter(Boolean)
    if (!list.length) return setError('Write at least one chapter name.')
    setBusy(true)
    try {
      await addStudyChapters({ ...place, names: list })
      onDone()
    } catch (e) {
      setError(e.message || 'Could not add the chapters.')
      setBusy(false)
    }
  }
  return (
    <Modal title="Add chapters" description="They are added after the last chapter. Move them afterwards if needed." onClose={onClose}>
      <Notice error={error} />
      <FormRow label="Chapter names" hint="One on each line."><textarea className={inputCls} style={{ height: 130, resize: 'vertical' }} value={names} onChange={(e) => setNames(e.target.value)} /></FormRow>
      <div className="wf-formfoot"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Add</Button></div>
    </Modal>
  )
}
