import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, CheckCircle2, Clock, EyeOff, FileText, GraduationCap, Newspaper, Plus } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { Notice } from '@/pages/admin/adminUi'
import { useLoad } from '@/pages/admin/useLoad'
import { Stat } from '@/pages/payouts/payoutShared'
import { getStudySummary } from '@/services/studyMaterialService'
import { placeLine } from './studyMaterialsData'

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

export default function ContentManagerDashboard() {
  const navigate = useNavigate()
  const { data, loading, error } = useLoad(() => getStudySummary(), [])
  const value = (n) => (loading ? '…' : (n ?? 0))

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Academic Content Studio</h1>
          <p className="page__description">Write, review and publish study material for school classes and online courses.</p>
        </div>
        <div className="page__action" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Button variant="outline" onClick={() => navigate('/admin/blogs')}><Newspaper size={15} /> Public Blog</Button>
          <Button variant="outline" onClick={() => navigate('/admin/study-books')}><BookOpen size={15} /> Books</Button>
          <Button onClick={() => navigate(`${LIST}/new`)}><Plus size={15} /> New note</Button>
        </div>
      </header>

      <Notice error={error} />
      {data?.allocatedClasses?.length > 0 && <p className="wf-muted">You manage school material of {data.allocatedClasses.join(', ')}, and online courses.</p>}

      <div className="wf-stat-grid" style={{ marginBottom: 16 }}>
        <Stat icon={FileText} label="All notes" value={value(data?.total)} note={`${value(data?.school)} school · ${value(data?.courses)} course`} tone="info" />
        <Stat icon={CheckCircle2} label="Published" value={value(data?.published)} note="Live on the website (Class 1–10 and courses)" tone="success" />
        <Stat icon={Clock} label="Pending review" value={value(data?.pendingCount)} note="Sent by teachers" tone="warning" />
        <Stat icon={EyeOff} label="Private" value={value(data?.privateCount)} note="Premium, not on the website" tone="info" />
        <Stat icon={GraduationCap} label="Drafts" value={value(data?.drafts)} note="Not yet sent or published" tone="info" />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {data?.pending?.length > 0 && (
          <Card>
            <div className="wf-cardhead">
              <h3>Waiting for review ({data.pendingCount})</h3>
              <Link to="/admin/study-books">See books</Link>
            </div>
            <div style={{ padding: '4px 18px 12px' }}>
              {data.pending.map((d) => (
                <div key={d.id} style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid #f1f5f9' }}>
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
        <Coverage title="School notes by class (published / all)" rows={data?.byClass} to={() => '/admin/study-books'} empty="No school note yet." />
        <Coverage title="School notes by board" rows={data?.byBoard} to={() => '/admin/study-books'} empty="No school note yet." />
        <Coverage title="Online courses" rows={data?.byCourse} to={() => '/admin/study-courses'} empty="No course lesson yet." />
      </div>
    </div>
  )
}
