import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckSquare, ChevronLeft, Eye, FileText, Plus, Printer, Save, Sparkles, Trash2 } from 'lucide-react'
import { Badge, Button, Card, CardBody, CardHeader } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import RichTextEditor from '@/components/ui/RichTextEditor'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls } from '@/pages/admin/useLoad'
import {
  createMyPaper,
  createQuestionPaper,
  getQuestionPaper,
  listMyPapers,
  updateMyPaper,
  updateQuestionPaper,
} from '@/services/questionPaperService'
import ChapterPicker from './ChapterPicker'
import { OFFLINE_DEMO_PAPER } from './offlineSamplePaper'
import PaperSuggestions from './PaperSuggestions'
import { ACADEMIC_CLASSES, BOARDS, CATEGORY_OPTIONS, PAPER_TYPES, SUBJECT_SUGGESTIONS, TEST_CATEGORIES, TEST_TYPES, categoryInfo, categoryOf, currentSession, needsApproval, paperType, sessionOptions, statusInfo, subjectLine, testTypeLabel, typeInfo, writtenSections } from './paperMeta'
import { printQuestionPaper } from './printQuestionPaper'

const CLASS_OPTIONS = [
  'UKG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
  'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'All Classes',
]

const OBJECTIVE_SUBTYPES = [
  { value: 'mcq', label: 'MCQ (Single Choice)' },
  { value: 'multi_select', label: 'Multiple Select' },
  { value: 'true_false', label: 'True / False' },
  { value: 'rating_scale', label: 'Rating Scale (1–5)' },
]

const SUBJECTIVE_SUBTYPES = [
  { value: 'short_answer', label: 'Short Answer' },
  { value: 'long_answer', label: 'Long Answer' },
  { value: 'practical', label: 'Practical / Activity / Drawing' },
]

const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F']

const blankQuestion = (questionType = 'objective') => ({
  prompt: '',
  marks: questionType === 'subjective' ? 5 : 2,
  questionType,
  subType: questionType === 'objective' ? 'mcq' : 'short_answer',
  options: questionType === 'objective' ? ['', '', '', ''] : [],
  correctOptions: [],
  answerLines: 4,
  rubric: '',
})

const defaultSections = () => [
  { category: 'psychology', title: 'Section A: Psychology & IQ Assessment', instructions: '', questions: [blankQuestion('objective')] },
  { category: 'interest', title: 'Section B: Interest & Aptitude', instructions: '', questions: [blankQuestion('objective')] },
  { category: 'creativity', title: 'Section C: Creativity & Reasoning', instructions: '', questions: [blankQuestion('subjective')] },
  { category: 'academic', title: 'Section D: Academic Core Check', instructions: '', questions: [blankQuestion('objective')] },
]

const typedSection = (category) => ({
  category,
  title: `Section A: ${typeInfo(category).label}`,
  instructions: '',
  questions: [blankQuestion(category === 'creativity' ? 'subjective' : 'objective')],
})

const sectionsForType = (type) => (type === 'combined' ? defaultSections() : [typedSection(type)])

const academicSection = (index = 0) => ({
  category: 'academic',
  title: `Section ${String.fromCharCode(65 + index)}`,
  instructions: '',
  questions: [blankQuestion('objective')],
})

const blankForm = (testCategory = 'growth_checkup', type = 'combined') => {
  const academic = testCategory === 'academic'
  return {
    testCategory,
    testType: 'weekly',
    academicSession: currentSession(),
    code: '',
    title: '',
    studentClass: 'Class 7',
    board: '',
    subject: '',
    chapters: [],
    topic: '',
    mode: 'physical',
    status: 'draft',
    durationMinutes: academic ? 30 : 45,
    // Empty for academic papers: the total then follows the questions.
    totalMarks: academic ? '' : 100,
    instructions: '',
    paperType: type,
    sections: academic ? [academicSection()] : sectionsForType(type),
  }
}

function docToForm(doc) {
  return {
    testCategory: categoryOf(doc),
    testType: doc.testType || 'weekly',
    academicSession: doc.academicSession || currentSession(),
    code: doc.code || '',
    title: doc.title || '',
    studentClass: doc.studentClass || 'Class 7',
    board: doc.board || '',
    subject: doc.subject || '',
    chapters: (doc.chapters || []).map((c) => (typeof c === 'object' ? c.id : c)),
    topic: doc.topic || '',
    paperType: paperType(doc),
    mode: doc.mode || 'physical',
    status: doc.status || 'draft',
    durationMinutes: Number(doc.durationMinutes || 45),
    totalMarks: Number(doc.totalMarks || 100),
    instructions: doc.instructions || '',
    sections: Array.isArray(doc.sections) && doc.sections.length
      ? doc.sections.map((s) => ({
          category: s.category || 'academic',
          title: s.title || '',
          instructions: s.instructions || '',
          questions: Array.isArray(s.questions) && s.questions.length
            ? s.questions.map((q) => {
                const qType = q.questionType === 'subjective' || ['short_answer', 'long_answer', 'practical'].includes(q.subType || q.pattern)
                  ? 'subjective'
                  : 'objective'
                const opts = Array.isArray(q.options) && q.options.length
                  ? q.options
                  : qType === 'objective'
                    ? ['', '', '', '']
                    : []
                return {
                  prompt: q.prompt || '',
                  marks: Number(q.marks ?? 2),
                  questionType: qType,
                  subType: q.subType || q.pattern || (qType === 'objective' ? 'mcq' : 'short_answer'),
                  options: opts,
                  correctOptions: Array.isArray(q.correctOptions) ? q.correctOptions : [],
                  answerLines: Number(q.answerLines || 4),
                  rubric: q.rubric || q.answerKey || '',
                }
              })
            : [blankQuestion('objective')],
        }))
      : defaultSections(),
  }
}

