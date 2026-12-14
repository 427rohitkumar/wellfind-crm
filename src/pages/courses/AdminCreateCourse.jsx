import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Film,
  Laptop,
  Layers,
  Sparkles,
  UserCheck,
  Video,
} from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { CourseMediaSection } from './CourseMediaSection'
import CertificatePreviewCard from './CertificatePreviewCard'
import PatnaLocalityDropdown from './PatnaLocalityDropdown'
import { MAIN_CATEGORIES, SUB_CATEGORIES_BY_MAIN, fetchSkillMentors, fetchStudyCollections, getCategories, inferMainCategory, saveSkillCourse } from './coursesService'

const SKILL_LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'All Levels']
const DURATION_PRESETS = [
  { label: '1 Month', durationLabel: '1 Month Access', days: 30 },
  { label: '3 Months', durationLabel: '3 Months Access', days: 90 },
  { label: '6 Months', durationLabel: '6 Months Access', days: 180 },
  { label: '1 Year', durationLabel: '1 Year Access', days: 365 },
  { label: 'Lifetime', durationLabel: 'Lifetime Access', days: 0 },
]

const DELIVERY_MODES = [
  {
    key: 'online_recorded',
    title: 'Fully Online (Recorded Only)',
    desc: '100% self-paced recorded video lectures + structured notes & practice questions.',
    icon: Video,
  },
  {
    key: 'online_live',
    title: 'Fully Online (Recorded + Live)',
    desc: 'Recorded video lectures + live interactive sessions on Zoom / Google Meet.',
    icon: Laptop,
  },
  {
    key: 'hybrid',
    title: 'Hybrid (Online + Offline)',
    desc: 'Mix of offline classroom days & online classes + recorded videos & notes.',
    icon: Building2,
  },
]

const VIDEO_FORMATS = [
  {
    key: 'teacher_face',
    title: 'Teacher Face-to-Camera',
    desc: 'Faculty explains concepts directly on camera & screen.',
    icon: UserCheck,
  },
  {
    key: 'animated_infographics',
    title: 'Animated Infographics',
    desc: 'Visual animated explainers, diagrams & motion graphics.',
    icon: Sparkles,
  },
]

const CLASS_PATTERNS = [
  'Mon–Fri (5 Days/Week)',
  'MWF (Mon / Wed / Fri · 3 Days/Week)',
  'TTS (Tue / Thu / Sat · 3 Days/Week)',
  'All Week (Mon–Sat · 6 Days/Week)',
  'Weekend Batch (Sat & Sun)',
]

const WEEKLY_TEST_OPTIONS = [
  'Saturday (Test Only — No Class)',
  'Sunday (Test Only — No Class)',
  'Any Day in Week',
  'No Weekly Test',
]

function buildGeneralizedSchedule(classPattern, weeklyTestDay) {
  return [classPattern, weeklyTestDay ? `Test: ${weeklyTestDay}` : ''].filter(Boolean).join(' · ')
}

