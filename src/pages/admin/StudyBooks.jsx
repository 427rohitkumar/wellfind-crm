import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, ChevronDown, ChevronRight, ClipboardCheck, FileText, FlaskConical, LayoutGrid, List, Plus, Search } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { addStudyChapters, getBook, listBooks } from '@/services/studyMaterialService'
import BookCover from './BookCover'
import { SUBJECT_SUGGESTIONS } from './paperMeta'
import { CleanCollectionCard } from './SchoolMaterialsBrowser'
import { BOARD_TABS, STUDY_BOARDS, STUDY_CLASSES, boardBadgeText, classBadgeText, matchesBoardTab, sortClassesStrict, statusOf } from './studyMaterialsData'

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
  const [viewMode, setViewMode] = useState('tree') // 'tree' | 'flat'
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
  const selectedClass = filter.studentClass
  const selectedBoard = filter.board

  // Level 1: Classes sorted strictly (Class 1 -> Class 10)
  const classMap = new Map()
  for (const b of all) {
    const cls = b.studentClass || 'Unassigned'
    const cur = classMap.get(cls) || { name: cls, total: 0, published: 0, boards: new Set(), chapters: 0 }
    cur.total += 1
    if ((b.published || 0) > 0) cur.published += 1
    if (b.board) cur.boards.add(b.board)
    cur.chapters += b.chapterCount || 0
    classMap.set(cls, cur)
  }
  const classBuckets = sortClassesStrict([...classMap.values()], (r) => r.name)

  // Level 2: Boards inside selected Class
  const boardMap = new Map()
  if (selectedClass) {
    for (const b of all) {
      if ((b.studentClass || 'Unassigned') !== selectedClass) continue
      const brd = b.board || 'Unassigned'
      const cur = boardMap.get(brd) || { name: brd, total: 0, published: 0, chapters: 0 }
      cur.total += 1
      if ((b.published || 0) > 0) cur.published += 1
      cur.chapters += b.chapterCount || 0
      boardMap.set(brd, cur)
    }
  }
  const boardBuckets = [...boardMap.values()].sort((a, b) => a.name.localeCompare(b.name))

  const goBack = () => {
    if (selectedBoard) updateFilter({ board: '', q: '' })
    else if (selectedClass) updateFilter({ studentClass: '', board: '', q: '' })
  }

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">{teacher ? 'Class Books' : 'Study Books & Syllabus'}</h1>
          <p className="page__description">
            {teacher
              ? 'The books for the class, board and subject of your students. Pick a book, read it topic by topic and teach from it.'
              : 'Class → Board → Books → Chapters → Topics with linked Notes, Formula Sheet, PYQs and Chapter Test slots.'}
          </p>
        </div>
        {!teacher && <div className="page__action"><Button onClick={() => setCreating(true)}><Plus size={15} /> New book</Button></div>}
      </header>
      <Notice error={error} />

      {/* Breadcrumb & View Switcher Bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, fontSize: 13 }}>
          {viewMode === 'tree' && selectedClass && (
            <Button size="sm" variant="outline" onClick={goBack}>
              <ArrowLeft size={14} /> Back
            </Button>
          )}
          <button
            type="button"
            onClick={() => { setViewMode('tree'); updateFilter({ studentClass: '', board: '', q: '' }) }}
            style={{
              background: 'transparent',
              border: 'none',
              padding: '4px 6px',
              fontWeight: !selectedClass ? 800 : 600,
              color: !selectedClass ? 'var(--color-primary, #338a84)' : 'var(--color-muted-foreground, #64748b)',
              cursor: 'pointer',
            }}
          >
            All Classes
          </button>
          {selectedClass && (
            <>
              <ChevronRight size={14} className="wf-muted" />
              <button
                type="button"
                onClick={() => updateFilter({ studentClass: selectedClass, board: '', q: '' })}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: '4px 6px',
                  fontWeight: !selectedBoard ? 800 : 600,
                  color: !selectedBoard ? 'var(--color-primary, #338a84)' : 'var(--color-muted-foreground, #64748b)',
                  cursor: 'pointer',
                }}
              >
                {selectedClass}
              </button>
            </>
          )}
          {selectedBoard && (
            <>
              <ChevronRight size={14} className="wf-muted" />
              <span style={{ fontWeight: 800, color: 'var(--color-primary, #338a84)', padding: '4px 6px' }}>
                {selectedBoard}
              </span>
            </>
          )}
        </div>

        <div className="toggle-group" role="group" aria-label="View mode">
          <button
            type="button"
            className="toggle"
            data-state={viewMode === 'tree' ? 'active' : undefined}
            onClick={() => setViewMode('tree')}
          >
            <LayoutGrid size={13} style={{ marginRight: 5 }} /> Class → Board
          </button>
          <button
            type="button"
            className="toggle"
            data-state={viewMode === 'flat' ? 'active' : undefined}
            onClick={() => setViewMode('flat')}
          >
            <List size={13} style={{ marginRight: 5 }} /> All Books ({all.length})
          </button>
        </div>
      </div>

      {/* Board Tabs & Search — shown in flat mode or when viewing books inside Class + Board */}
      {(viewMode === 'flat' || (selectedClass && selectedBoard)) && (
        <>
          {viewMode === 'flat' && (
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
          )}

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
            {viewMode === 'flat' && (
              <select
                className={inputCls}
                value={filter.studentClass}
                onChange={(e) => updateFilter({ studentClass: e.target.value })}
                aria-label="Class"
              >
                <option value="">All classes (1–10)</option>
                {STUDY_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
            {filtered && viewMode === 'flat' && (
              <Button variant="ghost" size="sm" onClick={() => updateFilter({ q: '', board: '', studentClass: '' })}>
                Clear
              </Button>
            )}
            <span className="wf-muted wf-bookfilter__count">{plural(books.length, 'book')}</span>
          </div>
        </>
      )}

      {viewMode === 'tree' && !selectedClass ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 14 }}>
          {classBuckets.length === 0 ? (
            <Card style={{ padding: 24, gridColumn: '1 / -1' }}>
              <span className="wf-muted">No books yet. Click <strong>+ New book</strong> to start one.</span>
            </Card>
          ) : classBuckets.map((cls) => (
            <CleanCollectionCard
              key={cls.name}
              tag="CLASS"
              variant="books"
              monogram={classBadgeText(cls.name)}
              title={cls.name}
              subtitle={`${cls.boards.size} ${cls.boards.size === 1 ? 'Board' : 'Boards'} · ${cls.chapters} ch`}
              published={cls.published}
              total={cls.total}
              onClick={() => updateFilter({ studentClass: cls.name, board: '', q: '' })}
            />
          ))}
        </div>
      ) : viewMode === 'tree' && !selectedBoard ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 14 }}>
          {boardBuckets.map((b) => (
            <CleanCollectionCard
              key={b.name}
              tag="BOARD"
              variant="books"
              monogram={boardBadgeText(b.name)}
              title={b.name}
              subtitle={`${selectedClass} · ${b.chapters} ch`}
              published={b.published}
              total={b.total}
              onClick={() => updateFilter({ studentClass: selectedClass, board: b.name, q: '' })}
            />
          ))}
        </div>
      ) : books.length === 0 ? (
        <Card>
          <p className="wf-muted" style={{ padding: 28, textAlign: 'center', margin: 0 }}>
            {filtered ? 'No book matches your search or filters.' : teacher ? 'No published book fits the class, subject and board of your students yet.' : 'No book yet. Use New book to start one.'}
          </p>
        </Card>
      ) : (
        <div
          className="wf-books"
          style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 310px), 360px))', gap: 18 }}
        >
          {books.map((b) => {
            const isExpanded = expandedKey === b.key
            const readyChapters = Math.max(0, (b.chapterCount || 0) - (b.emptyChapters || 0))
            const isLive = (b.published || 0) > 0
            const pct = typeof b.progress === 'number' ? b.progress : (isLive ? 100 : 0)
            return (
              <div
                key={b.key}
                className="wf-bookcard"
                style={{
                  ...(isExpanded ? { gridColumn: '1 / -1' } : {}),
                  borderRadius: 16,
                  border: '1px solid var(--color-border, #e2e8f0)',
                  background: 'var(--color-surface, #ffffff)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {/* Top Editorial Section (matches reference layout) */}
                <div style={{ padding: '18px 20px 14px', display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
                  {/* Pill Left + Live/% Right */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: '3px 10px',
                        borderRadius: 999,
                        fontSize: 10.5,
                        fontWeight: 700,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        background: 'var(--color-surface-2, #f1f5f9)',
                        color: 'var(--color-muted-foreground, #475569)',
                        border: '1px solid var(--color-border, #e2e8f0)',
                      }}
                    >
                      {b.board}
                    </span>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        fontSize: 12,
                        fontWeight: 700,
                        color: isLive ? 'var(--color-primary, #338a84)' : 'var(--color-muted-foreground, #64748b)',
                      }}
                    >
                      <span
                        style={{
                          width: 6.5,
                          height: 6.5,
                          borderRadius: '50%',
                          background: isLive ? 'var(--color-primary, #338a84)' : '#94a3b8',
                        }}
                      />
                      {isLive ? `${pct}% Live` : 'Draft'}
                    </span>
                  </div>

                  {/* Bold Title + 2-line Description */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <h3
                      className="wf-bookcard__title"
                      style={{ fontSize: 17, fontWeight: 800, margin: 0, lineHeight: 1.28, letterSpacing: '-0.015em' }}
                    >
                      {b.title}
                    </h3>
                    <p
                      className="wf-bookcard__desc"
                      style={{
                        margin: 0,
                        minHeight: 36,
                        fontSize: 13,
                        lineHeight: 1.48,
                        color: 'var(--color-muted-foreground, #64748b)',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {b.description || `${b.board} ${b.studentClass} ${b.subject} chapters, notes, formula sheets, and practice tests.`}
                    </p>
                  </div>

                  {/* Inline Icon Metadata Row */}
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: 14,
                      fontSize: 12,
                      marginTop: 'auto',
                      paddingTop: 4,
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                      color: 'var(--color-muted-foreground, #64748b)',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <BookOpen size={13} /> {b.chapterCount} ch
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <FileText size={13} /> {b.topicCount} notes
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <ClipboardCheck size={13} /> {readyChapters}/{b.chapterCount} ready
                    </span>
                  </div>
                </div>

                {/* Bottom Framed Preview Stage (tilted mini book window) */}
                {!isExpanded && (
                  <Link
                    to={`${base}/read?${place(b)}`}
                    aria-label={`Read ${b.title}`}
                    style={{
                      position: 'relative',
                      display: 'block',
                      height: 118,
                      borderTop: '1px solid var(--color-border, #e2e8f0)',
                      background: 'var(--color-surface-2, #f8fafc)',
                      overflow: 'hidden',
                      textDecoration: 'none',
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        left: 18,
                        right: 18,
                        bottom: -14,
                        height: 112,
                        borderRadius: '12px 12px 0 0',
                        overflow: 'hidden',
                        border: '1px solid var(--color-border, #cbd5e1)',
                        transform: 'rotate(-1.2deg)',
                        boxShadow: '0 8px 20px rgba(15, 23, 42, 0.08)',
                      }}
                    >
                      <BookCover book={b} />
                    </div>
                  </Link>
                )}

                {/* Compact Bottom Action Footer */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 16px',
                    borderTop: '1px solid var(--color-border, #e2e8f0)',
                    background: 'var(--color-surface, #ffffff)',
                  }}
                >
                  <Link to={`${base}/read?${place(b)}`} style={{ flex: 1, textDecoration: 'none' }}>
                    <Button
                      size="sm"
                      variant="outline"
                      style={{ width: '100%', height: 34, borderRadius: 9, gap: 5 }}
                    >
                      <BookOpen size={13} /> Read
                    </Button>
                  </Link>
                  {!teacher && b.canManage && (
                    <Link to={`${base}/book?${place(b)}`} style={{ flex: 1, textDecoration: 'none' }}>
                      <Button size="sm" style={{ width: '100%', height: 34, borderRadius: 9 }}>
                        Manage
                      </Button>
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => setExpandedKey(isExpanded ? '' : b.key)}
                    title={isExpanded ? 'Hide Chapters & Topics' : 'View Chapters & Topics Tree'}
                    aria-label={isExpanded ? 'Hide Chapters & Topics' : 'View Chapters & Topics Tree'}
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 9,
                      border: '1px solid var(--color-border, #e2e8f0)',
                      background: isExpanded ? 'rgba(51, 138, 132, 0.12)' : 'transparent',
                      color: isExpanded ? 'var(--color-primary, #338a84)' : 'var(--color-muted-foreground, #475569)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                  </button>
                </div>

                {isExpanded && (
                  <div style={{ padding: '0 18px 16px' }}>
                    <BookHierarchyPanel book={b} base={base} teacher={teacher} />
                  </div>
                )}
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