const copyOf = (doc) => ({ ...docToForm(doc), code: '', title: `${doc.title} (copy)`.slice(0, 160), status: 'draft' })

/** The teacher has no single-paper endpoint: their list already carries every paper in full. */
async function loadOwnPaper(id) {
  const res = await listMyPapers()
  const doc = res?.docs?.find((p) => String(p.id) === String(id) && p.mine)
  if (!doc) throw new Error('Question paper not found.')
  return { doc }
}

/** `teacher`: a teacher writing their own paper; the server decides if it needs approval. */
export default function QuestionPaperEditor({ teacher = false }) {
  const listPath = teacher ? '/teacher/test-papers' : '/admin/question-papers'
  const { state: routeState } = useLocation()
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [reviewNote, setReviewNote] = useState('')
  const [form, setForm] = useState(() => {
    // "Make a copy" starts a new paper from an existing one.
    if (routeState?.copy) return copyOf(routeState.copy)
    const asked = searchParams.get('type')
    const wanted = searchParams.get('category') || (teacher ? 'academic' : 'growth_checkup')
    const category = wanted === 'academic' ? 'academic' : 'growth_checkup'
    const base = blankForm(category, PAPER_TYPES.some((t) => t.value === asked) ? asked : 'combined')
    if (category === 'academic') {
      const board = searchParams.get('board') || ''
      const studentClass = searchParams.get('studentClass') || ''
      const subject = searchParams.get('subject') || ''
      const chapter = searchParams.get('chapter') || ''
      const testType = searchParams.get('testType') || ''
      const title = searchParams.get('title') || ''
      if (board) base.board = board
      if (studentClass) base.studentClass = studentClass
      if (subject) base.subject = subject
      if (chapter) base.chapters = [chapter]
      if (testType && TEST_TYPES.some((t) => t.value === testType)) base.testType = testType
      if (title) base.title = title
    }
    return base
  })
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [msg, setMsg] = useState({ error: '', success: '' })

  useEffect(() => {
    if (!isEdit) return undefined
    let active = true
    ;(teacher ? loadOwnPaper(id) : getQuestionPaper(id))
      .then((res) => {
        if (!active) return
        const doc = res?.doc || res
        if (doc) {
          setForm(docToForm(doc))
          setReviewNote(doc.status === 'rejected' ? doc.reviewNote || '' : '')
        }
      })
      .catch((err) => {
        if (active) setMsg({ error: err?.message || 'Failed to load question paper.', success: '' })
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [id, isEdit, teacher])

  const summary = useMemo(() => {
    let totalQuestions = 0
    let objectiveCount = 0
    let subjectiveCount = 0
    let calculatedMarks = 0

    for (const s of form.sections) {
      for (const q of s.questions) {
        if (!String(q.prompt || '').replace(/<[^>]*>/g, '').trim()) continue
        totalQuestions += 1
        if (q.questionType === 'subjective') subjectiveCount += 1
        else objectiveCount += 1
        calculatedMarks += Math.max(0, Number(q.marks || 0))
      }
    }
    return { totalQuestions, objectiveCount, subjectiveCount, calculatedMarks }
  }, [form.sections])

  const isAcademic = form.testCategory === 'academic'
  // Academic papers are written in class, but the teacher still needs the answer key.
  const isOfflineOnly = !isAcademic && form.mode === 'physical'

  const updateSection = (sIdx, patch) => {
    setForm((prev) => {
      const sections = [...prev.sections]
      sections[sIdx] = { ...sections[sIdx], ...patch }
      return { ...prev, sections }
    })
  }

  const updateQuestion = (sIdx, qIdx, patch) => {
    setForm((prev) => {
      const sections = [...prev.sections]
      const questions = [...sections[sIdx].questions]
      questions[qIdx] = { ...questions[qIdx], ...patch }
      sections[sIdx] = { ...sections[sIdx], questions }
      return { ...prev, sections }
    })
  }

  // Switching type never throws away a written question: those sections move to the chosen category.
  const changeType = (type) => {
    setForm((prev) => {
      const written = writtenSections(prev.sections)
      if (type !== 'combined') {
        const sections = written.length ? written.map((s) => ({ ...s, category: type })) : [typedSection(type)]
        return { ...prev, paperType: type, sections }
      }
      if (!written.length) return { ...prev, paperType: type, sections: defaultSections() }
      const used = new Set(written.map((s) => s.category))
      return { ...prev, paperType: type, sections: [...written, ...defaultSections().filter((s) => !used.has(s.category))] }
    })
  }

  const inReview = !teacher && form.status === 'pending_review'
  const isCombined = form.paperType === 'combined'
  const newCategory = isCombined ? 'academic' : form.paperType

  // Only offered before the first save. Written questions are carried over.
  const changeCategory = (testCategory) => {
    setForm((prev) => {
      if (prev.testCategory === testCategory) return prev
      const fresh = blankForm(testCategory)
      const written = writtenSections(prev.sections)
      const sections = written.length ? written.map((s) => ({ ...s, category: 'academic' })) : fresh.sections
      return {
        ...fresh,
        code: prev.code,
        title: prev.title,
        instructions: prev.instructions,
        studentClass: ACADEMIC_CLASSES.includes(prev.studentClass) ? prev.studentClass : fresh.studentClass,
        paperType: testCategory === 'academic' || !written.length ? fresh.paperType : 'academic',
        sections,
      }
    })
  }

  const addSection = () =>
    setForm((prev) => ({
      ...prev,
      sections: [
        ...prev.sections,
        isAcademic
          ? academicSection(prev.sections.length)
          : { category: newCategory, title: `Section ${String.fromCharCode(65 + prev.sections.length)}: ${typeInfo(newCategory).label}`, instructions: '', questions: [blankQuestion('objective')] },
      ],
    }))

  const handleSave = async (overrideStatus) => {
    setSaving(true)
    setMsg({ error: '', success: '' })
    try {
      const code = form.code.trim().toUpperCase()
      const title = form.title.trim()
      if (!teacher && !code) throw new Error('Paper Code is required (e.g. WF-C7-01).')
      if (!title) throw new Error('Paper Title is required.')
      if (isAcademic && !form.subject.trim()) throw new Error('Subject is required for an academic paper.')
      if (isAcademic && overrideStatus === 'published' && !form.board) throw new Error('Choose the board of this paper.')

      const nextStatus = overrideStatus || form.status
      const payload = {
        code,
        title,
        studentClass: form.studentClass,
        testCategory: form.testCategory,
        ...(isAcademic
          ? { testType: form.testType, academicSession: form.academicSession, board: form.board, subject: form.subject.trim(), chapters: form.chapters, topic: form.topic.trim() }
          : {}),
        mode: isAcademic ? 'both' : form.mode,
        status: nextStatus,
        durationMinutes: Number(form.durationMinutes || 45),
        totalMarks: Number(form.totalMarks || summary.calculatedMarks || 100),
        instructions: form.instructions,
        sections: (writtenSections(form.sections).length ? writtenSections(form.sections) : form.sections).map((s) => ({
          category: s.category,
          title: s.title.trim() || (isAcademic ? 'Section' : s.category),
          pattern: s.questions[0]?.subType || 'mixed',
          instructions: s.instructions.trim(),
          questions: s.questions
            .filter((q) => String(q.prompt || '').replace(/<[^>]*>/g, '').trim())
            .map((q) => ({
              prompt: q.prompt,
              marks: Math.max(0, Number(q.marks || 0)),
              questionType: q.questionType,
              subType: q.subType,
              pattern: q.subType,
              options: q.questionType === 'objective' ? q.options.map((o) => o.trim()).filter(Boolean) : [],
              correctOptions: !isOfflineOnly && q.questionType === 'objective' ? q.correctOptions : [],
              answerLines: q.questionType === 'subjective' ? Number(q.answerLines || 4) : 1,
              rubric: q.rubric.trim(),
            })),
        })),
      }

      if (teacher) {
        const body = { ...payload, code: undefined, status: undefined, submit: overrideStatus === 'published' }
        const res = isEdit ? await updateMyPaper(id, body) : await createMyPaper(body)
        const saved = res.doc
        const text = saved.status === 'pending_review'
          ? `“${saved.title}” sent to the Assessment Manager for approval.`
          : saved.status === 'published' ? `“${saved.title}” is ready. You can take the test now.` : `“${saved.title}” saved as a draft.`
        navigate(listPath, { state: { success: text } })
        return
      }

      if (isEdit) {
        await updateQuestionPaper(id, payload)
        setForm((prev) => ({ ...prev, status: nextStatus, code, paperType: paperType(payload) }))
        setMsg({ error: '', success: `Question paper ${code} updated.` })
      } else {
        const res = await createQuestionPaper(payload)
        const createdId = res?.doc?.id
        setMsg({ error: '', success: `Question paper ${code} created.` })
        if (createdId) {
          navigate(`/admin/question-papers/${createdId}/edit`, { replace: true })
        }
      }
    } catch (err) {
      setMsg({ error: err?.message || 'Failed to save question paper.', success: '' })
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <PageLoader label="Loading question paper studio…" />

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <nav className="breadcrumb mb-2">
            <span className="breadcrumb__item">
              <button
                type="button"
                onClick={() => navigate(listPath)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'transparent', border: 0, cursor: 'pointer', color: '#475569', padding: 0, fontSize: 13 }}
              >
                <ChevronLeft size={14} /> {teacher ? 'Test Papers' : 'Question Papers'}
              </button>
            </span>
            <span className="breadcrumb__item" aria-current="page">
              {isEdit ? form.code || `Paper #${id}` : 'Create Question Paper'}
            </span>
          </nav>
          <h1 className="page__title">{isEdit ? 'Edit' : 'Create'} {categoryInfo(form.testCategory).label} Paper</h1>
          <p className="page__description">{categoryInfo(form.testCategory).desc}.</p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {!isAcademic && !teacher && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setForm({ ...blankForm('growth_checkup'), ...structuredClone(OFFLINE_DEMO_PAPER), paperType: 'combined' })
                setMsg({ error: '', success: 'Offline demo question paper loaded (Class 7 · 4 sections · 18 questions). Review, Print Preview, or Save.' })
              }}
            >
              <Sparkles size={15} style={{ marginRight: 6 }} />
              Fill Offline Demo
            </Button>
          )}
          <Button type="button" variant="outline" onClick={() => setPreviewOpen(true)}>
            <Eye size={15} style={{ marginRight: 6 }} />
            Print Preview
          </Button>
          <Button type="button" variant="outline" onClick={() => handleSave(inReview ? undefined : 'draft')} loading={saving}>
            {inReview ? 'Save changes' : 'Save Draft'}
          </Button>
          <Button type="button" variant="primary" onClick={() => handleSave('published')} loading={saving}>
            <Save size={15} style={{ marginRight: 6 }} />
            {teacher && needsApproval(form) ? 'Send for Approval' : inReview ? 'Approve & Publish' : isEdit ? 'Update & Publish' : 'Publish Paper'}
          </Button>
        </div>
      </header>

      <Notice error={msg.error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />

      {teacher && (
        <p style={{ margin: '0 0 14px', padding: '10px 14px', borderRadius: 10, fontSize: 13, background: needsApproval(form) ? '#eff6ff' : '#f0fdf4', border: `1px solid ${needsApproval(form) ? '#bfdbfe' : '#bbf7d0'}` }}>
          {needsApproval(form)
            ? 'Half yearly and annual papers need the Assessment Manager’s approval. You can take the test after it is approved.'
            : 'No approval needed. Publish it and take the test with your students. Only you see it until you send it to the library.'}
        </p>
      )}
      {reviewNote && (
        <p style={{ margin: '0 0 14px', padding: '10px 14px', borderRadius: 10, fontSize: 13, background: '#fef2f2', border: '1px solid #fecaca' }}>
          <b>Sent back by the Assessment Manager:</b> {reviewNote}
        </p>
      )}

      {teacher && !isEdit && <PaperSuggestions form={form} onCopy={(p) => { setForm(copyOf(p)); setMsg({ error: '', success: `Copied “${p.title}”. Change the questions and save it as your paper.` }) }} />}

      {!isEdit && !teacher && (
        <div role="radiogroup" aria-label="Paper category" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12, marginBottom: 16 }}>
          {TEST_CATEGORIES.map((c) => {
            const on = form.testCategory === c.value
            return (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => changeCategory(c.value)}
                style={{ textAlign: 'left', padding: '12px 16px', borderRadius: 12, cursor: 'pointer', background: on ? '#eff6ff' : '#fff', border: `2px solid ${on ? 'var(--color-primary)' : '#e2e8f0'}` }}
              >
                <div style={{ fontWeight: 700, fontSize: 14, color: '#0f172a' }}>{c.label}</div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{c.desc}</div>
              </button>
            )
          })}
        </div>
      )}

      <div className="wf-portal-grid">
        {/* Left: WordPress / Article-style Main Editor */}
        <div className="wf-portal-main" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <CardBody style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 6 }}>
                  Question Paper Title *
                </label>
                <input
                  className={inputCls}
                  style={{ fontSize: 18, fontWeight: 700, padding: '12px 14px', width: '100%' }}
                  placeholder={isAcademic ? 'e.g. Class 7 Maths Weekly Test: Fractions' : 'e.g. Class 7 Comprehensive Baseline Assessment (2026)'}
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 6 }}>
                  General Instructions for Student / Invigilator
                </label>
                <RichTextEditor
                  value={form.instructions}
                  onChange={(html) => setForm((prev) => ({ ...prev, instructions: html }))}
                  placeholder="Write general exam instructions, time rules, marking scheme, etc..."
                  minHeight={84}
                />
              </div>
            </CardBody>
          </Card>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
              Sections ({form.sections.length}) · {summary.totalQuestions} Questions
            </h2>
            <Button type="button" size="sm" variant="outline" onClick={addSection}>
              <Plus size={14} style={{ marginRight: 5 }} />Add Section
            </Button>
          </div>

          {form.sections.map((sec, sIdx) => (
            <Card key={sIdx}>
              <CardHeader style={{ padding: '14px 18px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', width: '100%' }}>
                  {isAcademic ? null : isCombined ? (
                    <select
                      className={inputCls}
                      style={{ width: 165, fontWeight: 600 }}
                      value={sec.category}
                      onChange={(e) => updateSection(sIdx, { category: e.target.value })}
                      aria-label="Section category"
                    >
                      {CATEGORY_OPTIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  ) : (
                    <Badge size="sm" variant={typeInfo(sec.category).variant}>{typeInfo(sec.category).label}</Badge>
                  )}
                  <input
                    className={inputCls}
                    style={{ flex: '1 1 240px', fontWeight: 700 }}
                    value={sec.title}
                    onChange={(e) => updateSection(sIdx, { title: e.target.value })}
                    placeholder={isAcademic ? 'Section title (e.g. Section A: Short answers)' : 'Section title (e.g. Section A: Psychology & IQ)'}
                  />
                  {form.sections.length > 1 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          sections: prev.sections.filter((_, i) => i !== sIdx),
                        }))
                      }
                    >
                      <Trash2 size={14} style={{ color: '#dc2626' }} />
                    </Button>
                  )}
                </div>
              </CardHeader>

              <CardBody style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <input
                  className={inputCls}
                  style={{ width: '100%', fontSize: 12.5 }}
                  value={sec.instructions}
                  onChange={(e) => updateSection(sIdx, { instructions: e.target.value })}
                  placeholder="Section instructions (optional, e.g. Attempt all questions in this section)"
                />

                {sec.questions.map((qItem, qIdx) => {
                  const isObj = qItem.questionType === 'objective'
                  const subTypeOptions = isObj ? OBJECTIVE_SUBTYPES : SUBJECTIVE_SUBTYPES
                  return (
                    <div
                      key={qIdx}
                      style={{
                        border: '1px solid #cbd5e1',
                        borderRadius: 12,
                        padding: 14,
                        background: '#ffffff',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12,
                      }}
                    >
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                          <Badge size="sm" variant="info">Q{qIdx + 1}</Badge>
                          <div style={{ display: 'inline-flex', borderRadius: 8, border: '1px solid #cbd5e1', overflow: 'hidden' }}>
                            {[
                              { id: 'objective', label: 'Objective' },
                              { id: 'subjective', label: 'Subjective' },
                            ].map((tOpt) => (
                              <button
                                key={tOpt.id}
                                type="button"
                                onClick={() =>
                                  updateQuestion(sIdx, qIdx, {
                                    questionType: tOpt.id,
                                    subType: tOpt.id === 'objective' ? 'mcq' : 'short_answer',
                                    options: tOpt.id === 'objective' ? (qItem.options?.length ? qItem.options : ['', '', '', '']) : [],
                                    correctOptions: [],
                                  })
                                }
                                style={{
                                  padding: '5px 12px',
                                  fontSize: 12,
                                  fontWeight: 600,
                                  border: 0,
                                  cursor: 'pointer',
                                  background: qItem.questionType === tOpt.id ? 'var(--color-primary, #338a84)' : 'var(--color-surface-2, #f8fafc)',
                                  color: qItem.questionType === tOpt.id ? '#ffffff' : 'var(--color-muted-foreground, #475569)',
                                }}
                              >
                                {tOpt.label}
                              </button>
                            ))}
                          </div>
                          <select
                            className={inputCls}
                            style={{ width: 175 }}
                            value={qItem.subType}
                            onChange={(e) => {
                              const nextSub = e.target.value
                              const patch = { subType: nextSub }
                              if (nextSub === 'true_false') {
                                patch.options = ['True', 'False']
                                patch.correctOptions = []
                              } else if (nextSub === 'rating_scale') {
                                patch.options = ['1 (Strongly Disagree)', '2', '3 (Neutral)', '4', '5 (Strongly Agree)']
                                patch.correctOptions = []
                              } else if (isObj && (!qItem.options || qItem.options.length < 2)) {
                                patch.options = ['', '', '', '']
                              }
                              updateQuestion(sIdx, qIdx, patch)
                            }}
                          >
                            {subTypeOptions.map((st) => <option key={st.value} value={st.value}>{st.label}</option>)}
                          </select>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <label style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>Marks:</label>
                          <input
                            type="number"
                            min="0"
                            className={inputCls}
                            style={{ width: 70 }}
                            value={qItem.marks}
                            onChange={(e) => updateQuestion(sIdx, qIdx, { marks: e.target.value })}
                          />
                          {sec.questions.length > 1 && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                updateSection(sIdx, {
                                  questions: sec.questions.filter((_, i) => i !== qIdx),
                                })
                              }
                            >
                              <Trash2 size={14} style={{ color: '#dc2626' }} />
                            </Button>
                          )}
                        </div>
                      </div>

                      <RichTextEditor
                        value={qItem.prompt}
                        onChange={(html) => updateQuestion(sIdx, qIdx, { prompt: html })}
                        placeholder={`Write Question ${qIdx + 1} here (supports bold, lists, math symbols)...`}
                        minHeight={80}
                      />

                      {isObj ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, background: '#f8fafc', padding: 12, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>
                              Options ({qItem.options.length})
                              {isOfflineOnly
                                ? ' · Offline Print Mode (No auto-check answer needed)'
                                : ' · Select correct answer(s) for Online auto-check'}
                            </span>
                            {qItem.options.length < 6 && (
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={() => updateQuestion(sIdx, qIdx, { options: [...qItem.options, ''] })}
                              >
                                + Add Option
                              </Button>
                            )}
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 8 }}>
                            {qItem.options.map((opt, oIdx) => {
                              const isCorrect = (qItem.correctOptions || []).includes(oIdx)
                              return (
                                <div key={oIdx} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  {!isOfflineOnly && (
                                    <button
                                      type="button"
                                      title="Mark as correct answer"
                                      onClick={() => {
                                        const cur = qItem.correctOptions || []
                                        const next = qItem.subType === 'multi_select'
                                          ? (cur.includes(oIdx) ? cur.filter((x) => x !== oIdx) : [...cur, oIdx])
                                          : (cur.includes(oIdx) ? [] : [oIdx])
                                        updateQuestion(sIdx, qIdx, { correctOptions: next })
                                      }}
                                      style={{
                                        width: 24,
                                        height: 24,
                                        borderRadius: 6,
                                        border: `1px solid ${isCorrect ? '#16a34a' : '#cbd5e1'}`,
                                        background: isCorrect ? '#16a34a' : '#fff',
                                        color: isCorrect ? '#fff' : '#64748b',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        cursor: 'pointer',
                                        flexShrink: 0,
                                      }}
                                    >
                                      <CheckSquare size={13} />
                                    </button>
                                  )}
                                  <span style={{ fontWeight: 700, fontSize: 12, color: '#475569', width: 18 }}>
                                    {OPTION_LABELS[oIdx] || oIdx + 1}.
                                  </span>
                                  <input
                                    className={inputCls}
                                    style={{ flex: 1 }}
                                    placeholder={`Option ${OPTION_LABELS[oIdx] || oIdx + 1}`}
                                    value={opt}
                                    onChange={(e) => {
                                      const nextOpts = [...qItem.options]
                                      nextOpts[oIdx] = e.target.value
                                      updateQuestion(sIdx, qIdx, { options: nextOpts })
                                    }}
                                  />
                                  {qItem.options.length > 2 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nextOpts = qItem.options.filter((_, i) => i !== oIdx)
                                        const nextCorrect = (qItem.correctOptions || [])
                                          .filter((c) => c !== oIdx)
                                          .map((c) => (c > oIdx ? c - 1 : c))
                                        updateQuestion(sIdx, qIdx, { options: nextOpts, correctOptions: nextCorrect })
                                      }}
                                      style={{ background: 'transparent', border: 0, cursor: 'pointer', color: '#94a3b8', padding: 2 }}
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, background: '#f8fafc', padding: 12, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                          <div style={{ minWidth: 160 }}>
                            <label style={{ fontSize: 11.5, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
                              Print Answer Lines (Offline)
                            </label>
                            <select
                              className={inputCls}
                              value={qItem.answerLines}
                              onChange={(e) => updateQuestion(sIdx, qIdx, { answerLines: Number(e.target.value) })}
                            >
                              {[2, 3, 4, 6, 8, 10].map((n) => (
                                <option key={n} value={n}>{n} Blank Lines</option>
                              ))}
                            </select>
                          </div>
                          <div style={{ flex: '1 1 260px' }}>
                            <label style={{ fontSize: 11.5, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
                              Evaluation Rubric / Expected Key Points (Optional)
                            </label>
                            <input
                              className={inputCls}
                              style={{ width: '100%' }}
                              placeholder="Key points for the teacher to check..."
                              value={qItem.rubric}
                              onChange={(e) => updateQuestion(sIdx, qIdx, { rubric: e.target.value })}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => updateSection(sIdx, { questions: [...sec.questions, blankQuestion('objective')] })}
                  >
                    <Plus size={14} style={{ marginRight: 4 }} />Add Objective Question
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => updateSection(sIdx, { questions: [...sec.questions, blankQuestion('subjective')] })}
                  >
                    <Plus size={14} style={{ marginRight: 4 }} />Add Subjective Question
                  </Button>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>

        {/* Right: WordPress-style Paper Settings & Publish Sidebar */}
        <div className="wf-portal-side" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <CardHeader>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FileText size={17} style={{ color: 'var(--color-primary)' }} />
                <h3 className="card__title">Paper Settings</h3>
              </div>
            </CardHeader>
            <CardBody style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              {!isAcademic && (
                <FormRow label="Assessment Area *" hint={typeInfo(form.paperType).desc}>
                  <select className={inputCls} value={form.paperType} onChange={(e) => changeType(e.target.value)}>
                    {PAPER_TYPES.map((t) => <option key={t.value} value={t.value}>{t.value === 'combined' ? 'Combined (all areas)' : `Only ${t.label}`}</option>)}
                  </select>
                </FormRow>
              )}
              {!teacher && (
                <FormRow label="Paper Code *">
                  <input
                    className={inputCls}
                    value={form.code}
                    onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value }))}
                    placeholder="e.g. WF-C7-01"
                  />
                </FormRow>
              )}
              <FormRow label="Class *">
                <select
                  className={inputCls}
                  value={form.studentClass}
                  onChange={(e) => setForm((prev) => ({ ...prev, studentClass: e.target.value, chapters: [] }))}
                >
                  {(isAcademic || teacher ? ACADEMIC_CLASSES : CLASS_OPTIONS).map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </FormRow>
              {isAcademic ? (
                <>
                  <FormRow label="Board *">
                    <select className={inputCls} value={form.board} onChange={(e) => setForm((prev) => ({ ...prev, board: e.target.value, chapters: [] }))}>
                      <option value="">Choose board</option>
                      {BOARDS.map((b) => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </FormRow>
                  <FormRow label="Subject *">
                    <input
                      className={inputCls}
                      list="paper-subjects"
                      maxLength={60}
                      value={form.subject}
                      onChange={(e) => setForm((prev) => ({ ...prev, subject: e.target.value, chapters: [] }))}
                      placeholder="e.g. Mathematics"
                    />
                    <datalist id="paper-subjects">{SUBJECT_SUGGESTIONS.map((x) => <option key={x} value={x} />)}</datalist>
                  </FormRow>
                  <ChapterPicker teacher={teacher} board={form.board} studentClass={form.studentClass} subject={form.subject} testType={form.testType} value={form.chapters} onChange={(chapters) => setForm((prev) => ({ ...prev, chapters }))} />
                  <FormRow label="Topic note" hint="Optional. For example one topic inside the chapter.">
                    <input
                      className={inputCls}
                      maxLength={120}
                      value={form.topic}
                      onChange={(e) => setForm((prev) => ({ ...prev, topic: e.target.value }))}
                      placeholder="e.g. Fractions"
                    />
                  </FormRow>
                  <FormRow label="Test Type *">
                    <select className={inputCls} value={form.testType} onChange={(e) => setForm((prev) => ({ ...prev, testType: e.target.value }))}>
                      {TEST_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </FormRow>
                  <FormRow label="Academic Session *">
                    <select className={inputCls} value={form.academicSession} onChange={(e) => setForm((prev) => ({ ...prev, academicSession: e.target.value }))}>
                      {[...new Set([...sessionOptions(), form.academicSession])].sort().map((x) => <option key={x} value={x}>{x}</option>)}
                    </select>
                  </FormRow>
                </>
              ) : (
                <FormRow
                  label="Test Mode"
                  hint={isOfflineOnly ? 'Offline mode: clean printable options without auto-check keys.' : 'Online/Both mode: mark correct answers for auto-grading.'}
                >
                  <select
                    className={inputCls}
                    value={form.mode}
                    onChange={(e) => setForm((prev) => ({ ...prev, mode: e.target.value }))}
                  >
                    <option value="physical">Offline (Printable Paper)</option>
                    <option value="digital">Online (Google-Form Style)</option>
                    <option value="both">Both (Offline &amp; Online)</option>
                  </select>
                </FormRow>
              )}
              <FormRow label="Duration (minutes)">
                <input
                  type="number"
                  min="5"
                  max="240"
                  className={inputCls}
                  value={form.durationMinutes}
                  onChange={(e) => setForm((prev) => ({ ...prev, durationMinutes: e.target.value }))}
                />
              </FormRow>
              <FormRow label="Total Marks" hint={`Calculated from questions: ${summary.calculatedMarks} marks. Leave empty to use this.`}>
                <input
                  type="number"
                  min="1"
                  max="500"
                  className={inputCls}
                  placeholder={String(summary.calculatedMarks)}
                  value={form.totalMarks}
                  onChange={(e) => setForm((prev) => ({ ...prev, totalMarks: e.target.value }))}
                />
              </FormRow>
              {!teacher && <FormRow label="Publish Status">
                <select
                  className={inputCls}
                  value={form.status}
                  onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published (Ready to Assign)</option>
                  <option value="archived">Archived</option>
                  {['pending_review', 'rejected'].includes(form.status) && <option value={form.status}>{statusInfo(form.status).label}</option>}
                </select>
              </FormRow>}
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <h3 className="card__title">Paper Summary</h3>
            </CardHeader>
            <CardBody style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="wf-muted">Total Questions</span>
                <strong>{summary.totalQuestions}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="wf-muted">Objective</span>
                <strong>{summary.objectiveCount}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="wf-muted">Subjective</span>
                <strong>{summary.subjectiveCount}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: 8 }}>
                <span className="wf-muted">Calculated Marks</span>
                <strong>{summary.calculatedMarks}</strong>
              </div>
              <Button type="button" variant="outline" className="w-full" style={{ marginTop: 6 }} onClick={() => navigate(listPath)}>
                <ArrowLeft size={14} style={{ marginRight: 6 }} />Back to List
              </Button>
            </CardBody>
          </Card>
        </div>
      </div>

      {previewOpen && (
        <Modal
          wide
          title={`Print Preview — ${form.code || 'DRAFT'}`}
          description={`${form.title || 'Untitled Question Paper'} · ${form.studentClass}`}
          onClose={() => setPreviewOpen(false)}
        >
          <div style={{ maxHeight: 520, overflowY: 'auto', padding: 18, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10 }}>
            <div style={{ borderBottom: '2px solid #0f172a', paddingBottom: 12, marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#475569' }}>
                  Wellfind Academic · Assessment Paper
                </div>
                <h2 style={{ margin: '4px 0 2px', fontSize: 18 }}>{form.title || 'Untitled Question Paper'}</h2>
                <div style={{ fontSize: 12, color: '#475569' }}>
                  Code: <b>{form.code || '—'}</b> · Class: <b>{form.studentClass}</b>{isAcademic ? <>{subjectLine(form) && <> · <b>{subjectLine(form)}</b></>} · <b>{testTypeLabel(form.testType)} test</b> · Session <b>{form.academicSession}</b></> : <> · Mode: <b style={{ textTransform: 'capitalize' }}>{form.mode}</b></>}
                </div>
              </div>
              <div style={{ textAlign: 'right', fontSize: 12 }}>
                <div>Time: <b>{form.durationMinutes} mins</b></div>
                <div>Max Marks: <b>{form.totalMarks || summary.calculatedMarks}</b></div>
              </div>
            </div>

            {form.instructions && (
              <div
                style={{ fontSize: 12.5, background: '#f8fafc', padding: '8px 12px', borderRadius: 8, marginBottom: 14, border: '1px solid #e2e8f0' }}
                dangerouslySetInnerHTML={{ __html: form.instructions }}
              />
            )}

            {form.sections.map((sec, sIdx) => (
              <div key={sIdx} style={{ marginBottom: 18 }}>
                <div style={{ fontWeight: 700, fontSize: 14, borderBottom: '1px solid #cbd5e1', paddingBottom: 4, marginBottom: 10, display: 'flex', justifyContent: 'space-between' }}>
                  <span>{sec.title}</span>
                  {!isAcademic && <span style={{ fontSize: 11.5, color: '#64748b', textTransform: 'capitalize' }}>{sec.category}</span>}
                </div>
                {sec.instructions && <p style={{ fontSize: 12, color: '#475569', marginTop: 0 }}>{sec.instructions}</p>}
                <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13 }}>
                  {sec.questions
                    .filter((q) => String(q.prompt || '').replace(/<[^>]*>/g, '').trim())
                    .map((qItem, qIdx) => (
                      <li key={qIdx}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                          <div dangerouslySetInnerHTML={{ __html: qItem.prompt }} />
                          <span style={{ fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', color: '#475569' }}>
                            [{qItem.marks} marks]
                          </span>
                        </div>
                        {qItem.questionType === 'objective' ? (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 16px', marginTop: 6, fontSize: 12.5 }}>
                            {qItem.options.filter(Boolean).map((opt, oIdx) => (
                              <div key={oIdx}>
                                <b>({OPTION_LABELS[oIdx] || oIdx + 1})</b> {opt}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 16 }}>
                            {Array.from({ length: Number(qItem.answerLines || 4) }).map((_, lIdx) => (
                              <div key={lIdx} style={{ borderBottom: '1px dashed #cbd5e1', height: 14 }} />
                            ))}
                          </div>
                        )}
                      </li>
                    ))}
                </ol>
              </div>
            ))}
          </div>
          <div className="wf-formfoot" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            <Button type="button" variant="outline" onClick={() => printQuestionPaper({ ...form, totalMarks: form.totalMarks || summary.calculatedMarks })}>
              <Printer size={14} style={{ marginRight: 6 }} />Print Paper
            </Button>
            <Button type="button" variant="primary" onClick={() => setPreviewOpen(false)}>Close</Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
