import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CheckSquare, ChevronLeft, Eye, FileText, Plus, Printer, Save, Sparkles, Trash2 } from 'lucide-react'
import { Badge, Button, Card, CardBody, CardHeader } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import RichTextEditor from '@/components/ui/RichTextEditor'
import { FormRow, Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls } from '@/pages/admin/useLoad'
import {
  createQuestionPaper,
  getQuestionPaper,
  updateQuestionPaper,
} from '@/services/questionPaperService'
import { OFFLINE_DEMO_PAPER } from './offlineSamplePaper'
import { printQuestionPaper } from './printQuestionPaper'

const CLASS_OPTIONS = [
  'UKG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
  'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'All Classes',
]

const CATEGORY_OPTIONS = [
  { value: 'psychology', label: 'Psychology Test' },
  { value: 'interest', label: 'Interest' },
  { value: 'creativity', label: 'Creativity' },
  { value: 'academic', label: 'Academic' },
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

const blankForm = () => ({
  code: '',
  title: '',
  studentClass: 'Class 7',
  mode: 'physical',
  status: 'draft',
  durationMinutes: 45,
  totalMarks: 100,
  instructions: '',
  sections: defaultSections(),
})

function docToForm(doc) {
  return {
    code: doc.code || '',
    title: doc.title || '',
    studentClass: doc.studentClass || 'Class 7',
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

export default function QuestionPaperEditor() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()

  const [form, setForm] = useState(blankForm)
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [msg, setMsg] = useState({ error: '', success: '' })

  useEffect(() => {
    if (!isEdit) return undefined
    let active = true
    getQuestionPaper(id)
      .then((res) => {
        if (!active) return
        const doc = res?.doc || res
        if (doc) setForm(docToForm(doc))
      })
      .catch((err) => {
        if (active) setMsg({ error: err?.message || 'Failed to load question paper.', success: '' })
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [id, isEdit])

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

  const isOfflineOnly = form.mode === 'physical'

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

  const handleSave = async (overrideStatus) => {
    setSaving(true)
    setMsg({ error: '', success: '' })
    try {
      const code = form.code.trim().toUpperCase()
      const title = form.title.trim()
      if (!code) throw new Error('Paper Code is required (e.g. WF-C7-01).')
      if (!title) throw new Error('Paper Title is required.')

      const nextStatus = overrideStatus || form.status
      const payload = {
        code,
        title,
        studentClass: form.studentClass,
        mode: form.mode,
        status: nextStatus,
        durationMinutes: Number(form.durationMinutes || 45),
        totalMarks: Number(form.totalMarks || summary.calculatedMarks || 100),
        instructions: form.instructions,
        sections: form.sections.map((s) => ({
          category: s.category,
          title: s.title.trim() || s.category,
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

      if (isEdit) {
        await updateQuestionPaper(id, payload)
        setForm((prev) => ({ ...prev, status: nextStatus, code }))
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
                onClick={() => navigate('/admin/question-papers')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'transparent', border: 0, cursor: 'pointer', color: '#475569', padding: 0, fontSize: 13 }}
              >
                <ChevronLeft size={14} /> Question Papers
              </button>
            </span>
            <span className="breadcrumb__item" aria-current="page">
              {isEdit ? form.code || `Paper #${id}` : 'Create Question Paper'}
            </span>
          </nav>
          <h1 className="page__title">{isEdit ? `Edit Question Paper` : 'Create Question Paper'}</h1>
          <p className="page__description">
            Article-style section &amp; question studio for Psychology, Interest, Creativity, and Academic assessments.
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setForm(structuredClone(OFFLINE_DEMO_PAPER))
              setMsg({ error: '', success: 'Offline demo question paper loaded (Class 7 · 4 sections · 18 questions). Review, Print Preview, or Save.' })
            }}
          >
            <Sparkles size={15} style={{ marginRight: 6 }} />
            Fill Offline Demo
          </Button>
          <Button type="button" variant="outline" onClick={() => setPreviewOpen(true)}>
            <Eye size={15} style={{ marginRight: 6 }} />
            Print Preview
          </Button>
          <Button type="button" variant="outline" onClick={() => handleSave('draft')} loading={saving}>
            Save Draft
          </Button>
          <Button type="button" variant="primary" onClick={() => handleSave('published')} loading={saving}>
            <Save size={15} style={{ marginRight: 6 }} />
            {isEdit ? 'Update & Publish' : 'Publish Paper'}
          </Button>
        </div>
      </header>

      <Notice error={msg.error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />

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
                  placeholder="e.g. Class 7 Comprehensive Baseline Assessment (2026)"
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
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  sections: [
                    ...prev.sections,
                    { category: 'academic', title: `Section ${String.fromCharCode(65 + prev.sections.length)}: Academic`, instructions: '', questions: [blankQuestion('objective')] },
                  ],
                }))
              }
            >
              <Plus size={14} style={{ marginRight: 5 }} />Add Section
            </Button>
          </div>

          {form.sections.map((sec, sIdx) => (
            <Card key={sIdx}>
              <CardHeader style={{ padding: '14px 18px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', width: '100%' }}>
                  <select
                    className={inputCls}
                    style={{ width: 165, fontWeight: 600 }}
                    value={sec.category}
                    onChange={(e) => updateSection(sIdx, { category: e.target.value })}
                  >
                    {CATEGORY_OPTIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                  <input
                    className={inputCls}
                    style={{ flex: '1 1 240px', fontWeight: 700 }}
                    value={sec.title}
                    onChange={(e) => updateSection(sIdx, { title: e.target.value })}
                    placeholder="Section title (e.g. Section A: Psychology & IQ)"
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
                                  background: qItem.questionType === tOpt.id ? '#0f172a' : '#f8fafc',
                                  color: qItem.questionType === tOpt.id ? '#ffffff' : '#475569',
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
              <FormRow label="Paper Code *">
                <input
                  className={inputCls}
                  value={form.code}
                  onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value }))}
                  placeholder="e.g. WF-C7-01"
                />
              </FormRow>
              <FormRow label="Class *">
                <select
                  className={inputCls}
                  value={form.studentClass}
                  onChange={(e) => setForm((prev) => ({ ...prev, studentClass: e.target.value }))}
                >
                  {CLASS_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </FormRow>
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
              <FormRow label="Total Marks" hint={`Calculated from questions: ${summary.calculatedMarks} marks`}>
                <input
                  type="number"
                  min="1"
                  max="500"
                  className={inputCls}
                  value={form.totalMarks}
                  onChange={(e) => setForm((prev) => ({ ...prev, totalMarks: e.target.value }))}
                />
              </FormRow>
              <FormRow label="Publish Status">
                <select
                  className={inputCls}
                  value={form.status}
                  onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published (Ready to Assign)</option>
                  <option value="archived">Archived</option>
                </select>
              </FormRow>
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
              <Button type="button" variant="outline" className="w-full" style={{ marginTop: 6 }} onClick={() => navigate('/admin/question-papers')}>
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
                  Code: <b>{form.code || '—'}</b> · Class: <b>{form.studentClass}</b> · Mode: <b style={{ textTransform: 'capitalize' }}>{form.mode}</b>
                </div>
              </div>
              <div style={{ textAlign: 'right', fontSize: 12 }}>
                <div>Time: <b>{form.durationMinutes} mins</b></div>
                <div>Max Marks: <b>{form.totalMarks}</b></div>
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
                  <span style={{ fontSize: 11.5, color: '#64748b', textTransform: 'capitalize' }}>{sec.category}</span>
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
            <Button type="button" variant="outline" onClick={() => printQuestionPaper(form)}>
              <Printer size={14} style={{ marginRight: 6 }} />Print Paper
            </Button>
            <Button type="button" variant="primary" onClick={() => setPreviewOpen(false)}>Close</Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
