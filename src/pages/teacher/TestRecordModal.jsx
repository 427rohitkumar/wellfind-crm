import { useState } from 'react'
import { Button } from '@/components/ui'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { getTestRecord, markTestRecord } from '@/services/questionPaperService'

const isWritten = (q) => q.questionType === 'subjective' || ['short_answer', 'long_answer', 'practical'].includes(q.subType || q.pattern)
const chosenList = (given) => (Array.isArray(given) ? given : given === undefined || given === null || given === '' ? [] : [given]).map(Number)

/** A student's submitted online answers. Choice questions are already marked; the teacher marks the written ones. */
export default function TestRecordModal({ workId, onClose, onSaved }) {
  const { data, loading, error } = useLoad(() => getTestRecord(workId), [workId])
  const [marks, setMarks] = useState({})
  const [feedback, setFeedback] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const questions = (data?.sections || []).flatMap((section, s) => (section.questions || []).map((question, i) => ({ key: `${s}_${i}`, question, section: section.title })))
  const written = questions.filter((x) => isWritten(x.question))
  const valueOf = (key) => marks[key] ?? data?.subjectiveMarks?.[key] ?? ''

  const save = async () => {
    const subjectiveMarks = {}
    for (const { key, question } of written) {
      const value = Number(valueOf(key))
      if (valueOf(key) === '' || Number.isNaN(value) || value < 0 || value > question.marks) {
        return setSaveError(`Give marks between 0 and the maximum for every written answer.`)
      }
      subjectiveMarks[key] = value
    }
    setSaving(true)
    setSaveError('')
    try {
      const res = await markTestRecord(workId, { subjectiveMarks, feedback: feedback ?? data.feedback })
      onSaved(`${res.studentName}: ${res.marks} / ${res.maxMarks} (${res.percentage}%) saved.`)
    } catch (e) {
      setSaveError(e.message || 'Could not save the marks.')
      setSaving(false)
    }
    return undefined
  }

  const description = data
    ? `${data.title} · auto marks ${data.objectiveScore} · ${data.marks === null ? 'written answers not marked yet' : `total ${data.marks} / ${data.maxMarks} (${data.percentage}%)`}`
    : ''

  return (
    <Modal wide title={data ? `${data.studentName}: online answers` : 'Online answers'} description={description} onClose={onClose}>
      <Notice error={saveError || error} onClose={() => setSaveError('')} />
      {loading && <p className="wf-muted">Loading…</p>}
      <div style={{ maxHeight: 420, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {questions.map(({ key, question }, index) => {
          const given = data.answers?.[key]
          const chosen = chosenList(given)
          const correct = (question.correctOptions || []).map(Number)
          const right = correct.length > 0 && chosen.length === correct.length && correct.every((c) => chosen.includes(c))
          return (
            <div key={key} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, fontSize: 13 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ display: 'flex', gap: 6 }}><b>Q{index + 1}.</b><div dangerouslySetInnerHTML={{ __html: question.prompt }} /></div>
                <span style={{ whiteSpace: 'nowrap', fontWeight: 600, color: isWritten(question) ? '#475569' : right ? '#15803d' : '#b91c1c' }}>
                  {isWritten(question) ? `max ${question.marks}` : `${right ? question.marks : 0} / ${question.marks}`}
                </span>
              </div>
              {isWritten(question) ? (
                <>
                  <p style={{ margin: '8px 0', padding: '8px 10px', background: '#f8fafc', borderRadius: 8, whiteSpace: 'pre-wrap' }}>{String(given ?? '').trim() || <span className="wf-muted">Not answered</span>}</p>
                  {question.rubric && <div style={{ fontSize: 12, color: '#15803d', marginBottom: 6 }}>Answer key: {question.rubric}</div>}
                  <label style={{ display: 'inline-flex', gap: 8, alignItems: 'center', fontWeight: 600, fontSize: 12.5 }}>
                    Marks
                    <input type="number" min="0" max={question.marks} step="0.5" className={inputCls} style={{ width: 90 }} aria-label={`Marks for question ${index + 1}`} value={valueOf(key)} disabled={!data.canMark} onChange={(e) => setMarks({ ...marks, [key]: e.target.value })} />
                    <span className="wf-muted">/ {question.marks}</span>
                  </label>
                </>
              ) : (
                <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0', display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {(question.options || []).map((option, i) => (
                    <li key={i} style={{ color: correct.includes(i) ? '#15803d' : chosen.includes(i) ? '#b91c1c' : undefined, fontWeight: chosen.includes(i) || correct.includes(i) ? 600 : 400 }}>
                      {String.fromCharCode(65 + i)}. {option}{chosen.includes(i) ? ' · chosen' : ''}{correct.includes(i) ? ' ✓' : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </div>
      {written.length > 0 && data?.canMark && (
        <div style={{ marginTop: 12 }}>
          <FormRow label="Feedback (optional)">
            <textarea className={inputCls} rows={2} maxLength={2000} value={feedback ?? data.feedback} onChange={(e) => setFeedback(e.target.value)} />
          </FormRow>
        </div>
      )}
      <div className="wf-formfoot" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
        <Button type="button" variant="outline" onClick={onClose}>Close</Button>
        {written.length > 0 && data?.canMark && <Button type="button" loading={saving} onClick={save}>Save marks</Button>}
      </div>
    </Modal>
  )
}
