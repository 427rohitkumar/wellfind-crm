import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Laptop,
  PlayCircle,
  Plus,
  Trash2,
  Video,
  Wrench,
} from 'lucide-react'
import { Button, Card, Badge } from '@/components/ui'
import { getCategories, saveCourse } from './coursesService'
import { CourseMediaSection } from './CourseMediaSection'

const SKILL_LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'All Levels']

export default function AdminCreateCourse() {
  const navigate = useNavigate()
  const location = useLocation()
  const editCourse = location.state?.editCourse || null

  const categories = getCategories()
  const [successToast, setSuccessToast] = useState('')

  const [formData, setFormData] = useState({
    id: editCourse?.id || '',
    title: editCourse?.title || '',
    subtitle: editCourse?.subtitle || '',
    category: editCourse?.category || categories[0]?.name || 'AI & Video Editing',
    domain: editCourse?.domain || 'Creative & Video Production',
    skillLevel: editCourse?.skillLevel || 'Beginner',
    thumbnail: editCourse?.thumbnail || '',
    introVideoUrl: editCourse?.introVideoUrl || '',
    introVideoSource: editCourse?.introVideoSource || (editCourse?.introVideoUrl?.includes('youtu') ? 'youtube' : editCourse?.introVideoUrl ? 'cloudinary' : ''),
    introVideoDuration: editCourse?.introVideoDuration || '',
    toolsInput: editCourse?.toolsCovered ? editCourse.toolsCovered.join(', ') : 'Premiere Pro, CapCut, Runway AI, ElevenLabs',
    hardwareReq: editCourse?.hardwareReq || 'Laptop or Desktop with min 8GB RAM (Windows / Mac), internet connection',
    certificateIncluded: editCourse?.certificateIncluded ?? true,
    instructorName: editCourse?.instructor?.name || '',
    instructorBio: editCourse?.instructor?.bio || '',
    regularPrice: editCourse?.pricing?.regularPrice || 3999,
    salePrice: editCourse?.pricing?.salePrice || 1499,
    duration: editCourse?.pricing?.duration || 'Lifetime Access',
    validityDays: editCourse?.pricing?.validityDays || 9999,
    highlights: editCourse?.highlights || [
      'Hands-on project-based learning with downloadable raw assets.',
      'Step-by-step guidance from industry mentors.',
      'Portfolio-ready projects to showcase to clients.',
    ],
    modules: editCourse?.modules || [
      {
        id: 'mod-new-1',
        title: 'Module 1: Software Setup & Core Foundations',
        description: 'Tool installation, workspace setup, shortcuts, and core concepts.',
        lessons: [
          {
            id: 'les-new-1',
            title: '1.1 Environment Setup & First Practical Exercise',
            duration: '25 mins',
            videoUrl: 'https://youtube.com/watch?v=sample',
            videoSource: 'Sailvam AI',
            isFreePreview: true,
          },
        ],
      },
    ],
  })

  // Handlers for Curriculum Builder
  const addModule = () => {
    setFormData((prev) => ({
      ...prev,
      modules: [
        ...prev.modules,
        {
          id: `mod-new-${Date.now()}`,
          title: `Module ${prev.modules.length + 1}: Practical Project & Skills`,
          description: '',
          lessons: [],
        },
      ],
    }))
  }

  const addLesson = (moduleIdx) => {
    const updated = [...formData.modules]
    updated[moduleIdx].lessons.push({
      id: `les-new-${Date.now()}`,
      title: `Lesson ${updated[moduleIdx].lessons.length + 1}`,
      duration: '30 mins',
      videoUrl: '',
      videoSource: 'Sailvam AI',
      isFreePreview: false,
    })
    setFormData((prev) => ({ ...prev, modules: updated }))
  }

  const removeLesson = (moduleIdx, lessonIdx) => {
    const updated = [...formData.modules]
    updated[moduleIdx].lessons.splice(lessonIdx, 1)
    setFormData((prev) => ({ ...prev, modules: updated }))
  }

  const removeModule = (moduleIdx) => {
    if (formData.modules.length <= 1) return
    const updated = [...formData.modules]
    updated.splice(moduleIdx, 1)
    setFormData((prev) => ({ ...prev, modules: updated }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!formData.title.trim()) return

    const toolsArray = formData.toolsInput
      ? formData.toolsInput.split(',').map((t) => t.trim()).filter(Boolean)
      : []

    const saved = {
      id: formData.id || `course-${Date.now()}`,
      title: formData.title,
      subtitle: formData.subtitle,
      slug: formData.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      category: formData.category,
      domain: formData.domain,
      skillLevel: formData.skillLevel,
      toolsCovered: toolsArray,
      hardwareReq: formData.hardwareReq,
      certificateIncluded: formData.certificateIncluded,
      status: 'published',
      instructor: {
        name: formData.instructorName || 'Wellfind Industry Faculty',
        bio: formData.instructorBio || '',
      },
      thumbnail: formData.thumbnail || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80',
      introVideoUrl: formData.introVideoUrl || '',
      introVideoSource: formData.introVideoSource || '',
      introVideoDuration: formData.introVideoDuration || '',
      lmsProvider: 'Sailvam AI',
      lmsUrl: 'http://sailvam.tech/',
      pricing: {
        regularPrice: Number(formData.regularPrice),
        salePrice: Number(formData.salePrice),
        discountPercent: Math.round(
          ((formData.regularPrice - formData.salePrice) / (formData.regularPrice || 1)) * 100
        ),
        duration: formData.duration,
        validityDays: Number(formData.validityDays),
        isFree: false,
      },
      analytics: editCourse?.analytics || {
        totalEnrolled: 0,
        totalRevenue: 0,
        rating: 5.0,
        reviewsCount: 0,
        avgCompletion: 0,
      },
      highlights: formData.highlights.filter(Boolean),
      modules: formData.modules,
      recentPurchases: editCourse?.recentPurchases || [],
      faqs: editCourse?.faqs || [],
    }

    saveCourse(saved)
    setSuccessToast(`Course "${saved.title}" saved & published successfully!`)
    setTimeout(() => {
      navigate('/admin/courses')
    }, 1200)
  }

  return (
    <div className="page__section">
      {/* Toast Notification */}
      {successToast && (
        <div
          style={{
            padding: '12px 18px',
            background: 'var(--color-success)',
            color: '#fff',
            borderRadius: 8,
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13,
            fontWeight: 600,
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
          }}
        >
          <CheckCircle2 size={18} /> {successToast}
        </div>
      )}

      {/* Header */}
      <header className="page__header" style={{ marginBottom: 20 }}>
        <div className="page__headline">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page__title">
              {editCourse ? 'Edit Skill Course' : 'Create New Skill Course'}
            </h1>
            <Badge variant="primary" size="sm">Sailvam AI LMS</Badge>
          </div>
          <p className="page__description">
            Define course details, laptop requirements, tools taught, pricing, and video lectures powered by Sailvam AI.
          </p>
        </div>
        <div className="page__action">
          <Button
            variant="outline"
            onClick={() => navigate('/admin/courses')}
          >
            <ArrowLeft size={15} style={{ marginRight: 6 }} /> Back to All Courses
          </Button>
        </div>
      </header>

      {/* Course Creation Form */}
      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Step 1: Basic Information */}
          <Card style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20, paddingBottom: 12, borderBottom: '1px solid var(--color-border)' }}>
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
                }}
              >
                1
              </span>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Skill Course Overview & Domain</h3>
                <small style={{ color: 'var(--color-muted-foreground)' }}>Basic identification, track, and instructor credentials</small>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18 }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Course Title <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="text"
                  className="wf-form-input"
                  placeholder="e.g. AI Video Editing & Viral Content Masterclass, C Programming & Systems"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Subtitle / Value Proposition
                </label>
                <input
                  type="text"
                  className="wf-form-input"
                  placeholder="e.g. Master CapCut, Premiere Pro, Runway AI & ElevenLabs to create high-retention viral reels"
                  value={formData.subtitle}
                  onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Skill Category <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <select
                  className="wf-form-select"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Target Skill Level
                </label>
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
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Mentor / Instructor Name
                </label>
                <input
                  type="text"
                  className="wf-form-input"
                  placeholder="e.g. Aditya Verma (Lead Video Editor & AI Creator)"
                  value={formData.instructorName}
                  onChange={(e) => setFormData({ ...formData, instructorName: e.target.value })}
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-foreground)' }}>
                    Instructor Bio / Credentials
                  </label>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color:
                        (formData.instructorBio || '').length >= 500
                          ? '#ef4444'
                          : (formData.instructorBio || '').length >= 450
                          ? '#f59e0b'
                          : 'var(--color-muted-foreground)',
                    }}
                  >
                    {(formData.instructorBio || '').length} / 500 characters
                  </span>
                </div>
                <textarea
                  className="wf-form-textarea"
                  rows={4}
                  maxLength={500}
                  placeholder="Describe instructor's background, industry experience, portfolio link, or past companies (e.g. Full-Stack Developer & CS Educator specializing in C/C++, system architecture, and algorithmic problem solving with 7+ years mentoring engineers)..."
                  value={formData.instructorBio}
                  onChange={(e) => setFormData({ ...formData, instructorBio: e.target.value })}
                  style={{
                    width: '100%',
                    minHeight: 100,
                    resize: 'vertical',
                    lineHeight: 1.5,
                  }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                  <small style={{ color: 'var(--color-muted-foreground)', fontSize: 11.5 }}>
                    Detailed credentials build student trust and improve course enrollments.
                  </small>
                  {(formData.instructorBio || '').length >= 500 && (
                    <small style={{ color: '#ef4444', fontSize: 11.5, fontWeight: 600 }}>
                      Maximum 500 characters reached.
                    </small>
                  )}
                </div>
              </div>
            </div>
          </Card>

          {/* Step 2: Course Thumbnail & Intro Video Preview */}
          <Card style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20, paddingBottom: 12, borderBottom: '1px solid var(--color-border)' }}>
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
                }}
              >
                2
              </span>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Course Thumbnail & Intro Video</h3>
                <small style={{ color: 'var(--color-muted-foreground)' }}>
                  Upload course cover graphic and intro video (Cloudinary ≤1 min / YouTube &gt;1 min with live server preview)
                </small>
              </div>
            </div>

            <CourseMediaSection
              thumbnail={formData.thumbnail}
              setThumbnail={(val) => setFormData((prev) => ({ ...prev, thumbnail: val }))}
              introVideoUrl={formData.introVideoUrl}
              setIntroVideoUrl={(val) => setFormData((prev) => ({ ...prev, introVideoUrl: val }))}
              introVideoSource={formData.introVideoSource}
              setIntroVideoSource={(val) => setFormData((prev) => ({ ...prev, introVideoSource: val }))}
              introVideoDuration={formData.introVideoDuration}
              setIntroVideoDuration={(val) => setFormData((prev) => ({ ...prev, introVideoDuration: val }))}
            />
          </Card>

          {/* Step 3: Tools & Hardware Requirements */}
          <Card style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20, paddingBottom: 12, borderBottom: '1px solid var(--color-border)' }}>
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
                }}
              >
                3
              </span>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Tools Taught & Laptop Setup (100% Virtual)</h3>
                <small style={{ color: 'var(--color-muted-foreground)' }}>Specify software and reassure students that only a laptop is required</small>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Tools / Software Covered (Comma Separated)
                </label>
                <input
                  type="text"
                  className="wf-form-input"
                  placeholder="e.g. Premiere Pro, CapCut, Runway Gen-2, ElevenLabs, VS Code"
                  value={formData.toolsInput}
                  onChange={(e) => setFormData({ ...formData, toolsInput: e.target.value })}
                />
                <small style={{ color: '#64748b', fontSize: 12, marginTop: 4, display: 'block' }}>
                  Chips will be rendered on the course card and preview page.
                </small>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Laptop / Hardware Requirements
                </label>
                <input
                  type="text"
                  className="wf-form-input"
                  placeholder="e.g. Laptop with min 8GB RAM (Windows / Mac), stable internet"
                  value={formData.hardwareReq}
                  onChange={(e) => setFormData({ ...formData, hardwareReq: e.target.value })}
                />
                <small style={{ color: '#64748b', fontSize: 12, marginTop: 4, display: 'block' }}>
                  Informs learners about the minimal laptop/browser configuration needed.
                </small>
              </div>
            </div>
          </Card>

          {/* Step 4: Pricing & Validity */}
          <Card style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20, paddingBottom: 12, borderBottom: '1px solid var(--color-border)' }}>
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
                }}
              >
                4
              </span>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Pricing, Access & Certification</h3>
                <small style={{ color: 'var(--color-muted-foreground)' }}>Set regular price, special discount offer, and course certificate</small>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 18 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Regular Price (₹)
                </label>
                <input
                  type="number"
                  className="wf-form-input"
                  value={formData.regularPrice}
                  onChange={(e) => setFormData({ ...formData, regularPrice: e.target.value })}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Sale / Offer Price (₹) <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="number"
                  className="wf-form-input"
                  value={formData.salePrice}
                  onChange={(e) => setFormData({ ...formData, salePrice: e.target.value })}
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Access Duration Label
                </label>
                <input
                  type="text"
                  className="wf-form-input"
                  placeholder="e.g. Lifetime Access, 1 Year Access"
                  value={formData.duration}
                  onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Validity in Days
                </label>
                <input
                  type="number"
                  className="wf-form-input"
                  value={formData.validityDays}
                  onChange={(e) => setFormData({ ...formData, validityDays: e.target.value })}
                />
              </div>

              <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 10, marginTop: 6, padding: '10px 14px', background: 'var(--color-surface-2)', borderRadius: 8, border: '1px solid var(--color-border)' }}>
                <input
                  type="checkbox"
                  id="cert-check"
                  checked={formData.certificateIncluded}
                  onChange={(e) => setFormData({ ...formData, certificateIncluded: e.target.checked })}
                  style={{ cursor: 'pointer', width: 18, height: 18 }}
                />
                <label htmlFor="cert-check" style={{ fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Award size={18} style={{ color: 'var(--color-primary)' }} />
                  Includes Industry-Recognized Certificate of Completion upon finishing practical projects
                </label>
              </div>
            </div>
          </Card>

          {/* Step 5: Curriculum Builder */}
          <Card style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, paddingBottom: 12, borderBottom: '1px solid var(--color-border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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
                  }}
                >
                  5
                </span>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Curriculum & Video Lessons (Sailvam AI LMS)</h3>
                  <small style={{ color: 'var(--color-muted-foreground)' }}>
                    Add course modules and organize practical video lessons streamed via Sailvam AI universal LMS
                  </small>
                </div>
              </div>
              <Button type="button" size="sm" variant="primary" onClick={addModule}>
                <Plus size={15} style={{ marginRight: 6 }} /> Add New Module
              </Button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              {formData.modules.map((mod, modIdx) => (
                <div
                  key={mod.id}
                  style={{
                    border: '1.5px solid var(--color-border)',
                    borderRadius: 12,
                    padding: 20,
                    background: 'var(--color-surface-2)',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                  }}
                >
                  {/* Module Header Bar */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Badge variant="primary" size="sm">Module {modIdx + 1}</Badge>
                      <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                        {mod.lessons.length} {mod.lessons.length === 1 ? 'Lesson' : 'Lessons'}
                      </span>
                    </div>

                    {formData.modules.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeModule(modIdx)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#ef4444',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 12,
                          fontWeight: 600,
                          padding: '4px 8px',
                          borderRadius: 6,
                        }}
                        title="Delete Entire Module"
                      >
                        <Trash2 size={14} /> Remove Module
                      </button>
                    )}
                  </div>

                  {/* Module Title and Description Inputs */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14, marginBottom: 16 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
                        Module Title <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                      <input
                        type="text"
                        className="wf-form-input"
                        style={{ height: 38, fontWeight: 600 }}
                        placeholder="e.g. Module 1: Computer Fundamentals & Programming Logic"
                        value={mod.title}
                        onChange={(e) => {
                          const updated = [...formData.modules]
                          updated[modIdx].title = e.target.value
                          setFormData({ ...formData, modules: updated })
                        }}
                        required
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
                        Module Description
                      </label>
                      <input
                        type="text"
                        className="wf-form-input"
                        style={{ height: 38 }}
                        placeholder="e.g. Understanding how computers execute code, memory layout, and logic"
                        value={mod.description}
                        onChange={(e) => {
                          const updated = [...formData.modules]
                          updated[modIdx].description = e.target.value
                          setFormData({ ...formData, modules: updated })
                        }}
                      />
                    </div>
                  </div>

                  {/* Lessons List Inside Module */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Video Lessons in this module:
                    </span>

                    {mod.lessons.map((les, lesIdx) => (
                      <div
                        key={les.id}
                        style={{
                          background: 'var(--color-surface, #ffffff)',
                          borderRadius: 10,
                          border: '1.5px solid #e2e8f0',
                          padding: '14px 16px',
                          boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                        }}
                      >
                        {/* Lesson Top Bar */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingBottom: 8, borderBottom: '1px solid #f1f5f9' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <PlayCircle size={17} style={{ color: 'var(--color-primary)' }} />
                            <b style={{ fontSize: 13, color: 'var(--color-foreground)' }}>
                              Lesson {lesIdx + 1}
                            </b>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={les.isFreePreview}
                                onChange={(e) => {
                                  const updated = [...formData.modules]
                                  updated[modIdx].lessons[lesIdx].isFreePreview = e.target.checked
                                  setFormData({ ...formData, modules: updated })
                                }}
                                style={{ width: 15, height: 15, cursor: 'pointer' }}
                              />
                              <span>Free Preview (Sample Video)</span>
                            </label>

                            <button
                              type="button"
                              onClick={() => removeLesson(modIdx, lesIdx)}
                              style={{
                                background: '#fee2e2',
                                border: '1px solid #fca5a5',
                                color: '#dc2626',
                                borderRadius: 6,
                                padding: '3px 8px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                                fontSize: 11.5,
                                fontWeight: 600,
                              }}
                              title="Delete Lesson"
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                          </div>
                        </div>

                        {/* Lesson Fields Grid */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, alignItems: 'start' }}>
                          {/* Lesson Title */}
                          <div style={{ gridColumn: 'span 2' }}>
                            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4, color: '#334155' }}>
                              Lesson Title <span style={{ color: '#ef4444' }}>*</span>
                            </label>
                            <input
                              type="text"
                              className="wf-form-input"
                              style={{ height: 38 }}
                              placeholder="e.g. 1.1 Overview of Programming & Software Architecture"
                              value={les.title}
                              onChange={(e) => {
                                const updated = [...formData.modules]
                                updated[modIdx].lessons[lesIdx].title = e.target.value
                                setFormData({ ...formData, modules: updated })
                              }}
                              required
                            />
                          </div>

                          {/* Duration */}
                          <div>
                            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4, color: '#334155' }}>
                              Duration
                            </label>
                            <input
                              type="text"
                              className="wf-form-input"
                              style={{ height: 38 }}
                              placeholder="e.g. 25 mins"
                              value={les.duration}
                              onChange={(e) => {
                                const updated = [...formData.modules]
                                updated[modIdx].lessons[lesIdx].duration = e.target.value
                                setFormData({ ...formData, modules: updated })
                              }}
                            />
                          </div>

                          {/* Video Link */}
                          <div style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4, color: '#334155' }}>
                              YouTube Video URL or ID (Unlisted or Public)
                            </label>
                            <input
                              type="text"
                              className="wf-form-input"
                              style={{ height: 38 }}
                              placeholder="e.g. https://www.youtube.com/watch?v=sample-video or dQw4w9WgXcQ (Streams on Sailvam AI)"
                              value={les.videoUrl}
                              onChange={(e) => {
                                const updated = [...formData.modules]
                                updated[modIdx].lessons[lesIdx].videoUrl = e.target.value
                                setFormData({ ...formData, modules: updated })
                              }}
                            />
                            <small style={{ color: '#64748b', fontSize: 11, marginTop: 4, display: 'block' }}>
                              Videos are served distraction-free to students via the Sailvam AI LMS player.
                            </small>
                          </div>
                        </div>
                      </div>
                    ))}

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      style={{ alignSelf: 'flex-start', marginTop: 6 }}
                      onClick={() => addLesson(modIdx)}
                    >
                      <Plus size={14} style={{ marginRight: 5 }} /> Add Practical Lesson to {mod.title}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Form Submit Footer */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingBottom: 20 }}>
            <Button type="button" variant="outline" onClick={() => navigate('/admin/courses')}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save & Publish Skill Course
            </Button>
          </div>
        </div>
      </form>
    </div>
  )
}
