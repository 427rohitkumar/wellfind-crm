import { Link } from 'react-router-dom'
import { useLoad } from '@/pages/admin/useLoad'
import { listChapters, listMyChapters } from '@/services/questionPaperService'
import { WHOLE_SYLLABUS } from './paperMeta'

/** The chapters of this board, class and subject, from the Assessment Manager's list. */
export default function ChapterPicker({ teacher, board, studentClass, subject, testType, value, onChange }) {
  const ready = Boolean(board && studentClass && subject.trim())
  const { data, loading, error } = useLoad(() => (ready ? (teacher ? listMyChapters : listChapters)({ board, studentClass, subject: subject.trim() }) : null), [teacher, board, studentClass, subject.trim()])
  const chapters = data?.docs || []
  const optional = WHOLE_SYLLABUS.includes(testType)
  const toggle = (id) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id])
  const note = { fontSize: 12, margin: 0 }

  return (
    <div className="wf-field" role="group" aria-label="Chapters">
      <span className="wf-field__label">Chapters {chapters.length && !optional ? '*' : ''}</span>
      {!ready && <p className="wf-muted" style={note}>Choose board, class and subject to see the chapters.</p>}
      {ready && loading && <p className="wf-muted" style={note}>Loading chapters…</p>}
      {error && <p style={{ ...note, color: '#b91c1c' }}>{error}</p>}
      {ready && !loading && !error && !chapters.length && (
        <p className="wf-muted" style={note}>
          No chapter list yet for this subject. {teacher ? 'The Assessment Manager can add it; you can write a topic note below.' : <Link to="/admin/question-papers/syllabus">Add chapters</Link>}
        </p>
      )}
      {chapters.length > 0 && (
        <div style={{ maxHeight: 170, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 10, padding: '4px 0' }}>
          {chapters.map((c) => (
            <label key={c.id} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '5px 10px', fontSize: 12.5 }}>
              <input type="checkbox" checked={value.includes(c.id)} onChange={() => toggle(c.id)} />
              {c.name}
            </label>
          ))}
        </div>
      )}
      {chapters.length > 0 && optional && <span className="wf-field__hint">Optional for half yearly and annual tests.</span>}
    </div>
  )
}
