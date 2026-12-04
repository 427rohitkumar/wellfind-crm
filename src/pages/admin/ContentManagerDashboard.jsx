import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, CheckCircle2, FileText, GraduationCap, Layers, ArrowRight } from 'lucide-react'
import { Badge, Button, Card, CardBody, CardHeader } from '@/components/ui'
import { Stat } from '@/pages/payouts/payoutShared'
import { BOARD_OPTIONS, INITIAL_STUDY_MATERIALS } from './studyMaterialsData'

export default function ContentManagerDashboard() {
  const navigate = useNavigate()
  const materials = INITIAL_STUDY_MATERIALS

  const stats = useMemo(() => {
    const published = materials.filter((m) => m.status === 'published').length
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
      drafts,
      boardsCovered,
      classesCovered,
      byBoard,
      byClass: Object.entries(classMap),
    }
  }, [materials])

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Academic Content Studio</h1>
          <p className="page__description">
            Content Manager (Academic Content Manager) workspace — organize class-wise and board-wise study materials, notes, and worksheets.
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8 }}>
          <Button variant="primary" onClick={() => navigate('/admin/study-materials')}>
            <BookOpen size={15} style={{ marginRight: 6 }} />
            Open Study Materials
          </Button>
        </div>
      </header>

      <div className="wf-stat-grid">
        <Stat icon={FileText} label="Total Study Materials" value={stats.total} note="Notes, worksheets & guides" tone="info" />
        <Stat icon={CheckCircle2} label="Published Materials" value={stats.published} note="Ready for students & teachers" tone="success" />
        <Stat icon={Layers} label="Draft Materials" value={stats.drafts} note="In editorial review" tone="warning" />
        <Stat icon={GraduationCap} label="Classes Covered" value={stats.classesCovered} note={`Across ${stats.boardsCovered} boards`} tone="info" />
      </div>

      {/* Board-wise Coverage */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14, marginBottom: 18 }}>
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

      {/* Class-wise Summary */}
      <Card>
        <CardHeader>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            <div>
              <h3 className="card__title">Class-wise Content Coverage</h3>
              <p className="card__description">Quick overview of study materials by class. Open Study Materials to filter by board &amp; class.</p>
            </div>
            <Link to="/admin/study-materials" className="text-xs font-medium text-primary inline-flex items-center gap-1 hover:underline">
              View all content <ArrowRight size={13} />
            </Link>
          </div>
        </CardHeader>
        <CardBody>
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
                <span className="font-medium">{cls}</span>
                <Badge size="sm" variant="neutral">{count}</Badge>
              </Link>
            ))}
          </div>
        </CardBody>
      </Card>
    </div>
  )
}
