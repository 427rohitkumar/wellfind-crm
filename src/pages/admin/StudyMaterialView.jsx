import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { CheckCircle2, ChevronLeft, Edit3, ExternalLink, EyeOff, Printer, Send, Trash2, XCircle } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { PageLoader } from '@/components/ui/Loaders'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { deleteStudyMaterial, getStudyMaterial, updateStudyMaterial } from '@/services/studyMaterialService'
import { ArticleBody, QuestionsView } from './ArticleParts'
import { printNote } from './noteHtml'
import { WEB_BASE } from './openWebPreview'
import { isOnWebsite, placeLine, statusOf } from './studyMaterialsData'

const SAVED = { published: 'Published.', pending_review: 'Sent for review.', draft: 'Draft saved.', rejected: 'Saved.' }

/** One note as a reader sees it, with the review and print actions. */
export default function StudyMaterialView({ teacher = false }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const base = teacher ? '/teacher/study-materials' : '/admin/study-materials'
  const { data, loading, error, reload } = useLoad(() => getStudyMaterial(id), [id])
  const [msg, setMsg] = useState({ error: '', success: SAVED[location.state?.saved] || '' })
  const [busy, setBusy] = useState(false)
  const [reason, setReason] = useState(null)
  const [removing, setRemoving] = useState(false)
  const doc = data?.doc

  const backTarget = teacher
    ? '/teacher/study-materials'
    : doc?.track === 'course'
      ? (doc.courseName
          ? `/admin/study-courses/manage?courseName=${encodeURIComponent(doc.courseName)}`
          : '/admin/study-courses')
      : '/admin/study-books'
  const backLabel = teacher
    ? 'Study Materials'
    : doc?.track === 'course'
      ? (doc.courseName || 'Course Material')
      : 'Books'

  if (loading) return <PageLoader label="Loading note…" />
  if (!doc) return <div className="page__section"><Notice error={error || 'Study material not found.'} /><Link to={teacher ? '/teacher/study-materials' : '/admin/study-courses'}>Back to Course Material</Link></div>

  const act = async (body, success) => {
    setBusy(true)
    setMsg({ error: '', success: '' })
    try {
      await updateStudyMaterial(doc.id, body)
      setMsg({ error: '', success })
      reload()
    } catch (e) {
      setMsg({ error: e.message || 'Could not save.', success: '' })
    } finally {
      setReason(null)
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      await deleteStudyMaterial(doc.id)
      navigate(backTarget, { replace: true })
    } catch (e) {
      setMsg({ error: e.message || 'Could not delete.', success: '' })
      setRemoving(false)
      setBusy(false)
    }
  }

  const status = statusOf(doc.status)

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <nav className="breadcrumb mb-2">
            <span className="breadcrumb__item"><Link to={backTarget} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><ChevronLeft size={14} /> {backLabel}</Link></span>
          </nav>
          <h1 className="page__title">{doc.title}</h1>
          <p className="page__description">{placeLine(doc)}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 8 }}>
            <Badge size="sm" variant={status.variant}>{status.label}</Badge>
            <Badge size="sm" variant="neutral">{doc.contentType}</Badge>
            {doc.access === 'private' && <Badge size="sm" variant="info">Private · Wellfind students</Badge>}
            {doc.readingMinutes && <span className="wf-muted">{doc.readingMinutes} min read</span>}
            <span className="wf-muted">by {doc.createdByName}{doc.reviewedByName ? ` · reviewed by ${doc.reviewedByName}` : ''}</span>
          </div>
        </div>
        <div className="page__action" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Button variant="outline" onClick={() => printNote(doc, placeLine(doc))}><Printer size={15} /> Print / PDF</Button>
          {isOnWebsite(doc) && <Button as="a" variant="outline" href={`${WEB_BASE}${doc.webPath || `/study-material/read/${doc.slug}`}`} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Website page</Button>}
          {doc.canEdit && <Button variant="outline" onClick={() => navigate(`${base}/${doc.id}/edit`)}><Edit3 size={15} /> Edit</Button>}
          {teacher && doc.canEdit && doc.status === 'draft' && <Button disabled={busy} onClick={() => act({ action: 'submit' }, 'Sent for review.')}><Send size={15} /> Submit for review</Button>}
          {doc.canApprove && <Button disabled={busy} onClick={() => act({ action: 'approve' }, 'Published.')}><CheckCircle2 size={15} /> {doc.status === 'pending_review' ? 'Approve & publish' : 'Publish'}</Button>}
          {doc.canReject && <Button variant="outline" disabled={busy} onClick={() => setReason('')}><XCircle size={15} /> Send back</Button>}
          {doc.canUnpublish && <Button variant="outline" disabled={busy} onClick={() => act({ action: 'draft' }, 'Taken off the website and moved to drafts.')}><EyeOff size={15} /> Unpublish</Button>}
          {doc.canDelete && <Button variant="danger" disabled={busy} aria-label="Delete note" onClick={() => setRemoving(true)}><Trash2 size={15} /></Button>}
        </div>
      </header>

      <Notice error={msg.error || error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />
      {doc.status === 'rejected' && doc.rejectionReason && <Notice error={`Sent back: ${doc.rejectionReason}`} />}

      <Card>
        <div style={{ padding: '22px 24px', maxWidth: 860 }}>
          {doc.summary && <p className="wf-muted" style={{ marginTop: 0 }}>{doc.summary}</p>}
          <ArticleBody doc={doc} />
          {(doc.videos || []).map((v, i) => (
            <figure key={`${v.videoId}-${i}`} style={{ margin: '18px 0 0' }}>
              <iframe className="wf-note-video" src={`https://www.youtube-nocookie.com/embed/${v.videoId}`} title={v.title || `Video ${i + 1}`} allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen />
              {v.title && <figcaption className="wf-muted">{v.title}</figcaption>}
            </figure>
          ))}
          <QuestionsView questions={doc.questions} />
          {doc.attachmentUrl && <p style={{ marginBottom: 0 }}><a href={doc.attachmentUrl} target="_blank" rel="noreferrer">Old attached link</a> <span className="wf-muted">(not shown on the website)</span></p>}
        </div>
      </Card>

      {reason !== null && (
        <Modal title="Send back to the writer" description="Say what has to change." onClose={() => setReason(null)}>
          <FormRow label="Reason *">
            <textarea className={inputCls} style={{ height: 100 }} maxLength={1000} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} />
          </FormRow>
          <div className="wf-formfoot">
            <Button variant="outline" onClick={() => setReason(null)}>Cancel</Button>
            <Button variant="danger" loading={busy} disabled={!reason.trim()} onClick={() => act({ action: 'reject', rejectionReason: reason.trim() }, 'Sent back to the writer.')}>Send back</Button>
          </div>
        </Modal>
      )}

      <ConfirmModal open={removing} title="Delete note" message={`Delete “${doc.title}”? This cannot be undone.`} confirmLabel="Delete" loading={busy} onConfirm={remove} onClose={() => setRemoving(false)} />
    </div>
  )
}
