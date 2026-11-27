import { useState, useEffect } from 'react'
import {
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  PlayCircle,
  Search,
  Sparkles,
  Video,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { Button, Card, Badge } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { getStudentEnrolledCourses } from '@/services/studentPortalService'

export default function StudentCourses() {
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [expandedCourseId, setExpandedCourseId] = useState(null)

  useEffect(() => {
    getStudentEnrolledCourses()
      .then((data) => setCourses(data || []))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return <PageLoader label="Loading your courses…" />
  }

  const filteredCourses = courses.filter((c) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      c.title.toLowerCase().includes(q) ||
      c.subject.toLowerCase().includes(q) ||
      c.classLevel.toLowerCase().includes(q)
    )
  })

  return (
    <div className="page__section">
      <header className="page__header" style={{ marginBottom: 20 }}>
        <div className="page__headline">
          <h1 className="page__title">My Online Courses</h1>
          <p className="page__description">
            Access your registered video courses, review syllabus chapters, and continue learning on Sailvam AI LMS.
          </p>
        </div>
        <div style={{ position: 'relative', width: 260 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-muted-foreground)', pointerEvents: 'none' }} />
          <input
            type="text"
            className="wf-input"
            style={{ paddingLeft: 30, width: '100%', height: 36, fontSize: 13 }}
            placeholder="Search courses or subjects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </header>

      {/* Sailvam AI Connection Info */}
      <div
        style={{
          background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.06) 0%, rgba(249, 115, 22, 0.06) 100%)',
          border: '1px solid rgba(239, 68, 68, 0.2)',
          borderRadius: 12,
          padding: '14px 18px',
          marginBottom: 24,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Sparkles size={20} style={{ color: '#ef4444', flexShrink: 0 }} />
          <span style={{ fontSize: 13, color: 'var(--color-foreground)' }}>
            All video lectures are organized seamlessly inside <b>Sailvam AI LMS</b> without distracting ads or algorithm noise.
          </span>
        </div>
        <a href="http://sailvam.tech/" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
          <Button variant="outline" size="sm">
            Visit Sailvam.tech <ExternalLink size={13} style={{ marginLeft: 6 }} />
          </Button>
        </a>
      </div>

      {filteredCourses.length === 0 ? (
        <Card style={{ padding: 40, textAlign: 'center' }}>
          <BookOpen size={40} style={{ margin: '0 auto 12px', color: 'var(--color-muted-foreground)' }} />
          <h3>No courses found</h3>
          <p style={{ color: 'var(--color-muted-foreground)', fontSize: 13 }}>
            No enrolled courses match your current search query.
          </p>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {filteredCourses.map((course) => {
            const isExpanded = expandedCourseId === course.id
            return (
              <Card key={course.id} style={{ padding: 22 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
                  <div style={{ flex: 1, minWidth: 280 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <Badge variant="primary" size="xs">{course.category || course.subject}</Badge>
                      <Badge variant="outline" size="xs">{course.skillLevel || 'Beginner'}</Badge>
                      <Badge variant="success" size="xs">Paid & Active</Badge>
                    </div>
                    <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 6px', color: 'var(--color-foreground)' }}>
                      {course.title}
                    </h2>
                    <p style={{ fontSize: 13, color: 'var(--color-muted-foreground)', margin: '0 0 8px' }}>
                      Mentor: <b>{course.instructor}</b> • Platform: <b>{course.platform} LMS</b>
                    </p>

                    {/* Tools Covered */}
                    {course.toolsCovered && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 12 }}>
                        {course.toolsCovered.map((tool, idx) => (
                          <span
                            key={idx}
                            style={{
                              fontSize: 11,
                              padding: '2px 8px',
                              borderRadius: 4,
                              background: 'var(--color-surface-2)',
                              border: '1px solid var(--color-border)',
                              fontWeight: 600,
                              color: 'var(--color-foreground)',
                            }}
                          >
                            {tool}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Meta info tags */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, fontSize: 12 }}>
                      <div>
                        <span style={{ color: 'var(--color-muted-foreground)' }}>Duration: </span>
                        <b>{course.duration}</b>
                      </div>
                      <div>
                        <span style={{ color: 'var(--color-muted-foreground)' }}>Access Valid Till: </span>
                        <b>{course.validityEnd}</b>
                      </div>
                      <div>
                        <span style={{ color: 'var(--color-muted-foreground)' }}>Amount Paid: </span>
                        <b style={{ color: 'var(--color-foreground)' }}>₹{course.amountPaid?.toLocaleString('en-IN')}</b> ({course.paymentMethod})
                      </div>
                    </div>
                  </div>

                  {/* Actions & Launch */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8, minWidth: 220 }}>
                    <a
                      href={course.lmsUrl || 'http://sailvam.tech/'}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ textDecoration: 'none', width: '100%' }}
                    >
                      <Button variant="primary" style={{ width: '100%', justifyContent: 'center' }}>
                        <PlayCircle size={16} style={{ marginRight: 6 }} /> Open in Sailvam AI
                      </Button>
                    </a>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setExpandedCourseId(isExpanded ? null : course.id)}
                    >
                      {isExpanded ? (
                        <>Hide Curriculum <ChevronUp size={14} style={{ marginLeft: 4 }} /></>
                      ) : (
                        <>View Syllabus & Chapters <ChevronDown size={14} style={{ marginLeft: 4 }} /></>
                      )}
                    </Button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--color-border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                    <span style={{ fontWeight: 600 }}>Course Completion</span>
                    <span style={{ fontWeight: 700, color: 'var(--color-primary)' }}>
                      {course.progress}% Completed ({course.completedLessons} of {course.totalLessons} lessons finished)
                    </span>
                  </div>
                  <div
                    style={{
                      width: '100%',
                      height: 8,
                      background: 'var(--color-border)',
                      borderRadius: 999,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${course.progress}%`,
                        height: '100%',
                        background: 'var(--color-primary)',
                        borderRadius: 999,
                      }}
                    />
                  </div>
                </div>

                {/* Expanded Syllabus Breakdown */}
                {isExpanded && course.syllabus && (
                  <div
                    style={{
                      marginTop: 16,
                      padding: 14,
                      background: 'var(--color-surface-2)',
                      borderRadius: 10,
                      border: '1px solid var(--color-border)',
                    }}
                  >
                    <h4 style={{ fontSize: 13, fontWeight: 700, margin: '0 0 10px' }}>Course Chapters & Progress:</h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {course.syllabus.map((item, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: 12,
                            padding: '6px 10px',
                            background: 'var(--color-background)',
                            borderRadius: 6,
                          }}
                        >
                          <span style={{ fontWeight: 500 }}>{item.chapter}</span>
                          <Badge
                            size="xs"
                            variant={item.status === 'completed' ? 'success' : item.status === 'in_progress' ? 'warning' : 'outline'}
                          >
                            {item.status === 'completed' ? 'Completed' : item.status === 'in_progress' ? 'In Progress' : 'Upcoming'}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
