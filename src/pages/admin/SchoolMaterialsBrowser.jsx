import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ChevronRight, FileText, LayoutGrid, List, Search } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { listStudyMaterials } from '@/services/studyMaterialService'
import { boardBadgeText, classBadgeText, sortClassesStrict, statusOf } from './studyMaterialsData'
import StudyLibrary from './StudyLibrary'

function cardStyle(empty) {
  return {
    display: 'flex',
    flexDirection: 'column',
    borderRadius: 16,
    border: '1px solid var(--color-border, #e2e8f0)',
    background: 'var(--color-surface, #ffffff)',
    cursor: 'pointer',
    textAlign: 'left',
    overflow: 'hidden',
    padding: 0,
    opacity: empty ? 0.65 : 1,
    transition: 'border-color .15s ease, transform .15s ease, box-shadow .15s ease',
  }
}

function PreviewMiniWindow({ variant = 'notes', monogram, title, subtitle }) {
  const isBooks = variant === 'books'
  return (
    <div
      style={{
        position: 'relative',
        height: 112,
        borderTop: '1px solid var(--color-border, #e2e8f0)',
        background: 'var(--color-surface-2, #f8fafc)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 18,
          right: 18,
          bottom: -14,
          height: 108,
          borderRadius: '12px 12px 0 0',
          border: '1px solid var(--color-border, #cbd5e1)',
          background: isBooks
            ? 'linear-gradient(155deg, rgba(51, 138, 132, 0.16) 0%, var(--color-surface, #ffffff) 65%)'
            : 'linear-gradient(155deg, rgba(15, 118, 110, 0.12) 0%, var(--color-surface, #ffffff) 68%)',
          transform: isBooks ? 'rotate(-1.3deg)' : 'rotate(1.1deg)',
          boxShadow: '0 8px 20px rgba(15, 23, 42, 0.08)',
          padding: '10px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 7,
        }}
      >
        {/* Mini Window Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
              fontSize: 9.5,
              fontWeight: 700,
              color: 'var(--color-primary, #338a84)',
              letterSpacing: '0.04em',
            }}
          >
            {isBooks ? `${title.toLowerCase().replace(/\s+/g, '-')}-syllabus` : `${title.toLowerCase().replace(/\s+/g, '-')}-notes`}
          </span>
          <span
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
              fontSize: 9,
              padding: '1px 6px',
              borderRadius: 4,
              background: isBooks ? 'rgba(51, 138, 132, 0.14)' : 'rgba(245, 158, 11, 0.14)',
              color: isBooks ? 'var(--color-primary, #338a84)' : '#b45309',
              fontWeight: 700,
            }}
          >
            {isBooks ? 'BOOKS' : 'PYQ'}
          </span>
        </div>

        {/* Distinct Visual Body: Book Stack vs Notes + PYQ Sheet */}
        {isBooks ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1 }}>
            <div
              style={{
                width: 40,
                height: 48,
                borderRadius: '4px 8px 8px 4px',
                background: 'linear-gradient(160deg, #338a84 0%, #0f766e 100%)',
                borderLeft: '4px solid #0b5a54',
                boxShadow: '3px 3px 0 rgba(51, 138, 132, 0.2)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                fontSize: 12,
                fontWeight: 800,
                flexShrink: 0,
              }}
            >
              {monogram}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, flex: 1 }}>
              {['Ch 1', 'Ch 2', 'Ch 3'].map((ch, idx) => (
                <div key={ch} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 8.5, fontFamily: 'ui-monospace, monospace', fontWeight: 700, color: '#338a84', width: 24 }}>{ch}</span>
                  <div style={{ height: 5, flex: 1, maxWidth: idx === 0 ? 110 : idx === 1 ? 86 : 98, borderRadius: 4, background: idx === 0 ? 'rgba(51, 138, 132, 0.35)' : 'var(--color-border, #cbd5e1)' }} />
                </div>
              ))}
              <div style={{ fontSize: 9, fontFamily: 'ui-monospace, monospace', opacity: 0.65 }}>{subtitle}</div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1 }}>
            <div
              style={{
                width: 42,
                height: 50,
                borderRadius: 6,
                background: 'var(--color-surface, #ffffff)',
                border: '1px solid var(--color-border, #cbd5e1)',
                boxShadow: '3px 3px 0 rgba(15, 23, 42, 0.06)',
                padding: '6px 5px',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                flexShrink: 0,
              }}
            >
              <div style={{ height: 3, width: '75%', borderRadius: 2, background: '#338a84' }} />
              <div style={{ height: 2.5, width: '100%', borderRadius: 2, background: 'var(--color-border, #cbd5e1)' }} />
              <div style={{ height: 2.5, width: '88%', borderRadius: 2, background: 'var(--color-border, #cbd5e1)' }} />
              <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 3 }}>
                <span style={{ width: 6, height: 6, borderRadius: 2, background: '#338a84', display: 'inline-block' }} />
                <div style={{ height: 2.5, width: '60%', borderRadius: 2, background: 'rgba(51, 138, 132, 0.35)' }} />
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ fontSize: 8.5, fontFamily: 'ui-monospace, monospace', fontWeight: 700, color: '#0f766e', background: 'rgba(51, 138, 132, 0.12)', padding: '1px 4px', borderRadius: 3 }}>Q1</span>
                <div style={{ height: 5, flex: 1, maxWidth: 96, borderRadius: 4, background: 'rgba(51, 138, 132, 0.3)' }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ fontSize: 8.5, fontFamily: 'ui-monospace, monospace', fontWeight: 700, color: '#b45309', background: 'rgba(245, 158, 11, 0.14)', padding: '1px 4px', borderRadius: 3 }}>PYQ</span>
                <div style={{ height: 5, flex: 1, maxWidth: 78, borderRadius: 4, background: 'var(--color-border, #cbd5e1)' }} />
              </div>
              <div style={{ fontSize: 9, fontFamily: 'ui-monospace, monospace', opacity: 0.65 }}>{subtitle}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export function CleanCollectionCard({ tag = 'COLLECTION', variant = 'notes', monogram, title, subtitle, published, total, extraLabel, onClick }) {
  const pct = total > 0 ? Math.round((published / total) * 100) : 0
  return (
    <button
      type="button"
      style={cardStyle(total === 0)}
      onClick={onClick}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = 'rgba(51, 138, 132, 0.55)'
        e.currentTarget.style.transform = 'translateY(-1px)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'var(--color-border, #e2e8f0)'
        e.currentTarget.style.transform = 'translateY(0)'
      }}
    >
      <div style={{ padding: '18px 20px 14px', display: 'flex', flexDirection: 'column', gap: 11, width: '100%' }}>
        {/* Pill Left + Live % Right */}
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
            {tag}
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12,
              fontWeight: 700,
              color: pct > 0 ? 'var(--color-primary, #338a84)' : 'var(--color-muted-foreground, #64748b)',
            }}
          >
            <span style={{ width: 6.5, height: 6.5, borderRadius: '50%', background: pct > 0 ? '#338a84' : '#94a3b8' }} />
            {`${pct}%`}
          </span>
        </div>

        {/* Bold Title + Clean Subtitle */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontSize: 17.5, fontWeight: 800, color: 'inherit', letterSpacing: '-0.015em', lineHeight: 1.25 }}>
            {title}
          </div>
          <div className="wf-muted" style={{ fontSize: 13, lineHeight: 1.45 }}>
            {subtitle}
          </div>
        </div>

        {/* Inline Monospace Meta Row */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 12,
            paddingTop: 2,
            fontSize: 11.5,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
            color: 'var(--color-muted-foreground, #64748b)',
          }}
        >
          <span>{`${published}/${total} live`}</span>
          {extraLabel ? <span>{extraLabel}</span> : null}
        </div>
      </div>

      {/* Bottom Tilted Preview Frame */}
      <PreviewMiniWindow variant={variant} monogram={monogram} title={title} subtitle={extraLabel || `${published}/${total} live`} />
    </button>
  )
}

