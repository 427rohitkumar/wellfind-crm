import { useState } from 'react'
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Laptop,
  PlayCircle,
  ShieldCheck,
  Star,
  Wrench,
  X,
} from 'lucide-react'
import { Badge, Button } from '@/components/ui'
import { buildPlayerSrcDoc, isInteractivePlayerUrl } from '@/pages/admin/SectionPlayerUploadPanel'
import { parseYouTubeId, getYouTubeEmbedUrl } from './courseMediaHelper'

export function CourseLandingModal({ course, onClose }) {
  const [openModuleId, setOpenModuleId] = useState(course.modules?.[0]?.id || null)

  if (!course) return null

  const publicCourseUrl = course.slug
    ? `https://wellfindacademic.com/courses/${course.slug}`
    : 'https://wellfindacademic.com/courses'
  const totalLessons =
    course.linkedLessonCount ||
    course.modules?.reduce((sum, m) => sum + (m.lessons?.length || 0), 0) ||
    0
  const hasDiscount = Number(course.pricing?.regularPrice) > Number(course.pricing?.salePrice)
  const discountPct =
    course.pricing?.discountPercent ||
    (hasDiscount
      ? Math.round(((course.pricing.regularPrice - course.pricing.salePrice) / course.pricing.regularPrice) * 100)
      : 0)

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(5px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 960,
          maxHeight: '90vh',
          background: 'var(--color-background)',
          borderRadius: 16,
          border: '1px solid var(--color-border)',
          overflowY: 'auto',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
          position: 'relative',
        }}
      >
        {/* Sticky Modal Bar */}
        <div
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 10,
            background: '#ffffff',
            padding: '12px 22px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span
              style={{
                padding: '3px 10px',
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 700,
                background: '#101D36',
                color: '#35D0BA',
              }}
            >
              Course Landing Preview
            </span>
            <span style={{ fontSize: 12.5, color: '#64748b' }}>
              Live student-facing layout on wellfindacademic.com
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <a href={publicCourseUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
              <Button size="xs" variant="outline">
                Open Live Page <ExternalLink size={12} style={{ marginLeft: 4 }} />
              </Button>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              style={{
                background: '#f1f5f9',
                border: 'none',
                borderRadius: 8,
                cursor: 'pointer',
                color: '#475569',
                padding: 6,
                display: 'inline-flex',
              }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Hero Section */}
        <div
          style={{
            background: 'linear-gradient(135deg, #0b1629 0%, #101D36 60%, #152b4f 100%)',
            padding: '32px 30px',
            color: '#ffffff',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 26, justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ flex: 1, minWidth: 320 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <span style={{ padding: '3px 10px', borderRadius: 999, fontSize: 11.5, fontWeight: 700, background: 'rgba(53, 208, 186, 0.16)', color: '#35D0BA', border: '1px solid rgba(53, 208, 186, 0.35)' }}>
                  {course.category}
                </span>
                <span style={{ padding: '3px 10px', borderRadius: 999, fontSize: 11.5, fontWeight: 600, background: 'rgba(255,255,255,0.1)', color: '#e2e8f0' }}>
                  {course.skillLevel || 'Beginner'}
                </span>
                {course.certificateIncluded && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 999, fontSize: 11.5, fontWeight: 600, background: 'rgba(16, 185, 129, 0.18)', color: '#6ee7b7' }}>
                    <Award size={12} /> Certificate Included
                  </span>
                )}
                <span style={{ fontSize: 12.5, color: '#fde68a', display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600 }}>
                  <Star size={14} fill="#f59e0b" color="#f59e0b" /> {course.analytics?.rating || 4.9} ({course.analytics?.reviewsCount || 24} ratings)
                </span>
              </div>

              <h1 style={{ fontSize: 27, fontWeight: 800, margin: '0 0 10px', lineHeight: 1.24, color: '#ffffff' }}>
                {course.title}
              </h1>
              <p style={{ fontSize: 14.5, color: '#cbd5e1', margin: '0 0 18px', lineHeight: 1.55 }}>
                {course.subtitle}
              </p>

              {/* Tools Covered Chips */}
              {course.toolsCovered && course.toolsCovered.length > 0 && (
                <div style={{ marginBottom: 18 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 600, color: '#94a3b8', display: 'block', marginBottom: 7, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Tools &amp; Technologies Taught
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {course.toolsCovered.map((tool, idx) => (
                      <span
                        key={idx}
                        style={{
                          fontSize: 12,
                          padding: '4px 10px',
                          borderRadius: 7,
                          background: 'rgba(255,255,255,0.08)',
                          border: '1px solid rgba(255,255,255,0.16)',
                          color: '#f1f5f9',
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <Wrench size={11} style={{ color: '#35D0BA' }} /> {tool}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14, fontSize: 13, color: '#cbd5e1', paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.12)' }}>
                <span>Mentor: <b style={{ color: '#ffffff' }}>{course.instructor?.name || 'Wellfind Academic'}</b></span>
                <span style={{ opacity: 0.4 }}>•</span>
                <span>Enrolled: <b style={{ color: '#ffffff' }}>{course.analytics?.totalEnrolled || 0} students</b></span>
                <span style={{ opacity: 0.4 }}>•</span>
                <span>Portal: <b style={{ color: '#35D0BA' }}>students.wellfindacademic.com</b></span>
              </div>
            </div>

            {/* Right Column: Media Preview + Pricing Box inside Hero */}
            <div
              style={{
                width: 340,
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              {/* Media Card: Intro Video or Thumbnail */}
              <div
                style={{
                  background: '#090d16',
                  borderRadius: 12,
                  overflow: 'hidden',
                  border: '1px solid var(--color-border)',
                  boxShadow: '0 10px 25px -5px rgba(0,0,0,0.2)',
                }}
              >
                {course.introVideoUrl ? (
                  <div>
                    <div style={{ position: 'relative', width: '100%', paddingTop: '56.25%' }}>
                      {course.introVideoSource === 'youtube' || parseYouTubeId(course.introVideoUrl) ? (
                        <iframe
                          src={getYouTubeEmbedUrl(course.introVideoUrl)}
                          title={`${course.title} - Intro Trailer`}
                          style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            width: '100%',
                            height: '100%',
                            border: 'none',
                          }}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                        />
                      ) : isInteractivePlayerUrl(course.introVideoUrl) ? (
                        <iframe
                          key={course.introVideoUrl}
                          srcDoc={buildPlayerSrcDoc(course.introVideoUrl)}
                          title={`${course.title} - Interactive Intro`}
                          style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            width: '100%',
                            height: '100%',
                            border: 'none',
                          }}
                          allow="autoplay; fullscreen"
                          allowFullScreen
                        />
                      ) : (
                        <video
                          src={course.introVideoUrl}
                          poster={course.thumbnail || undefined}
                          controls
                          playsInline
                          style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            width: '100%',
                            height: '100%',
                            objectFit: 'contain',
                          }}
                        />
                      )}
                    </div>
                    <div
                      style={{
                        padding: '8px 12px',
                        background: 'var(--color-surface-2)',
                        borderTop: '1px solid var(--color-border)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: 12,
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 600 }}>
                        <PlayCircle size={14} style={{ color: 'var(--color-primary)' }} />
                        Official Intro Preview
                      </span>
                      <Badge variant={course.introVideoSource === 'cloudinary' ? 'success' : 'primary'} size="xs">
                        {course.introVideoSource === 'cloudinary' ? 'Cloudinary Video' : 'YouTube Server'}
                      </Badge>
                    </div>
                  </div>
                ) : course.thumbnail ? (
                  <img
                    src={course.thumbnail}
                    alt={course.title}
                    style={{
                      width: '100%',
                      height: 185,
                      objectFit: 'cover',
                      display: 'block',
                    }}
                  />
                ) : null}
              </div>

              {/* Pricing Box inside Hero */}
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderTop: '4px solid #35D0BA',
                  borderRadius: 12,
                  padding: 18,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  boxShadow: '0 12px 28px -8px rgba(0,0,0,0.28)',
                  color: '#0f172a',
                }}
              >
                <div>
                  <span style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                    Special Course Fee
                  </span>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 2 }}>
                    <b style={{ fontSize: 28, fontWeight: 800, color: '#101D36' }}>
                      ₹{course.pricing?.salePrice?.toLocaleString('en-IN')}
                    </b>
                    {hasDiscount && (
                      <span style={{ fontSize: 15, textDecoration: 'line-through', color: '#94a3b8' }}>
                        ₹{course.pricing?.regularPrice?.toLocaleString('en-IN')}
                      </span>
                    )}
                    {discountPct > 0 && (
                      <span style={{ fontSize: 11, fontWeight: 700, background: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: 999 }}>
                        Save {discountPct}%
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Clock size={12} /> Valid for {course.pricing?.duration} · {totalLessons} lessons
                  </div>
                </div>

                <button
                  type="button"
                  style={{
                    width: '100%',
                    padding: '11px 16px',
                    borderRadius: 10,
                    border: 'none',
                    background: '#101D36',
                    color: '#ffffff',
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Proceed to Pay ₹{course.pricing?.salePrice?.toLocaleString('en-IN')}
                </button>

                <div style={{ fontSize: 11.5, color: '#475569', display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
                  <ShieldCheck size={14} style={{ color: '#059669' }} />
                  <span>Instant access on students.wellfindacademic.com</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div style={{ padding: '26px 30px', background: '#f8fafc' }}>
          {/* Wellfind Learning Portal Info Box */}
          <div
            style={{
              padding: '14px 18px',
              borderRadius: 12,
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              marginBottom: 24,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 13,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: '#ecfdf5',
                  color: '#0f766e',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Laptop size={19} />
              </span>
              <div>
                <b style={{ display: 'block', color: '#0f172a' }}>
                  100% Online &amp; Self-Paced Learning
                </b>
                <span style={{ color: '#64748b' }}>
                  {course.hardwareReq || 'English & Hinglish notes, audio sync, and practice questions on Wellfind Student Portal.'}
                </span>
              </div>
            </div>
            <a href="https://students.wellfindacademic.com" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
              <Button size="xs" variant="outline">
                students.wellfindacademic.com <ExternalLink size={12} style={{ marginLeft: 4 }} />
              </Button>
            </a>
          </div>

          {/* Highlights / What You Will Learn */}
          <div style={{ marginBottom: 28 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>What you will master:</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 10 }}>
              {course.highlights?.map((point, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13 }}>
                  <CheckCircle2 size={16} style={{ color: 'var(--color-success)', flexShrink: 0, marginTop: 2 }} />
                  <span>{point}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Curriculum Breakdown */}
          <div style={{ marginBottom: 28 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Practical Curriculum & Lessons:</h3>
              <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                {course.modules?.length} Modules • {course.modules?.reduce((sum, m) => sum + (m.lessons?.length || 0), 0)} Lessons
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {course.modules?.map((module) => {
                const isOpen = openModuleId === module.id
                return (
                  <div
                    key={module.id}
                    style={{
                      border: '1px solid var(--color-border)',
                      borderRadius: 10,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        padding: '12px 16px',
                        background: 'var(--color-surface-2)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        cursor: 'pointer',
                      }}
                      onClick={() => setOpenModuleId(isOpen ? null : module.id)}
                    >
                      <div>
                        <b style={{ fontSize: 14 }}>{module.title}</b>
                        <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                          {module.description}
                        </p>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                          {module.lessons?.length} lessons
                        </span>
                        {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </div>
                    </div>

                    {isOpen && (
                      <div style={{ padding: '8px 16px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {module.lessons?.map((lesson) => (
                          <div
                            key={lesson.id}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '8px 10px',
                              borderRadius: 6,
                              fontSize: 13,
                              background: 'var(--color-background)',
                              border: '1px solid var(--color-border)',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <PlayCircle size={15} style={{ color: lesson.isFreePreview ? 'var(--color-primary)' : 'var(--color-muted-foreground)' }} />
                              <span style={{ fontWeight: 500 }}>{lesson.title}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              {lesson.isFreePreview && (
                                <Badge variant="success" size="xs">Free Preview</Badge>
                              )}
                              <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>{lesson.duration}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* FAQs */}
          {course.faqs?.length > 0 && (
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Frequently Asked Questions:</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {course.faqs.map((faq, idx) => (
                  <div key={idx} style={{ padding: 14, borderRadius: 8, background: 'var(--color-surface-2)', border: '1px solid var(--color-border)' }}>
                    <b style={{ fontSize: 13, color: 'var(--color-foreground)' }}>Q: {faq.question}</b>
                    <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--color-muted-foreground)' }}>
                      {faq.answer}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
