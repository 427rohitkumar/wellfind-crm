import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  BookOpen,
  CheckCircle2,
  Edit3,
  Layers,
  ListFilter,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  X,
  XCircle,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  InputGroup,
  InputGroupText,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { useLoad } from '@/pages/admin/useLoad'
import {
  createStudyMaterial,
  deleteStudyMaterial,
  listStudyMaterials,
  updateStudyMaterial,
} from '@/services/studyMaterialService'
import { BOARD_OPTIONS, CLASS_OPTIONS, CONTENT_TYPES } from './studyMaterialsData'
import { StudyMaterialFormModal } from './StudyMaterialFormModal'

const BOARD_BADGE_MAP = Object.fromEntries(BOARD_OPTIONS.map((b) => [b.key, b.badge]))
const STATUS_BADGE = {
  published: { label: 'Published', variant: 'success' },
  pending_review: { label: 'Pending Review', variant: 'warning' },
  draft: { label: 'Draft', variant: 'neutral' },
  rejected: { label: 'Rejected', variant: 'danger' },
}

export default function StudyMaterials() {
  const [searchParams] = useSearchParams()
  const { data, loading, error, reload } = useLoad(() => listStudyMaterials({ limit: 200 }), [])
  const materials = useMemo(() => data?.docs || [], [data])
  const allocatedClasses = data?.allocatedClasses || null

  const [statusTab, setStatusTab] = useState(() => searchParams.get('status') || 'all')
  const [searchQuery, setSearchQuery] = useState('')
  const [boardFilter, setBoardFilter] = useState('')
  const [classFilter, setClassFilter] = useState(() => searchParams.get('class') || '')
  const [typeFilter, setTypeFilter] = useState('')
  const [viewMode, setViewMode] = useState('grouped') // 'grouped' | 'table'
  const [modalState, setModalState] = useState({ open: false, item: null })
  const [actionBusyId, setActionBusyId] = useState(null)
  const [toast, setToast] = useState(null)

  const notify = (message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 4000)
  }

  const statusCounts = useMemo(() => {
    const counts = { all: materials.length, pending_review: 0, published: 0, draft: 0, rejected: 0 }
    for (const m of materials) {
      if (counts[m.status] !== undefined) counts[m.status] += 1
    }
    return counts
  }, [materials])

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return materials.filter((item) => {
      if (statusTab !== 'all' && item.status !== statusTab) return false
      if (boardFilter && item.board !== boardFilter) return false
      if (classFilter && item.studentClass !== classFilter) return false
      if (typeFilter && item.contentType !== typeFilter) return false
      if (q) {
        const hay = `${item.title} ${item.subject} ${item.chapterTitle} ${item.board} ${item.studentClass} ${item.contentType} ${item.createdByName}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [materials, statusTab, searchQuery, boardFilter, classFilter, typeFilter])

  const groupedByBoardAndClass = useMemo(() => {
    const groups = {}
    for (const item of filtered) {
      if (!groups[item.board]) groups[item.board] = {}
      if (!groups[item.board][item.studentClass]) groups[item.board][item.studentClass] = []
      groups[item.board][item.studentClass].push(item)
    }
    return groups
  }, [filtered])

  const hasFilters = Boolean(searchQuery || boardFilter || classFilter || typeFilter || statusTab !== 'all')

  const clearFilters = () => {
    setSearchQuery('')
    setBoardFilter('')
    setClassFilter('')
    setTypeFilter('')
    setStatusTab('all')
  }

  const handleSave = async (payload) => {
    if (modalState.item) {
      await updateStudyMaterial(modalState.item.id, payload)
      notify('Study material updated.')
    } else {
      await createStudyMaterial(payload)
      notify(payload.status === 'published' ? 'Master study material published.' : 'Study material saved.')
    }
    reload()
  }

  const handleAction = async (item, action) => {
    let extra = {}
    if (action === 'reject') {
      const reason = window.prompt('Reason for rejecting this study material:')
      if (!reason || !reason.trim()) return
      extra = { rejectionReason: reason.trim() }
    } else if (action === 'delete') {
      if (!window.confirm(`Delete "${item.title}"?`)) return
    }
    setActionBusyId(item.id)
    try {
      if (action === 'delete') {
        await deleteStudyMaterial(item.id)
        notify('Study material deleted.')
      } else {
        await updateStudyMaterial(item.id, { action, ...extra })
        notify(
          action === 'approve'
            ? 'Approved and published to Master Library.'
            : action === 'reject'
              ? 'Study material rejected.'
              : 'Submitted for review.',
        )
      }
      reload()
    } catch (err) {
      notify(err?.message || 'Action failed.', 'error')
    } finally {
      setActionBusyId(null)
    }
  }

  const renderActions = (item) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {item.canApprove && (
        <Button
          size="sm"
          variant="primary"
          disabled={actionBusyId === item.id}
          onClick={() => handleAction(item, 'approve')}
          title="Approve & Publish to Master Library"
        >
          <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
          Approve &amp; Publish
        </Button>
      )}
      {item.canApprove && item.status === 'pending_review' && (
        <Button
          size="sm"
          variant="outline"
          disabled={actionBusyId === item.id}
          onClick={() => handleAction(item, 'reject')}
          title="Reject with reason"
        >
          <XCircle className="w-3.5 h-3.5 mr-1" />
          Reject
        </Button>
      )}
      {item.canEdit && item.status === 'draft' && !item.canApprove && (
        <Button
          size="sm"
          variant="outline"
          disabled={actionBusyId === item.id}
          onClick={() => handleAction(item, 'submit')}
        >
          <Send className="w-3.5 h-3.5 mr-1" />
          Submit
        </Button>
      )}
      {item.canEdit && (
        <Button
          size="sm"
          variant="outline"
          disabled={actionBusyId === item.id}
          onClick={() => setModalState({ open: true, item })}
        >
          <Edit3 className="w-3.5 h-3.5 mr-1" />
          Edit
        </Button>
      )}
      {item.canDelete && (
        <Button
          size="sm"
          variant="danger"
          disabled={actionBusyId === item.id}
          onClick={() => handleAction(item, 'delete')}
          title="Delete"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      )}
    </div>
  )

  return (
    <div className="page__section space-y-6">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Study Materials</h1>
          <p className="page__description">
            Master class-wise &amp; board-wise content library — prevent duplicates, review teacher submissions, and publish notes.
          </p>
        </div>
        <div className="page__action flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={reload} disabled={loading}>
            <RefreshCw className="w-4 h-4 mr-1.5" />
            Refresh
          </Button>
          <div className="toggle-group" role="group" aria-label="View mode">
            <button
              type="button"
              className="toggle"
              data-state={viewMode === 'grouped' ? 'active' : undefined}
              onClick={() => setViewMode('grouped')}
            >
              <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Board &amp; Class View</span>
            </button>
            <button
              type="button"
              className="toggle"
              data-state={viewMode === 'table' ? 'active' : undefined}
              onClick={() => setViewMode('table')}
            >
              <ListFilter className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>List View</span>
            </button>
          </div>
          <Button variant="primary" onClick={() => setModalState({ open: true, item: null })}>
            <Plus className="w-4 h-4 mr-1.5" />
            Add Content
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

      {allocatedClasses && allocatedClasses.length > 0 && (
        <div style={{ padding: '10px 14px', borderRadius: 10, background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af', fontSize: 13 }}>
          <strong>Allocated Classes:</strong> {allocatedClasses.join(', ')} (Create/edit/approve restricted to these classes; published content from all classes is visible.)
        </div>
      )}

      {/* Status Tabs */}
      <div className="flex items-center overflow-x-auto">
        <div className="toggle-group" role="tablist" aria-label="Material Status">
          {[
            { key: 'all', label: 'All' },
            { key: 'pending_review', label: 'Pending Review' },
            { key: 'published', label: 'Published' },
            { key: 'draft', label: 'Drafts' },
            { key: 'rejected', label: 'Rejected' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              className="toggle"
              aria-selected={statusTab === tab.key}
              data-state={statusTab === tab.key ? 'active' : undefined}
              onClick={() => setStatusTab(tab.key)}
            >
              <span>{tab.label}</span>
              <span className={`badge ms-2 ${statusTab === tab.key ? 'badge--primary' : 'badge--soft'}`}>
                {statusCounts[tab.key]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Filters Toolbar */}
      <Card variant="bordered">
        <CardBody className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <InputGroup variant="search" className="w-full sm:w-64 lg:w-72">
              <InputGroupText aria-hidden="true">
                <Search className="w-4 h-4 text-muted-foreground" />
              </InputGroupText>
              <input
                type="search"
                placeholder="Search title, subject, chapter…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input"
                aria-label="Search study materials"
              />
            </InputGroup>

            <select
              value={boardFilter}
              onChange={(e) => setBoardFilter(e.target.value)}
              className="select text-xs"
              style={{ width: 'auto', minWidth: '150px' }}
              aria-label="Filter by board"
            >
              <option value="">All Boards</option>
              {BOARD_OPTIONS.map((b) => (
                <option key={b.key} value={b.key}>{b.label}</option>
              ))}
            </select>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="select text-xs"
              style={{ width: 'auto', minWidth: '140px' }}
              aria-label="Filter by class"
            >
              <option value="">All Classes</option>
              {CLASS_OPTIONS.map((cls) => (
                <option key={cls} value={cls}>{cls}</option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="select text-xs"
              style={{ width: 'auto', minWidth: '150px' }}
              aria-label="Filter by content type"
            >
              <option value="">All Content Types</option>
              {CONTENT_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>

            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs text-muted-foreground">
                <X className="w-3.5 h-3.5 mr-1" />
                Clear
              </Button>
            )}
          </div>
        </CardBody>
      </Card>

      {loading && materials.length === 0 ? (
        <PageLoader label="Loading study materials…" />
      ) : error ? (
        <Card>
          <CardBody className="p-8 text-center text-sm text-danger">{error}</CardBody>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardBody className="p-10 text-center text-sm text-muted-foreground">
            No study materials found for the selected filters. Click <strong>Add Content</strong> to create one.
          </CardBody>
        </Card>
      ) : viewMode === 'grouped' ? (
        <div className="space-y-4">
          {Object.entries(groupedByBoardAndClass).map(([boardName, classesObj]) => (
            <Card key={boardName}>
              <CardHeader variant="flex">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 text-primary" />
                  <h3 className="card__title">{boardName}</h3>
                  <Badge size="sm" variant={BOARD_BADGE_MAP[boardName] || 'neutral'}>
                    {Object.values(classesObj).reduce((sum, list) => sum + list.length, 0)} items
                  </Badge>
                </div>
              </CardHeader>
              <CardBody className="space-y-4">
                {Object.entries(classesObj).map(([clsName, items]) => (
                  <div key={clsName} style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: '12px 14px', background: '#f8fafc' }}>
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-semibold uppercase tracking-wider text-foreground">
                        {clsName}
                      </span>
                      <span className="text-xs text-muted-foreground">{items.length} {items.length === 1 ? 'material' : 'materials'}</span>
                    </div>
                    <div className="space-y-2">
                      {items.map((item) => {
                        const st = STATUS_BADGE[item.status] || { label: item.status, variant: 'neutral' }
                        return (
                          <div
                            key={item.id}
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 10,
                              padding: '10px 12px',
                              borderRadius: 8,
                              background: '#ffffff',
                              border: '1px solid #e2e8f0',
                            }}
                          >
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-medium text-foreground">{item.title}</span>
                                <Badge size="sm" variant="neutral">{item.contentType}</Badge>
                                <Badge size="sm" variant={st.variant}>{st.label}</Badge>
                              </div>
                              <div className="text-xs text-muted-foreground mt-0.5">
                                {item.subject} · {item.chapterNumber ? `Ch ${item.chapterNumber}: ` : ''}{item.chapterTitle} · by {item.createdByName}
                              </div>
                              {item.status === 'rejected' && item.rejectionReason && (
                                <div className="text-xs text-red-600 mt-1">Rejected: {item.rejectionReason}</div>
                              )}
                            </div>
                            {renderActions(item)}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </CardBody>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardHeader variant="flex">
            <div>
              <h3 className="card__title">All Study Materials</h3>
              <p className="card__description">{filtered.length} {filtered.length === 1 ? 'item' : 'items'} found</p>
            </div>
          </CardHeader>
          <CardBody style={{ padding: 0 }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Title &amp; Chapter</TableHeaderCell>
                  <TableHeaderCell>Board</TableHeaderCell>
                  <TableHeaderCell>Class</TableHeaderCell>
                  <TableHeaderCell>Subject</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell align="end">Actions</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.map((item) => {
                  const st = STATUS_BADGE[item.status] || { label: item.status, variant: 'neutral' }
                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="font-medium text-sm text-foreground">{item.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {item.chapterNumber ? `Ch ${item.chapterNumber}: ` : ''}{item.chapterTitle} · {item.contentType} · {item.createdByName}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge size="sm" variant={BOARD_BADGE_MAP[item.board] || 'neutral'}>{item.board}</Badge>
                      </TableCell>
                      <TableCell className="text-xs font-medium">{item.studentClass}</TableCell>
                      <TableCell className="text-xs">{item.subject}</TableCell>
                      <TableCell>
                        <Badge size="sm" variant={st.variant}>{st.label}</Badge>
                      </TableCell>
                      <TableCell align="end">{renderActions(item)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardBody>
        </Card>
      )}

      {modalState.open && (
        <StudyMaterialFormModal
          key={modalState.item?.id || 'new'}
          isOpen={modalState.open}
          onClose={() => setModalState({ open: false, item: null })}
          initialItem={modalState.item}
          existingMaterials={materials}
          allocatedClasses={allocatedClasses}
          onSave={handleSave}
        />
      )}
    </div>
  )
}
