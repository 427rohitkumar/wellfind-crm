import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, Pencil, Plus, Printer, RefreshCw, Search, Trash2 } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { deleteQuestionPaper, listQuestionPapers } from '@/services/questionPaperService'
import { printQuestionPaper } from './printQuestionPaper'

const CLASS_OPTIONS = [
  'UKG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
  'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'All Classes',
]

const CATEGORY_OPTIONS = [
  { value: 'psychology', label: 'Psychology Test' },
  { value: 'interest', label: 'Interest' },
  { value: 'creativity', label: 'Creativity' },
  { value: 'academic', label: 'Academic' },
]

const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F']

export default function QuestionPapers() {
  const navigate = useNavigate()
  const { data, loading, error, reload } = useLoad(() => listQuestionPapers(), [])
  const [q, setQ] = useState('')
  const [classFilter, setClassFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const [preview, setPreview] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [msg, setMsg] = useState({ error: '', success: '' })

  const docs = useMemo(() => {
    const list = data?.docs || []
    const term = q.trim().toLowerCase()
    return list.filter((d) => {
      if (classFilter !== 'all' && d.studentClass !== classFilter) return false
      if (statusFilter !== 'all' && d.status !== statusFilter) return false
      if (categoryFilter !== 'all' && !(d.sections || []).some((s) => s.category === categoryFilter)) return false
      if (term && !`${d.code} ${d.title} ${d.studentClass}`.toLowerCase().includes(term)) return false
      return true
    })
  }, [data, q, classFilter, categoryFilter, statusFilter])

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteQuestionPaper(deleteTarget.id)
      setMsg({ error: '', success: `Deleted ${deleteTarget.code}.` })
      setDeleteTarget(null)
      reload()
    } catch (err) {
      setDeleteTarget(null)
      setMsg({ error: err?.message || 'Failed to delete question paper.', success: '' })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Question Papers</h1>
          <p className="page__description">
            Manage class-wise &amp; code-wise question papers with Psychology, Interest, Creativity, and Academic sections.
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8 }}>
          <Button variant="outline" onClick={reload} disabled={loading}>
            <RefreshCw size={15} style={{ marginRight: 6 }} />
            Refresh
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/question-papers/create')}>
            <Plus size={15} style={{ marginRight: 6 }} />
            New Question Paper
          </Button>
        </div>
      </header>

      <Notice error={error || msg.error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />

      <Card>
        <div className="wf-sectionhead" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', width: '100%' }}>
            <div style={{ position: 'relative', flex: '1 1 240px' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
              <input
                type="search"
                className={inputCls}
                style={{ paddingLeft: 32, width: '100%' }}
                placeholder="Search by code, title, or class..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <select className={inputCls} style={{ width: 145 }} value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
              <option value="all">All Classes</option>
              {CLASS_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select className={inputCls} style={{ width: 165 }} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="all">All Categories</option>
              {CATEGORY_OPTIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
            <select className={inputCls} style={{ width: 135 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>

        <div className="wf-table-wrap">
          <table className="wf-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Title</th>
                <th>Class</th>
                <th>Categories</th>
                <th>Mode</th>
                <th>Status</th>
                <th className="num">Marks</th>
                <th className="num">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={8} className="wf-state">Loading…</td></tr>}
              {!loading && docs.length === 0 && (
                <tr><td colSpan={8} className="wf-state">No question papers found. Click &quot;New Question Paper&quot; to create one.</td></tr>
              )}
              {!loading && docs.map((doc) => (
                <tr key={doc.id}>
                  <td><code style={{ fontWeight: 700 }}>{doc.code}</code></td>
                  <td className="wf-cell-title">{doc.title}</td>
                  <td>{doc.studentClass}</td>
                  <td>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {(doc.sections || []).map((s, idx) => (
                        <Badge key={`${s.category}-${idx}`} size="xs" variant="neutral" style={{ textTransform: 'capitalize' }}>
                          {s.category} ({s.questions?.length || 0})
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td style={{ textTransform: 'capitalize' }}>{doc.mode === 'physical' ? 'Offline' : doc.mode === 'digital' ? 'Online' : 'Both'}</td>
                  <td>
                    <Badge size="sm" variant={doc.status === 'published' ? 'success' : doc.status === 'draft' ? 'warning' : 'neutral'}>
                      {doc.status}
                    </Badge>
                  </td>
                  <td className="num"><b>{doc.totalMarks}</b></td>
                  <td>
                    <div className="wf-actions" style={{ justifyContent: 'flex-end' }}>
                      <Button size="sm" variant="outline" onClick={() => setPreview(doc)}>
                        <Eye size={14} style={{ marginRight: 4 }} />Print View
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => navigate(`/admin/question-papers/${doc.id}/edit`)}>
                        <Pencil size={14} style={{ marginRight: 4 }} />Edit
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(doc)} aria-label={`Delete ${doc.code}`}>
                        <Trash2 size={14} style={{ color: '#dc2626' }} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {preview && (
        <Modal
          wide
          title={`${preview.code} — ${preview.title}`}
          description={`${preview.studentClass} · ${preview.durationMinutes} mins · ${preview.totalMarks} marks`}
          onClose={() => setPreview(null)}
        >
          <div style={{ maxHeight: 500, overflowY: 'auto', padding: 18, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10 }}>
            <div style={{ borderBottom: '2px solid #0f172a', paddingBottom: 12, marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#475569' }}>
                  Wellfind Academic · Assessment Paper
                </div>
                <h2 style={{ margin: '4px 0 2px', fontSize: 18 }}>{preview.title}</h2>
                <div style={{ fontSize: 12, color: '#475569' }}>
                  Code: <b>{preview.code}</b> · Class: <b>{preview.studentClass}</b>
                </div>
              </div>
              <div style={{ textAlign: 'right', fontSize: 12 }}>
                <div>Time: <b>{preview.durationMinutes} mins</b></div>
                <div>Max Marks: <b>{preview.totalMarks}</b></div>
              </div>
            </div>

            {preview.instructions && (
              <div
                style={{ fontSize: 12.5, background: '#f8fafc', padding: '8px 12px', borderRadius: 8, marginBottom: 14, border: '1px solid #e2e8f0' }}
                dangerouslySetInnerHTML={{ __html: preview.instructions }}
              />
            )}

            {(preview.sections || []).map((sec, idx) => (
              <div key={idx} style={{ marginBottom: 18 }}>
                <div style={{ fontWeight: 700, fontSize: 14, borderBottom: '1px solid #cbd5e1', paddingBottom: 4, marginBottom: 10, display: 'flex', justifyContent: 'space-between' }}>
                  <span>{sec.title}</span>
                  <span style={{ fontSize: 11.5, color: '#64748b', textTransform: 'capitalize' }}>{sec.category}</span>
                </div>
                <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13 }}>
                  {(sec.questions || []).map((qItem, qIdx) => {
                    const isSubj = qItem.questionType === 'subjective' || ['short_answer', 'long_answer', 'practical'].includes(qItem.subType || qItem.pattern)
                    return (
                      <li key={qIdx}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                          <div dangerouslySetInnerHTML={{ __html: qItem.prompt }} />
                          <span style={{ fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', color: '#475569' }}>
                            [{qItem.marks} marks]
                          </span>
                        </div>
                        {!isSubj && Array.isArray(qItem.options) && qItem.options.length > 0 ? (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 16px', marginTop: 6, fontSize: 12.5 }}>
                            {qItem.options.map((opt, oIdx) => (
                              <div key={oIdx}><b>({OPTION_LABELS[oIdx] || oIdx + 1})</b> {opt}</div>
                            ))}
                          </div>
                        ) : isSubj ? (
                          <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 16 }}>
                            {Array.from({ length: Number(qItem.answerLines || 4) }).map((_, lIdx) => (
                              <div key={lIdx} style={{ borderBottom: '1px dashed #cbd5e1', height: 14 }} />
                            ))}
                          </div>
                        ) : null}
                      </li>
                    )
                  })}
                </ol>
              </div>
            ))}
          </div>
          <div className="wf-formfoot" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            <Button type="button" variant="outline" onClick={() => printQuestionPaper(preview)}>
              <Printer size={14} style={{ marginRight: 6 }} />Print
            </Button>
            <Button type="button" variant="primary" onClick={() => setPreview(null)}>Close</Button>
          </div>
        </Modal>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Question Paper"
        message={deleteTarget ? `Delete ${deleteTarget.code} (${deleteTarget.title})?` : ''}
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
