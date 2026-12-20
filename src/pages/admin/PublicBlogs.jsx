import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckCircle2, Clock, ExternalLink, FileText, Newspaper, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { PageLoader } from '@/components/ui/Loaders'
import { Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { deleteStudyMaterial, listStudyMaterials, updateStudyMaterial } from '@/services/studyMaterialService'
import { WEB_BASE } from './openWebPreview'
import { statusOf } from './studyMaterialsData'

export const BLOG_COURSE_NAME = 'Public Blog'

const slugOf = (doc) =>
  (doc.urlSlug || doc.title || 'post')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'post'

export default function PublicBlogs() {
  const navigate = useNavigate()
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [pendingDelete, setPendingDelete] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [msg, setMsg] = useState({ error: '', success: '' })

  const { data, loading, error, reload } = useLoad(
    () => listStudyMaterials({ track: 'course', courseName: BLOG_COURSE_NAME, limit: 100 }),
    [],
  )

  const docs = data?.docs || []
  const q = query.trim().toLowerCase()
  const filtered = docs.filter((d) => {
    const statusOk = filter === 'all' ? true : filter === 'published' ? d.status === 'published' : d.status !== 'published'
    const textOk = !q || `${d.title} ${d.courseCategory} ${d.summary}`.toLowerCase().includes(q)
    return statusOk && textOk
  })

  const publishNow = async (doc) => {
    setBusyId(doc.id)
    setMsg({ error: '', success: '' })
    try {
      await updateStudyMaterial(doc.id, { action: 'publish' })
      setMsg({ error: '', success: `“${doc.title}” is now live on /blog.` })
      reload()
    } catch (e) {
      setMsg({ error: e.message || 'Could not publish blog.', success: '' })
    } finally {
      setBusyId(null)
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setBusyId(pendingDelete.id)
    try {
      await deleteStudyMaterial(pendingDelete.id)
      setPendingDelete(null)
      setMsg({ error: '', success: 'Blog post deleted.' })
      reload()
    } catch (e) {
      setMsg({ error: e.message || 'Could not delete blog.', success: '' })
    } finally {
      setBusyId(null)
    }
  }

  if (loading) return <PageLoader label="Loading blogs…" />

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Newspaper size={24} /> Public Blog
          </h1>
          <p className="page__description">Create, edit and publish articles that appear live on the public /blog page.</p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <a href={`${WEB_BASE}/blogs`} target="_blank" rel="noreferrer" className="button button--outline">
            <ExternalLink size={15} /> View /blogs
          </a>
          <Button onClick={() => navigate('/admin/blogs/new')}>
            <Plus size={15} /> New Blog Post
          </Button>
        </div>
      </header>

      <Notice error={error || msg.error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          {[
            { key: 'all', label: `All (${docs.length})` },
            { key: 'published', label: `Published (${docs.filter((d) => d.status === 'published').length})` },
            { key: 'draft', label: `Drafts (${docs.filter((d) => d.status !== 'published').length})` },
          ].map((tab) => (
            <Button
              key={tab.key}
              size="sm"
              variant={filter === tab.key ? 'primary' : 'outline'}
              onClick={() => setFilter(tab.key)}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: 240 }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: '#64748b' }} />
          <input
            className={inputCls}
            style={{ paddingLeft: 32 }}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search blog posts…"
          />
        </div>
      </div>

      <Card>
        {!filtered.length ? (
          <div style={{ padding: 28, textAlign: 'center' }}>
            <FileText size={28} style={{ color: '#94a3b8', margin: '0 auto 8px' }} />
            <p className="wf-muted" style={{ marginBottom: 12 }}>No blog posts found yet.</p>
            <Button onClick={() => navigate('/admin/blogs/new')}>
              <Plus size={15} /> Write First Blog Post
            </Button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {filtered.map((doc) => {
              const st = statusOf(doc.status)
              const liveUrl = `${WEB_BASE}/blogs/${slugOf(doc)}-${doc.id}`
              return (
                <div
                  key={doc.id}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 12,
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '14px 18px',
                    borderBottom: '1px solid #f1f5f9',
                  }}
                >
                  <div style={{ flex: '1 1 300px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <Link to={`/admin/blogs/${doc.id}`} className="wf-cell-title" style={{ textDecoration: 'none' }}>
                        {doc.title}
                      </Link>
                      <Badge size="sm" variant={doc.status === 'published' ? 'success' : 'neutral'}>
                        {doc.status === 'published' ? <CheckCircle2 size={11} /> : <Clock size={11} />} {st.label}
                      </Badge>
                      {doc.courseCategory && <Badge size="sm" variant="info">{doc.courseCategory}</Badge>}
                    </div>
                    {doc.summary && (
                      <p className="wf-cell-sub" style={{ marginTop: 4 }}>{doc.summary}</p>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {doc.status !== 'published' && (
                      <Button size="sm" loading={busyId === doc.id} onClick={() => publishNow(doc)}>
                        Publish
                      </Button>
                    )}
                    {doc.status === 'published' && (
                      <a href={liveUrl} target="_blank" rel="noreferrer" className="button button--outline button--sm">
                        <ExternalLink size={13} /> Live
                      </a>
                    )}
                    <Button size="sm" variant="outline" onClick={() => navigate(`/admin/blogs/${doc.id}`)}>
                      <Pencil size={13} /> Edit
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setPendingDelete(doc)}>
                      <Trash2 size={13} />
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Delete blog post?"
        description={pendingDelete ? `Are you sure you want to delete “${pendingDelete.title}”?` : ''}
        confirmLabel="Delete"
        danger
        loading={busyId === pendingDelete?.id}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
