import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, ChevronLeft, HelpCircle, Layers, Plus, Save, Send, Trash2, X } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { PageLoader } from '@/components/ui/Loaders'
import { FormRow, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { addStudyChapters, createStudyMaterial, getStudyMaterial, listStudyChapters, listStudyMaterials, updateStudyMaterial } from '@/services/studyMaterialService'
import { LinesField, QuestionsField, SeoFields } from './ArticleParts'
import { MAX_SECTIONS, SECTION_FORMATS, blankSection, hasSectionFormatContent, splitHtmlIntoSections, toLines } from './articleData'
import NoteEditor from './NoteEditor'
import SectionAudioSyncPanel from './SectionAudioSyncPanel'
import SectionPlayerUploadPanel from './SectionPlayerUploadPanel'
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
  if (error || meta.error) return <div className="page__section"><Notice error={error || meta.error} /><Link to={teacher ? '/teacher/study-materials' : '/admin/study-courses'}>Back to Course Material</Link></div>
  if (id && data?.doc && !data.doc.canEdit) return <div className="page__section"><Notice error="You cannot edit this note." /><Link to={`${baseOf(teacher)}/${id}`}>Open it</Link></div>
  return <EditorForm key={id || 'new'} teacher={teacher} doc={data?.doc || null} allocated={meta.data?.allocatedClasses || null} />
}

function initialSectionsFor(doc, isCourse) {
  if (Array.isArray(doc?.sections) && doc.sections.length > 0) {
    return doc.sections
  }
  if (doc?.body) {
    const split = splitHtmlIntoSections(doc.body, doc.title || 'Overview')
    if (split.length > 0) return split
  }
  return isCourse ? [blankSection(1)] : [blankSection(1)]
}

