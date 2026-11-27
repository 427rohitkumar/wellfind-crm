import { useState } from 'react'
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  IndianRupee,
  Laptop,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  Video,
  Wrench,
  X,
} from 'lucide-react'
import { Badge, Button } from '@/components/ui'
import { parseYouTubeId, getYouTubeEmbedUrl, YoutubeIcon } from './courseMediaHelper'

export function CourseLandingModal({ course, onClose }) {
  const [openModuleId, setOpenModuleId] = useState(course.modules?.[0]?.id || null)

  if (!course) return null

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
            background: 'var(--color-surface-2)',
            padding: '12px 20px',
            borderBottom: '1px solid var(--color-border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Badge variant="primary" size="sm">Skill Course Landing Preview</Badge>
            <span style={{ fontSize: 13, color: 'var(--color-muted-foreground)' }}>
              How learners and visitors see this course on the portal
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--color-muted-foreground)',
              padding: 4,
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Hero Section */}
        <div
          style={{
            background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.1) 0%, rgba(37, 99, 235, 0.08) 100%)',
            padding: '36px 32px',
            borderBottom: '1px solid var(--color-border)',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, justifyContent: 'space-between' }}>
            <div style={{ flex: 1, minWidth: 320 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <Badge variant="primary" size="sm">{course.category}</Badge>
                <Badge variant="outline" size="sm">{course.skillLevel || 'Beginner'}</Badge>
                {course.certificateIncluded && (
                  <Badge variant="success" size="sm">
                    <Award size={12} style={{ marginRight: 4 }} /> Certificate Included
                  </Badge>
                )}
                <span style={{ fontSize: 13, color: 'var(--color-muted-foreground)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Star size={14} fill="#f59e0b" color="#f59e0b" /> <b>{course.analytics?.rating || 4.9}</b> ({course.analytics?.reviewsCount || 24} ratings)
                </span>
              </div>

              <h1 style={{ fontSize: 26, fontWeight: 800, margin: '0 0 12px', lineHeight: 1.25, color: 'var(--color-foreground)' }}>
                {course.title}
              </h1>
              <p style={{ fontSize: 15, color: 'var(--color-muted-foreground)', margin: '0 0 16px', lineHeight: 1.5 }}>
                {course.subtitle}
              </p>

              {/* Tools Covered Chips */}
              {course.toolsCovered && course.toolsCovered.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-muted-foreground)', display: 'block', marginBottom: 6 }}>
                    Tools & Technologies Taught:
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {course.toolsCovered.map((tool, idx) => (
                      <span
                        key={idx}
                        style={{
                          fontSize: 12,
                          padding: '3px 8px',
                          borderRadius: 6,
                          background: 'var(--color-surface-2)',
                          border: '1px solid var(--color-border)',
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <Wrench size={11} /> {tool}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 13, color: 'var(--color-muted-foreground)' }}>
                <span>Mentor: <b style={{ color: 'var(--color-foreground)' }}>{course.instructor?.name}</b></span>
                <span>•</span>
                <span>Enrolled: <b>{course.analytics?.totalEnrolled || 0} students</b></span>
                <span>•</span>
                <span>LMS: <b>{course.lmsProvider || 'Sailvam AI'}</b></span>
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
                  <div style={{ position: 'relative' }}>
                    <img
                      src={course.thumbnail}
                      alt={course.title}
                      style={{
                        width: '100%',
                        height: 190,
                        objectFit: 'cover',
                        display: 'block',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'linear-gradient(to top, rgba(0,0,0,0.6) 0%, transparent 50%)',
                        display: 'flex',
                        alignItems: 'flex-end',
                        padding: 10,
                      }}
                    >
                      <Badge variant="primary" size="xs">Course Cover Graphic</Badge>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Pricing Box inside Hero */}
              <div
                style={{
                  background: 'var(--color-surface-2)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 12,
                  padding: 20,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)',
                }}
              >
                <div>
                  <span style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>Special Course Fee</span>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <b style={{ fontSize: 28, color: 'var(--color-foreground)' }}>
                      ₹{course.pricing?.salePrice?.toLocaleString('en-IN')}
                    </b>
                    {course.pricing?.regularPrice && (
                      <span style={{ fontSize: 16, textDecoration: 'line-through', color: 'var(--color-muted-foreground)' }}>
                        ₹{course.pricing?.regularPrice?.toLocaleString('en-IN')}
                      </span>
                    )}
                    {course.pricing?.discountPercent > 0 && (
                      <Badge variant="success" size="xs">{course.pricing?.discountPercent}% OFF</Badge>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)', marginTop: 4 }}>
                    Valid for {course.pricing?.duration}
                  </div>
                </div>

                <Button variant="primary" style={{ width: '100%', justifyContent: 'center' }}>
                  Enroll Now • Instant Access
                </Button>

                <div style={{ fontSize: 11, color: 'var(--color-muted-foreground)', display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
                  <ShieldCheck size={14} style={{ color: 'var(--color-success)' }} />
                  <span>Instant payment via Razorpay UPI / Cards</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div style={{ padding: '28px 32px' }}>
          {/* Sailvam AI LMS & Laptop Virtual Setup Info Box */}
          <div
            style={{
              padding: '14px 18px',
              borderRadius: 10,
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              marginBottom: 24,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 13,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Laptop size={20} color="#ef4444" />
              <div>
                <b style={{ display: 'block', color: 'var(--color-foreground)' }}>
                  100% Online & Laptop-Based Learning
                </b>
                <span style={{ color: 'var(--color-muted-foreground)' }}>
                  {course.hardwareReq || 'All you need is a laptop and internet connection. Videos stream via Sailvam AI LMS.'}
                </span>
              </div>
            </div>
            <a href="http://sailvam.tech/" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
              <Button size="xs" variant="outline">
                Visit Sailvam.tech <ExternalLink size={12} style={{ marginLeft: 4 }} />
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