export default function SchoolMaterialsBrowser({ base = '/admin/study-materials' }) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [viewMode, setViewMode] = useState('tree') // 'tree' | 'flat'
  const [search, setSearch] = useState('')

  const selectedClass = params.get('studentClass') || ''
  const selectedBoard = params.get('board') || ''
  const selectedSubject = params.get('subject') || ''

  const { data, loading } = useLoad(() => listStudyMaterials({ track: 'school', limit: 1000 }), [])
  const docs = useMemo(() => (data?.docs || []).filter((d) => d.track !== 'course'), [data])

  const updateSelection = (next) => {
    const sp = new URLSearchParams()
    if (next.studentClass) sp.set('studentClass', next.studentClass)
    if (next.board) sp.set('board', next.board)
    if (next.subject) sp.set('subject', next.subject)
    setParams(sp)
  }

  // Level 1: Classes sorted strictly (Class 1 -> Class 10)
  const classBuckets = useMemo(() => {
    const map = new Map()
    for (const d of docs) {
      const cls = d.studentClass || 'Unassigned'
      const cur = map.get(cls) || { name: cls, total: 0, published: 0, boards: new Set(), subjects: new Set() }
      cur.total += 1
      if (d.status === 'published') cur.published += 1
      if (d.board) cur.boards.add(d.board)
      if (d.subject) cur.subjects.add(d.subject)
      map.set(cls, cur)
    }
    return sortClassesStrict([...map.values()], (r) => r.name)
  }, [docs])

  // Level 2: Boards inside selected Class
  const boardBuckets = useMemo(() => {
    if (!selectedClass) return []
    const map = new Map()
    for (const d of docs) {
      if ((d.studentClass || 'Unassigned') !== selectedClass) continue
      const brd = d.board || 'Unassigned'
      const cur = map.get(brd) || { name: brd, total: 0, published: 0, subjects: new Set() }
      cur.total += 1
      if (d.status === 'published') cur.published += 1
      if (d.subject) cur.subjects.add(d.subject)
      map.set(brd, cur)
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [docs, selectedClass])

  // Level 3: Subjects inside selected Class + Board
  const subjectBuckets = useMemo(() => {
    if (!selectedClass || !selectedBoard) return []
    const map = new Map()
    for (const d of docs) {
      if ((d.studentClass || 'Unassigned') !== selectedClass) continue
      if ((d.board || 'Unassigned') !== selectedBoard) continue
      const subj = d.subject || 'General'
      const cur = map.get(subj) || { name: subj, total: 0, published: 0, privateCount: 0, chapters: new Set() }
      cur.total += 1
      if (d.status === 'published') cur.published += 1
      if (d.access === 'private') cur.privateCount += 1
      if (d.chapterTitle) cur.chapters.add(d.chapterTitle)
      map.set(subj, cur)
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [docs, selectedClass, selectedBoard])

  // Level 4: Notes inside selected Class + Board + Subject
  const subjectDocs = useMemo(() => {
    if (!selectedClass || !selectedBoard || !selectedSubject) return []
    const q = search.trim().toLowerCase()
    return docs.filter((d) => {
      if ((d.studentClass || 'Unassigned') !== selectedClass) return false
      if ((d.board || 'Unassigned') !== selectedBoard) return false
      if ((d.subject || 'General') !== selectedSubject) return false
      if (!q) return true
      return (
        String(d.title || '').toLowerCase().includes(q)
        || String(d.chapterTitle || '').toLowerCase().includes(q)
      )
    })
  }, [docs, selectedClass, selectedBoard, selectedSubject, search])

  const goBack = () => {
    if (selectedSubject) {
      updateSelection({ studentClass: selectedClass, board: selectedBoard })
    } else if (selectedBoard) {
      updateSelection({ studentClass: selectedClass })
    } else if (selectedClass) {
      updateSelection({})
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Breadcrumb & View Switcher Bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, fontSize: 13 }}>
          {viewMode === 'tree' && selectedClass && (
            <Button size="sm" variant="outline" onClick={goBack}>
              <ArrowLeft size={14} /> Back
            </Button>
          )}
          <button
            type="button"
            onClick={() => { setViewMode('tree'); updateSelection({}) }}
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
                onClick={() => updateSelection({ studentClass: selectedClass })}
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
              <button
                type="button"
                onClick={() => updateSelection({ studentClass: selectedClass, board: selectedBoard })}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: '4px 6px',
                  fontWeight: !selectedSubject ? 800 : 600,
                  color: !selectedSubject ? 'var(--color-primary, #338a84)' : 'var(--color-muted-foreground, #64748b)',
                  cursor: 'pointer',
                }}
              >
                {selectedBoard}
              </button>
            </>
          )}
          {selectedSubject && (
            <>
              <ChevronRight size={14} className="wf-muted" />
              <span style={{ fontWeight: 800, color: 'var(--color-primary, #338a84)', padding: '4px 6px' }}>
                {selectedSubject}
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
            <LayoutGrid size={13} style={{ marginRight: 5 }} /> Class → Board → Subject
          </button>
          <button
            type="button"
            className="toggle"
            data-state={viewMode === 'flat' ? 'active' : undefined}
            onClick={() => setViewMode('flat')}
          >
            <List size={13} style={{ marginRight: 5 }} /> All Notes ({docs.length})
          </button>
        </div>
      </div>

      {viewMode === 'flat' ? (
        <StudyLibrary base={base} course={false} fixed={{ track: 'school' }} />
      ) : loading ? (
        <Card style={{ padding: 28, textAlign: 'center' }}>
          <span className="wf-muted">Loading collections…</span>
        </Card>
      ) : !selectedClass ? (
        /* LEVEL 1: CLASS CARDS */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 14 }}>
          {classBuckets.length === 0 ? (
            <Card style={{ padding: 24, gridColumn: '1 / -1' }}>
              <span className="wf-muted">No school notes yet. Click <strong>+ New note</strong> or import a JSON pack.</span>
            </Card>
          ) : classBuckets.map((cls) => (
            <CleanCollectionCard
              key={cls.name}
              tag="CLASS"
              monogram={classBadgeText(cls.name)}
              title={cls.name}
              subtitle={`${cls.boards.size} ${cls.boards.size === 1 ? 'Board' : 'Boards'} · ${cls.subjects.size} ${cls.subjects.size === 1 ? 'Subject' : 'Subjects'}`}
              published={cls.published}
              total={cls.total}
              onClick={() => updateSelection({ studentClass: cls.name })}
            />
          ))}
        </div>
      ) : !selectedBoard ? (
        /* LEVEL 2: BOARD CARDS */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 14 }}>
          {boardBuckets.map((b) => (
            <CleanCollectionCard
              key={b.name}
              tag="BOARD"
              monogram={boardBadgeText(b.name)}
              title={b.name}
              subtitle={`${selectedClass} · ${b.subjects.size} ${b.subjects.size === 1 ? 'Subject' : 'Subjects'}`}
              published={b.published}
              total={b.total}
              onClick={() => updateSelection({ studentClass: selectedClass, board: b.name })}
            />
          ))}
        </div>
      ) : !selectedSubject ? (
        /* LEVEL 3: SUBJECT CARDS */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
          {subjectBuckets.map((s) => (
            <CleanCollectionCard
              key={s.name}
              tag="SUBJECT"
              monogram={boardBadgeText(s.name)}
              title={s.name}
              subtitle={`${selectedBoard} · ${s.chapters.size} ${s.chapters.size === 1 ? 'Chapter' : 'Chapters'}`}
              published={s.published}
              total={s.total}
              extraLabel={s.privateCount > 0 ? `${s.privateCount} private` : undefined}
              onClick={() => updateSelection({ studentClass: selectedClass, board: selectedBoard, subject: s.name })}
            />
          ))}
        </div>
      ) : (
        /* LEVEL 4: NOTES & PYQs INSIDE SUBJECT */
        <Card style={{ overflow: 'hidden' }}>
          <div className="wf-cardhead" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3 style={{ margin: 0 }}>{selectedSubject} — Notes &amp; PYQs</h3>
              <span className="wf-muted" style={{ fontSize: 12 }}>
                {selectedClass} · {selectedBoard} · {subjectDocs.length} {subjectDocs.length === 1 ? 'note' : 'notes'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', opacity: 0.5 }} />
                <input
                  className={inputCls}
                  style={{ paddingLeft: 30, minWidth: 200 }}
                  placeholder="Search note or chapter…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate(`/admin/study-materials/new?${new URLSearchParams({ board: selectedBoard, studentClass: selectedClass, subject: selectedSubject }).toString()}`)}
              >
                + Add Note
              </Button>
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className="table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', padding: '10px 16px', fontSize: 12, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>Note</th>
                  <th style={{ textAlign: 'left', padding: '10px 14px', fontSize: 12, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>Type</th>
                  <th style={{ textAlign: 'left', padding: '10px 14px', fontSize: 12, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>Status</th>
                  <th style={{ textAlign: 'right', padding: '10px 16px', fontSize: 12, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {subjectDocs.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ padding: 24, textAlign: 'center' }} className="wf-muted">
                      No notes found in this subject.
                    </td>
                  </tr>
                ) : subjectDocs.map((d) => {
                  const st = statusOf(d.status)
                  return (
                    <tr key={d.id}>
                      <td style={{ padding: '12px 16px', borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                          <FileText size={15} color="var(--color-primary, #338a84)" style={{ marginTop: 2, flexShrink: 0 }} />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13.5 }}>{d.title}</div>
                            <div className="wf-muted" style={{ fontSize: 12 }}>
                              {d.chapterTitle || 'General'} · by {d.createdByName || 'Content Manager'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '12px 14px', borderBottom: '1px solid var(--color-border, #e2e8f0)', fontSize: 12.5 }}>
                        {d.contentType || 'Chapter Notes'}
                      </td>
                      <td style={{ padding: '12px 14px', borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          <Badge size="sm" variant={st.variant}>{st.label}</Badge>
                          {d.access === 'private' && <Badge size="sm" variant="info">Private</Badge>}
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px', borderBottom: '1px solid var(--color-border, #e2e8f0)', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <Link to={`${base}/${d.id}/view`} style={{ marginRight: 12, fontWeight: 600, fontSize: 13 }}>View</Link>
                        <Link to={`${base}/${d.id}`} style={{ fontWeight: 600, fontSize: 13, color: 'var(--color-primary, #338a84)' }}>Edit</Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
