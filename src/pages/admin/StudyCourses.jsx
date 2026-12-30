import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, Link2, Plus, Search, Unlink } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { createCourse, listCourses } from '@/services/studyMaterialService'
import BookCover from './BookCover'
import { courseAsBook, manageUrl, readUrl } from './courseCover'
import { COURSE_CATEGORIES, isPublicBlogCourse } from './studyMaterialsData'

const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`

/**
 * Course Material: one collection for each online course (for example C Language or Python), holding its
 * lessons in order. Made and managed here, apart from the school books and public blog posts.
 */
export default function StudyCourses() {
  const { data, loading, error } = useLoad(() => listCourses(), [])
  const [creating, setCreating] = useState(false)
  const [filter, setFilter] = useState({ q: '', category: '' })
  if (loading) return <PageLoader label="Loading courses…" />
  const all = (data?.docs || []).filter((c) => !isPublicBlogCourse(c.courseName))

  const words = filter.q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const courses = all.filter((c) => (!filter.category || c.courseCategory === filter.category) && words.every((w) => `${c.courseName} ${c.courseCategory} ${c.description || ''}`.toLowerCase().includes(w)))
  const filtered = Boolean(words.length || filter.category)

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Course Material</h1>
          <p className="page__description">One collection for each online course, such as C Language or Python, with its lessons in order.</p>
        </div>
        <div className="page__action"><Button onClick={() => setCreating(true)}><Plus size={15} /> New collection</Button></div>
      </header>
      <Notice error={error} />

      {all.length > 0 && (
        <div className="wf-bookfilter">
          <label className="wf-bookfilter__search">
            <Search size={16} aria-hidden="true" />
            <input type="search" value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} placeholder="Search courses by name or category" aria-label="Search courses" />
          </label>
          <select className={inputCls} value={filter.category} onChange={(e) => setFilter({ ...filter, category: e.target.value })} aria-label="Category">
            <option value="">All categories</option>
            {(data?.categories || []).map((c) => <option key={c}>{c}</option>)}
          </select>
          {filtered && <Button variant="ghost" size="sm" onClick={() => setFilter({ q: '', category: '' })}>Clear</Button>}
          <span className="wf-muted wf-bookfilter__count">{plural(courses.length, 'course')}</span>
        </div>
      )}

      {courses.length === 0 ? (
        <Card><p className="wf-muted" style={{ padding: 28, textAlign: 'center', margin: 0 }}>{filtered ? 'No course matches your search or filter.' : 'No collection yet. Use New collection to start one.'}</p></Card>
      ) : (
        <div className="wf-books" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 310px), 350px))' }}>
          {courses.map((c) => {
            const linkedCount = Array.isArray(c.linkedSkillCourses) ? c.linkedSkillCourses.length : 0
            const isLinked = linkedCount > 0
            const linkedTitle = isLinked ? c.linkedSkillCourses.map((sc) => sc.title).filter(Boolean).join(', ') : ''

            return (
              <div key={c.key} className="wf-bookcard">
                <Link to={readUrl(c)} aria-label={`Read ${c.courseName}`}><BookCover book={courseAsBook(c)} /></Link>
                <div className="wf-bookcard__body" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                  <h3 className="wf-bookcard__title">{c.courseName}</h3>
                  <p className="wf-bookcard__desc" style={{ flex: 1 }}>{c.description || 'No description yet.'}</p>

                  <div className="wf-bookcard__actions" style={{ marginTop: 12 }}>
                    <Link to={readUrl(c)}><Button size="sm" variant="outline"><BookOpen size={14} /> Read</Button></Link>
                    <Link to={manageUrl(c)}><Button size="sm">Manage</Button></Link>
                  </div>

                  {/* Bottom Link / Unlink Status Indicator */}
                  <div
                    title={isLinked && linkedTitle ? `Linked to: ${linkedTitle}` : 'Not linked to any Course Management course yet'}
                    style={{
                      marginTop: 12,
                      paddingTop: 10,
                      borderTop: '1px solid #E2E8F0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 12,
                      fontWeight: 600,
                      color: isLinked ? '#0F766E' : '#64748B',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {isLinked ? <Link2 size={14} /> : <Unlink size={14} />}
                      {isLinked ? 'Link' : 'Unlink'}
                    </span>
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '9999px',
                        backgroundColor: isLinked ? '#10B981' : '#CBD5E1',
                      }}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
      {creating && <NewCourse categories={data?.categories || []} onClose={() => setCreating(false)} />}
    </div>
  )
}

/** A collection starts with its category, name and description; lessons are added from its page. */
function NewCourse({ categories, onClose }) {
  const navigate = useNavigate()
  const [form, setForm] = useState({ courseCategory: '', courseName: '', description: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const save = async () => {
    const courseName = form.courseName.trim()
    if (!form.courseCategory.trim()) return setError('Write the category, for example Coding.')
    if (!courseName) return setError('Write the course name, for example C Language.')
    setBusy(true)
    setError('')
    try {
      await createCourse({ courseCategory: form.courseCategory.trim(), courseName, description: form.description.trim() || undefined })
      navigate(manageUrl({ courseName }))
    } catch (e) {
      setError(e.message || 'Could not create the collection.')
      setBusy(false)
    }
  }

  return (
    <Modal title="New collection" description="A collection holds the lessons of one online course." onClose={onClose}>
      <Notice error={error} />
      <FormRow label="Category">
        <input className={inputCls} list="course-categories" maxLength={80} value={form.courseCategory} onChange={set('courseCategory')} placeholder="e.g. Coding" />
        <datalist id="course-categories">{[...new Set([...COURSE_CATEGORIES, ...categories])].map((c) => <option key={c} value={c} />)}</datalist>
      </FormRow>
      <FormRow label="Course name"><input className={inputCls} maxLength={120} value={form.courseName} onChange={set('courseName')} placeholder="e.g. C Language" /></FormRow>
      <FormRow label="Description" hint="Optional. One or two lines."><textarea className={inputCls} rows={3} maxLength={400} value={form.description} onChange={set('description')} /></FormRow>
      <div className="wf-formfoot">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button loading={busy} onClick={save}>Create collection</Button>
      </div>
    </Modal>
  )
}
