import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ChevronLeft, Plus, Save, Send, Trash2 } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { FormRow, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { addStudyChapters, createStudyMaterial, getStudyMaterial, listStudyChapters, listStudyMaterials, updateStudyMaterial } from '@/services/studyMaterialService'
import { LinesField, QuestionsField, SeoFields } from './ArticleParts'
import { toLines } from './articleData'
import NoteEditor from './NoteEditor'
import { WEB_BASE } from './openWebPreview'
import { SUBJECT_SUGGESTIONS } from './paperMeta'
import { ACCESS_LEVELS, CONTENT_TYPES, COURSE_CATEGORIES, STUDY_BOARDS, STUDY_CLASSES, statusOf } from './studyMaterialsData'

/** Only the Content Manager sets these; the API ignores them from teachers. */
const EDITOR_ONLY = ['access', 'urlSlug', 'metaTitle', 'metaDescription', 'focusKeyword', 'shareImage']

const baseOf = (teacher) => (teacher ? '/teacher/study-materials' : '/admin/study-materials')

/** Create or edit one study note. Teachers send it for review; editors publish it. */
export default function StudyMaterialEditor({ teacher = false }) {
  const { id } = useParams()
  const { data, loading, error } = useLoad(() => (id ? getStudyMaterial(id) : null), [id])
  const meta = useLoad(() => listStudyMaterials({ limit: 1 }), [])
  if (meta.loading || (id && loading)) return <PageLoader label="Loading…" />
  if (error || meta.error) return <div className="page__section"><Notice error={error || meta.error} /><Link to={baseOf(teacher)}>Back to Study Materials</Link></div>
  if (id && data?.doc && !data.doc.canEdit) return <div className="page__section"><Notice error="You cannot edit this note." /><Link to={`${baseOf(teacher)}/${id}`}>Open it</Link></div>
  return <EditorForm key={id || 'new'} teacher={teacher} doc={data?.doc || null} allocated={meta.data?.allocatedClasses || null} />
}

function EditorForm({ teacher, doc, allocated }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const base = baseOf(teacher)
  const classes = allocated ? STUDY_CLASSES.filter((c) => allocated.includes(c)) : STUDY_CLASSES
  const [form, setForm] = useState(() => ({
    track: doc?.track || (!teacher && params.get('track') === 'course' ? 'course' : 'school'),
    title: doc?.title || '',
    board: doc?.board || STUDY_BOARDS[0],
    studentClass: doc?.studentClass || classes[0] || 'Class 8',
    subject: doc?.subject || '',
    chapterId: doc?.chapterId || null,
    courseCategory: doc?.courseCategory || '',
    courseName: doc?.courseName || '',
    chapterNumber: doc?.chapterNumber ?? '',
    chapterTitle: doc?.chapterTitle || '',
    contentType: doc?.contentType || 'Chapter Notes',
    summary: doc?.summary || '',
    access: doc?.access || 'public',
    intro: doc?.intro || '',
    learnPoints: (doc?.learnPoints || []).join('\n'),
    keyPoints: (doc?.keyPoints || []).join('\n'),
    questions: doc?.questions || [],
    urlSlug: doc?.urlSlug || '',
    metaTitle: doc?.metaTitle || '',
    metaDescription: doc?.metaDescription || '',
    focusKeyword: doc?.focusKeyword || '',
    shareImage: doc?.shareImage || '',
    body: doc?.body || '',
    videos: (doc?.videos || []).map((v) => ({ title: v.title, url: `https://youtu.be/${v.videoId}` })),
  }))
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState({ error: '', success: '' })

  useEffect(() => {
    if (!dirty) return undefined
    const warn = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const change = (changes) => {
    setForm((f) => ({ ...f, ...changes }))
    setDirty(true)
  }
  const field = (key) => (e) => change({ [key]: e.target.value })
  const course = form.track === 'course'
  const subject = form.subject.trim()
  const listed = !course && Boolean(subject)

  const chapters = useLoad(
    () => (listed ? listStudyChapters({ board: form.board, studentClass: form.studentClass, subject }) : null),
    [listed, form.board, form.studentClass, subject],
  )
  const list = chapters.data?.docs || []
  const chosen = list.find((c) => c.id === form.chapterId)

  const addChapter = async () => {
    const name = form.chapterTitle.trim()
    if (!name) {
      setMsg({ error: 'Write the chapter title first.', success: '' })
      return
    }
    setBusy('chapter')
    try {
      const res = await addStudyChapters({ board: form.board, studentClass: form.studentClass, subject, names: [name] })
      if (res.docs[0]) change({ chapterId: res.docs[0].id, chapterTitle: res.docs[0].name })
      chapters.reload()
      setMsg({ error: '', success: res.docs[0] ? `“${name}” added to the chapter list.` : 'That chapter is already in the list. Choose it above.' })
    } catch (e) {
      setMsg({ error: e.message, success: '' })
    } finally {
      setBusy('')
    }
  }

  const save = async (action) => {
    setBusy(action || 'save')
    setMsg({ error: '', success: '' })
    const body = {
      ...form,
      chapterId: chosen ? chosen.id : null,
      chapterTitle: chosen ? chosen.name : form.chapterTitle.trim(),
      chapterNumber: form.chapterNumber === '' ? null : Number(form.chapterNumber),
      videos: form.videos.filter((v) => v.url.trim()),
      learnPoints: toLines(form.learnPoints),
      keyPoints: toLines(form.keyPoints),
      questions: form.questions.filter((q) => q.text.trim() || q.options.some((o) => o.trim())),
      ...(action ? { action } : {}),
    }
    if (teacher) for (const key of EDITOR_ONLY) delete body[key]
    try {
      const res = doc ? await updateStudyMaterial(doc.id, body) : await createStudyMaterial(body)
      setDirty(false)
      navigate(`${base}/${res.doc.id}`, { replace: true, state: { saved: res.doc.status } })
    } catch (e) {
      setMsg({ error: e.message || 'Could not save.', success: '' })
      setBusy('')
    }
  }

  const published = doc?.status === 'published'
  const reviewing = doc?.status === 'pending_review' && !teacher
  const videoAt = (i, key, value) => change({ videos: form.videos.map((v, n) => (n === i ? { ...v, [key]: value } : v)) })
  const leave = (e) => {
    if (dirty && !window.confirm('Leave without saving your changes?')) e.preventDefault()
  }

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <nav className="breadcrumb mb-2">
            <span className="breadcrumb__item">
              <Link to={base} onClick={leave} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><ChevronLeft size={14} /> Study Materials</Link>
            </span>
          </nav>
          <h1 className="page__title">{doc ? 'Edit note' : 'New note'}</h1>
          <p className="page__description">
            {doc ? `${statusOf(doc.status).label}. ` : ''}
            {teacher ? 'Save a draft, or send it to the Content Manager for review.' : 'Published notes appear on the website, where students can read and print them.'}
          </p>
        </div>
      </header>

      <Notice error={msg.error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />
      {doc?.status === 'rejected' && doc.rejectionReason && <Notice error={`Sent back: ${doc.rejectionReason}`} />}

      <Card>
        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {!teacher && (
            <div className="toggle-group" role="group" aria-label="Category" style={{ alignSelf: 'flex-start' }}>
              {[['school', 'School (Class 1–10)'], ['course', 'Online course']].map(([key, label]) => (
                <button key={key} type="button" className="toggle" data-state={form.track === key ? 'active' : undefined} aria-pressed={form.track === key} onClick={() => change({ track: key, chapterId: null })}>{label}</button>
              ))}
            </div>
          )}

          <FormRow label="Note title *">
            <input className={inputCls} maxLength={240} value={form.title} onChange={field('title')} placeholder={course ? 'e.g. Your first timeline' : 'e.g. Real Numbers: complete chapter notes'} />
          </FormRow>

          <div className="wf-fields">
            {course ? (
              <>
                <FormRow label="Course category *">
                  <input className={inputCls} list="study-categories" maxLength={80} value={form.courseCategory} onChange={field('courseCategory')} placeholder="e.g. Coding" />
                </FormRow>
                <datalist id="study-categories">{COURSE_CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
                <FormRow label="Course name *" hint="Lessons with the same course name are shown together.">
                  <input className={inputCls} maxLength={120} value={form.courseName} onChange={field('courseName')} placeholder="e.g. Video Editing for Beginners" />
                </FormRow>
                <FormRow label="Lesson number">
                  <input className={inputCls} type="number" min={1} value={form.chapterNumber} onChange={field('chapterNumber')} />
                </FormRow>
                <FormRow label="Lesson title *">
                  <input className={inputCls} maxLength={200} value={form.chapterTitle} onChange={field('chapterTitle')} />
                </FormRow>
              </>
            ) : (
              <>
                <FormRow label="Board *">
                  <select className={inputCls} value={form.board} onChange={(e) => change({ board: e.target.value, chapterId: null })}>
                    {[...new Set([...STUDY_BOARDS, form.board])].map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                </FormRow>
                <FormRow label="Class *">
                  <select className={inputCls} value={form.studentClass} onChange={(e) => change({ studentClass: e.target.value, chapterId: null })}>
                    {[...new Set([...classes, form.studentClass])].map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </FormRow>
                <FormRow label="Subject *">
                  <input className={inputCls} list="study-subjects" maxLength={100} value={form.subject} onChange={(e) => change({ subject: e.target.value, chapterId: null })} placeholder="e.g. Mathematics" />
                </FormRow>
                <datalist id="study-subjects">{SUBJECT_SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
                <FormRow label="Chapter *">
                  <select
                    className={inputCls}
                    value={chosen ? chosen.id : ''}
                    disabled={!listed}
                    onChange={(e) => {
                      const c = list.find((x) => x.id === Number(e.target.value))
                      change({ chapterId: c?.id || null, chapterTitle: c?.name || '' })
                    }}
                  >
                    <option value="">{!listed ? 'Write the subject first' : chapters.loading ? 'Loading…' : 'Not in the list (write below)'}</option>
                    {list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </FormRow>
                {!chosen && (
                  <div className="wf-field">
                    <span className="wf-field__label">Chapter title</span>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <input className={inputCls} style={{ flex: '1 1 120px', width: 'auto' }} aria-label="Chapter title" maxLength={200} value={form.chapterTitle} onChange={(e) => change({ chapterTitle: e.target.value, chapterId: null })} />
                      {!teacher && <Button size="sm" variant="outline" disabled={!listed || busy === 'chapter'} onClick={addChapter}><Plus size={14} /> Add to list</Button>}
                    </div>
                    <span className="wf-field__hint">{teacher ? 'The Content Manager adds new chapters to the list before publishing.' : 'Publishing needs a chapter of the list.'}</span>
                  </div>
                )}
                <FormRow label="Chapter number" hint="Orders the chapters on the website.">
                  <input className={inputCls} type="number" min={1} value={form.chapterNumber} onChange={field('chapterNumber')} />
                </FormRow>
              </>
            )}
            <FormRow label="Type">
              <select className={inputCls} value={form.contentType} onChange={field('contentType')}>
                {CONTENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </FormRow>
          </div>

          <FormRow label="Short summary" hint="One or two lines. Shown in lists and in Google search results.">
            <textarea className={inputCls} style={{ height: 70, resize: 'vertical' }} maxLength={2000} value={form.summary} onChange={field('summary')} />
          </FormRow>

          {!teacher && (
            <div className="wf-field" role="group" aria-label="Who can read this note">
              <span className="wf-field__label">Who can read it</span>
              <div className="toggle-group" style={{ alignSelf: 'flex-start' }}>
                {ACCESS_LEVELS.map(([key, label]) => (
                  <button key={key} type="button" className="toggle" data-state={form.access === key ? 'active' : undefined} aria-pressed={form.access === key} onClick={() => change({ access: key })}>{label}</button>
                ))}
              </div>
              <span className="wf-field__hint">
                {form.access === 'private'
                  ? 'Premium: kept off the website, search and sitemap. Wellfind students will read it in their own login later; teachers see it for their students.'
                  : 'Anyone can read and print it on the website.'}
              </span>
            </div>
          )}

          <FormRow label="Introduction" hint="The opening paragraph of the article.">
            <textarea className={inputCls} style={{ height: 80, resize: 'vertical' }} maxLength={2000} value={form.intro} onChange={field('intro')} />
          </FormRow>
          <LinesField label="What you will learn" hint="One point on each line." value={form.learnPoints} onChange={(learnPoints) => change({ learnPoints })} placeholder={'How light travels\nWhy shadows form'} />

          <div className="wf-field">
            <span className="wf-field__label">Note</span>
            <NoteEditor value={form.body} onChange={(body) => change({ body })} />
          </div>

          <LinesField label="Key points" hint="The points to remember, shown after the note. One on each line." value={form.keyPoints} onChange={(keyPoints) => change({ keyPoints })} />

          <div className="wf-field" role="group" aria-label="Videos">
            <span className="wf-field__label">YouTube videos</span>
            <span className="wf-field__hint">Paste the YouTube link. Videos play on the note page; no video file is uploaded.</span>
            {form.videos.map((v, i) => (
              <div key={i} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <input className={inputCls} style={{ flex: '2 1 220px', width: 'auto' }} aria-label={`Video ${i + 1} link`} value={v.url} onChange={(e) => videoAt(i, 'url', e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
                <input className={inputCls} style={{ flex: '1 1 160px', width: 'auto' }} aria-label={`Video ${i + 1} title`} maxLength={160} value={v.title} onChange={(e) => videoAt(i, 'title', e.target.value)} placeholder="Title (optional)" />
                <Button size="sm" variant="ghost" aria-label={`Remove video ${i + 1}`} onClick={() => change({ videos: form.videos.filter((_, n) => n !== i) })}><Trash2 size={14} /></Button>
              </div>
            ))}
            {form.videos.length < 20 && <div><Button size="sm" variant="outline" onClick={() => change({ videos: [...form.videos, { url: '', title: '' }] })}><Plus size={14} /> Add video</Button></div>}
          </div>

          <QuestionsField value={form.questions} onChange={(questions) => change({ questions })} />

          {!teacher && !course && <SeoFields form={form} change={change} doc={doc} webBase={WEB_BASE} />}

          <div className="wf-formfoot" style={{ flexWrap: 'wrap' }}>
            {published ? (
              <Button loading={busy === 'save'} disabled={Boolean(busy)} onClick={() => save()}><Save size={15} /> Save changes</Button>
            ) : (
              <>
                <Button variant="outline" loading={busy === 'save' || busy === 'draft'} disabled={Boolean(busy)} onClick={() => save(reviewing ? undefined : 'draft')}>
                  <Save size={15} /> {reviewing ? 'Save' : 'Save draft'}
                </Button>
                <Button loading={busy === 'submit' || busy === 'publish'} disabled={Boolean(busy)} onClick={() => save(teacher ? 'submit' : 'publish')}>
                  <Send size={15} /> {teacher ? 'Submit for review' : 'Publish'}
                </Button>
              </>
            )}
          </div>
        </div>
      </Card>
    </div>
  )
}
