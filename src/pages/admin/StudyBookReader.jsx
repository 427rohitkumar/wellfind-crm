import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Printer } from 'lucide-react'
import { Button } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { Notice } from '@/pages/admin/adminUi'
import { useLoad } from '@/pages/admin/useLoad'
import { getBook, getStudyMaterial } from '@/services/studyMaterialService'
import { ArticleBody, QuestionsView } from './ArticleParts'
import { printNote } from './noteHtml'

/** Pages of the book in reading order: each chapter's published topics, then its practice page. */
const pagesOf = (chapters) =>
  chapters.flatMap((c) => [
    ...c.topics.filter((t) => t.status === 'published').map((t) => ({ key: `t${t.id}`, kind: 'topic', id: t.id, title: t.title, chapter: c })),
    ...(c.practice.length ? [{ key: `p${c.number}`, kind: 'practice', title: `Practice Questions: ${c.title}`, chapter: c }] : []),
  ])

/**
 * One book as a reader sees it: the whole book as a menu on the left, the topic in the middle, previous and
 * next at the bottom. Teachers read the published topics of their students' class, board and subject here.
 */
export default function StudyBookReader({ teacher = false }) {
  const base = teacher ? '/teacher/study-books' : '/admin/study-books'
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const place = { board: params.get('board') || '', studentClass: params.get('studentClass') || '', subject: params.get('subject') || '' }
  const { data, loading, error } = useLoad(() => getBook(place), [place.board, place.studentClass, place.subject])
  const pages = data ? pagesOf(data.chapters) : []
  const wanted = params.get('practice') ? `p${params.get('practice')}` : params.get('topic') ? `t${params.get('topic')}` : ''
  const at = Math.max(0, pages.findIndex((p) => p.key === wanted))
  const page = pages[at]
  const topic = useLoad(() => (page?.kind === 'topic' ? getStudyMaterial(page.id) : null), [page?.key])

  if (loading) return <PageLoader label="Loading book…" />
  if (!data) return <div className="page__section"><Notice error={error || 'Book not found.'} /><Link to={base}>Back to books</Link></div>
  const { book, chapters } = data
  const go = (p) => navigate(`${base}/read?${new URLSearchParams({ ...place, ...(p.kind === 'practice' ? { practice: p.chapter.number } : { topic: p.id }) })}`)
  const hrefOf = (p) => `${base}/read?${new URLSearchParams({ ...place, ...(p.kind === 'practice' ? { practice: p.chapter.number } : { topic: p.id }) })}`
  const doc = topic.data?.doc

  const menu = (
    <nav className="wf-book__menu" aria-label={`${book.title} contents`}>
      <strong style={{ display: 'block', padding: '6px 8px' }}>{book.title}</strong>
      {chapters.map((c) => {
        const items = pagesOf([c])
        if (!items.length) return null
        return (
          <details key={c.number} open={page?.chapter.number === c.number}>
            <summary>{c.number}. {c.title}</summary>
            <ul>
              {items.map((p) => (
                <li key={p.key}><Link to={hrefOf(p)} aria-current={p.key === page?.key ? 'page' : undefined} style={p.kind === 'practice' ? { fontStyle: 'italic' } : undefined}>{p.kind === 'practice' ? 'Practice Questions' : p.title}</Link></li>
              ))}
            </ul>
          </details>
        )
      })}
    </nav>
  )

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <Link to={base} className="wf-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><ChevronLeft size={14} /> {teacher ? 'Class Books' : 'Books'}</Link>
          <h1 className="page__title">{book.title}</h1>
        </div>
      </header>
      {pages.length === 0 ? (
        <p className="wf-muted">No published topic in this book yet.</p>
      ) : (
        <>
          <details className="wf-book__mobile"><summary>Contents</summary><div style={{ padding: 8 }}>{menu}</div></details>
          <div className="wf-book">
            <aside className="wf-book__side">{menu}</aside>
            <div className="wf-book__page">
              <p className="wf-muted" style={{ margin: 0 }}>Chapter {page.chapter.number}: {page.chapter.title}</p>
              {page.kind === 'topic' ? (
                topic.loading ? <PageLoader label="Loading topic…" /> : doc ? (
                  <>
                    <h2 style={{ margin: '4px 0 6px', fontSize: 26 }}>{doc.title}</h2>
                    <p className="wf-muted">{doc.readingMinutes ? `${doc.readingMinutes} min read` : ''}</p>
                    <div style={{ margin: '8px 0 14px' }}><Button size="sm" variant="outline" onClick={() => printNote(doc, `${book.title} · Chapter ${page.chapter.number}: ${page.chapter.title}`)}><Printer size={14} /> Print</Button></div>
                    <ArticleBody doc={doc} />
                    {doc.videos?.length > 0 && (
                      <ul>{doc.videos.map((v) => <li key={v.videoId}><a href={`https://youtu.be/${v.videoId}`} target="_blank" rel="noreferrer">{v.title || 'Video'}</a></li>)}</ul>
                    )}
                    <QuestionsView questions={doc.questions} />
                  </>
                ) : <Notice error={topic.error || 'Could not open this topic.'} />
              ) : (
                <>
                  <h2 style={{ margin: '4px 0 6px', fontSize: 26 }}>Practice Questions: {page.chapter.title}</h2>
                  <p className="wf-muted">Questions from every topic of this chapter, with answers for the teacher.</p>
                  {page.chapter.practice.map((p) => <QuestionsView key={p.topicId} title={p.topicTitle} questions={p.questions} />)}
                </>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 28, flexWrap: 'wrap' }}>
                {at > 0 ? <Button variant="outline" onClick={() => go(pages[at - 1])}><ChevronLeft size={14} /> {pages[at - 1].title}</Button> : <span />}
                {at < pages.length - 1 && <Button variant="outline" onClick={() => go(pages[at + 1])}>{pages[at + 1].title} <ChevronRight size={14} /></Button>}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
