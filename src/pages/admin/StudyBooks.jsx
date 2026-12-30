import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { BookOpen, ChevronDown, ChevronRight, ClipboardCheck, FileText, FlaskConical, Plus, Search } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { addStudyChapters, getBook, listBooks } from '@/services/studyMaterialService'
import BookCover from './BookCover'
import { SUBJECT_SUGGESTIONS } from './paperMeta'
import { BOARD_TABS, STUDY_BOARDS, STUDY_CLASSES, matchesBoardTab, statusOf } from './studyMaterialsData'

const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`

const place = (b) => new URLSearchParams({ board: b.board, studentClass: b.studentClass, subject: b.subject }).toString()

/**
 * Expandable hierarchy preview for one book:
 * Board -> Class -> Subject -> Book -> Chapters -> Topics (with Notes, Formula Sheet, PYQs, Chapter Test slots).
 */
function BookHierarchyPanel({ book, base, teacher }) {
  const { data, loading, error } = useLoad(() => getBook({ board: book.board, studentClass: book.studentClass, subject: book.subject }), [book.key])
  if (loading) return <div className="wf-muted" style={{ fontSize: 12.5, padding: '8px 0' }}>Loading chapters &amp; topics…</div>
  if (error) return <div style={{ fontSize: 12.5, color: '#dc2626', padding: '8px 0' }}>{error}</div>
  const chapters = data?.chapters || []

  if (!chapters.length) {
    return <p className="wf-muted" style={{ fontSize: 12.5, margin: '6px 0 0' }}>No chapters added yet.</p>
  }

  return (
    <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--color-border, #e2e8f0)', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="wf-muted" style={{ fontSize: 11.5, fontWeight: 600 }}>
        {book.board} → {book.studentClass} → {book.subject} → {book.title}
      </div>
      {chapters.map((c) => {
        const practiceCount = (c.practice || []).reduce((sum, p) => sum + (p.questions?.length || 0), 0)
        return (
          <div
            key={c.number}
            style={{
              border: '1px solid var(--color-border, #e2e8f0)',
              borderRadius: 10,
              padding: '8px 10px',
              background: 'var(--color-surface-2, #f8fafc)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <strong style={{ fontSize: 12.5 }}>Ch {c.number}: {c.title}</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                <Badge size="sm" variant={c.topics.length ? 'info' : 'neutral'}>
                  <FileText size={10} /> {c.topics.length} {c.topics.length === 1 ? 'Note' : 'Notes'}
                </Badge>
                <Badge size="sm" variant="neutral">
                  <FlaskConical size={10} /> Formula Sheet
                </Badge>
                <Badge size="sm" variant={practiceCount ? 'success' : 'neutral'}>
                  PYQs: {practiceCount}
                </Badge>
                <Badge size="sm" variant={c.topics.length ? 'success' : 'warning'}>
                  <ClipboardCheck size={10} /> Test Slot
                </Badge>
              </div>
            </div>
            {c.topics.length > 0 && (
              <ul style={{ margin: '6px 0 0', paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 3 }}>
                {c.topics.map((t) => (
                  <li key={t.id} style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {teacher ? (
                      <Link to={`${base}/read?${place(book)}`}>{t.title}</Link>
                    ) : (
                      <Link to={`/admin/study-materials/${t.id}`}>{t.title}</Link>
                    )}
                    <Badge size="sm" variant={statusOf(t.status).variant}>{statusOf(t.status).label}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
    </div>
  )
}

/**
 * The books: one per board, class and subject. Content Managers build and manage them; teachers read the
 * books of their students' class, board and subject.
 */
export default function StudyBooks({ teacher = false }) {
  const base = teacher ? '/teacher/study-books' : '/admin/study-books'
  const [params, setParams] = useSearchParams()
  const { data, loading, error } = useLoad(() => listBooks(), [])
  const [creating, setCreating] = useState(false)
  const [expandedKey, setExpandedKey] = useState('')
  const [filter, setFilter] = useState(() => ({
    q: params.get('q') || '',
    board: params.get('board') || '',
    studentClass: params.get('studentClass') || '',
  }))

  const updateFilter = (patch) => {
    const next = { ...filter, ...patch }
    setFilter(next)
    const sp = new URLSearchParams()
    if (next.board) sp.set('board', next.board)
    if (next.studentClass) sp.set('studentClass', next.studentClass)
    if (next.q) sp.set('q', next.q)
    setParams(sp, { replace: true })
  }

  if (loading) return <PageLoader label="Loading books…" />
  const all = data?.docs || []
  const words = filter.q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const books = all.filter((b) =>
    matchesBoardTab(b.board, filter.board) &&
    (!filter.studentClass || b.studentClass === filter.studentClass) &&
    words.every((w) => `${b.title} ${b.subject} ${b.board} ${b.studentClass} ${b.description || ''}`.toLowerCase().includes(w)),
  )
  const filtered = Boolean(words.length || filter.board || filter.studentClass)

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">{teacher ? 'Class Books' : 'Study Books & Syllabus'}</h1>
          <p className="page__description">
            {teacher
              ? 'The books for the class, board and subject of your students. Pick a book, read it topic by topic and teach from it.'
              : 'Board → Class → Subject → Book → Chapters → Topics with linked Notes, Formula Sheet, PYQs and Chapter Test slots. Class 1 to 10.'}
          </p>
        </div>
        {!teacher && <div className="page__action"><Button onClick={() => setCreating(true)}><Plus size={15} /> New book</Button></div>}
      </header>
      <Notice error={error} />

      {/* Board Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }} role="tablist" aria-label="Filter by Board">
        {BOARD_TABS.map((t) => {
          const active = filter.board === t.key
          const count = all.filter((b) => matchesBoardTab(b.board, t.key)).length
          return (
            <button
              key={t.key || 'all'}
              type="button"
              role="tab"
              aria-selected={active}
              className="toggle"
              data-state={active ? 'active' : undefined}
              style={active ? { background: 'var(--color-primary, #338a84)', color: '#fff', borderColor: 'var(--color-primary, #338a84)' } : undefined}
              onClick={() => updateFilter({ board: t.key })}
            >
              <span>{t.label}</span>
              <span className="badge badge--soft ms-2" style={active ? { background: 'rgba(255,255,255,0.22)', color: '#fff' } : undefined}>
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Search & Class Filter Bar */}
      <div className="wf-bookfilter">
        <label className="wf-bookfilter__search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={filter.q}
            onChange={(e) => updateFilter({ q: e.target.value })}
            placeholder="Search books by subject, class or board"
            aria-label="Search books"
          />
        </label>
        <select
          className={inputCls}
          value={filter.studentClass}
          onChange={(e) => updateFilter({ studentClass: e.target.value })}
          aria-label="Class"
        >
          <option value="">All classes (1–10)</option>
          {STUDY_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {filtered && (
          <Button variant="ghost" size="sm" onClick={() => updateFilter({ q: '', board: '', studentClass: '' })}>
            Clear
          </Button>
        )}
        <span className="wf-muted wf-bookfilter__count">{plural(books.length, 'book')}</span>
      </div>

      {books.length === 0 ? (
        <Card>
          <p className="wf-muted" style={{ padding: 28, textAlign: 'center', margin: 0 }}>
            {filtered ? 'No book matches your search or filters.' : teacher ? 'No published book fits the class, subject and board of your students yet.' : 'No book yet. Use New book to start one.'}
          </p>
        </Card>
      ) : (
        <div
          className="wf-books"
          style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 340px))', gap: 20 }}
        >
          {books.map((b) => {
            const isExpanded = expandedKey === b.key
            const readyChapters = Math.max(0, (b.chapterCount || 0) - (b.emptyChapters || 0))
            const isLive = (b.published || 0) > 0
            const stats = [
              { label: 'Chapters', value: b.chapterCount },
              { label: 'Notes', value: b.topicCount },
              { label: 'PYQs', value: `${readyChapters}/${b.chapterCount}` },
              { label: 'Tests', value: `${readyChapters}/${b.chapterCount}` },
            ]
            return (
              <div
                key={b.key}
                className="wf-bookcard"
                style={{
                  ...(isExpanded ? { gridColumn: '1 / -1' } : {}),
                  borderRadius: 16,
                  border: '1px solid var(--color-border, #e2e8f0)',
                }}
              >
                {!isExpanded && (
                  <Link to={`${base}/read?${place(b)}`} aria-label={`Read ${b.title}`} style={{ display: 'block' }}>
                    <BookCover book={b} />
                  </Link>
                )}
                <div className="wf-bookcard__body" style={{ padding: '16px 18px 14px', gap: 12 }}>
                  {/* Header: Title + soft Live/Draft pill */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <h3 className="wf-bookcard__title" style={{ fontSize: 16, fontWeight: 700, margin: 0, lineHeight: 1.3 }}>
                        {b.title}
                      </h3>
                      <div className="wf-muted" style={{ fontSize: 12, marginTop: 3 }}>
                        {b.board} · {b.studentClass} · {b.subject}
                      </div>
                    </div>
                    <span
                      style={{
                        flexShrink: 0,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '3px 9px',
                        borderRadius: 999,
                        fontSize: 11.5,
                        fontWeight: 600,
                        background: isLive ? 'rgba(51, 138, 132, 0.12)' : 'var(--color-surface-2, #f1f5f9)',
                        color: isLive ? 'var(--color-primary, #338a84)' : 'var(--color-muted-foreground, #64748b)',
                        border: `1px solid ${isLive ? 'rgba(51, 138, 132, 0.28)' : 'var(--color-border, #e2e8f0)'}`,
                      }}
                    >
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: 999,
                          background: isLive ? 'var(--color-primary, #338a84)' : '#94a3b8',
                        }}
                      />
                      {isLive ? 'Live' : 'Draft'}
                    </span>
                  </div>

                  {b.description && (
                    <p className="wf-bookcard__desc" style={{ minHeight: 0, fontSize: 12.5 }}>{b.description}</p>
                  )}

                  {/* Clean 4-column mini stat strip (calm neutral cards, no rainbow badges) */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                      gap: 6,
                    }}
                  >
                    {stats.map((st) => (
                      <div
                        key={st.label}
                        style={{
                          padding: '7px 6px',
                          borderRadius: 10,
                          textAlign: 'center',
                          background: 'var(--color-surface-2, #f8fafc)',
                          border: '1px solid var(--color-border, #e2e8f0)',
                        }}
                      >
                        <div style={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.2 }}>{st.value}</div>
                        <div className="wf-muted" style={{ fontSize: 10.5, marginTop: 2 }}>{st.label}</div>
                      </div>
                    ))}
                  </div>

                  {!teacher && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }} className="wf-muted">
                        <span>Publishing progress</span>
                        <strong style={{ color: 'var(--color-primary, #338a84)' }}>{b.progress}%</strong>
                      </div>
                      <div className="wf-progress__bar" style={{ height: 6 }}>
                        <span style={{ width: `${b.progress}%` }} />
                      </div>
                    </div>
                  )}

                  {/* Primary action row: equal crisp buttons */}
                  <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
                    <Link to={`${base}/read?${place(b)}`} style={{ flex: 1, textDecoration: 'none' }}>
                      <Button
                        size="sm"
                        variant="outline"
                        style={{
                          width: '100%',
                          height: 36,
                          border: '1px solid var(--color-border, #cbd5e1)',
                          borderRadius: 10,
                          gap: 6,
                        }}
                      >
                        <BookOpen size={14} /> Read
                      </Button>
                    </Link>
                    {!teacher && b.canManage && (
                      <Link to={`${base}/book?${place(b)}`} style={{ flex: 1, textDecoration: 'none' }}>
                        <Button
                          size="sm"
                          style={{
                            width: '100%',
                            height: 36,
                            borderRadius: 10,
                          }}
                        >
                          Manage
                        </Button>
                      </Link>
                    )}
                  </div>

                  {/* Subtle expandable hierarchy footer */}
                  <button
                    type="button"
                    onClick={() => setExpandedKey(isExpanded ? '' : b.key)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      width: '100%',
                      padding: '10px 2px 2px',
                      marginTop: 2,
                      border: 0,
                      borderTop: '1px solid var(--color-border, #e2e8f0)',
                      background: 'transparent',
                      cursor: 'pointer',
                      fontSize: 12.5,
                      fontWeight: 600,
                      color: isExpanded ? 'var(--color-primary, #338a84)' : 'var(--color-muted-foreground, #475569)',
                    }}
                  >
                    <span>{isExpanded ? 'Hide Chapters & Topics' : 'View Chapters & Topics Tree'}</span>
                    {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                  </button>

                  {isExpanded && <BookHierarchyPanel book={b} base={base} teacher={teacher} />}
                </div>
              </div>
            )
          })}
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
