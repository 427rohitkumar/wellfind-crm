import { useEffect, useState } from 'react'
import { MessageSquare, Star } from 'lucide-react'
import { Badge, Card, CardBody, CardHeader } from '@/components/ui'
import { listTeacherFeedbacks } from '@/services/adminApi'

export default function TeacherFeedbackCard({ teacherId }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    listTeacherFeedbacks({ teacherId })
      .then((res) => { if (alive) setData(res?.data || res) })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [teacherId])

  const docs = data?.docs || []
  const summary = data?.summary || {}

  return (
    <Card>
      <CardHeader className="border-b border-border py-3.5 px-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MessageSquare size={18} className="text-primary shrink-0" />
          <h3 className="card__title">Parent &amp; Student Feedback</h3>
        </div>
        {!loading && summary.totalCount > 0 && (
          <div className="flex items-center gap-2">
            <Badge size="sm" variant="info">
              <Star size={12} className="mr-1 inline" /> {summary.averageRating} / 5 ({summary.totalCount})
            </Badge>
            {summary.unsatisfiedCount > 0 && (
              <Badge size="sm" variant="danger">{summary.unsatisfiedCount} Needs Attention</Badge>
            )}
          </div>
        )}
      </CardHeader>
      <CardBody className="p-5 space-y-3">
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading feedback…</p>
        ) : docs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No parent or student feedback submitted yet.</p>
        ) : (
          docs.map((fb) => (
            <div key={fb.id} className="rounded-lg border border-border p-3.5 text-sm space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="font-semibold text-foreground">
                  {fb.student?.name || 'Student'} {fb.subject ? `(${fb.subject})` : ''}
                </div>
                <div className="flex items-center gap-2">
                  <Badge size="sm" variant={fb.rating >= 4 ? 'success' : fb.rating >= 3 ? 'warning' : 'danger'}>
                    ★ {fb.rating} / 5
                  </Badge>
                  {!fb.satisfied && <Badge size="sm" variant="danger">Not Satisfied</Badge>}
                </div>
              </div>
              <p className="text-sm text-foreground" style={{ margin: 0 }}>{fb.message}</p>
              <div className="text-xs text-muted-foreground">
                Submitted via {fb.submittedVia === 'link' ? 'feedback link' : 'website lookup'} ·{' '}
                {fb.submittedAt ? new Date(fb.submittedAt).toLocaleString('en-IN') : ''}
              </div>
            </div>
          ))
        )}
      </CardBody>
    </Card>
  )
}
