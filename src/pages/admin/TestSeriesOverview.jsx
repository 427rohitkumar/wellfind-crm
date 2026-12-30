import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, FileText, RefreshCw, Search } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import { listQuestionPapers } from '@/services/questionPaperService'
import { Notice } from './adminUi'
import { pillBtnStyle, tdStyle, thStyle } from './model2Styles'
import { inputCls, useLoad } from './useLoad'

function SoftChip({ label, tone = 'slate' }) {
  const map = {
    slate: { bg: '#f1f5f9', border: '#e2e8f0', color: '#475569' },
    green: { bg: '#f0fdf4', border: '#bbf7d0', color: '#15803d' },
    amber: { bg: '#fffbeb', border: '#fde68a', color: '#b45309' },
    teal: { bg: '#f0fdfa', border: '#99f6e4', color: 'var(--color-primary, #338a84)' },
  }
  const c = map[tone] || map.slate
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 8px',
        borderRadius: 6,
        fontSize: 11.5,
        fontWeight: 600,
        background: c.bg,
        border: `1px solid ${c.border}`,
        color: c.color,
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </span>
  )
}

function StatTile({ label, value, sub, dot = '#64748b' }) {
  return (
    <div
      style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: 12,
        padding: '13px 15px',
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ width: 6.5, height: 6.5, borderRadius: 99, background: dot }} />
        <span style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b' }}>{label}</span>
      </div>
      <span style={{ fontSize: 21, fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>{value}</span>
      {sub ? <span style={{ fontSize: 11, color: '#64748b' }}>{sub}</span> : null}
    </div>
  )
}

function fmtDateDMY(raw) {
  if (!raw) return '—'
  const m = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return `${m[3]}-${m[2]}-${m[1]}`
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return '—'
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`
}

export default function TestSeriesOverview() {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const { data, loading, error, reload } = useLoad(() => listQuestionPapers(), [])

  const papers = useMemo(() => {
    if (Array.isArray(data?.docs)) return data.docs
    if (Array.isArray(data?.papers)) return data.papers
    if (Array.isArray(data)) return data
    return []
  }, [data])

  const publishedCount = papers.filter((p) => String(p.status || '').toLowerCase() === 'published').length
  const draftCount = papers.length - publishedCount

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return papers.filter((p) => {
      const st = String(p.status || 'draft').toLowerCase()
      if (filter === 'published' && st !== 'published') return false
      if (filter === 'draft' && st === 'published') return false
      if (!q) return true
      return (
        String(p.title || '').toLowerCase().includes(q)
        || String(p.subject || '').toLowerCase().includes(q)
        || String(p.studentClass || '').toLowerCase().includes(q)
      )
    })
  }, [papers, filter, search])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: '#0f172a', margin: 0 }}>Test Series</h1>
            <SoftChip label="Class 10 Pre-Board · Launching Feb" tone="teal" />
          </div>
          <p style={{ fontSize: 13, color: '#64748b', marginTop: 4, marginBottom: 0 }}>
            Monitor test papers created in Assessment Studio and track student participation once launched on the app.
          </p>
        </div>

        <Link to="/admin/question-papers" style={{ textDecoration: 'none' }}>
          <Button size="sm" variant="outline">
            <ExternalLink size={13} />
            <span style={{ marginLeft: 5 }}>Assessment Studio</span>
          </Button>
        </Link>
      </div>

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
        <StatTile label="Total Test Papers" value={papers.length} sub="Created in Assessment Studio" dot="#0284c7" />
        <StatTile label="Published Papers" value={publishedCount} sub="Ready for app test series" dot="#16a34a" />
        <StatTile label="Drafts" value={draftCount} sub="In review / preparation" dot="#d97706" />
        <StatTile label="Student Attempts" value="—" sub="Live tracking opens in February" dot="#64748b" />
      </div>

      <Notice error={error} />

      <Card style={{ padding: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <div className="wf-searchbox" style={{ minWidth: 240, flex: '1 1 240px', maxWidth: 320 }}>
            <Search size={14} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search paper title, subject, class…"
              className={inputCls}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
            {[
              { key: 'all', label: `All (${papers.length})` },
              { key: 'published', label: `Published (${publishedCount})` },
              { key: 'draft', label: `Drafts (${draftCount})` },
            ].map((f) => (
              <button key={f.key} type="button" onClick={() => setFilter(f.key)} style={pillBtnStyle(filter === f.key)}>
                {f.label}
              </button>
            ))}
            <Button variant="outline" size="sm" onClick={reload} disabled={loading}>
              <RefreshCw size={14} />
            </Button>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          {loading ? (
            <TableLoader rows={5} cols={6} />
          ) : filtered.length === 0 ? (
            <div style={{ padding: '44px 16px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 42, height: 42, borderRadius: 12, background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                <FileText size={20} />
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>
                {papers.length === 0 ? 'No test series papers created yet' : 'No papers match this filter'}
              </div>
              <div style={{ fontSize: 12.5, color: '#64748b', maxWidth: 420 }}>
                Create Class 10 pre-board practice papers in the Assessment Studio dashboard. They will appear here automatically along with student attempt analytics at launch.
              </div>
              <Link to="/admin/question-papers" style={{ textDecoration: 'none', marginTop: 4 }}>
                <Button size="sm" variant="outline">Open Assessment Studio</Button>
              </Link>
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Test Paper</th>
                  <th style={thStyle}>Class &amp; Subject</th>
                  <th style={thStyle}>Category</th>
                  <th style={thStyle}>Marks / Questions</th>
                  <th style={thStyle}>Status</th>
                  <th style={thStyle}>Created</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const isPub = String(p.status || '').toLowerCase() === 'published'
                  const qCount = Array.isArray(p.questions) ? p.questions.length : (p.questionCount ?? '—')
                  return (
                    <tr key={p.id}>
                      <td style={tdStyle}>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{p.title || 'Untitled Paper'}</div>
                      </td>
                      <td style={tdStyle}>
                        <div>{p.studentClass || '—'}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>{p.subject || '—'}</div>
                      </td>
                      <td style={tdStyle}>{p.testCategory || p.category || 'Pre-Board'}</td>
                      <td style={tdStyle}>
                        {`${p.totalMarks ?? '—'} marks · ${qCount} Qs`}
                      </td>
                      <td style={tdStyle}>
                        <SoftChip label={isPub ? 'Published' : String(p.status || 'Draft')} tone={isPub ? 'green' : 'amber'} />
                      </td>
                      <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{fmtDateDMY(p.createdAt)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  )
}
