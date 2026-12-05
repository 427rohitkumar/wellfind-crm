import { useState } from 'react'
import { Button } from '@/components/ui'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { listSimilarPapers, reviewLibrary } from '@/services/questionPaperService'
import PaperContent from './PaperContent'
import { chapterLine, detailLabel, subjectLine } from './paperMeta'

/** Assessment Manager decides whether a teacher paper joins the shared library, or takes it out. */
export default function LibraryModal({ paper, onClose, onSaved }) {
  const shared = paper.libraryStatus === 'shared'
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState('')
  const [error, setError] = useState('')
  const { data } = useLoad(() => listSimilarPapers(paper.id), [paper.id])
  const similar = data?.docs || []

  const send = async (action) => {
    if (action !== 'share' && !note.trim()) return setError('Write the reason for the teacher.')
    setSaving(action)
    setError('')
    try {
      await reviewLibrary(paper.id, { action, note: note.trim() })
      const text = { share: 'added to the library. Matching teachers can see it now.', decline: 'not added to the library. The teacher can still use it.', remove: 'removed from the library.' }[action]
      onSaved(`“${paper.title}” ${text}`)
    } catch (e) {
      setError(e.message || 'Could not save.')
      setSaving('')
    }
    return undefined
  }

  const description = [paper.owner?.name && `By ${paper.owner.name}`, paper.board, paper.studentClass, subjectLine(paper), chapterLine(paper), detailLabel(paper), `${paper.totalMarks} marks`].filter(Boolean).join(' · ')

  return (
    <Modal wide title={`${shared ? 'In library' : 'Add to library'}: ${paper.title}`} description={description} onClose={onClose}>
      <Notice error={error} onClose={() => setError('')} />
      {similar.length > 0 && (
        <div role="status" style={{ padding: '10px 14px', marginBottom: 12, borderRadius: 10, fontSize: 13, background: '#fffbeb', border: '1px solid #fde68a' }}>
          <b>Library papers with many of the same questions:</b>
          <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
            {similar.map((s) => <li key={s.id}>{s.code} · {s.title} — {s.exact ? 'exactly the same questions' : `${s.percent}% of this paper’s questions`}</li>)}
          </ul>
        </div>
      )}
      <PaperContent paper={paper} answers />
      <div style={{ marginTop: 12 }}>
        <FormRow label="Note for the teacher" hint={shared ? 'Required when you remove the paper.' : 'Required when you do not add the paper.'}>
          <textarea className={inputCls} rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </FormRow>
      </div>
      <div className="wf-formfoot" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
        <Button type="button" variant="outline" onClick={onClose}>Close</Button>
        {shared ? (
          <Button type="button" variant="danger" loading={saving === 'remove'} onClick={() => send('remove')}>Remove from library</Button>
        ) : (
          <>
            <Button type="button" variant="danger" loading={saving === 'decline'} onClick={() => send('decline')}>Do not add</Button>
            <Button type="button" loading={saving === 'share'} onClick={() => send('share')}>Add to library</Button>
          </>
        )}
      </div>
    </Modal>
  )
}
