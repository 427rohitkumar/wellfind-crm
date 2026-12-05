import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, CalendarClock, CheckCircle2, FileText, Layers, Plus, RefreshCw, UserPlus, Users } from 'lucide-react'
import { Badge, Button, Card, CardBody, CardHeader } from '@/components/ui'
import { Notice } from '@/pages/admin/adminUi'
import { useLoad } from '@/pages/admin/useLoad'
import { usePermissions } from '@/hooks/usePermissions'
import { Stat } from '@/pages/payouts/payoutShared'
import { listQuestionPapers } from '@/services/questionPaperService'
import AssignTeachersModal from './AssignTeachersModal'
import LibraryModal from './LibraryModal'
import { ACADEMIC_CLASSES, PAPER_TYPES, TEST_CATEGORIES, TEST_TYPES, categoryInfo, categoryOf, detailLabel, paperType, subjectLine, statusInfo, chapterLine } from './paperMeta'
import ReviewModal from './ReviewModal'

const linkStyle = { color: 'var(--color-primary)', fontSize: 12, fontWeight: 600 }
const list = (query) => `/admin/question-papers?${new URLSearchParams(query)}`
const compare = (a, b) => a.localeCompare(b, undefined, { numeric: true })

function Chip({ to, label, count }) {
  return (
    <Link to={to} style={{ display: 'inline-flex', gap: 6, alignItems: 'center', padding: '5px 10px', borderRadius: 999, border: '1px solid #e2e8f0', background: count ? '#f8fafc' : '#fff', fontSize: 12, color: '#334155', textDecoration: 'none' }}>
      {label} <b>{count}</b>
    </Link>
  )
}

