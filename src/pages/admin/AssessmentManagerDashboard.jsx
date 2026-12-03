import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, Brain, CheckCircle2, FileText, Layers, Plus, RefreshCw, Sparkles } from 'lucide-react'
import { Badge, Button, Card, CardBody, CardHeader } from '@/components/ui'
import { useLoad } from '@/pages/admin/useLoad'
import { Stat } from '@/pages/payouts/payoutShared'
import { listQuestionPapers } from '@/services/questionPaperService'

const CATEGORIES = [
  { key: 'psychology', label: 'Psychology Test', desc: 'IQ, memory, focus & mindset', variant: 'info' },
  { key: 'interest', label: 'Interest', desc: 'Curiosity, hobbies & aptitude', variant: 'warning' },
  { key: 'creativity', label: 'Creativity', desc: 'Problem solving & imagination', variant: 'success' },
  { key: 'academic', label: 'Academic', desc: 'Class-level core subjects', variant: 'neutral' },
]

export default function AssessmentManagerDashboard() {
  const navigate = useNavigate()
  const { data, loading, error, reload } = useLoad(() => listQuestionPapers(), [])
  const docs = useMemo(() => data?.docs || [], [data])

  const stats = useMemo(() => {
    const published = docs.filter((d) => d.status === 'published').length
    const drafts = docs.filter((d) => d.status === 'draft').length
    let totalQuestions = 0
    const byCategory = { psychology: 0, interest: 0, creativity: 0, academic: 0 }
    const byClass = {}

    for (const d of docs) {
      const cls = d.studentClass || 'Unspecified'
      byClass[cls] = (byClass[cls] || 0) + 1
      for (const sec of d.sections || []) {
        if (sec?.category && byCategory[sec.category] !== undefined) {
          byCategory[sec.category] += 1
        }
        totalQuestions += Array.isArray(sec?.questions) ? sec.questions.length : 0
      }
    }

    return {
      total: docs.length,
      published,
      drafts,
      totalQuestions,
      byCategory,
      byClass: Object.entries(byClass).sort((a, b) => a[0].localeCompare(b[0])),
    }
  }, [docs])

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Assessment Studio</h1>
          <p className="page__description">
            Create &amp; manage class-wise, code-wise assessment question papers across Psychology, Interest, Creativity &amp; Academic sections.
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8 }}>
          <Button variant="outline" onClick={reload} disabled={loading}>
            <RefreshCw size={15} style={{ marginRight: 6 }} />
            Refresh
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/question-papers/create')}>
            <Plus size={15} style={{ marginRight: 6 }} />
            Create Question Paper
          </Button>
        </div>
      </header>

      {error && (
        <div style={{ marginBottom: 14, padding: '12px 16px', borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 13 }}>
          {error}
        </div>
      )}

      <div className="wf-stat-grid">
        <Stat icon={FileText} label="Total Question Papers" value={loading ? '…' : stats.total} note="All classes & codes" tone="info" />
        <Stat icon={CheckCircle2} label="Published Papers" value={loading ? '…' : stats.published} note="Ready to assign to teachers" tone="success" />
        <Stat icon={Layers} label="Draft Papers" value={loading ? '…' : stats.drafts} note="In progress" tone="warning" />
        <Stat icon={Brain} label="Total Questions" value={loading ? '…' : stats.totalQuestions} note="Across all sections" tone="info" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14, marginBottom: 18 }}>
        {CATEGORIES.map((cat) => (
          <Card key={cat.key}>
            <CardBody style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Badge size="sm" variant={cat.variant}>{cat.label}</Badge>
                <Sparkles size={15} style={{ color: '#64748b' }} />
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#0f172a' }}>
                {loading ? '…' : stats.byCategory[cat.key] || 0} <span style={{ fontSize: 12, fontWeight: 500, color: '#64748b' }}>sections</span>
              </div>
              <div style={{ fontSize: 12, color: '#64748b' }}>{cat.desc}</div>
            </CardBody>
          </Card>
        ))}
      </div>

      <div className="wf-portal-grid">
        <div className="wf-portal-main">
          <Card>
            <CardHeader>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <BookOpen size={18} style={{ color: 'var(--color-primary)' }} />
                  <h3 className="card__title">Recent Question Papers</h3>
                </div>
                <Link to="/admin/question-papers" style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-primary)' }}>
                  View all →
                </Link>
              </div>
            </CardHeader>
            <div className="wf-table-wrap">
              <table className="wf-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Title</th>
                    <th>Class</th>
                    <th>Mode</th>
                    <th>Status</th>
                    <th className="num">Marks</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && <tr><td colSpan={6} className="wf-state">Loading…</td></tr>}
                  {!loading && docs.length === 0 && (
                    <tr><td colSpan={6} className="wf-state">No question papers created yet. Click &quot;Create Question Paper&quot; to start.</td></tr>
                  )}
                  {!loading && docs.slice(0, 8).map((p) => (
                    <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => navigate('/admin/question-papers')}>
                      <td><code style={{ fontWeight: 700 }}>{p.code}</code></td>
                      <td className="wf-cell-title">{p.title}</td>
                      <td>{p.studentClass}</td>
                      <td style={{ textTransform: 'capitalize' }}>{p.mode}</td>
                      <td>
                        <Badge size="sm" variant={p.status === 'published' ? 'success' : p.status === 'draft' ? 'warning' : 'neutral'}>
                          {p.status}
                        </Badge>
                      </td>
                      <td className="num"><b>{p.totalMarks}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="wf-portal-side">
          <Card>
            <CardHeader>
              <h3 className="card__title">Class-wise Coverage</h3>
            </CardHeader>
            <CardBody style={{ padding: '14px 18px' }}>
              {stats.byClass.length === 0 ? (
                <p className="wf-muted" style={{ fontSize: 12, margin: 0 }}>No class papers yet.</p>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {stats.byClass.map(([cls, count]) => (
                    <Badge key={cls} size="sm" variant="neutral">
                      {cls}: {count}
                    </Badge>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  )
}