function EditorForm({ teacher, doc, allocated }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const base = baseOf(teacher)
  // Opened from a Course Material collection: a lesson of that course, with only the lesson fields.
  const fromCourse = !teacher && params.get('from') === 'course'
  const courseHome = `/admin/study-courses/manage?${new URLSearchParams({ courseName: doc?.courseName || params.get('courseName') || '' })}`
  const classes = allocated ? STUDY_CLASSES.filter((c) => allocated.includes(c)) : STUDY_CLASSES
  const initialIsCourse = (doc?.track || (fromCourse || (!teacher && params.get('track') === 'course') ? 'course' : 'school')) === 'course'

  const [form, setForm] = useState(() => ({
    track: doc?.track || (fromCourse || (!teacher && params.get('track') === 'course') ? 'course' : 'school'),
    title: doc?.title || '',
    board: doc?.board || (STUDY_BOARDS.includes(params.get('board')) ? params.get('board') : STUDY_BOARDS[0]),
    studentClass: doc?.studentClass || (classes.includes(params.get('studentClass')) ? params.get('studentClass') : classes[0] || 'Class 8'),
    subject: doc?.subject || params.get('subject') || '',
    chapterId: doc?.chapterId || Number(params.get('chapterId')) || null,
    courseCategory: doc?.courseCategory || params.get('courseCategory') || '',
    courseName: doc?.courseName || params.get('courseName') || '',
    chapterNumber: doc?.chapterNumber ?? '',
    chapterTitle: doc?.chapterTitle || params.get('chapterTitle') || '',
    contentType: doc?.contentType || 'Chapter Notes',
    summary: doc?.summary || '',
    access: doc?.access || 'public',
    intro: doc?.intro || '',
    learnPoints: (doc?.learnPoints || []).join('\n'),
    keyPoints: (doc?.keyPoints || []).join('\n'),
    questions: doc?.questions || [],
    sections: initialSectionsFor(doc, initialIsCourse),
    urlSlug: doc?.urlSlug || '',
    metaTitle: doc?.metaTitle || '',
    metaDescription: doc?.metaDescription || '',
    focusKeyword: doc?.focusKeyword || '',
    shareImage: doc?.shareImage || '',
    body: doc?.body || '',
    videos: (doc?.videos || []).map((v) => ({ title: v.title, url: `https://youtu.be/${v.videoId}` })),
    playerUrl: doc?.playerUrl || doc?.sections?.[0]?.playerUrl || '',
    playerName: doc?.playerName || doc?.sections?.[0]?.playerName || '',
  }))

  const [activeSectionIdx, setActiveSectionIdx] = useState(0)
  const [sectionFormat, setSectionFormat] = useState('english') // 'english' | 'hinglish' | 'summary'
  const [leftMode, setLeftMode] = useState('content') // 'content' | 'questions'
  const [pendingDeleteIdx, setPendingDeleteIdx] = useState(null)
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
  const fallbackBack = teacher
    ? base
    : course
      ? (form.courseName ? `/admin/study-courses/manage?courseName=${encodeURIComponent(form.courseName)}` : '/admin/study-courses')
      : '/admin/study-books'
  const fallbackLabel = teacher
    ? 'Study Materials'
    : course
      ? (form.courseName || 'Course Material')
      : 'Books'
  const subject = form.subject.trim()
  const listed = !course && Boolean(subject)

  const chapters = useLoad(
    () => (listed ? listStudyChapters({ board: form.board, studentClass: form.studentClass, subject }) : null),
    [listed, form.board, form.studentClass, subject],
  )
  const list = chapters.data?.docs || []
  const chosen = list.find((c) => c.id === form.chapterId)

  const sections = Array.isArray(form.sections) && form.sections.length > 0 ? form.sections : [blankSection(1)]
  const safeIdx = Math.min(Math.max(0, activeSectionIdx), sections.length - 1)
  const activeSection = sections[safeIdx] || sections[0]

  const updateSectionAt = (idx, patch) => {
    change({
      sections: sections.map((s, n) => (n === idx ? { ...s, ...patch } : s)),
    })
  }

  const addSectionTab = () => {
    if (sections.length >= MAX_SECTIONS) return
    const nextIdx = sections.length
    const next = [...sections, blankSection(nextIdx + 1)]
    change({ sections: next })
    setActiveSectionIdx(nextIdx)
    setLeftMode('content')
  }

  const requestRemoveSectionTab = (idx) => {
    if (sections.length <= 1) return
    setPendingDeleteIdx(idx)
  }

  const removeSectionTab = (idx) => {
    if (sections.length <= 1) return
    const next = sections.filter((_, n) => n !== idx)
    change({ sections: next })
    setActiveSectionIdx((prev) => Math.max(0, Math.min(prev, next.length - 1)))
  }

  const moveSectionTab = (idx, step) => {
    const target = idx + step
    if (target < 0 || target >= sections.length) return
    const next = [...sections]
    const [item] = next.splice(idx, 1)
    next.splice(target, 0, item)
    change({ sections: next })
    setActiveSectionIdx(target)
  }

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
    const cleanedSections = sections.filter(
      (s) =>
        s.title.trim() ||
        s.body.trim() ||
        (s.hinglishBody || '').trim() ||
        (s.summaryBody || '').trim(),
    )
    const body = {
      ...form,
      chapterId: chosen ? chosen.id : null,
      chapterTitle: chosen ? chosen.name : form.chapterTitle.trim(),
      chapterNumber: form.chapterNumber === '' ? null : Number(form.chapterNumber),
      videos: form.videos.filter((v) => v.url.trim()),
      learnPoints: toLines(form.learnPoints),
      keyPoints: toLines(form.keyPoints),
      questions: form.questions.filter((q) => q.text.trim() || q.options.some((o) => o.trim())),
      sections: cleanedSections,
      ...(action ? { action } : {}),
    }
    if (teacher) for (const key of EDITOR_ONLY) delete body[key]
    try {
      const res = doc ? await updateStudyMaterial(doc.id, body) : await createStudyMaterial(body)
      setDirty(false)
      navigate(fromCourse ? courseHome : `${base}/${res.doc.id}`, { replace: true, state: { saved: res.doc.status } })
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
              <Link to={fromCourse ? courseHome : fallbackBack} onClick={leave} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><ChevronLeft size={14} /> {fromCourse ? form.courseName || 'Course Material' : fallbackLabel}</Link>
            </span>
          </nav>
          <h1 className="page__title">{fromCourse ? (doc ? 'Edit lesson' : 'New lesson') : doc ? 'Edit note' : 'New note'}</h1>
          <p className="page__description">
            {doc ? `${statusOf(doc.status).label}. ` : ''}
            {teacher ? 'Your manager reviews notes before publishing them.' : 'Published notes appear on the portal, where students can read and print them.'}
          </p>
        </div>

        {/* Top Save / Publish Actions */}
        <div className="page__action" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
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
      </header>

      <Notice error={msg.error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />
      {doc?.status === 'rejected' && doc.rejectionReason && <Notice error={`Sent back: ${doc.rejectionReason}`} />}

      {/* 2-Column Split Studio: Left Content / Questions Workspace, Right Module Settings */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 20,
          alignItems: 'start',
        }}
      >
        <style>{`
          @media (min-width: 1080px) {
            .wf-studio-grid {
              grid-template-columns: minmax(0, 1fr) 370px !important;
            }
          }
          .wf-chrome-tabs::-webkit-scrollbar { height: 5px; }
          .wf-chrome-tabs::-webkit-scrollbar-thumb { background: #CBD5E1; border-radius: 999px; }
        `}</style>
        <div className="wf-studio-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 20, gridColumn: '1 / -1', alignItems: 'start' }}>
          {/* LEFT SIDE: Chrome-style Section Tabs + Rich Text Editor OR Dedicated Questions Mode */}
          <Card style={{ overflow: 'hidden', padding: 0 }}>
            {/* Chrome-style Top Bar: Section Tabs + '+' Add Section + Questions Mode Switch */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                gap: 8,
                background: '#E2E8F0',
                padding: '8px 10px 0',
                borderBottom: '1px solid #CBD5E1',
              }}
            >
              {/* Horizontally Scrollable Section Tabs (Chrome Browser Style) */}
              <div
                className="wf-chrome-tabs"
                role="tablist"
                aria-label="Module sections"
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: 4,
                  overflowX: 'auto',
                  flex: 1,
                  minWidth: 0,
                  paddingBottom: 0,
                }}
              >
                {sections.map((sec, idx) => {
                  const isActiveTab = leftMode === 'content' && idx === safeIdx
                  const label = sec.title?.trim() || `Section ${idx + 1}`
                  return (
                    <div
                      key={sec.id || idx}
                      role="tab"
                      aria-selected={isActiveTab}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        maxWidth: 210,
                        flexShrink: 0,
                        borderRadius: '10px 10px 0 0',
                        padding: '7px 10px',
                        fontSize: 12,
                        fontWeight: isActiveTab ? 700 : 500,
                        background: isActiveTab ? '#FFFFFF' : '#CBD5E1',
                        color: isActiveTab ? '#101D36' : '#475569',
                        border: isActiveTab ? '1px solid #CBD5E1' : '1px solid transparent',
                        borderBottom: isActiveTab ? '1px solid #FFFFFF' : '1px solid transparent',
                        marginBottom: isActiveTab ? -1 : 0,
                        cursor: 'pointer',
                      }}
                      onClick={() => {
                        setActiveSectionIdx(idx)
                        setLeftMode('content')
                      }}
                      title={label}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {idx + 1}. {label}
                      </span>
                      {sections.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Close ${label}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            requestRemoveSectionTab(idx)
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            border: 'none',
                            background: 'transparent',
                            color: '#64748B',
                            padding: 2,
                            borderRadius: 4,
                            cursor: 'pointer',
                          }}
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>
                  )
                })}

                {sections.length < MAX_SECTIONS && (
                  <button
                    type="button"
                    onClick={addSectionTab}
                    title="Add new section tab"
                    aria-label="Add section"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      flexShrink: 0,
                      border: 'none',
                      background: 'transparent',
                      color: '#101D36',
                      padding: '7px 10px',
                      fontSize: 12,
                      fontWeight: 700,
                      borderRadius: '8px 8px 0 0',
                      cursor: 'pointer',
                    }}
                  >
                    <Plus size={14} />
                    <span>Add Section</span>
                  </button>
                )}
              </div>

              {/* Dedicated Questions Focus Toggle */}
              <button
                type="button"
                onClick={() => setLeftMode((m) => (m === 'questions' ? 'content' : 'questions'))}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  flexShrink: 0,
                  marginBottom: 6,
                  padding: '6px 12px',
                  borderRadius: 8,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: leftMode === 'questions' ? '1px solid #101D36' : '1px solid #CBD5E1',
                  background: leftMode === 'questions' ? '#101D36' : '#FFFFFF',
                  color: leftMode === 'questions' ? '#35D0BA' : '#101D36',
                }}
              >
                <HelpCircle size={14} />
                <span>Questions ({form.questions.length})</span>
              </button>
            </div>

            {/* LEFT WORKSPACE BODY */}
            {leftMode === 'questions' ? (
              <div style={{ padding: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid #E2E8F0' }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#101D36' }}>
                      Practice Questions Workspace
                    </h2>
                    <p className="wf-muted" style={{ margin: '2px 0 0', fontSize: 12.5 }}>
                      Dedicated section at the end of this module. Focus here to add and organize questions.
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setLeftMode('content')}>
                    <BookOpen size={14} /> Back to Content
                  </Button>
                </div>

                <QuestionsField value={form.questions} onChange={(questions) => change({ questions })} />
              </div>
            ) : (
              <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Active Section Title & Order Bar */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '5px 10px',
                      borderRadius: 8,
                      background: '#101D36',
                      color: '#35D0BA',
                      fontSize: 12,
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    <Layers size={13} />
                    Section {safeIdx + 1} / {sections.length}
                  </span>
                  <input
                    className={inputCls}
                    style={{ flex: '1 1 220px', width: 'auto' }}
                    maxLength={200}
                    aria-label={`Section ${safeIdx + 1} title`}
                    value={activeSection?.title || ''}
                    onChange={(e) => updateSectionAt(safeIdx, { title: e.target.value })}
                    placeholder="Section / Topic title (e.g. What is C?)"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={safeIdx === 0}
                    onClick={() => moveSectionTab(safeIdx, -1)}
                    title="Move section left"
                    aria-label="Move section left"
                  >
                    <ArrowLeft size={14} />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={safeIdx >= sections.length - 1}
                    onClick={() => moveSectionTab(safeIdx, 1)}
                    title="Move section right"
                    aria-label="Move section right"
                  >
                    <ArrowRight size={14} />
                  </Button>
                  {sections.length > 1 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => requestRemoveSectionTab(safeIdx)}
                      title="Delete this section"
                      aria-label="Delete this section"
                    >
                      <Trash2 size={14} />
                    </Button>
                  )}
                </div>

                {/* 3-Mode Format Switcher: English | Hinglish | Quick Summary */}
                <div
                  role="tablist"
                  aria-label="Section content format"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                    padding: '6px 8px',
                    borderRadius: 10,
                    background: '#F1F5F9',
                    border: '1px solid #E2E8F0',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {SECTION_FORMATS.map((fmt) => {
                      const activeFmt = sectionFormat === fmt.key
                      const filled = hasSectionFormatContent(activeSection, fmt.field)
                      return (
                        <button
                          key={fmt.key}
                          type="button"
                          role="tab"
                          aria-selected={activeFmt}
                          onClick={() => setSectionFormat(fmt.key)}
                          title={fmt.hint}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '6px 12px',
                            borderRadius: 8,
                            border: activeFmt ? '1px solid #101D36' : '1px solid transparent',
                            background: activeFmt ? '#101D36' : 'transparent',
                            color: activeFmt ? '#FFFFFF' : '#334155',
                            fontSize: 12.5,
                            fontWeight: activeFmt ? 700 : 600,
                            cursor: 'pointer',
                          }}
                        >
                          <span
                            style={{
                              width: 7,
                              height: 7,
                              borderRadius: '9999px',
                              background: filled ? '#10B981' : activeFmt ? '#64748B' : '#CBD5E1',
                              flexShrink: 0,
                            }}
                          />
                          {fmt.label}
                        </button>
                      )
                    })}
                  </div>
                  <span style={{ fontSize: 11.5, color: '#64748B', paddingRight: 4 }}>
                    {(SECTION_FORMATS.find((f) => f.key === sectionFormat) || SECTION_FORMATS[0]).hint}
                  </span>
                </div>

                {/* Rich Text Editor for Active Section & Selected Format */}
                {(() => {
                  const fmt = SECTION_FORMATS.find((f) => f.key === sectionFormat) || SECTION_FORMATS[0]
                  return (
                    <NoteEditor
                      key={`${activeSection?.id || safeIdx}-${fmt.key}`}
                      value={activeSection?.[fmt.field] || ''}
                      onChange={(val) => updateSectionAt(safeIdx, { [fmt.field]: val })}
                    />
                  )
                })()}

                {/* English-only Audio + .srt Transcript Upload & Live Sync Preview */}
                {sectionFormat === 'english' && (
                  <SectionAudioSyncPanel
                    section={activeSection}
                    onUpdate={(patch) => updateSectionAt(safeIdx, patch)}
                  />
                )}
              </div>
            )}
          </Card>

          {/* RIGHT SIDE: Module Settings & Extra Options */}
          <Card style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #E2E8F0', paddingBottom: 10 }}>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#101D36' }}>
                Module Settings
              </h2>
              <Button
                size="sm"
                variant={leftMode === 'questions' ? 'primary' : 'outline'}
                onClick={() => setLeftMode((m) => (m === 'questions' ? 'content' : 'questions'))}
              >
                <HelpCircle size={13} /> {leftMode === 'questions' ? 'Edit Content' : `Questions (${form.questions.length})`}
              </Button>
            </div>

            {!teacher && !fromCourse && (
              <div className="toggle-group" role="group" aria-label="Category" style={{ alignSelf: 'flex-start' }}>
                {[['school', 'School (Class 1–10)'], ['course', 'Online course']].map(([key, label]) => (
                  <button key={key} type="button" className="toggle" data-state={form.track === key ? 'active' : undefined} aria-pressed={form.track === key} onClick={() => change({ track: key, chapterId: null })}>{label}</button>
                ))}
              </div>
            )}

            <FormRow label={fromCourse ? 'Lesson title *' : 'Note title *'}>
              <input className={inputCls} maxLength={240} value={form.title} onChange={fromCourse ? (e) => change({ title: e.target.value, chapterTitle: e.target.value }) : field('title')} placeholder={course ? 'e.g. Module 01: C Programming Language' : 'e.g. Real Numbers: complete chapter notes'} />
            </FormRow>

            {fromCourse ? (
              <p className="wf-muted" style={{ margin: 0, fontSize: 12.5 }}>Course: <strong>{form.courseName}</strong> · {form.courseCategory}.</p>
            ) : course ? (
              <>
                <FormRow label="Course category *">
                  <input className={inputCls} list="study-categories" maxLength={80} value={form.courseCategory} onChange={field('courseCategory')} placeholder="e.g. Coding" />
                </FormRow>
                <datalist id="study-categories">{COURSE_CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
                <FormRow label="Course name *">
                  <input className={inputCls} maxLength={120} value={form.courseName} onChange={field('courseName')} placeholder="e.g. C Programming" />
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
                  </div>
                )}
                <FormRow label="Chapter number">
                  <input className={inputCls} type="number" min={1} value={form.chapterNumber} onChange={field('chapterNumber')} />
                </FormRow>
              </>
            )}

            <FormRow label="Type">
              <select className={inputCls} value={form.contentType} onChange={field('contentType')}>
                {CONTENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </FormRow>

            <FormRow label="Short summary" hint="Shown in lists and search results.">
              <textarea className={inputCls} style={{ height: 68, resize: 'vertical' }} maxLength={2000} value={form.summary} onChange={field('summary')} />
            </FormRow>

            {!teacher && (
              <div className="wf-field" role="group" aria-label="Who can read this note">
                <span className="wf-field__label">Who can read it</span>
                <div className="toggle-group" style={{ alignSelf: 'flex-start' }}>
                  {ACCESS_LEVELS.map(([key, label]) => (
                    <button key={key} type="button" className="toggle" data-state={form.access === key ? 'active' : undefined} aria-pressed={form.access === key} onClick={() => change({ access: key })}>{label}</button>
                  ))}
                </div>
              </div>
            )}

            <FormRow label="Introduction" hint="Opening paragraph of the module.">
              <textarea className={inputCls} style={{ height: 72, resize: 'vertical' }} maxLength={2000} value={form.intro} onChange={field('intro')} />
            </FormRow>

            <LinesField label="What you will learn" hint="One point per line." value={form.learnPoints} onChange={(learnPoints) => change({ learnPoints })} placeholder={'How light travels\nWhy shadows form'} />

            <LinesField label="Key points" hint="Shown after the module. One per line." value={form.keyPoints} onChange={(keyPoints) => change({ keyPoints })} />

            <div className="wf-field" role="group" aria-label="Videos">
              <span className="wf-field__label">YouTube videos (Module level)</span>
              {form.videos.map((v, i) => (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 8, borderRadius: 8, background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                  <input className={inputCls} aria-label={`Video ${i + 1} link`} value={v.url} onChange={(e) => videoAt(i, 'url', e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input className={inputCls} style={{ flex: 1 }} aria-label={`Video ${i + 1} title`} maxLength={160} value={v.title} onChange={(e) => videoAt(i, 'title', e.target.value)} placeholder="Title (optional)" />
                    <Button size="sm" variant="ghost" aria-label={`Remove video ${i + 1}`} onClick={() => change({ videos: form.videos.filter((_, n) => n !== i) })}><Trash2 size={14} /></Button>
                  </div>
                </div>
              ))}
              {form.videos.length < 20 && <div><Button size="sm" variant="outline" onClick={() => change({ videos: [...form.videos, { url: '', title: '' }] })}><Plus size={14} /> Add video</Button></div>}
            </div>

            <SectionPlayerUploadPanel
              section={{ playerUrl: form.playerUrl, playerName: form.playerName }}
              onUpdate={(patch) => change(patch)}
            />

            {!teacher && !course && <SeoFields form={form} change={change} doc={doc} webBase={WEB_BASE} />}
          </Card>
        </div>
      </div>

      <ConfirmModal
        open={pendingDeleteIdx !== null}
        title="Delete section?"
        message={
          pendingDeleteIdx !== null
            ? `Are you sure you want to delete "${sections[pendingDeleteIdx]?.title?.trim() || `Section ${pendingDeleteIdx + 1}`}"? It will be permanently deleted when you save.`
            : ''
        }
        confirmLabel="Delete permanently"
        cancelLabel="Cancel"
        variant="danger"
        onClose={() => setPendingDeleteIdx(null)}
        onConfirm={() => {
          if (pendingDeleteIdx !== null) removeSectionTab(pendingDeleteIdx)
          setPendingDeleteIdx(null)
        }}
      />
    </div>
  )
}
