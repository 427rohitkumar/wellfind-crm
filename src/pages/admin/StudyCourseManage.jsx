import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, BookOpen, CheckCircle2, ChevronLeft, ExternalLink, Link2, Plus, Trash2, Unlink } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { assignCourseToSkillCourses, deleteCourse, getCourse, reorderCourse, setCourseInfo } from '@/services/studyMaterialService'
import CoverEditor from './CoverEditor'
import { courseAsBook, readUrl } from './courseCover'
import { WEB_BASE } from './openWebPreview'
import { statusOf } from './studyMaterialsData'

const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`

/** One course collection: its picture and description, and its lessons in order. */
export default function StudyCourseManage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const courseName = params.get('courseName') || ''
  const { data, loading, error, reload } = useLoad(() => getCourse(courseName), [courseName])
  const [msg, setMsg] = useState({ error: '', success: '' })
  const [busy, setBusy] = useState(false)
  const [selectedSkillId, setSelectedSkillId] = useState(null)

  if (loading) return <PageLoader label="Loading course…" />
  if (!data) return <div className="page__section"><Notice error={error || 'Course not found.'} /><Link to="/admin/study-courses">Back to courses</Link></div>
  const { course, lessons, totals, skillCourses = [], linkedSkillCourseIds = [] } = data
  const currentLinkedId = linkedSkillCourseIds[0] ? String(linkedSkillCourseIds[0]) : ''
  const activeSkillId = selectedSkillId !== null ? selectedSkillId : currentLinkedId
  const connectedCourse = skillCourses.find((sc) => String(sc.id) === currentLinkedId)
  const addUrl = `/admin/study-materials/new?${new URLSearchParams({ from: 'course', courseName: course.courseName, courseCategory: course.courseCategory })}`

  const run = async (fn) => {
    setBusy(true)
    setMsg({ error: '', success: '' })
    try {
      await fn()
      reload()
    } catch (e) {
      setMsg({ error: e.message || 'Could not save.', success: '' })
    } finally {
      setBusy(false)
    }
  }
  const saveAssignment = async (nextId = activeSkillId) => {
    setBusy(true)
    setMsg({ error: '', success: '' })
    try {
      const skillCourseIds = nextId ? [Number(nextId)] : []
      await assignCourseToSkillCourses({ courseName: course.courseName, skillCourseIds })
      setSelectedSkillId(null)
      setMsg({ error: '', success: nextId ? 'Course connected successfully!' : 'Course connection removed.' })
      reload()
    } catch (e) {
      setMsg({ error: e.message || 'Could not save assignment.', success: '' })
    } finally {
      setBusy(false)
    }
  }
  const move = (i, step) => {
    const ids = lessons.map((l) => l.id)
    const [item] = ids.splice(i, 1)
    ids.splice(i + step, 0, item)
    return run(() => reorderCourse({ courseName: course.courseName, lessonIds: ids }))
  }
  const remove = async () => {
    if (!window.confirm(`Delete the empty collection “${course.courseName}”?`)) return
    setBusy(true)
    try {
      await deleteCourse(course.courseName)
      navigate('/admin/study-courses')
    } catch (e) {
      setMsg({ error: e.message || 'Could not delete.', success: '' })
      setBusy(false)
    }
  }

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <Link to="/admin/study-courses" className="wf-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><ChevronLeft size={14} /> Course Material</Link>
          <h1 className="page__title">{course.courseName}</h1>
          <p className="page__description">{course.courseCategory} · {plural(totals.lessons, 'lesson')} · {totals.published} published</p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {totals.lessons > 0 && <Button variant="outline" onClick={() => navigate(readUrl(course))}><BookOpen size={15} /> Read</Button>}
          {totals.lessons === 0 && <Button variant="outline" disabled={busy} onClick={remove}><Trash2 size={15} /> Delete</Button>}
          <Button onClick={() => navigate(addUrl)}><Plus size={15} /> Add lesson</Button>
        </div>
      </header>
      <Notice error={msg.error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />
      <CoverEditor key={course.description || ''} cover={courseAsBook(course)} what="course" save={(patch) => setCourseInfo({ courseName: course.courseName, ...patch })} onChange={(m) => { setMsg(m); reload() }} />

      {/* Connect this Content Collection to Course Management Skill Course (Dropdown) */}
      <Card style={{ padding: 18, marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Link2 size={16} style={{ color: 'var(--color-primary)' }} />
              Connect to Course Management
              {connectedCourse && (
                <Badge size="xs" variant="success">Connected</Badge>
              )}
            </h3>
            <p className="wf-muted" style={{ margin: '2px 0 0', fontSize: 12.5 }}>
              Select a course from Course Management to connect with this content. Enrolled students in that course will unlock these lessons.
            </p>
          </div>
          {connectedCourse && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => saveAssignment('')}>
              <Unlink size={13} style={{ marginRight: 5 }} /> Disconnect
            </Button>
          )}
        </div>
        {skillCourses.length === 0 ? (
          <p className="wf-muted" style={{ margin: 0, fontSize: 13 }}>
            No Skill Courses found in Course Management yet.
          </p>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <select
              className={inputCls}
              style={{ flex: 1, minWidth: 280 }}
              aria-label="Select Course Management course"
              value={activeSkillId}
              onChange={(e) => setSelectedSkillId(e.target.value)}
            >
              <option value="">-- Select a Course to Connect --</option>
              {skillCourses.map((sc) => (
                <option key={sc.id} value={String(sc.id)}>
                  {sc.title} ({sc.category} · {sc.durationLabel} · ₹{(sc.salePrice || 0).toLocaleString('en-IN')})
                </option>
              ))}
            </select>
            <Button size="sm" loading={busy} onClick={() => saveAssignment(activeSkillId)}>
              <CheckCircle2 size={14} style={{ marginRight: 5 }} /> Connect Course
            </Button>
          </div>
        )}
      </Card>

      {lessons.length === 0 ? (
        <Card><p className="wf-muted" style={{ padding: 24, textAlign: 'center', margin: 0 }}>No lessons yet. Use Add lesson.</p></Card>
      ) : (
        <section className="wf-chapter">
          <div className="wf-chapter__head"><strong>Lessons</strong><span className="wf-muted">{plural(totals.lessons, 'lesson')} · in the order students read them</span></div>
          {lessons.map((l, i) => (
            <div key={l.id} className="wf-chapter__row">
              <span className="wf-muted" style={{ width: 22 }}>{i + 1}.</span>
              <Link to={`/admin/study-materials/${l.id}`} style={{ flex: 1, minWidth: 180, fontWeight: 600 }}>{l.title}</Link>
              <Badge size="sm" variant={statusOf(l.status).variant}>{statusOf(l.status).label}</Badge>
              {l.access === 'private' && <Badge size="sm" variant="info">Private</Badge>}
              {l.readingMinutes && <span className="wf-muted">{l.readingMinutes} min</span>}
              {l.path && <a href={`${WEB_BASE}${l.path}`} target="_blank" rel="noreferrer" aria-label={`${l.title} on the website`}><ExternalLink size={14} /></a>}
              <Button size="sm" variant="ghost" aria-label={`Move ${l.title} up`} disabled={busy || i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></Button>
              <Button size="sm" variant="ghost" aria-label={`Move ${l.title} down`} disabled={busy || i === lessons.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></Button>
              {l.canEdit && <Link to={`/admin/study-materials/${l.id}/edit?from=course`}><Button size="sm" variant="outline">Edit</Button></Link>}
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