export default function AssessmentManagerDashboard() {
  const navigate = useNavigate()
  const { can } = usePermissions()
  const { data, loading, error, reload } = useLoad(() => listQuestionPapers(), [])
  const docs = useMemo(() => data?.docs || [], [data])
  const [assigning, setAssigning] = useState(null)
  const [success, setSuccess] = useState('')
  const [reviewing, setReviewing] = useState(null)
  const waiting = docs.filter((d) => d.status === 'pending_review')
  const requests = docs.filter((d) => d.libraryStatus === 'requested')
  const [shelving, setShelving] = useState(null)
  const canEdit = can('question_papers', 'write')

  const stats = useMemo(() => {
    const academic = docs.filter((d) => categoryOf(d) === 'academic')
    const growth = docs.filter((d) => categoryOf(d) === 'growth_checkup')
    const count = (rows, pick) => rows.reduce((acc, d) => { const key = pick(d); if (key) acc[key] = (acc[key] || 0) + 1; return acc }, {})
    const published = docs.filter((d) => d.status === 'published')
    return {
      total: docs.length,
      published: published.length,
      drafts: docs.filter((d) => d.status === 'draft').length,
      library: docs.filter((d) => d.inLibrary).length,
      fromTeachers: docs.filter((d) => d.inLibrary && d.owner).length,
      questions: docs.reduce((n, d) => n + (d.sections || []).reduce((m, s) => m + (s.questions?.length || 0), 0), 0),
      growth: growth.length,
      academic: academic.length,
      byArea: count(growth, paperType),
      byTestType: count(academic, (d) => d.testType),
      academicByClass: count(academic, (d) => d.studentClass),
      growthByClass: count(growth, (d) => d.studentClass),
      bySubject: Object.entries(count(academic, (d) => d.subject)).sort((a, b) => compare(a[0], b[0])),
    }
  }, [docs])

  const classRows = [...ACADEMIC_CLASSES, ...(stats.growthByClass['All Classes'] ? ['All Classes'] : [])]
  const shown = (n) => (loading ? '…' : n)

  const categoryCard = (value, total, chips) => {
    const info = categoryInfo(value)
    return (
      <Card key={value}>
        <CardBody style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10, height: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <Badge size="sm" variant={info.variant}>{info.label}</Badge>
            <div style={{ display: 'flex', gap: 14 }}>
              <Link to={list({ category: value })} style={linkStyle}>View all</Link>
              {canEdit && <Link to={`/admin/question-papers/create?category=${value}`} style={linkStyle}>+ New paper</Link>}
            </div>
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#0f172a' }}>
            {shown(total)} <span style={{ fontSize: 12, fontWeight: 500, color: '#64748b' }}>{total === 1 ? 'paper' : 'papers'}</span>
          </div>
          <div style={{ fontSize: 12, color: '#64748b' }}>{info.desc}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{chips}</div>
        </CardBody>
      </Card>
    )
  }

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Assessment Studio</h1>
          <p className="page__description">Growth Check-up papers and the academic library for UKG to Class 10. Teachers see library papers that match their students.</p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="outline" onClick={reload} disabled={loading}><RefreshCw size={15} style={{ marginRight: 6 }} />Refresh</Button>
          <Button variant="outline" onClick={() => navigate('/admin/question-papers/syllabus')}><BookOpen size={15} style={{ marginRight: 6 }} />Chapters</Button>
          {can('tests', 'write') && (
            <Button variant="outline" onClick={() => navigate('/admin/tests/assign')}><CalendarClock size={15} style={{ marginRight: 6 }} />Book Growth Check-up</Button>
          )}
          {canEdit && (
            <Button variant="primary" onClick={() => navigate('/admin/question-papers/create?category=academic')}><Plus size={15} style={{ marginRight: 6 }} />Create Question Paper</Button>
          )}
        </div>
      </header>

      <Notice error={error} success={success} onClose={() => setSuccess('')} />

      {waiting.length > 0 && (
        <Card className="mb-4">
          <CardHeader>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <h3 className="card__title">Waiting for your approval ({waiting.length})</h3>
              <Link to={list({ status: 'pending_review' })} style={linkStyle}>View all →</Link>
            </div>
          </CardHeader>
          <div className="wf-table-wrap">
            <table className="wf-table">
              <thead><tr><th>Paper</th><th>Teacher</th><th>Class</th><th>Type</th><th className="num">Action</th></tr></thead>
              <tbody>
                {waiting.slice(0, 5).map((p) => (
                  <tr key={p.id}>
                    <td><div className="wf-cell-title">{p.title}</div><div className="wf-cell-sub">{subjectLine(p)}</div></td>
                    <td>{p.owner?.name || '—'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{p.studentClass}</td>
                    <td><Badge size="sm" variant={categoryInfo(categoryOf(p)).variant}>{categoryInfo(categoryOf(p)).label}</Badge><div className="wf-cell-sub">{detailLabel(p)}</div></td>
                    <td className="num">{canEdit ? <Button size="sm" onClick={() => setReviewing(p)}>Review</Button> : <span className="wf-muted">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {requests.length > 0 && (
        <Card className="mb-4">
          <CardHeader>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <h3 className="card__title">Sent to the library ({requests.length})</h3>
              <Link to={list({ library: 'requested' })} style={linkStyle}>View all →</Link>
            </div>
          </CardHeader>
          <div className="wf-table-wrap">
            <table className="wf-table">
              <thead><tr><th>Paper</th><th>Teacher</th><th>Class</th><th>Chapters</th><th className="num">Action</th></tr></thead>
              <tbody>
                {requests.slice(0, 5).map((p) => (
                  <tr key={p.id}>
                    <td><div className="wf-cell-title">{p.title}</div><div className="wf-cell-sub">{[p.board, subjectLine(p)].filter(Boolean).join(' · ')}</div></td>
                    <td>{p.owner?.name || '—'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{p.studentClass}</td>
                    <td>{chapterLine(p) || '—'}</td>
                    <td className="num">{canEdit ? <Button size="sm" onClick={() => setShelving(p)}>Check</Button> : <span className="wf-muted">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14, marginBottom: 18 }}>
        <Stat icon={FileText} label="Total Question Papers" value={shown(stats.total)} note={`${stats.questions} questions`} />
        <Stat icon={CheckCircle2} tone="green" label="Published Papers" value={shown(stats.published)} note="Ready to use" />
        <Stat icon={Layers} tone="orange" label="Draft Papers" value={shown(stats.drafts)} note="In progress" />
        <Stat icon={Users} label="In the Library" value={shown(stats.library)} note={`${stats.fromTeachers} written by teachers`} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14, marginBottom: 18 }}>
        {categoryCard('growth_checkup', stats.growth, PAPER_TYPES.map((t) => (
          <Chip key={t.value} to={list({ category: 'growth_checkup', type: t.value })} label={t.label} count={stats.byArea[t.value] || 0} />
        )))}
        {categoryCard('academic', stats.academic, TEST_TYPES.map((t) => (
          <Chip key={t.value} to={list({ category: 'academic', testType: t.value })} label={t.label} count={stats.byTestType[t.value] || 0} />
        )))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Card>
          <CardHeader>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <BookOpen size={18} style={{ color: 'var(--color-primary)' }} />
                <h3 className="card__title">Recent Question Papers</h3>
              </div>
              <Link to="/admin/question-papers" style={linkStyle}>View all →</Link>
            </div>
          </CardHeader>
          <div className="wf-table-wrap">
            <table className="wf-table">
              <thead><tr><th>Paper</th><th>Class</th><th>Category</th><th>Teachers</th><th>Status</th><th className="num">Action</th></tr></thead>
              <tbody>
                {loading && <tr><td colSpan={6} className="wf-state">Loading…</td></tr>}
                {!loading && docs.length === 0 && <tr><td colSpan={6} className="wf-state">No question papers yet. Click &quot;Create Question Paper&quot; to start.</td></tr>}
                {!loading && docs.slice(0, 8).map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="wf-cell-title">{canEdit ? <Link to={`/admin/question-papers/${p.id}/edit`}>{p.title}</Link> : p.title}</div>
                      <div className="wf-cell-sub"><code>{p.code}</code>{subjectLine(p) ? ` · ${subjectLine(p)}` : ''}</div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{p.studentClass}</td>
                    <td>
                      <Badge size="sm" variant={categoryInfo(categoryOf(p)).variant}>{categoryInfo(categoryOf(p)).label}</Badge>
                      <div className="wf-cell-sub">{detailLabel(p)}</div>
                    </td>
                    <td>{p.inLibrary ? <span className="wf-muted">Library</span> : p.teachers?.length || <span className="wf-muted">—</span>}</td>
                    <td><Badge size="sm" variant={statusInfo(p.status).variant}>{statusInfo(p.status).label}</Badge></td>
                    <td className="num">
                      {p.status === 'published' && canEdit && categoryOf(p) === 'growth_checkup'
                        ? <Button size="sm" variant="outline" onClick={() => setAssigning(p)}><UserPlus size={14} style={{ marginRight: 4 }} />Assign to teacher</Button>
                        : p.status === 'pending_review' && canEdit
                          ? <Button size="sm" onClick={() => setReviewing(p)}>Review</Button>
                          : <span className="wf-muted">{p.status === 'draft' ? 'Publish first' : p.inLibrary ? 'Shown automatically' : '—'}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <CardHeader><h3 className="card__title">Class-wise Coverage</h3></CardHeader>
            <CardBody style={{ padding: '14px 18px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(165px, 1fr))', gap: 10 }}>
              {classRows.map((cls) => (
                <div key={cls} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 12px' }}>
                  <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>{cls}</div>
                  {TEST_CATEGORIES.map((c) => {
                    const n = (c.value === 'academic' ? stats.academicByClass : stats.growthByClass)[cls] || 0
                    return (
                      <div key={c.value} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748b' }}>
                        <span>{c.value === 'academic' ? 'Academic' : 'Growth'}</span>
                        {n ? <Link to={list({ category: c.value, class: cls })} style={linkStyle}>{n}</Link> : <span>0</span>}
                      </div>
                    )
                  })}
                </div>
              ))}
            </CardBody>
          </Card>
          <Card>
            <CardHeader><h3 className="card__title">Subject-wise Academic Papers</h3></CardHeader>
            <CardBody style={{ padding: '14px 18px' }}>
              {stats.bySubject.length === 0 ? (
                <p className="wf-muted" style={{ fontSize: 12, margin: 0 }}>No academic paper yet.</p>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {stats.bySubject.map(([name, n]) => <Chip key={name} to={list({ category: 'academic', subject: name })} label={name} count={n} />)}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      {reviewing && (
        <ReviewModal paper={reviewing} onClose={() => setReviewing(null)} onSaved={(text) => { setReviewing(null); setSuccess(text); reload() }} />
      )}

      {shelving && (
        <LibraryModal paper={shelving} onClose={() => setShelving(null)} onSaved={(text) => { setShelving(null); setSuccess(text); reload() }} />
      )}

      {assigning && (
        <AssignTeachersModal paper={assigning} onClose={() => setAssigning(null)} onSaved={(text) => { setAssigning(null); setSuccess(text); reload() }} />
      )}
    </div>
  )
}
