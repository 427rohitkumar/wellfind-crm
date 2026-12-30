import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Layers,
  ListChecks,
  Pencil,
  Plus,
  Search,
} from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { listQuestionPapers } from '@/services/questionPaperService'
import { listBooks } from '@/services/studyMaterialService'
import { BOARD_TABS, STUDY_CLASSES, matchesBoardTab } from './studyMaterialsData'
import { statusInfo, testTypeLabel } from './paperMeta'

const placeQuery = (b) =>
  new URLSearchParams({ board: b.board, studentClass: b.studentClass, subject: b.subject }).toString()

const createPaperUrl = (b, chapter = '') =>
  `/admin/question-papers/create?${new URLSearchParams({
    category: 'academic',
    ...(b?.board ? { board: b.board } : {}),
    ...(b?.studentClass ? { studentClass: b.studentClass } : {}),
    ...(b?.subject ? { subject: b.subject } : {}),
    ...(chapter ? { chapter } : {}),
    ...(b && chapter ? { title: `${b.board} ${b.studentClass} ${b.subject} — ${chapter}` } : {}),
  }).toString()}`

function statusPillStyle(ready) {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '3px 9px',
    borderRadius: 999,
    fontSize: 11.5,
    fontWeight: 600,
    whiteSpace: 'nowrap',
    background: ready ? 'rgba(51, 138, 132, 0.12)' : 'var(--color-surface-2, #f1f5f9)',
    color: ready ? 'var(--color-primary, #338a84)' : 'var(--color-muted-foreground, #64748b)',
    border: `1px solid ${ready ? 'rgba(51, 138, 132, 0.28)' : 'var(--color-border, #e2e8f0)'}`,
  }
}

const matchesBook = (paper, book) => {
  if (!paper || !book) return false
  const sameBoard = !book.board || String(paper.board || '').toLowerCase() === String(book.board).toLowerCase()
  const sameClass = !book.studentClass || String(paper.studentClass || '').toLowerCase() === String(book.studentClass).toLowerCase()
  const sameSubject = !book.subject || String(paper.subject || '').toLowerCase() === String(book.subject).toLowerCase()
  return sameBoard && sameClass && sameSubject
}

/**
 * Book-attached Question Bank, PYQs & Chapter Tests workspace.
 * Uses the existing QuestionPaperEditor form (MCQ / Multi-Select / True-False / Short / Long Descriptive)
 * for all question papers, PYQs, and tests. Rich text StudyMaterialEditor remains strictly for Notes/Content.
 */
