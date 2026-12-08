import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  CreditCard,
  Layers,
} from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { CourseMediaSection } from './CourseMediaSection'
import { MAIN_CATEGORIES, SUB_CATEGORIES_BY_MAIN, fetchStudyCollections, getCategories, inferMainCategory, saveSkillCourse } from './coursesService'

const SKILL_LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'All Levels']
const DURATION_PRESETS = [
  { label: '1 Month', durationLabel: '1 Month Access', days: 30 },
  { label: '3 Months', durationLabel: '3 Months Access', days: 90 },
  { label: '6 Months', durationLabel: '6 Months Access', days: 180 },
  { label: '1 Year', durationLabel: '1 Year Access', days: 365 },
  { label: 'Lifetime', durationLabel: 'Lifetime Access', days: 0 },
]

export default function AdminCreateCourse() {
  const navigate = useNavigate()
  const location = useLocation()
  const editCourse = location.state?.editCourse || null

  const categories = getCategories()
  const [studyCollections, setStudyCollections] = useState([])
  const [loadingCollections, setLoadingCollections] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successToast, setSuccessToast] = useState('')

  const [formData, setFormData] = useState({
    id: editCourse?.id || '',
    title: editCourse?.title || '',
    subtitle: editCourse?.subtitle || '',
    mainCategory: editCourse ? inferMainCategory(editCourse) : 'IT',
    category: editCourse?.category || categories[0]?.name || 'Coding & Programming',
    domain: editCourse?.domain || 'Creative & Video Production',
    skillLevel: editCourse?.skillLevel || 'Beginner',
    thumbnail: editCourse?.thumbnail || '',
    introVideoUrl: editCourse?.introVideoUrl || '',
    introVideoSource:
      editCourse?.introVideoSource ||
      (editCourse?.introVideoUrl?.includes('youtu') ? 'youtube' : editCourse?.introVideoUrl ? 'cloudinary' : ''),
    introVideoDuration: editCourse?.introVideoDuration || '',
    toolsInput: editCourse?.toolsCovered ? editCourse.toolsCovered.join(', ') : 'Premiere Pro, CapCut, Runway AI, ElevenLabs',
    hardwareReq: editCourse?.hardwareReq || 'Laptop or Desktop with min 8GB RAM (Windows / Mac), internet connection',
    certificateIncluded: editCourse?.certificateIncluded ?? true,
    instructorName: editCourse?.instructorName || editCourse?.instructor?.name || '',
    instructorBio: editCourse?.instructorBio || editCourse?.instructor?.bio || '',
    studyCourseName: editCourse?.studyCourseName || '',
    planName: editCourse?.planName || 'Pro Skill Plan',
    durationLabel: editCourse?.durationLabel || editCourse?.pricing?.duration || '6 Months Access',
    validityDays: editCourse?.validityDays ?? editCourse?.pricing?.validityDays ?? 180,
    regularPrice: editCourse?.regularPrice ?? editCourse?.pricing?.regularPrice ?? 3999,
    salePrice: editCourse?.salePrice ?? editCourse?.pricing?.salePrice ?? 1499,
    razorpayEnabled: editCourse?.razorpayEnabled ?? true,
    status: editCourse?.status || 'published',
    highlightsInput: Array.isArray(editCourse?.highlights)
      ? editCourse.highlights.join('\n')
      : [
          'Hands-on project-based learning with downloadable resources.',
          'Step-by-step guidance from industry mentors.',
          'Structured course content managed by Content Manager.',
        ].join('\n'),
  })

  useEffect(() => {
    fetchStudyCollections()
      .then((docs) => setStudyCollections(docs || []))
      .catch(() => setStudyCollections([]))
      .finally(() => setLoadingCollections(false))
  }, [])

  const selectedCollection = studyCollections.find((c) => c.courseName === formData.studyCourseName)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.title.trim()) {
      setErrorMsg('Please enter a course title.')
      return
    }

    setSaving(true)
    setErrorMsg('')
    try {
      const toolsCovered = formData.toolsInput
        ? formData.toolsInput.split(',').map((t) => t.trim()).filter(Boolean)
        : []
      const highlights = formData.highlightsInput
        ? formData.highlightsInput.split('\n').map((h) => h.trim()).filter(Boolean)
        : []

      const payload = {
        title: formData.title.trim(),
        subtitle: formData.subtitle.trim(),
        mainCategory: formData.mainCategory,
        category: formData.category,
        domain: formData.domain.trim(),
        skillLevel: formData.skillLevel,
        instructorName: formData.instructorName.trim() || 'Wellfind Industry Faculty',
        instructorBio: formData.instructorBio.trim(),
        thumbnail: formData.thumbnail.trim(),
        introVideoUrl: formData.introVideoUrl.trim(),
        introVideoSource: formData.introVideoSource,
        introVideoDuration: formData.introVideoDuration,
        toolsCovered,
        hardwareReq: formData.hardwareReq.trim(),
        certificateIncluded: Boolean(formData.certificateIncluded),
        highlights,
        studyCourseName: formData.studyCourseName,
        planName: formData.planName.trim() || 'Standard Plan',
        durationLabel: formData.durationLabel.trim() || (Number(formData.validityDays) > 0 ? `${formData.validityDays} Days Access` : 'Lifetime Access'),
        validityDays: Math.max(0, Number(formData.validityDays || 0)),
        regularPrice: Math.max(0, Number(formData.regularPrice || 0)),
        salePrice: Math.max(0, Number(formData.salePrice || 0)),
        razorpayEnabled: Boolean(formData.razorpayEnabled),
        status: formData.status,
      }

      const saved = await saveSkillCourse(payload, editCourse?.id || null)
      setSuccessToast(`Skill course "${saved?.title || formData.title}" saved successfully!`)
      setTimeout(() => navigate('/admin/courses'), 900)
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save course.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page__section">
      {successToast && (
        <div
          style={{
            padding: '12px 18px',
            background: '#16a34a',
            color: '#fff',
            borderRadius: 8,
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <CheckCircle2 size={18} /> {successToast}
        </div>
      )}

      {errorMsg && (
        <div
          style={{
            padding: '12px 18px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#dc2626',
            borderRadius: 8,
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <AlertCircle size={18} /> {errorMsg}
        </div>
      )}

      <header className="page__header" style={{ marginBottom: 20 }}>
        <div className="page__headline">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page__title">{editCourse ? 'Edit Skill Course' : 'Create New Skill Course'}</h1>
            <Badge variant="primary" size="sm">Skill Course & Plan</Badge>
          </div>
          <p className="page__description">
            Configure course details, plan duration, Razorpay pricing, and link Content Manager lessons. Course content is managed separately by Content Manager.
          </p>
        </div>
        <div className="page__action">
          <Button variant="outline" onClick={() => navigate('/admin/courses')}>
            <ArrowLeft size={15} style={{ marginRight: 6 }} /> Back to All Courses
          </Button>
        </div>
      </header>

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Step 1: Course Overview */}
          <Card style={{ padding: 24 }}>
            <StepHeading number={1} title="Skill Course Overview & Instructor" subtitle="Basic identification, skill track, and mentor credentials" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label className="wf-label">Course Title <span style={{ color: '#ef4444' }}>*</span></label>
                <input
                  type="text"
                  className="wf-form-input"
                  placeholder="e.g. AI Video Editing & Viral Content Masterclass, C Programming & Systems"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="wf-label">Subtitle / Value Proposition</label>
                <input
                  type="text"
                  className="wf-form-input"
                  placeholder="e.g. Master CapCut, Premiere Pro, Runway AI & ElevenLabs to create high-retention reels"
                  value={formData.subtitle}
                  onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
                <div>
                  <label className="wf-label">Main Category <span style={{ color: '#ef4444' }}>*</span></label>
                  <select
                    className="wf-form-select"
                    value={formData.mainCategory}
                    onChange={(e) => {
                      const nextMain = e.target.value
                      const subs = SUB_CATEGORIES_BY_MAIN[nextMain] || []
                      setFormData({
                        ...formData,
                        mainCategory: nextMain,
                        category: subs.includes(formData.category) ? formData.category : (subs[0] || formData.category),
                      })
                    }}
                  >
                    {MAIN_CATEGORIES.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="wf-label">Sub-Category <span style={{ color: '#ef4444' }}>*</span></label>
                  <select
                    className="wf-form-select"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  >
                    {[...new Set([...(SUB_CATEGORIES_BY_MAIN[formData.mainCategory] || []), ...categories.map((c) => c.name)])].map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="wf-label">Target Skill Level</label>
                  <select
                    className="wf-form-select"
                    value={formData.skillLevel}
                    onChange={(e) => setFormData({ ...formData, skillLevel: e.target.value })}
                  >
                    {SKILL_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>{lvl}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="wf-label">Mentor / Instructor Name</label>
                  <input
                    type="text"
                    className="wf-form-input"
                    placeholder="e.g. Aditya Verma"
                    value={formData.instructorName}
                    onChange={(e) => setFormData({ ...formData, instructorName: e.target.value })}
                  />
                </div>

                <div>
                  <label className="wf-label">Catalog Status</label>
                  <select
                    className="wf-form-select"
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    <option value="published">Published (Visible to Students)</option>
                    <option value="draft">Draft (Hidden)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="wf-label">Instructor Bio / Credentials</label>
                <textarea
                  className="wf-form-input"
                  rows={2}
                  style={{ height: 'auto', padding: '10px 12px' }}
                  placeholder="Industry experience, projects mentored, or portfolio background..."
                  value={formData.instructorBio}
                  onChange={(e) => setFormData({ ...formData, instructorBio: e.target.value })}
                />
              </div>
            </div>
          </Card>

          {/* Step 2: Thumbnail & Intro Video */}
          <CourseMediaSection formData={formData} setFormData={setFormData} />

          {/* Step 3: Plan, Duration & Razorpay Payment Gateway */}
          <Card style={{ padding: 24 }}>
            <StepHeading
              number={3}
              title="Course Duration, Plan & Payment Gateway"
              subtitle="Set plan validity (for automatic expiry tracking) and Razorpay checkout price"
            />

            <div style={{ marginBottom: 16 }}>
              <label className="wf-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Clock size={14} /> Quick Duration Presets
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {DURATION_PRESETS.map((preset) => {
                  const active = Number(formData.validityDays) === preset.days && formData.durationLabel === preset.durationLabel
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setFormData({ ...formData, durationLabel: preset.durationLabel, validityDays: preset.days })}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 8,
                        fontSize: 12.5,
                        fontWeight: 600,
                        cursor: 'pointer',
                        border: active ? '1.5px solid var(--color-primary)' : '1px solid var(--color-border)',
                        background: active ? 'rgba(37, 99, 235, 0.08)' : 'var(--color-surface)',
                        color: active ? 'var(--color-primary)' : 'var(--color-foreground)',
                      }}
                    >
                      {preset.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
              <div>
                <label className="wf-label">Plan Name</label>
                <input
                  type="text"
                  className="wf-form-input"
                  placeholder="e.g. 6 Months Pro Plan"
                  value={formData.planName}
                  onChange={(e) => setFormData({ ...formData, planName: e.target.value })}
                />
              </div>

              <div>
                <label className="wf-label">Duration Label <span style={{ color: '#ef4444' }}>*</span></label>
                <input
                  type="text"
                  className="wf-form-input"
                  placeholder="e.g. 6 Months Access or Lifetime Access"
                  value={formData.durationLabel}
                  onChange={(e) => setFormData({ ...formData, durationLabel: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="wf-label">Validity in Days (0 = Lifetime)</label>
                <input
                  type="number"
                  min={0}
                  className="wf-form-input"
                  value={formData.validityDays}
                  onChange={(e) => setFormData({ ...formData, validityDays: e.target.value })}
                />
              </div>

              <div>
                <label className="wf-label">Regular Price (₹)</label>
                <input
                  type="number"
                  min={0}
                  className="wf-form-input"
                  value={formData.regularPrice}
                  onChange={(e) => setFormData({ ...formData, regularPrice: e.target.value })}
                />
              </div>

              <div>
                <label className="wf-label">Sale / Plan Price (₹) <span style={{ color: '#ef4444' }}>*</span></label>
                <input
                  type="number"
                  min={0}
                  className="wf-form-input"
                  value={formData.salePrice}
                  onChange={(e) => setFormData({ ...formData, salePrice: e.target.value })}
                  required
                />
              </div>
            </div>

            <div
              style={{
                marginTop: 16,
                padding: '12px 16px',
                borderRadius: 10,
                background: 'rgba(37, 99, 235, 0.05)',
                border: '1px solid rgba(37, 99, 235, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={formData.razorpayEnabled}
                  onChange={(e) => setFormData({ ...formData, razorpayEnabled: e.target.checked })}
                  style={{ width: 17, height: 17 }}
                />
                <CreditCard size={17} style={{ color: 'var(--color-primary)' }} />
                Enable Razorpay Payment Gateway Checkout for Student Purchase
              </label>
              <Badge variant={formData.razorpayEnabled ? 'success' : 'warning'} size="sm">
                {formData.razorpayEnabled ? 'Razorpay Active' : 'Manual Enrollment Only'}
              </Badge>
            </div>
          </Card>

          {/* Step 4: Link Content Manager Course */}
          <Card style={{ padding: 24 }}>
            <StepHeading
              number={4}
              title="Link Content Manager Course Collection"
              subtitle="Content & lessons are created by Content Manager in Course Material. Link the collection that unlocks when a student purchases this course."
            />

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, alignItems: 'start' }}>
              <div>
                <label className="wf-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Layers size={14} /> Content Manager Course Collection
                </label>
                <select
                  className="wf-form-select"
                  value={formData.studyCourseName}
                  onChange={(e) => setFormData({ ...formData, studyCourseName: e.target.value })}
                  disabled={loadingCollections}
                >
                  <option value="">
                    {loadingCollections ? 'Loading Content Manager collections...' : '-- Select a Course Material collection (optional) --'}
                  </option>
                  {studyCollections.map((col) => (
                    <option key={col.courseName} value={col.courseName}>
                      {col.courseName} ({col.courseCategory} · {col.lessonCount} lessons)
                    </option>
                  ))}
                </select>
                <small style={{ color: '#64748b', fontSize: 12, marginTop: 6, display: 'block' }}>
                  Students who purchase this course will see all published lessons from the linked Content Manager collection on their Student Dashboard.
                </small>
              </div>

              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 10,
                  background: 'var(--color-surface-2)',
                  border: '1px solid var(--color-border)',
                  fontSize: 13,
                }}
              >
                {selectedCollection ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, marginBottom: 4 }}>
                      <BookOpen size={15} style={{ color: 'var(--color-primary)' }} />
                      {selectedCollection.courseName}
                    </div>
                    <div style={{ color: 'var(--color-muted-foreground)', fontSize: 12 }}>
                      Category: <b>{selectedCollection.courseCategory}</b> · <b>{selectedCollection.lessonCount}</b> lessons created by Content Manager
                    </div>
                  </>
                ) : (
                  <div style={{ color: 'var(--color-muted-foreground)', fontSize: 12 }}>
                    No collection linked yet. You can link one now or after the Content Manager creates it under <b>Course Material</b>.
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Step 5: Tools, Hardware & Highlights */}
          <Card style={{ padding: 24 }}>
            <StepHeading number={5} title="Tools, Hardware & Highlights" subtitle="Skills, software tools, and key takeaways shown on the course card" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label className="wf-label">Tools & Software Covered (comma-separated)</label>
                <input
                  type="text"
                  className="wf-form-input"
                  placeholder="e.g. Premiere Pro, CapCut, Runway AI, VS Code"
                  value={formData.toolsInput}
                  onChange={(e) => setFormData({ ...formData, toolsInput: e.target.value })}
                />
              </div>

              <div>
                <label className="wf-label">Laptop / Hardware Requirements</label>
                <input
                  type="text"
                  className="wf-form-input"
                  value={formData.hardwareReq}
                  onChange={(e) => setFormData({ ...formData, hardwareReq: e.target.value })}
                />
              </div>

              <div>
                <label className="wf-label">Key Highlights (one per line)</label>
                <textarea
                  className="wf-form-input"
                  rows={3}
                  style={{ height: 'auto', padding: '10px 12px' }}
                  value={formData.highlightsInput}
                  onChange={(e) => setFormData({ ...formData, highlightsInput: e.target.value })}
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={formData.certificateIncluded}
                  onChange={(e) => setFormData({ ...formData, certificateIncluded: e.target.checked })}
                  style={{ width: 17, height: 17 }}
                />
                <Award size={17} style={{ color: 'var(--color-primary)' }} />
                Includes Certificate of Completion
              </label>
            </div>
          </Card>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingBottom: 20 }}>
            <Button type="button" variant="outline" onClick={() => navigate('/admin/courses')}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {editCourse ? 'Save Course Changes' : 'Create & Publish Skill Course'}
            </Button>
          </div>
        </div>
      </form>
    </div>
  )
}

function StepHeading({ number, title, subtitle }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18, paddingBottom: 12, borderBottom: '1px solid var(--color-border)' }}>
      <span
        style={{
          width: 28,
          height: 28,
          borderRadius: '50%',
          background: 'var(--color-primary)',
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 13,
          fontWeight: 700,
          flexShrink: 0,
        }}
      >
        {number}
      </span>
      <div>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{title}</h3>
        <small style={{ color: 'var(--color-muted-foreground)' }}>{subtitle}</small>
      </div>
    </div>
  )
}