function parseDeliveryFromHardwareReq(raw) {
  const s = String(raw || '')
  let deliveryMode = 'online_recorded'
  if (/Mode:\s*Hybrid/i.test(s)) deliveryMode = 'hybrid'
  else if (/Mode:\s*Online \(Recorded \+ Live/i.test(s)) deliveryMode = 'online_live'

  let livePlatform = 'Zoom'
  if (/Google Meet/i.test(s) && /Zoom/i.test(s)) livePlatform = 'Zoom / Google Meet'
  else if (/Google Meet/i.test(s)) livePlatform = 'Google Meet'

  const schedMatch = s.match(/Schedule:\s*([^|]+)/i)
  const scheduleNote = schedMatch ? schedMatch[1].trim() : ''

  const matchedPattern = CLASS_PATTERNS.find((p) => scheduleNote.includes(p)) || CLASS_PATTERNS[0]
  const matchedTest = WEEKLY_TEST_OPTIONS.find((t) => scheduleNote.includes(t)) || WEEKLY_TEST_OPTIONS[0]

  const areaMatch = s.match(/Area:\s*([^|]+)/i)
  const hybridArea = areaMatch ? areaMatch[1].trim() : 'Patna (All Areas)'

  const postExpiryAccess = /Access:\s*Lock After Expiry/i.test(s) ? 'lock_all' : 'keep_content'

  const hasFace = /Teacher Face/i.test(s)
  const hasAnim = /Animated Infographics/i.test(s)
  const recordedFormats =
    hasFace || hasAnim
      ? [...(hasFace ? ['teacher_face'] : []), ...(hasAnim ? ['animated_infographics'] : [])]
      : ['teacher_face']

  const parts = s.split('|').map((p) => p.trim()).filter(Boolean)
  const hwPart = parts.find((p) => !/^Mode:|^Videos:|^Schedule:|^Area:|^Access:/i.test(p))
  const hardwareNote = hwPart || (s.includes('|') ? '' : s) || 'Laptop or Desktop with min 8GB RAM (Windows / Mac), internet connection'

  return {
    deliveryMode,
    livePlatform,
    classPattern: matchedPattern,
    weeklyTestDay: matchedTest,
    scheduleNote: scheduleNote || buildGeneralizedSchedule(matchedPattern, matchedTest),
    hybridArea,
    postExpiryAccess,
    recordedFormats,
    hardwareNote,
  }
}

function buildDeliveryHardwareReq({ deliveryMode, livePlatform, scheduleNote, hybridArea, postExpiryAccess, recordedFormats, hardwareNote }) {
  const modeText =
    deliveryMode === 'hybrid'
      ? `Mode: Hybrid (Online on ${livePlatform} + Offline Classes)`
      : deliveryMode === 'online_live'
        ? `Mode: Online (Recorded + Live on ${livePlatform})`
        : 'Mode: Online (Recorded Only)'

  const fmtLabels = []
  if (recordedFormats.includes('teacher_face')) fmtLabels.push('Teacher Face')
  if (recordedFormats.includes('animated_infographics')) fmtLabels.push('Animated Infographics')
  const videoText = fmtLabels.length > 0 ? `Videos: ${fmtLabels.join(' + ')}` : 'Videos: Teacher Face'

  const segs = [modeText, videoText]
  if (deliveryMode === 'hybrid' && hybridArea?.trim()) {
    segs.push(`Area: ${hybridArea.trim()}`)
  }
  if (deliveryMode !== 'online_recorded' && scheduleNote.trim()) {
    segs.push(`Schedule: ${scheduleNote.trim()}`)
  }
  if (deliveryMode !== 'online_recorded') {
    segs.push(postExpiryAccess === 'lock_all' ? 'Access: Lock After Expiry' : 'Access: Keep Content After Expiry')
  } else {
    segs.push('Access: Lifetime (Admin Terminable)')
  }
  if (hardwareNote.trim()) {
    segs.push(hardwareNote.trim())
  }
  return segs.join(' | ').slice(0, 400)
}

export default function AdminCreateCourse() {
  const navigate = useNavigate()
  const location = useLocation()
  const editCourse = location.state?.editCourse || null

  const categories = getCategories()
  const [studyCollections, setStudyCollections] = useState([])
  const [skillMentors, setSkillMentors] = useState([])
  const [loadingCollections, setLoadingCollections] = useState(true)
  const [showCertPreview, setShowCertPreview] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successToast, setSuccessToast] = useState('')

  const initialDelivery = parseDeliveryFromHardwareReq(editCourse?.hardwareReq)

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
    deliveryMode: initialDelivery.deliveryMode,
    livePlatform: initialDelivery.livePlatform,
    classPattern: initialDelivery.classPattern,
    weeklyTestDay: initialDelivery.weeklyTestDay,
    scheduleNote: initialDelivery.scheduleNote,
    hybridArea: initialDelivery.hybridArea,
    postExpiryAccess: initialDelivery.postExpiryAccess,
    recordedFormats: initialDelivery.recordedFormats,
    hardwareReq: initialDelivery.hardwareNote,
    certificateIncluded: editCourse?.certificateIncluded ?? true,
    certificateMinQuizScore: editCourse?.certificateMinQuizScore ?? 0,
    instructorName: editCourse?.instructorName || editCourse?.instructor?.name || '',
    instructorBio: editCourse?.instructorBio || editCourse?.instructor?.bio || '',
    studyCourseName: editCourse?.studyCourseName || '',
    planName: editCourse?.planName || 'Pro Skill Plan',
    durationLabel: editCourse?.durationLabel || editCourse?.pricing?.duration || (initialDelivery.deliveryMode === 'online_recorded' ? 'Lifetime Access' : '3 Months Access'),
    validityDays: editCourse?.validityDays ?? editCourse?.pricing?.validityDays ?? (initialDelivery.deliveryMode === 'online_recorded' ? 0 : 90),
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
    fetchSkillMentors()
      .then((mentors) => setSkillMentors(Array.isArray(mentors) ? mentors : []))
      .catch(() => setSkillMentors([]))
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
        hardwareReq: buildDeliveryHardwareReq({
          deliveryMode: formData.deliveryMode,
          livePlatform: formData.livePlatform,
          scheduleNote: formData.scheduleNote,
          hybridArea: formData.hybridArea,
          postExpiryAccess: formData.postExpiryAccess,
          recordedFormats: formData.recordedFormats,
          hardwareNote: formData.hardwareReq,
        }),
        certificateIncluded: Boolean(formData.certificateIncluded),
        certificateMinQuizScore: Math.min(100, Math.max(0, Number(formData.certificateMinQuizScore || 0))),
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
                  <select
                    className="wf-form-select"
                    value={formData.instructorName}
                    onChange={(e) => {
                      const chosenName = e.target.value
                      const mentor = skillMentors.find((m) => m.name === chosenName)
                      const nextBio = mentor
                        ? (mentor.about || [mentor.qualification, mentor.primarySubject].filter(Boolean).join(' · '))
                        : formData.instructorBio
                      setFormData({
                        ...formData,
                        instructorName: chosenName,
                        instructorBio: !formData.instructorBio.trim() && nextBio ? nextBio : formData.instructorBio,
                      })
                    }}
                  >
                    <option value="">
                      {skillMentors.length === 0 ? 'No skill-based teachers found' : 'Select Skill-Based Mentor...'}
                    </option>
                    {formData.instructorName &&
                      !skillMentors.some((m) => m.name === formData.instructorName) && (
                        <option value={formData.instructorName}>{formData.instructorName}</option>
                      )}
                    {skillMentors.map((m) => (
                      <option key={m.id} value={m.name}>
                        {m.name}
                        {m.primarySubject ? ` (${m.primarySubject})` : ''}
                      </option>
                    ))}
                  </select>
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
          <CourseMediaSection
            thumbnail={formData.thumbnail}
            setThumbnail={(thumbnail) => setFormData((prev) => ({ ...prev, thumbnail }))}
            introVideoUrl={formData.introVideoUrl}
            setIntroVideoUrl={(introVideoUrl) => setFormData((prev) => ({ ...prev, introVideoUrl }))}
            introVideoSource={formData.introVideoSource}
            setIntroVideoSource={(introVideoSource) => setFormData((prev) => ({ ...prev, introVideoSource }))}
            introVideoDuration={formData.introVideoDuration}
            setIntroVideoDuration={(introVideoDuration) => setFormData((prev) => ({ ...prev, introVideoDuration }))}
          />

          {/* Step 3: Course Delivery Mode & Recorded Video Format */}
          <Card style={{ padding: 24 }}>
            <StepHeading
              number={3}
              title="Delivery Mode, Live Classes & Recorded Video Format"
              subtitle="Choose delivery mode first — duration & post-expiry access depend on it"
            />

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 18 }}>
              {DELIVERY_MODES.map((m) => {
                const Icon = m.icon
                const active = formData.deliveryMode === m.key
                const selectMode = () => {
                  if (m.key === 'online_recorded') {
                    setFormData({
                      ...formData,
                      deliveryMode: m.key,
                      durationLabel: 'Lifetime Access',
                      validityDays: 0,
                      postExpiryAccess: 'keep_content',
                    })
                  } else {
                    setFormData({
                      ...formData,
                      deliveryMode: m.key,
                      durationLabel: Number(formData.validityDays) === 0 ? '3 Months Access' : formData.durationLabel,
                      validityDays: Number(formData.validityDays) === 0 ? 90 : formData.validityDays,
                    })
                  }
                }
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={selectMode}
                    style={{
                      textAlign: 'left',
                      padding: '14px 16px',
                      borderRadius: 12,
                      cursor: 'pointer',
                      border: active ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
                      background: active ? 'rgba(37, 99, 235, 0.06)' : 'var(--color-surface)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                      <span
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 8,
                          background: active ? 'var(--color-primary)' : 'var(--color-surface-2)',
                          color: active ? '#fff' : 'var(--color-muted-foreground)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Icon size={16} />
                      </span>
                      {active && <Badge size="xs" variant="primary">Selected</Badge>}
                    </div>
                    <b style={{ fontSize: 13.5, color: 'var(--color-foreground)' }}>{m.title}</b>
                    <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)', lineHeight: 1.4 }}>{m.desc}</span>
                  </button>
                )
              })}
            </div>

            {formData.deliveryMode !== 'online_recorded' && (
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 10,
                  background: 'var(--color-surface-2)',
                  border: '1px solid var(--color-border)',
                  marginBottom: 18,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                  <div>
                    <label className="wf-label">Live Class Platform</label>
                    <select
                      className="wf-form-select"
                      value={formData.livePlatform}
                      onChange={(e) => setFormData({ ...formData, livePlatform: e.target.value })}
                    >
                      <option value="Zoom">Zoom Meeting</option>
                      <option value="Google Meet">Google Meet</option>
                      <option value="Zoom / Google Meet">Zoom / Google Meet</option>
                    </select>
                  </div>
                  <div>
                    <label className="wf-label">Weekly Class Days</label>
                    <select
                      className="wf-form-select"
                      value={formData.classPattern}
                      onChange={(e) => {
                        const nextPattern = e.target.value
                        setFormData({
                          ...formData,
                          classPattern: nextPattern,
                          scheduleNote: buildGeneralizedSchedule(nextPattern, formData.weeklyTestDay),
                        })
                      }}
                    >
                      {CLASS_PATTERNS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="wf-label">Weekly Test Schedule</label>
                    <select
                      className="wf-form-select"
                      value={formData.weeklyTestDay}
                      onChange={(e) => {
                        const nextTest = e.target.value
                        setFormData({
                          ...formData,
                          weeklyTestDay: nextTest,
                          scheduleNote: buildGeneralizedSchedule(formData.classPattern, nextTest),
                        })
                      }}
                    >
                      {WEEKLY_TEST_OPTIONS.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="wf-label">
                    {formData.deliveryMode === 'hybrid'
                      ? 'Generalized Schedule Summary (Shown on Student Dashboard & Course Page)'
                      : 'Live Class & Test Schedule Summary'}
                  </label>
                  <input
                    type="text"
                    className="wf-form-input"
                    placeholder="e.g. Mon–Fri (5 Days/Week) · Test: Saturday (Test Only — No Class)"
                    value={formData.scheduleNote}
                    onChange={(e) => setFormData({ ...formData, scheduleNote: e.target.value })}
                  />
                  <p style={{ margin: '4px 0 0', fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>
                    Keep this generalized (days &amp; weekly test). Exact batch timing (e.g. 5–6 PM) is customized when assigned to a teacher.
                  </p>
                </div>

                {formData.deliveryMode === 'hybrid' && (
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      background: '#fffbeb',
                      border: '1px solid #fcd34d',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: '#92400e' }}>
                        Hybrid Area Restriction &amp; Disclaimer (Only for Selected Area)
                      </div>
                      <div style={{ fontSize: 12, color: '#92400e', marginTop: 2 }}>
                        Students outside this area will see a disclaimer on the course page and will not be able to enroll in this Hybrid batch.
                      </div>
                    </div>
                    <div>
                      <label className="wf-label" style={{ color: '#78350f' }}>Allowed Offline Area / Localities (Patna, Bihar) *</label>
                      <PatnaLocalityDropdown
                        value={formData.hybridArea}
                        onChange={(nextArea) => setFormData({ ...formData, hybridArea: nextArea })}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="wf-label" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <Film size={14} /> Recorded Video Format (select one or both)
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
                {VIDEO_FORMATS.map((vf) => {
                  const Icon = vf.icon
                  const checked = formData.recordedFormats.includes(vf.key)
                  const toggleFormat = () => {
                    const next = checked
                      ? formData.recordedFormats.filter((k) => k !== vf.key)
                      : [...formData.recordedFormats, vf.key]
                    setFormData({ ...formData, recordedFormats: next.length ? next : [vf.key] })
                  }
                  return (
                    <button
                      key={vf.key}
                      type="button"
                      onClick={toggleFormat}
                      style={{
                        textAlign: 'left',
                        padding: '12px 14px',
                        borderRadius: 10,
                        cursor: 'pointer',
                        border: checked ? '1.5px solid #0f766e' : '1px solid var(--color-border)',
                        background: checked ? '#f0fdfa' : 'var(--color-surface)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 10,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        readOnly
                        style={{ width: 16, height: 16, marginTop: 2, accentColor: '#0f766e' }}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, color: '#0f172a' }}>
                          <Icon size={14} style={{ color: '#0f766e' }} /> {vf.title}
                        </div>
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{vf.desc}</div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </Card>

          {/* Step 4: Plan, Duration & Post-Expiry Access Policy */}
          <Card style={{ padding: 24 }}>
            <StepHeading
              number={4}
              title="Course Duration, Plan & Access Policy"
              subtitle={
                formData.deliveryMode === 'online_recorded'
                  ? 'Recorded courses default to Lifetime Access; Admin can terminate student access anytime.'
                  : 'Set class duration (e.g. 3 Months) and choose whether notes/recorded videos stay accessible after classes end.'
              }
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
                  placeholder="e.g. 3 Months Live + Notes"
                  value={formData.planName}
                  onChange={(e) => setFormData({ ...formData, planName: e.target.value })}
                />
              </div>

              <div>
                <label className="wf-label">Duration Label <span style={{ color: '#ef4444' }}>*</span></label>
                <input
                  type="text"
                  className="wf-form-input"
                  placeholder="e.g. 3 Months Access or Lifetime Access"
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

            {/* Post-Expiry Access Customization */}
            {formData.deliveryMode === 'online_recorded' ? (
              <div
                style={{
                  marginTop: 16,
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: '#f0fdfa',
                  border: '1px solid #99f6e4',
                  fontSize: 12.5,
                  color: '#0f766e',
                }}
              >
                <b>Lifetime Access Policy:</b> Fully Online Recorded courses stay accessible for Lifetime on the Student Portal. Admin retains full control to terminate/cancel any student&apos;s access anytime.
              </div>
            ) : (
              <div
                style={{
                  marginTop: 16,
                  padding: '14px 16px',
                  borderRadius: 10,
                  background: 'var(--color-surface-2)',
                  border: '1px solid var(--color-border)',
                }}
              >
                <label className="wf-label" style={{ marginBottom: 8 }}>
                  After Class Duration Ends ({formData.durationLabel || 'Duration Expiry'}) — Student Portal Access
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
                  {[
                    {
                      key: 'keep_content',
                      title: 'Keep Notes & Recorded Content Accessible',
                      desc: 'Live / Offline classes end after duration, but course notes & recorded materials remain accessible on Student Portal.',
                    },
                    {
                      key: 'lock_all',
                      title: 'Lock All Content on Expiry',
                      desc: 'Lock all lessons & notes after duration ends until the student renews.',
                    },
                  ].map((opt) => {
                    const active = formData.postExpiryAccess === opt.key
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setFormData({ ...formData, postExpiryAccess: opt.key })}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 8,
                          cursor: 'pointer',
                          border: active ? '1.5px solid #0f766e' : '1px solid var(--color-border)',
                          background: active ? '#f0fdfa' : 'var(--color-surface)',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: 12.5, color: '#0f172a' }}>{opt.title}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>{opt.desc}</div>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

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

          {/* Step 5: Link Content Manager Course */}
          <Card style={{ padding: 24 }}>
            <StepHeading
              number={5}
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

          {/* Step 6: Tools, Hardware & Highlights */}
          <Card style={{ padding: 24 }}>
            <StepHeading number={6} title="Tools, Hardware & Highlights" subtitle="Skills, software tools, and key takeaways shown on the course card" />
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

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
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

                {formData.certificateIncluded && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => setShowCertPreview((p) => !p)}
                  >
                    {showCertPreview ? 'Hide Certificate Preview' : 'Preview Certificate'}
                  </Button>
                )}
              </div>

              {formData.certificateIncluded && showCertPreview && (
                <CertificatePreviewCard
                  courseTitle={formData.title}
                  instructorName={formData.instructorName}
                  durationLabel={formData.durationLabel}
                />
              )}

              {formData.certificateIncluded && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: '#eff6ff',
                      border: '1px solid #bfdbfe',
                      fontSize: 12,
                      color: '#1e3a8a',
                      lineHeight: 1.45,
                    }}
                  >
                    <strong>Admin-Controlled Certificate Issuance:</strong> Certificates are never auto-issued. Admin manually reviews each student&apos;s course completion, quizzes, questions, and test performance in the <strong>Certificates</strong> tab before issuing.
                  </div>
                  <div>
                    <label className="wf-label">Recommended Quiz Benchmark (%) — Admin Review Guideline</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      className="wf-form-input"
                      value={formData.certificateMinQuizScore}
                      onChange={(e) => setFormData({ ...formData, certificateMinQuizScore: e.target.value })}
                    />
                    <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                      0 = no benchmark. Final eligibility and approval always remain under manual Admin control.
                    </p>
                  </div>
                </div>
              )}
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
