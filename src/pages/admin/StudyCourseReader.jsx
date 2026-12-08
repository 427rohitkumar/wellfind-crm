import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Check, ChevronDown, ChevronLeft, ChevronRight, Languages, Printer } from 'lucide-react'
import { Button } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { Notice } from '@/pages/admin/adminUi'
import { useLoad } from '@/pages/admin/useLoad'
import { getCourse, getStudyMaterial } from '@/services/studyMaterialService'
import { SECTION_FORMATS, getLessonSections, getSectionFormatHtml, hasSectionFormatContent } from './articleData'
import { ArticleBody, QuestionsView } from './ArticleParts'
import { readUrl } from './courseCover'
import { printNote } from './noteHtml'

/** A course collection as a reader sees it: lessons + section slides on the left, active slide in the middle, section/lesson nav at the bottom. */
export default function StudyCourseReader() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [collapsedLessons, setCollapsedLessons] = useState({})
  const [sectionFormat, setSectionFormat] = useState('english')
  const [mediumOpen, setMediumOpen] = useState(false)
  const mediumRef = useRef(null)

  useEffect(() => {
    if (!mediumOpen) return undefined
    const onDown = (e) => {
      if (mediumRef.current && !mediumRef.current.contains(e.target)) setMediumOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setMediumOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [mediumOpen])
  const courseName = params.get('courseName') || ''
  const { data, loading, error } = useLoad(() => getCourse(courseName), [courseName])
  const pages = (data?.lessons || []).filter((l) => l.status === 'published')
  const at = Math.max(0, pages.findIndex((l) => String(l.id) === params.get('lesson')))
  const page = pages[at]
  const lesson = useLoad(() => (page ? getStudyMaterial(page.id) : null), [page?.id])

  if (loading) return <PageLoader label="Loading course…" />
  if (!data) return <div className="page__section"><Notice error={error || 'Course not found.'} /><Link to="/admin/study-courses">Back to courses</Link></div>
  const { course } = data
  const doc = lesson.data?.doc
  const sections = doc ? getLessonSections(doc) : []
  const rawSec = Number(params.get('section') || 1)
  const secIndex = sections.length > 0 ? Math.min(Math.max(0, (Number.isFinite(rawSec) ? rawSec : 1) - 1), sections.length - 1) : 0
  const activeSection = sections[secIndex] || null

  const go = (l, secNum = 1) => {
    const base = readUrl(course, l.id)
    navigate(secNum > 1 ? `${base}&section=${secNum}` : base)
  }
  const goSection = (nextSecIndex) => {
    if (!page) return
    const base = readUrl(course, page.id)
    navigate(nextSecIndex > 0 ? `${base}&section=${nextSecIndex + 1}` : base)
  }

  const menu = (
    <nav className="wf-book__menu" aria-label={`${course.courseName} lessons`}>
      <strong style={{ display: 'block', padding: '6px 8px' }}>{course.courseName}</strong>
      <ul style={{ paddingLeft: 0 }}>
        {pages.map((l, i) => {
          const isCurrent = l.id === page?.id
          const hasSubSections = isCurrent && sections.length > 1
          const isOpen = hasSubSections && !collapsedLessons[String(l.id)]
          return (
            <li key={l.id}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  background: isOpen ? '#F1F5F9' : 'transparent',
                  borderRadius: 8,
                }}
              >
                <Link
                  to={readUrl(course, l.id)}
                  aria-current={isCurrent && !hasSubSections ? 'page' : undefined}
                  onClick={() => {
                    if (isCurrent && hasSubSections) {
                      setCollapsedLessons((prev) => ({ ...prev, [String(l.id)]: !prev[String(l.id)] }))
                    } else {
                      setCollapsedLessons((prev) => ({ ...prev, [String(l.id)]: false }))
                    }
                  }}
                  style={{
                    flex: 1,
                    fontWeight: isCurrent ? 700 : undefined,
                    color: isCurrent && hasSubSections ? '#101D36' : undefined,
                  }}
                >
                  {i + 1}. {l.title}
                </Link>
                {hasSubSections && (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-label={isOpen ? `Collapse ${l.title}` : `Expand ${l.title}`}
                    onClick={() => setCollapsedLessons((prev) => ({ ...prev, [String(l.id)]: !prev[String(l.id)] }))}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      padding: 6,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      color: '#475569',
                    }}
                  >
                    <ChevronDown size={14} style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms' }} />
                  </button>
                )}
              </div>
              {isOpen && (
                <ul
                  style={{
                    padding: 6,
                    marginTop: 4,
                    marginBottom: 8,
                    listStyle: 'none',
                    background: '#F1F5F9',
                    border: '1px solid #E2E8F0',
                    borderRadius: 10,
                  }}
                >
                  {sections.map((sec, si) => {
                    const isSecActive = si === secIndex
                    return (
                      <li key={sec.id || si} style={{ marginBottom: 2 }}>
                        <button
                          type="button"
                          onClick={() => goSection(si)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 7,
                            background: isSecActive ? '#101D36' : 'transparent',
                            color: isSecActive ? '#FFFFFF' : '#475569',
                            fontWeight: isSecActive ? 700 : 500,
                            border: 'none',
                            borderRadius: 7,
                            padding: '6px 9px',
                            fontSize: 12,
                            textAlign: 'left',
                            width: '100%',
                            cursor: 'pointer',
                          }}
                        >
                          <span
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: '9999px',
                              flexShrink: 0,
                              background: isSecActive ? '#35D0BA' : '#94A3B8',
                            }}
                          />
                          <span>{si + 1}. {sec.title}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )

  const isFirstSection = secIndex === 0
  const contentSectionsCount = sections.filter((s) => !s.isQuestionsSection).length
  const isLastContentSection =
    !activeSection?.isQuestionsSection &&
    (contentSectionsCount <= 1 || secIndex === contentSectionsCount - 1)
  const activeFormatHtml =
    activeSection && !activeSection.isQuestionsSection
      ? getSectionFormatHtml(activeSection, sectionFormat)
      : ''
  const slideDoc = doc && activeSection && !activeSection.isQuestionsSection
    ? {
        ...doc,
        intro: isFirstSection ? doc.intro : '',
        learnPoints: isFirstSection ? doc.learnPoints : [],
        body: activeFormatHtml,
        keyPoints: isLastContentSection ? doc.keyPoints : [],
      }
    : doc

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <Link to="/admin/study-courses" className="wf-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><ChevronLeft size={14} /> Course Material</Link>
          <h1 className="page__title">{course.courseName}</h1>
        </div>
      </header>
      {pages.length === 0 ? (
        <p className="wf-muted">No published lesson in this course yet.</p>
      ) : (
        <>
          <details className="wf-book__mobile"><summary>Contents</summary><div style={{ padding: 8 }}>{menu}</div></details>
          <div className="wf-book">
            <aside className="wf-book__side">{menu}</aside>
            <div className="wf-book__page">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <p className="wf-muted" style={{ margin: 0 }}>
                    Lesson {at + 1} of {pages.length}
                    {sections.length > 1 ? ` · Section ${secIndex + 1} of ${sections.length}` : ''}
                  </p>
                  {!lesson.loading && doc && (
                    <>
                      <h2 style={{ margin: '4px 0 6px', fontSize: 26 }}>{doc.title}</h2>
                      <p className="wf-muted" style={{ marginBottom: 14 }}>{doc.readingMinutes ? `${doc.readingMinutes} min read` : ''}</p>
                    </>
                  )}
                </div>
                {!lesson.loading && doc && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    {!activeSection?.isQuestionsSection && (
                      <div ref={mediumRef} style={{ position: 'relative' }}>
                        <Button
                          size="sm"
                          variant="outline"
                          aria-haspopup="menu"
                          aria-expanded={mediumOpen}
                          title="Switch reading medium"
                          onClick={() => setMediumOpen((o) => !o)}
                        >
                          <Languages size={14} />
                          <span>{(SECTION_FORMATS.find((f) => f.key === sectionFormat) || SECTION_FORMATS[0]).label}</span>
                          <ChevronDown size={13} />
                        </Button>
                        {mediumOpen && (
                          <div
                            role="menu"
                            aria-label="Reading medium"
                            style={{
                              position: 'absolute',
                              top: 'calc(100% + 6px)',
                              right: 0,
                              minWidth: 180,
                              padding: 6,
                              borderRadius: 10,
                              background: '#FFFFFF',
                              border: '1px solid #E2E8F0',
                              boxShadow: '0 10px 25px rgba(15, 23, 42, 0.12)',
                              zIndex: 30,
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 2,
                            }}
                          >
                            {SECTION_FORMATS.map((fmt) => {
                              const isSelected = sectionFormat === fmt.key
                              const filled = hasSectionFormatContent(activeSection, fmt.field)
                              return (
                                <button
                                  key={fmt.key}
                                  type="button"
                                  role="menuitemradio"
                                  aria-checked={isSelected}
                                  onClick={() => {
                                    setSectionFormat(fmt.key)
                                    setMediumOpen(false)
                                  }}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 8,
                                    width: '100%',
                                    padding: '7px 10px',
                                    borderRadius: 7,
                                    border: 0,
                                    background: isSelected ? '#F1F5F9' : 'transparent',
                                    color: isSelected ? '#101D36' : '#334155',
                                    fontSize: 13,
                                    fontWeight: isSelected ? 700 : 500,
                                    cursor: 'pointer',
                                    textAlign: 'left',
                                  }}
                                >
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                                    <span
                                      style={{
                                        width: 6,
                                        height: 6,
                                        borderRadius: '9999px',
                                        background: filled ? '#10B981' : '#CBD5E1',
                                      }}
                                    />
                                    {fmt.label}
                                  </span>
                                  {isSelected && <Check size={14} color="#101D36" />}
                                </button>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )}
                    <Button size="sm" variant="outline" onClick={() => printNote(doc, `${course.courseName} · Lesson ${at + 1}`)}>
                      <Printer size={14} /> Print
                    </Button>
                  </div>
                )}
              </div>

              {lesson.loading ? <PageLoader label="Loading lesson…" /> : doc ? (
                <>

                  {sections.length > 1 && activeSection && !activeSection.isQuestionsSection && (
                    <h3 style={{ margin: '0 0 12px', fontSize: 20, fontWeight: 800, color: '#101D36' }}>
                      {activeSection.title}
                    </h3>
                  )}

                  {activeSection?.isQuestionsSection ? (
                    <QuestionsView questions={doc.questions} />
                  ) : (
                    <>
                      {hasSectionFormatContent(activeSection, (SECTION_FORMATS.find((f) => f.key === sectionFormat) || SECTION_FORMATS[0]).field) ? (
                        <ArticleBody doc={slideDoc} />
                      ) : (
                        <div style={{ padding: 18, borderRadius: 12, background: '#F8FAFC', border: '1px dashed #CBD5E1', color: '#475569', fontSize: 14 }}>
                          {(SECTION_FORMATS.find((f) => f.key === sectionFormat) || SECTION_FORMATS[0]).label} content is not added for this section yet.
                        </div>
                      )}
                      {isFirstSection && doc.videos?.length > 0 && <ul>{doc.videos.map((v) => <li key={v.videoId}><a href={`https://youtu.be/${v.videoId}`} target="_blank" rel="noreferrer">{v.title || 'Video'}</a></li>)}</ul>}
                    </>
                  )}
                </>
              ) : <Notice error={lesson.error || 'Could not open this lesson.'} />}

              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 28, flexWrap: 'wrap' }}>
                {secIndex > 0 ? (
                  <Button variant="outline" onClick={() => goSection(secIndex - 1)}><ChevronLeft size={14} /> Previous Section</Button>
                ) : at > 0 ? (
                  <Button variant="outline" onClick={() => go(pages[at - 1])}><ChevronLeft size={14} /> {pages[at - 1].title}</Button>
                ) : <span />}

                {secIndex < sections.length - 1 ? (
                  <Button onClick={() => goSection(secIndex + 1)}>Next Section ({secIndex + 2}/{sections.length}) <ChevronRight size={14} /></Button>
                ) : at < pages.length - 1 ? (
                  <Button variant="outline" onClick={() => go(pages[at + 1])}>{pages[at + 1].title} <ChevronRight size={14} /></Button>
                ) : null}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
