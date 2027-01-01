import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, CheckCircle2, Clock, EyeOff, FileText, GraduationCap, Newspaper, Plus, Upload } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import ImportContentPackModal from '@/pages/admin/ImportContentPackModal'
import { Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { Stat } from '@/pages/payouts/payoutShared'
import { getStudySummary, listBooks } from '@/services/studyMaterialService'
import {
  MATRIX_BOARDS,
  STUDY_CLASSES,
  isPublicBlogCourse,
  matchesBoardTab,
  placeLine,
  sortClassesStrict,
} from './studyMaterialsData'

const LIST = '/admin/study-materials'

function Coverage({ title, rows = [], to, empty }) {
  return (
    <Card>
      <div className="wf-cardhead"><h3>{title}</h3></div>
      <div style={{ padding: '12px 18px 16px', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {!rows.length && <span className="wf-muted">{empty}</span>}
        {rows.map((r) => (
          <Link key={r.name} to={to(r.name)} className="button button--outline button--sm">
            {r.name} <Badge size="sm" variant={r.published ? 'success' : 'neutral'}>{r.published}/{r.total}</Badge>
          </Link>
        ))}
      </div>
    </Card>
  )
}

function readinessTone(pct, chapters) {
  if (!chapters) return { bg: 'transparent', color: 'var(--color-muted-foreground, #64748b)', border: 'var(--color-border, #e2e8f0)' }
  if (pct >= 80) return { bg: 'rgba(16, 185, 129, 0.12)', color: '#059669', border: 'rgba(16, 185, 129, 0.35)' }
  if (pct >= 30) return { bg: 'rgba(51, 138, 132, 0.12)', color: 'var(--color-primary, #338a84)', border: 'rgba(51, 138, 132, 0.35)' }
  return { bg: 'rgba(245, 158, 11, 0.12)', color: '#b45309', border: 'rgba(245, 158, 11, 0.35)' }
}

export default function ContentManagerDashboard() {
  const navigate = useNavigate()
  const { data, loading, error, reload: reloadSummary } = useLoad(() => getStudySummary(), [])
  const { data: booksData, loading: booksLoading, reload: reloadBooks } = useLoad(() => listBooks(), [])
  const value = (n) => (loading ? '…' : (n ?? 0))
  const [importOpen, setImportOpen] = useState(false)
  const [importBanner, setImportBanner] = useState('')

  const [filters, setFilters] = useState({
    board: '',
    studentClass: '',
    subject: '',
    status: '',
  })

  const allBooks = useMemo(() => booksData?.docs || [], [booksData])

  const subjects = useMemo(
    () => [...new Set(allBooks.map((b) => b.subject).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [allBooks],
  )

  const filteredBooks = useMemo(() => {
    return allBooks.filter((b) => {
      if (filters.board && !matchesBoardTab(b.board, filters.board)) return false
      if (filters.studentClass && b.studentClass !== filters.studentClass) return false
      if (filters.subject && b.subject !== filters.subject) return false
      if (filters.status === 'published' && (b.published || 0) <= 0) return false
      if (filters.status === 'draft' && (b.draft || 0) <= 0) return false
      if (filters.status === 'pending_review' && (b.pending || 0) <= 0) return false
      return true
    })
  }, [allBooks, filters])

  const sortedClasses = useMemo(() => sortClassesStrict(data?.byClass || []), [data])
  const filteredCourses = useMemo(
    () => (data?.byCourse || []).filter((r) => !isPublicBlogCourse(r.name)),
    [data],
  )

  const visibleClasses = filters.studentClass ? [filters.studentClass] : STUDY_CLASSES
  const visibleBoards = filters.board
    ? MATRIX_BOARDS.filter((mb) => mb.key === filters.board)
    : MATRIX_BOARDS

  const matrix = useMemo(() => {
    const cellMap = new Map()
    for (const b of filteredBooks) {
      for (const mb of MATRIX_BOARDS) {
        if (!matchesBoardTab(b.board, mb.key)) continue
        const key = `${b.studentClass}|${mb.key}`
        const prev = cellMap.get(key) || { chapters: 0, notes: 0, published: 0, pending: 0, draft: 0, emptyChapters: 0, books: 0 }
        cellMap.set(key, {
          chapters: prev.chapters + (b.chapterCount || 0),
          notes: prev.notes + (b.topicCount || 0),
          published: prev.published + (b.published || 0),
          pending: prev.pending + (b.pending || 0),
          draft: prev.draft + (b.draft || 0),
          emptyChapters: prev.emptyChapters + (b.emptyChapters || 0),
          books: prev.books + 1,
        })
      }
    }
    return cellMap
  }, [filteredBooks])

  const hasFilters = Boolean(filters.board || filters.studentClass || filters.subject || filters.status)
  const pendingItems = useMemo(() => {
    const list = data?.pending || []
    if (!hasFilters) return list
    return list.filter((d) => {
      if (filters.board && !matchesBoardTab(d.board, filters.board)) return false
      if (filters.studentClass && d.studentClass !== filters.studentClass) return false
      if (filters.subject && d.subject !== filters.subject) return false
      if (filters.status && d.status !== filters.status) return false
      return true
    })
  }, [data, filters, hasFilters])

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Academic Content Studio</h1>
          <p className="page__description">Write, review and publish study material for Class 1–10 across boards and online skill courses.</p>
        </div>
        <div className="page__action" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Button variant="outline" onClick={() => navigate('/admin/blogs')}><Newspaper size={15} /> Public Blog</Button>
          <Button variant="outline" onClick={() => navigate('/admin/study-books')}><BookOpen size={15} /> Syllabus &amp; Books</Button>
          <Button variant="outline" onClick={() => setImportOpen(true)}><Upload size={15} /> Import JSON Pack</Button>
          <Button onClick={() => navigate(`${LIST}/new`)}><Plus size={15} /> New note</Button>
        </div>
      </header>

      <Notice error={error} />
      {importBanner && (
        <div
          style={{
            marginBottom: 14,
            padding: '10px 14px',
            borderRadius: 10,
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            color: '#059669',
            fontSize: 13,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <span>{importBanner}</span>
          <button
            type="button"
            onClick={() => setImportBanner('')}
            style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', fontWeight: 700 }}
          >
            ×
          </button>
        </div>
      )}
      {data?.allocatedClasses?.length > 0 && (
        <p className="wf-muted">You manage school material of {sortClassesStrict(data.allocatedClasses, (c) => c).join(', ')}, and online courses.</p>
      )}

      {/* Existing KPI cards intact at the top */}
      <div className="wf-stat-grid" style={{ marginBottom: 16 }}>
        <Stat icon={FileText} label="All notes" value={value(data?.total)} note={`${value(data?.school)} school · ${value(data?.courses)} course`} tone="info" />
        <Stat icon={CheckCircle2} label="Published" value={value(data?.publicPublished ?? data?.published)} note={data?.privatePublished ? `Live on website (+${data.privatePublished} private)` : 'Live on the website (public)'} tone="success" />
        <Stat icon={Clock} label="Pending review" value={value(data?.pendingCount)} note="Sent by teachers" tone="warning" />
        <Stat icon={EyeOff} label="Private" value={value(data?.privateCount)} note="Premium (Wellfind students only)" tone="info" />
        <Stat icon={GraduationCap} label="Drafts" value={value(data?.drafts)} note="Not yet sent or published" tone="info" />
      </div>

      {/* Global Filter Bar */}
      <Card style={{ marginBottom: 16, padding: '12px 16px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--color-muted-foreground, #64748b)' }}>
            Filters
          </span>
          <select
            className={inputCls}
            style={{ width: 'auto', minWidth: 160 }}
            aria-label="Filter by Board"
            value={filters.board}
            onChange={(e) => setFilters((f) => ({ ...f, board: e.target.value }))}
          >
            <option value="">All Boards</option>
            {MATRIX_BOARDS.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}
          </select>
          <select
            className={inputCls}
            style={{ width: 'auto', minWidth: 140 }}
            aria-label="Filter by Class"
            value={filters.studentClass}
            onChange={(e) => setFilters((f) => ({ ...f, studentClass: e.target.value }))}
          >
            <option value="">Class 1–10</option>
            {STUDY_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select
            className={inputCls}
            style={{ width: 'auto', minWidth: 160 }}
            aria-label="Filter by Subject"
            value={filters.subject}
            onChange={(e) => setFilters((f) => ({ ...f, subject: e.target.value }))}
          >
            <option value="">All Subjects</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select
            className={inputCls}
            style={{ width: 'auto', minWidth: 160 }}
            aria-label="Filter by Status"
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
          >
            <option value="">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="pending_review">Pending Review</option>
          </select>
          {hasFilters && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setFilters({ board: '', studentClass: '', subject: '', status: '' })}
            >
              Clear filters
            </Button>
          )}
          <span className="wf-muted" style={{ marginLeft: 'auto', fontSize: 12.5 }}>
            {booksLoading ? 'Loading…' : `${filteredBooks.length} matching books`}
          </span>
        </div>
      </Card>

      {/* Board × Class Readiness Matrix */}
      <Card style={{ marginBottom: 16, overflow: 'hidden' }}>
        <div className="wf-cardhead">
          <h3>Board × Class Readiness Matrix (Class 1–10)</h3>
          <span className="wf-muted" style={{ fontSize: 12 }}>Click any cell to open its books</span>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="table" style={{ width: '100%', borderCollapse: 'collapse', minWidth: 680 }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', padding: '10px 16px', fontSize: 12, fontWeight: 700, borderBottom: '1px solid var(--color-border, #e2e8f0)', width: 120 }}>
                  Class
                </th>
                {visibleBoards.map((mb) => (
                  <th
                    key={mb.key}
                    style={{ textAlign: 'left', padding: '10px 14px', fontSize: 12, fontWeight: 700, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}
                  >
                    {mb.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleClasses.map((cls) => (
                <tr key={cls}>
                  <td style={{ padding: '10px 16px', fontWeight: 700, fontSize: 13, borderBottom: '1px solid var(--color-border, #e2e8f0)', whiteSpace: 'nowrap' }}>
                    {cls}
                  </td>
                  {visibleBoards.map((mb) => {
                    const cell = matrix.get(`${cls}|${mb.key}`) || { chapters: 0, notes: 0, published: 0, pending: 0, draft: 0, emptyChapters: 0, books: 0 }
                    const pct = cell.notes > 0 ? Math.round((cell.published / cell.notes) * 100) : 0
                    const readySlots = Math.max(0, cell.chapters - cell.emptyChapters)
                    const tone = readinessTone(pct, cell.chapters)
                    const to = `/admin/study-books?${new URLSearchParams({ board: mb.key, studentClass: cls }).toString()}`
                    return (
                      <td key={mb.key} style={{ padding: '8px 10px', borderBottom: '1px solid var(--color-border, #e2e8f0)', verticalAlign: 'top' }}>
                        <Link
                          to={to}
                          style={{
                            display: 'block',
                            padding: '8px 10px',
                            borderRadius: 10,
                            background: tone.bg,
                            border: `1px solid ${tone.border}`,
                            textDecoration: 'none',
                            color: 'inherit',
                            transition: 'transform .12s ease',
                          }}
                        >
                          {cell.chapters === 0 ? (
                            <span className="wf-muted" style={{ fontSize: 12 }}>— No content</span>
                          ) : (
                            <>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                                <span style={{ fontSize: 12.5, fontWeight: 700, color: tone.color }}>{pct}% live</span>
                                <span className="wf-muted" style={{ fontSize: 11 }}>{cell.books} {cell.books === 1 ? 'book' : 'books'}</span>
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: 11.5 }} className="wf-muted">
                                <span>Ch: <strong style={{ color: 'inherit' }}>{cell.chapters}</strong></span>
                                <span>Notes: <strong style={{ color: 'inherit' }}>{cell.notes}</strong></span>
                                <span>Notes ready: <strong style={{ color: 'inherit' }}>{readySlots}/{cell.chapters}</strong></span>
                              </div>
                            </>
                          )}
                        </Link>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {pendingItems.length > 0 && (
          <Card>
            <div className="wf-cardhead">
              <h3>Waiting for review ({data?.pendingCount || pendingItems.length})</h3>
              <Link to="/admin/study-books">See books</Link>
            </div>
            <div style={{ padding: '4px 18px 12px' }}>
              {pendingItems.map((d) => (
                <div key={d.id} style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid var(--color-border, #f1f5f9)' }}>
                  <div>
                    <div className="wf-cell-title">{d.title}</div>
                    <div className="wf-cell-sub">{placeLine(d)} · by {d.createdByName}</div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => navigate(`${LIST}/${d.id}`)}>Review</Button>
                </div>
              ))}
            </div>
          </Card>
        )}
        <Coverage
          title="School notes by class (Class 1 → Class 10, published / all)"
          rows={sortedClasses}
          to={(name) => `/admin/study-books?${new URLSearchParams({ studentClass: name }).toString()}`}
          empty="No school note yet."
        />
        <Coverage
          title="School notes by board"
          rows={data?.byBoard}
          to={(name) => `/admin/study-books?${new URLSearchParams({ board: name }).toString()}`}
          empty="No school note yet."
        />
        <Coverage
          title="Online skill courses"
          rows={filteredCourses}
          to={() => '/admin/study-courses'}
          empty="No course lesson yet."
        />
      </div>

      <ImportContentPackModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={async (res) => {
          if (res) {
            setImportBanner(
              `Imported: ${res.booksCreated} books, ${res.chaptersCreated} chapters, ${res.materialsCreated} notes created, ${res.materialsUpdated || 0} notes updated, ${res.papersCreated} papers (${res.booksSkipped + res.chaptersSkipped + res.materialsSkipped + res.papersSkipped} skipped).`,
            )
          }
          await Promise.all([reloadSummary?.(), reloadBooks?.()])
        }}
      />
    </div>
  )
}
