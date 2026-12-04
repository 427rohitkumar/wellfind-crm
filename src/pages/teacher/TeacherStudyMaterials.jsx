import { useMemo, useState } from 'react'
import { BookOpen, Edit3, ExternalLink, Plus, RefreshCw, Search, Send, Trash2 } from 'lucide-react'
import { Badge, Button, Card, CardBody, CardHeader, InputGroup, InputGroupText } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { useLoad } from '@/pages/admin/useLoad'
import {
  createStudyMaterial,
  deleteStudyMaterial,
  listStudyMaterials,
  updateStudyMaterial,
} from '@/services/studyMaterialService'
import { BOARD_OPTIONS, CLASS_OPTIONS } from '@/pages/admin/studyMaterialsData'
import { StudyMaterialFormModal } from '@/pages/admin/StudyMaterialFormModal'

const STATUS_BADGE = {
  published: { label: 'Published', variant: 'success' },
  pending_review: { label: 'Pending Review', variant: 'warning' },
  draft: { label: 'Draft', variant: 'neutral' },
  rejected: { label: 'Rejected', variant: 'danger' },
}

export default function TeacherStudyMaterials() {
  const { data, loading, error, reload } = useLoad(() => listStudyMaterials({ limit: 200 }), [])
  const materials = useMemo(() => data?.docs || [], [data])

  const [activeTab, setActiveTab] = useState('library') // 'library' | 'mine'
  const [searchQuery, setSearchQuery] = useState('')
  const [boardFilter, setBoardFilter] = useState('')
  const [classFilter, setClassFilter] = useState('')
  const [modalState, setModalState] = useState({ open: false, item: null })
  const [toast, setToast] = useState(null)

  const notify = (message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 4000)
  }

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return materials.filter((item) => {
      if (activeTab === 'library' && item.status !== 'published') return false
      if (activeTab === 'mine' && !item.canEdit && item.status === 'published') return false
      if (boardFilter && item.board !== boardFilter) return false
      if (classFilter && item.studentClass !== classFilter) return false
      if (q) {
        const hay = `${item.title} ${item.subject} ${item.chapterTitle} ${item.board} ${item.studentClass}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [materials, activeTab, searchQuery, boardFilter, classFilter])

  const handleSave = async (payload) => {
    if (modalState.item) {
      await updateStudyMaterial(modalState.item.id, payload)
      notify('Contribution updated.')
    } else {
      await createStudyMaterial(payload)
      notify(payload.status === 'pending_review' ? 'Submitted for Content Manager approval.' : 'Saved as draft.')
    }
    reload()
  }

  const handleSubmitDraft = async (item) => {
    try {
      await updateStudyMaterial(item.id, { action: 'submit' })
      notify('Submitted for Content Manager review.')
      reload()
    } catch (err) {
      notify(err?.message || 'Failed to submit.', 'error')
    }
  }

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete draft "${item.title}"?`)) return
    try {
      await deleteStudyMaterial(item.id)
      notify('Draft deleted.')
      reload()
    } catch (err) {
      notify(err?.message || 'Failed to delete.', 'error')
    }
  }

  return (
    <div className="page__section space-y-6">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Study Materials</h1>
          <p className="page__description">
            Browse published Master Study Materials by board &amp; class, or contribute new chapter notes for Content Manager approval.
          </p>
        </div>
        <div className="page__action flex items-center gap-2">
          <Button variant="outline" onClick={reload} disabled={loading}>
            <RefreshCw className="w-4 h-4 mr-1.5" />
            Refresh
          </Button>
          <Button variant="primary" onClick={() => setModalState({ open: true, item: null })}>
            <Plus className="w-4 h-4 mr-1.5" />
            Contribute Content
          </Button>
        </div>
      </header>

      {toast && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            background: toast.type === 'error' ? '#fef2f2' : '#f0fdf4',
            border: `1px solid ${toast.type === 'error' ? '#fecaca' : '#bbf7d0'}`,
            color: toast.type === 'error' ? '#991b1b' : '#166534',
            fontSize: 13,
          }}
        >
          {toast.message}
        </div>
      )}

      <div className="toggle-group" role="tablist">
        <button
          type="button"
          role="tab"
          className="toggle"
          data-state={activeTab === 'library' ? 'active' : undefined}
          onClick={() => setActiveTab('library')}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>Master Library (Published)</span>
        </button>
        <button
          type="button"
          role="tab"
          className="toggle"
          data-state={activeTab === 'mine' ? 'active' : undefined}
          onClick={() => setActiveTab('mine')}
        >
          <span>My Contributions</span>
        </button>
      </div>

      <Card variant="bordered">
        <CardBody className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <InputGroup variant="search" className="w-full sm:w-64 lg:w-72">
              <InputGroupText aria-hidden="true">
                <Search className="w-4 h-4 text-muted-foreground" />
              </InputGroupText>
              <input
                type="search"
                placeholder="Search subject, chapter, title…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input"
              />
            </InputGroup>

            <select value={boardFilter} onChange={(e) => setBoardFilter(e.target.value)} className="select text-xs" style={{ width: 'auto' }}>
              <option value="">All Boards</option>
              {BOARD_OPTIONS.map((b) => (
                <option key={b.key} value={b.key}>{b.label}</option>
              ))}
            </select>

            <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="select text-xs" style={{ width: 'auto' }}>
              <option value="">All Classes</option>
              {CLASS_OPTIONS.map((cls) => (
                <option key={cls} value={cls}>{cls}</option>
              ))}
            </select>
          </div>
        </CardBody>
      </Card>

      {loading && materials.length === 0 ? (
        <PageLoader label="Loading study materials…" />
      ) : error ? (
        <Card><CardBody className="p-8 text-center text-sm text-danger">{error}</CardBody></Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardBody className="p-10 text-center text-sm text-muted-foreground">
            {activeTab === 'library'
              ? 'No published master study materials match these filters yet.'
              : 'No draft or submitted contributions yet. Click "Contribute Content" to submit one.'}
          </CardBody>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const st = STATUS_BADGE[item.status] || { label: item.status, variant: 'neutral' }
            return (
              <Card key={item.id}>
                <CardHeader variant="flex">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <Badge size="sm" variant="info">{item.board}</Badge>
                      <Badge size="sm" variant="neutral">{item.studentClass}</Badge>
                      <Badge size="sm" variant={st.variant}>{st.label}</Badge>
                    </div>
                    <h3 className="card__title">{item.title}</h3>
                    <p className="card__description">
                      {item.subject} · {item.chapterNumber ? `Ch ${item.chapterNumber}: ` : ''}{item.chapterTitle} · {item.contentType}
                    </p>
                  </div>
                </CardHeader>
                <CardBody className="space-y-3">
                  {item.summary && <p className="text-xs text-muted-foreground">{item.summary}</p>}
                  {item.body && (
                    <div className="text-xs text-foreground whitespace-pre-wrap p-3 rounded-lg bg-slate-50 border border-slate-200 max-h-40 overflow-y-auto">
                      {item.body}
                    </div>
                  )}
                  {item.status === 'rejected' && item.rejectionReason && (
                    <div className="text-xs text-red-700 bg-red-50 border border-red-200 p-2 rounded">
                      <strong>Rejected:</strong> {item.rejectionReason}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {item.attachmentUrl ? (
                      <a
                        href={item.attachmentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-medium text-primary inline-flex items-center gap-1 hover:underline"
                      >
                        Open Attachment <ExternalLink size={12} />
                      </a>
                    ) : <span />}
                    <div className="flex items-center gap-1.5">
                      {item.canEdit && item.status === 'draft' && (
                        <Button size="sm" variant="primary" onClick={() => handleSubmitDraft(item)}>
                          <Send className="w-3.5 h-3.5 mr-1" />
                          Submit
                        </Button>
                      )}
                      {item.canEdit && (
                        <Button size="sm" variant="outline" onClick={() => setModalState({ open: true, item })}>
                          <Edit3 className="w-3.5 h-3.5 mr-1" />
                          Edit
                        </Button>
                      )}
                      {item.canDelete && (
                        <Button size="sm" variant="danger" onClick={() => handleDelete(item)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardBody>
              </Card>
            )
          })}
        </div>
      )}

      {modalState.open && (
        <StudyMaterialFormModal
          key={modalState.item?.id || 'new'}
          isOpen={modalState.open}
          onClose={() => setModalState({ open: false, item: null })}
          initialItem={modalState.item}
          existingMaterials={materials}
          isTeacher
          onSave={handleSave}
        />
      )}
    </div>
  )
}