export default function StudyQuestionBank() {
  const { data: booksData, loading: booksLoading, error: booksError } = useLoad(() => listBooks(), [])
  const { data: papersData, loading: papersLoading, error: papersError } = useLoad(
    () => listQuestionPapers({ testCategory: 'academic' }),
    [],
  )

  const [boardTab, setBoardTab] = useState('')
  const [classFilter, setClassFilter] = useState('')
  const [q, setQ] = useState('')
  const [viewMode, setViewMode] = useState('books') // 'books' | 'papers'
  const [expandedKey, setExpandedKey] = useState('')

  const allBooks = useMemo(() => booksData?.docs || [], [booksData])
  const allPapers = useMemo(() => papersData?.docs || [], [papersData])

  const books = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    return allBooks.filter((b) => {
      if (!matchesBoardTab(b.board, boardTab)) return false
      if (classFilter && b.studentClass !== classFilter) return false
      if (words.length) {
        const hay = `${b.title} ${b.subject} ${b.board} ${b.studentClass}`.toLowerCase()
        if (!words.every((w) => hay.includes(w))) return false
      }
      return true
    })
  }, [allBooks, boardTab, classFilter, q])

  const papers = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    return allPapers.filter((p) => {
      if (!matchesBoardTab(p.board, boardTab)) return false
      if (classFilter && p.studentClass !== classFilter) return false
      if (words.length) {
        const ch = Array.isArray(p.chapters) ? p.chapters.join(' ') : ''
        const hay = `${p.title} ${p.code || ''} ${p.subject || ''} ${p.board || ''} ${p.studentClass || ''} ${ch}`.toLowerCase()
        if (!words.every((w) => hay.includes(w))) return false
      }
      return true
    })
  }, [allPapers, boardTab, classFilter, q])

  const totalQuestions = useMemo(
    () =>
      papers.reduce(
        (sum, p) =>
          sum +
          (p.questionCount ||
            (Array.isArray(p.sections)
              ? p.sections.reduce((s, sec) => s + (Array.isArray(sec.questions) ? sec.questions.length : 0), 0)
              : 0)),
        0,
      ),
    [papers],
  )

  const booksWithPapers = useMemo(
    () => books.filter((b) => allPapers.some((p) => matchesBook(p, b))).length,
    [books, allPapers],
  )

  if (booksLoading && papersLoading) return <PageLoader label="Loading question banks & tests…" />

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Question Bank &amp; Tests</h1>
          <p className="page__description">
            Create MCQ, True/False &amp; Descriptive question papers, PYQs, and chapter tests attached directly to a Book.
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/admin/study-books" style={{ textDecoration: 'none' }}>
            <Button
              variant="outline"
              style={{ border: '1px solid var(--color-border, #cbd5e1)', borderRadius: 10 }}
            >
              <BookOpen size={15} /> Syllabus &amp; Books
            </Button>
          </Link>
          <Link to="/admin/question-papers/create?category=academic" style={{ textDecoration: 'none' }}>
            <Button style={{ borderRadius: 10 }}>
              <Plus size={15} /> New Question Paper / PYQ
            </Button>
          </Link>
        </div>
      </header>

      <Notice error={booksError || papersError} />

      {/* Clean KPI strip */}
      <div className="wf-stat-grid" style={{ marginBottom: 16 }}>
        <Card style={{ padding: 16 }}>
          <div className="wf-muted" style={{ fontSize: 12 }}>Question Papers &amp; Tests</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4, color: 'var(--color-primary, #338a84)' }}>
            {papers.length}
          </div>
        </Card>
        <Card style={{ padding: 16 }}>
          <div className="wf-muted" style={{ fontSize: 12 }}>Books with Papers Attached</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
            {booksWithPapers}
            <span className="wf-muted" style={{ fontSize: 13, fontWeight: 500 }}> / {books.length}</span>
          </div>
        </Card>
        <Card style={{ padding: 16 }}>
          <div className="wf-muted" style={{ fontSize: 12 }}>Total Questions (MCQ + Descriptive)</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{totalQuestions}</div>
        </Card>
        <Card style={{ padding: 16 }}>
          <div className="wf-muted" style={{ fontSize: 12 }}>Published / Live Papers</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
            {papers.filter((p) => p.status === 'published' || p.status === 'active').length}
          </div>
        </Card>
      </div>

      {/* Board Tabs + View Switcher */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {BOARD_TABS.map((t) => (
            <button
              key={t.key || 'all'}
              type="button"
              className="toggle"
              data-state={boardTab === t.key ? 'active' : undefined}
              aria-pressed={boardTab === t.key}
              style={
                boardTab === t.key
                  ? { background: 'var(--color-primary, #338a84)', color: '#fff', borderColor: 'var(--color-primary, #338a84)' }
                  : undefined
              }
              onClick={() => setBoardTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="toggle"
            aria-pressed={viewMode === 'books'}
            style={
              viewMode === 'books'
                ? { background: 'var(--color-primary, #338a84)', color: '#fff', borderColor: 'var(--color-primary, #338a84)' }
                : undefined
            }
            onClick={() => setViewMode('books')}
          >
            <BookOpen size={14} /> Attached by Book
          </button>
          <button
            type="button"
            className="toggle"
            aria-pressed={viewMode === 'papers'}
            style={
              viewMode === 'papers'
                ? { background: 'var(--color-primary, #338a84)', color: '#fff', borderColor: 'var(--color-primary, #338a84)' }
                : undefined
            }
            onClick={() => setViewMode('papers')}
          >
            <ListChecks size={14} /> All Papers ({papers.length})
          </button>
        </div>
      </div>

      {/* Search & Class Filter */}
      <div className="wf-bookfilter">
        <label className="wf-bookfilter__search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by book, paper title, code or chapter…"
            aria-label="Search question bank"
          />
        </label>
        <select className={inputCls} value={classFilter} onChange={(e) => setClassFilter(e.target.value)} aria-label="Class">
          <option value="">All classes (1–10)</option>
          {STUDY_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {(q || boardTab || classFilter) && (
          <Button variant="ghost" size="sm" onClick={() => { setQ(''); setBoardTab(''); setClassFilter('') }}>
            Clear
          </Button>
        )}
        <span className="wf-muted wf-bookfilter__count">
          {viewMode === 'books' ? `${books.length} books` : `${papers.length} papers`}
        </span>
      </div>

      {viewMode === 'books' ? (
        !books.length ? (
          <Card>
            <p className="wf-muted" style={{ padding: 28, textAlign: 'center', margin: 0 }}>
              No books match the selected filters.
            </p>
          </Card>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {books.map((b) => {
              const attached = allPapers.filter((p) => matchesBook(p, b))
              const isOpen = expandedKey === b.key || books.length <= 3
              const qCount = attached.reduce(
                (s, p) =>
                  s +
                  (p.questionCount ||
                    (Array.isArray(p.sections)
                      ? p.sections.reduce((acc, sec) => acc + (Array.isArray(sec.questions) ? sec.questions.length : 0), 0)
                      : 0)),
                0,
              )

              return (
                <Card key={b.key} style={{ overflow: 'hidden' }}>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '14px 18px',
                      cursor: 'pointer',
                    }}
                    onClick={() => setExpandedKey(expandedKey === b.key ? '' : b.key)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 220, flex: 1 }}>
                      <span className="wf-muted" style={{ display: 'inline-flex' }}>
                        {isOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                      </span>
                      <div>
                        <div className="wf-muted" style={{ fontSize: 11.5 }}>
                          Attached Book · {b.board} → {b.studentClass} → {b.subject}
                        </div>
                        <h3 style={{ fontSize: 15.5, fontWeight: 700, margin: '2px 0 0' }}>{b.title}</h3>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: attached.length ? 'var(--color-primary, #338a84)' : 'inherit' }}>
                          {attached.length} {attached.length === 1 ? 'Paper' : 'Papers'}
                        </div>
                        <div className="wf-muted" style={{ fontSize: 11 }}>{qCount} Questions</div>
                      </div>
                      <span style={statusPillStyle(attached.length > 0)}>
                        {attached.length > 0 ? 'Active' : 'No Papers Yet'}
                      </span>
                      <Link
                        to={createPaperUrl(b)}
                        onClick={(e) => e.stopPropagation()}
                        style={{ textDecoration: 'none' }}
                      >
                        <Button size="sm" style={{ borderRadius: 8 }}>
                          <Plus size={13} /> Add Paper / PYQ
                        </Button>
                      </Link>
                    </div>
                  </div>

                  {isOpen && (
                    <div style={{ borderTop: '1px solid var(--color-border, #e2e8f0)', overflowX: 'auto' }}>
                      {!attached.length ? (
                        <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                          <span className="wf-muted" style={{ fontSize: 13 }}>
                            No MCQ / Descriptive question papers or PYQs attached to <strong>{b.title}</strong> yet.
                          </span>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <Link to={`/admin/study-books/book?${placeQuery(b)}`} style={{ textDecoration: 'none' }}>
                              <Button size="sm" variant="outline" style={{ border: '1px solid var(--color-border, #cbd5e1)', borderRadius: 8 }}>
                                <Layers size={13} /> View Chapters
                              </Button>
                            </Link>
                            <Link to={createPaperUrl(b)} style={{ textDecoration: 'none' }}>
                              <Button size="sm" style={{ borderRadius: 8 }}>
                                <Plus size={13} /> Create First Paper
                              </Button>
                            </Link>
                          </div>
                        </div>
                      ) : (
                        <table className="table" style={{ width: '100%', borderCollapse: 'collapse', minWidth: 640 }}>
                          <thead>
                            <tr style={{ background: 'var(--color-surface-2, #f8fafc)' }}>
                              <th style={{ textAlign: 'left', padding: '9px 18px', fontSize: 11.5, fontWeight: 700, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>Paper / PYQ Title</th>
                              <th style={{ textAlign: 'left', padding: '9px 12px', fontSize: 11.5, fontWeight: 700, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>Type</th>
                              <th style={{ textAlign: 'left', padding: '9px 12px', fontSize: 11.5, fontWeight: 700, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>Chapters</th>
                              <th style={{ textAlign: 'left', padding: '9px 12px', fontSize: 11.5, fontWeight: 700, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>Status</th>
                              <th style={{ textAlign: 'right', padding: '9px 18px', fontSize: 11.5, fontWeight: 700, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {attached.map((p) => {
                              const st = statusInfo(p.status)
                              return (
                                <tr key={p.id}>
                                  <td style={{ padding: '10px 18px', borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>
                                    <div style={{ fontSize: 13, fontWeight: 600 }}>{p.title}</div>
                                    <div className="wf-muted" style={{ fontSize: 11.5 }}>{p.code || 'Paper'} · {p.totalMarks || 0} marks</div>
                                  </td>
                                  <td style={{ padding: '10px 12px', borderBottom: '1px solid var(--color-border, #e2e8f0)', fontSize: 12.5 }}>
                                    {testTypeLabel(p.testType) || 'Academic'}
                                  </td>
                                  <td style={{ padding: '10px 12px', borderBottom: '1px solid var(--color-border, #e2e8f0)', fontSize: 12.5 }}>
                                    {Array.isArray(p.chapters) && p.chapters.length ? p.chapters.join(', ') : 'Whole Syllabus'}
                                  </td>
                                  <td style={{ padding: '10px 12px', borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>
                                    <span style={statusPillStyle(p.status === 'published' || p.status === 'active')}>{st.label}</span>
                                  </td>
                                  <td style={{ padding: '10px 18px', borderBottom: '1px solid var(--color-border, #e2e8f0)', textAlign: 'right' }}>
                                    <Link to={`/admin/question-papers/${p.id}/edit`} style={{ textDecoration: 'none' }}>
                                      <Button size="sm" variant="outline" style={{ border: '1px solid var(--color-border, #cbd5e1)', borderRadius: 8 }}>
                                        <Pencil size={13} /> Edit Paper
                                      </Button>
                                    </Link>
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        )
      ) : (
        <Card style={{ overflow: 'hidden' }}>
          {!papers.length ? (
            <div style={{ padding: 32, textAlign: 'center' }}>
              <FileText size={28} style={{ color: '#94a3b8', margin: '0 auto 8px' }} />
              <p className="wf-muted" style={{ marginBottom: 12 }}>
                No MCQ / Descriptive question papers or PYQs created yet.
              </p>
              <Link to="/admin/question-papers/create?category=academic" style={{ textDecoration: 'none' }}>
                <Button style={{ borderRadius: 10 }}>
                  <Plus size={15} /> Create First Question Paper / PYQ
                </Button>
              </Link>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="table" style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
                <thead>
                  <tr style={{ background: 'var(--color-surface-2, #f8fafc)' }}>
                    <th style={{ textAlign: 'left', padding: '10px 16px', fontSize: 12, fontWeight: 700, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>Paper / PYQ Title</th>
                    <th style={{ textAlign: 'left', padding: '10px 14px', fontSize: 12, fontWeight: 700, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>Attached Book</th>
                    <th style={{ textAlign: 'left', padding: '10px 14px', fontSize: 12, fontWeight: 700, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>Chapters</th>
                    <th style={{ textAlign: 'left', padding: '10px 14px', fontSize: 12, fontWeight: 700, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>Status</th>
                    <th style={{ textAlign: 'right', padding: '10px 16px', fontSize: 12, fontWeight: 700, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {papers.map((p) => {
                    const st = statusInfo(p.status)
                    return (
                      <tr key={p.id}>
                        <td style={{ padding: '10px 16px', borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>
                          <div style={{ fontSize: 13, fontWeight: 600 }}>{p.title}</div>
                          <div className="wf-muted" style={{ fontSize: 11.5 }}>{p.code || 'Paper'} · {testTypeLabel(p.testType) || 'Academic'}</div>
                        </td>
                        <td style={{ padding: '10px 14px', borderBottom: '1px solid var(--color-border, #e2e8f0)', fontSize: 12.5 }}>
                          {[p.board, p.studentClass, p.subject].filter(Boolean).join(' · ') || '—'}
                        </td>
                        <td style={{ padding: '10px 14px', borderBottom: '1px solid var(--color-border, #e2e8f0)', fontSize: 12.5 }}>
                          {Array.isArray(p.chapters) && p.chapters.length ? p.chapters.join(', ') : 'Whole Syllabus'}
                        </td>
                        <td style={{ padding: '10px 14px', borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>
                          <span style={statusPillStyle(p.status === 'published' || p.status === 'active')}>{st.label}</span>
                        </td>
                        <td style={{ padding: '10px 16px', borderBottom: '1px solid var(--color-border, #e2e8f0)', textAlign: 'right' }}>
                          <Link to={`/admin/question-papers/${p.id}/edit`} style={{ textDecoration: 'none' }}>
                            <Button size="sm" variant="outline" style={{ border: '1px solid var(--color-border, #cbd5e1)', borderRadius: 8 }}>
                              <ClipboardCheck size={13} /> Edit Paper
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
