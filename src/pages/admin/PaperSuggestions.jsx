import { useNavigate } from 'react-router-dom'
import { Badge, Button, Card } from '@/components/ui'
import { useLoad } from '@/pages/admin/useLoad'
import { listMyPapers } from '@/services/questionPaperService'
import { chapterLine, detailLabel, subjectKey } from './paperMeta'

/** Before a teacher writes a new paper: the ready papers of the same board, class and subject. */
export default function PaperSuggestions({ form, onCopy }) {
  const navigate = useNavigate()
  const { data } = useLoad(() => listMyPapers(), [])
  const subject = subjectKey(form.subject)
  if (!subject) return null

  const common = (p) => (p.chapters || []).filter((c) => form.chapters.includes(c.id)).length
  const found = (data?.docs || [])
    .filter((p) => p.status === 'published' && p.testCategory === 'academic' && p.studentClass === form.studentClass && subjectKey(p.subject) === subject && (!p.board || !form.board || p.board === form.board))
    // With chapters chosen, only papers of those chapters are worth showing.
    .filter((p) => !form.chapters.length || common(p) > 0)
    .sort((a, b) => common(b) - common(a))
  if (!found.length) return null

  return (
    <Card className="mb-4">
      <div style={{ padding: '12px 18px' }}>
        <strong style={{ fontSize: 14 }}>{found.length} ready paper{found.length === 1 ? '' : 's'} for this {form.chapters.length ? 'chapter' : 'class and subject'}</strong>
        <p className="wf-muted" style={{ fontSize: 12.5, margin: '2px 0 8px' }}>Use one as it is, or copy it and change the questions. Or write a new paper below.</p>
        {found.slice(0, 5).map((p) => (
          <div key={p.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderTop: '1px solid #f1f5f9' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', fontSize: 13, fontWeight: 600 }}>
                {p.title}
                <Badge size="sm" variant={p.mine ? 'neutral' : 'success'}>{p.mine ? 'My paper' : p.inLibrary ? 'Library' : 'From Wellfind'}</Badge>
              </div>
              <div className="wf-muted" style={{ fontSize: 12 }}>{[detailLabel(p), chapterLine(p) || p.topic, `${p.totalMarks} marks`, p.records.length ? `taken by ${p.records.length} of your students` : ''].filter(Boolean).join(' · ')}</div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button size="sm" onClick={() => navigate('/teacher/test-papers', { state: { take: p.id } })}>Use this paper</Button>
              <Button size="sm" variant="outline" onClick={() => onCopy(p)}>Copy &amp; edit</Button>
            </div>
          </div>
        ))}
        {found.length > 5 && <p className="wf-muted" style={{ fontSize: 12, margin: '6px 0 0' }}>{found.length - 5} more in Test Papers.</p>}
      </div>
    </Card>
  )
}
