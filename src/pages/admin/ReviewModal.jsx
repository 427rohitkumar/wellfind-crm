import { useState } from 'react'
import { Button } from '@/components/ui'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls } from '@/pages/admin/useLoad'
import { reviewPaper } from '@/services/questionPaperService'
import PaperContent from './PaperContent'
import { categoryInfo, categoryOf, detailLabel, subjectLine } from './paperMeta'

/** Assessment Manager reads a teacher's paper with its answers, then approves it or sends it back. */
export default function ReviewModal({ paper, onClose, onSaved }) {
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState('')
  const [error, setError] = useState('')

  const send = async (action) => {
    if (action === 'reject' && !note.trim()) return setError('Write what the teacher has to change.')
    setSaving(action)
    setError('')
    try {
      await reviewPaper(paper.id, { action, note: note.trim() })
      onSaved(action === 'approve' ? `“${paper.title}” approved. The teacher can take the test now.` : `“${paper.title}” sent back to the teacher.`)
    } catch (e) {
      setError(e.message || 'Could not save the review.')
      setSaving('')
    }
    return undefined
  }

  const description = [paper.owner?.name && `By ${paper.owner.name}`, categoryInfo(categoryOf(paper)).label, detailLabel(paper), paper.studentClass, subjectLine(paper), `${paper.durationMinutes} mins`, `${paper.totalMarks} marks`].filter(Boolean).join(' · ')

  return (
    <Modal wide title={`Review: ${paper.title}`} description={description} onClose={onClose}>
      <Notice error={error} onClose={() => setError('')} />
      <PaperContent paper={paper} answers />
      <div style={{ marginTop: 12 }}>
        <FormRow label="Note for the teacher" hint="Required when you send the paper back.">
          <textarea className={inputCls} rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </FormRow>
      </div>
      <div className="wf-formfoot" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
        <Button type="button" variant="outline" onClick={onClose}>Close</Button>
        <Button type="button" variant="danger" loading={saving === 'reject'} onClick={() => send('reject')}>Send back</Button>
        <Button type="button" loading={saving === 'approve'} onClick={() => send('approve')}>Approve</Button>
      </div>
    </Modal>
  )
}
