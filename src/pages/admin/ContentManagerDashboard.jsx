import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, CheckCircle2, Clock, FileText, GraduationCap, Layers, ArrowRight, RefreshCw } from 'lucide-react'
import { Badge, Button, Card, CardBody, CardHeader } from '@/components/ui'
import { useLoad } from '@/pages/admin/useLoad'
import { Stat } from '@/pages/payouts/payoutShared'
import { listStudyMaterials } from '@/services/studyMaterialService'
import { BOARD_OPTIONS } from './studyMaterialsData'

export default function ContentManagerDashboard() {
  const navigate = useNavigate()
  const { data, loading, error, reload } = useLoad(() => listStudyMaterials({ limit: 200 }), [])
  const materials = useMemo(() => data?.docs || [], [data])
  const allocatedClasses = data?.allocatedClasses || null

  const stats = useMemo(() => {
    const published = materials.filter((m) => m.status === 'published').length
    const pendingReview = materials.filter((m) => m.status === 'pending_review')
    const drafts = materials.filter((m) => m.status === 'draft').length
    const boardsCovered = new Set(materials.map((m) => m.board)).size
    const classesCovered = new Set(materials.map((m) => m.studentClass)).size

    const byBoard = BOARD_OPTIONS.map((b) => ({
      ...b,
      count: materials.filter((m) => m.board === b.key).length,
      publishedCount: materials.filter((m) => m.board === b.key && m.status === 'published').length,
    }))

    const classMap = {}
    for (const m of materials) {
      classMap[m.studentClass] = (classMap[m.studentClass] || 0) + 1
    }

    return {
      total: materials.length,
      published,
      pendingReview,
      drafts,
      boardsCovered,
      classesCovered,
      byBoard,
      byClass: Object.entries(classMap),
    }
  }, [materials])

  return (
    <div className="page__section space-y-6">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Academic Content Studio</h1>
          <p className="page__description">
            Content Manager (Academic Content Manager) workspace — review teacher contributions and publish class-wise &amp; board-wise master study materials.
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8 }}>
          <Button variant="outline" onClick={reload} disabled={loading}>
            <RefreshCw size={15} style={{ marginRight: 6 }} />
            Refresh
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/study-materials')}>
            <BookOpen size={15} style={{ marginRight: 6 }} />
            Open Study Materials
          </Button>
        </div>
      </header>

      {allocatedClasses && allocatedClasses.length > 0 && (
        <div style={{ padding: '12px 16px', borderRadius: 10, background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af', fontSize: 13 }}>
          <strong>Your Allocated Classes:</strong> {allocatedClasses.join(', ')} — You can create, edit, and approve study materials for these classes.
        </div>
      )}

      {error && (
        <div style={{ padding: '12px 16px', borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 13 }}>
          {error}
        </div>
      )}

      <div className="wf-stat-grid">
        <Stat icon={FileText} label="Total Study Materials" value={loading ? '…' : stats.total} note="All boards & classes" tone="info" />
        <Stat icon={CheckCircle2} label="Published Master" value={loading ? '…' : stats.published} note="Live for teachers & students" tone="success" />
        <Stat icon={Clock} label="Pending Review" value={loading ? '…' : stats.pendingReview.length} note="Teacher submissions awaiting approval" tone="warning" />
        <Stat icon={GraduationCap} label="Classes Covered" value={loading ? '…' : stats.classesCovered} note={`Across ${stats.boardsCovered} boards · ${stats.drafts} drafts`} tone="info" />
      </div>

      {/* Board-wise Coverage */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14 }}>
        {stats.byBoard.map((board) => (
          <Card key={board.key}>
            <CardBody style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Badge size="sm" variant={board.badge}>{board.label}</Badge>
                <span className="text-xs text-muted-foreground font-mono">{board.publishedCount} live</span>
              </div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#0f172a' }}>{board.count}</div>
              <p style={{ margin: 0, fontSize: 12, color: '#64748b', lineHeight: 1.4 }}>{board.desc}</p>
            </CardBody>
          </Card>
        ))}
      </div>

      {/* Pending Review Queue */}
      {stats.pendingReview.length > 0 && (
        <Card>
          <CardHeader>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <div>
                <h3 className="card__title">Pending Review Queue ({stats.pendingReview.length})</h3>
                <p className="card__description">Submitted by teachers &amp; awaiting Content Manager approval.</p>
              </div>
              <Link to="/admin/study-materials?status=pending_review" className="text-xs font-medium text-primary inline-flex items-center gap-1 hover:underline">
                Review all <ArrowRight size={13} />
              </Link>
            </div>
          </CardHeader>
          <CardBody className="space-y-2">
            {stats.pendingReview.slice(0, 5).map((item) => (
              <div key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 8 }}>
                <div>
                  <div className="text-sm font-medium text-foreground">{item.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {item.board} · {item.studentClass} · {item.subject} · Ch: {item.chapterTitle} · by {item.createdByName}
                  </div>
                </div>
                <Link to="/admin/study-materials?status=pending_review" className="button button--outline button--sm">
                  Review
                </Link>
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      {/* Class-wise Summary */}
      <Card>
        <CardHeader>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            <div>
              <h3 className="card__title">Class-wise Content Coverage</h3>
              <p className="card__description">Click any class to filter its board-wise study materials.</p>
            </div>
            <Link to="/admin/study-materials" className="text-xs font-medium text-primary inline-flex items-center gap-1 hover:underline">
              View all content <ArrowRight size={13} />
            </Link>
          </div>
        </CardHeader>
        <CardBody>
          {stats.byClass.length === 0 ? (
            <div className="text-xs text-muted-foreground">No study materials created yet. Open Study Materials to create the first item.</div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {stats.byClass.map(([cls, count]) => (
                <Link
                  key={cls}
                  to={`/admin/study-materials?class=${encodeURIComponent(cls)}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 14px',
                    borderRadius: 10,
                    border: '1px solid #e2e8f0',
                    background: '#f8fafc',
                    fontSize: 13,
                    color: '#0f172a',
                    textDecoration: 'none',
                  }}
                >
                  <Layers size={14} className="text-muted-foreground" />
                  <span className="font-medium">{cls}</span>
                  <Badge size="sm" variant="neutral">{count}</Badge>
                </Link>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  )
}
