import { useEffect, useState } from 'react'
import { X, CheckCircle2, Copy, Check, GraduationCap, ShieldCheck, BookOpen, Mail, Loader2 } from 'lucide-react'
import { Button, Badge } from '@/components/ui'
import { fetchCourses } from '@/pages/courses/coursesService'
import { enrollSkillTeacher } from '@/services/teacherService'

export function EnrollSkillTeacherModal({ onClose, onSuccess }) {
  const [courses, setCourses] = useState([])
  const [loadingCourses, setLoadingCourses] = useState(true)

  const [form, setForm] = useState({
    name: '',
    email: '',
    mobile: '',
    gender: 'male',
    qualification: '',
    experienceYears: '2',
    skillTrack: 'IT',
    skills: '',
    locality: 'Patna',
    about: '',
    password: '',
  })
  const [teachingMode, setTeachingMode] = useState('Fully Online')
  const [selectedCourseIds, setSelectedCourseIds] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let ignore = false
    fetchCourses()
      .then((res) => {
        if (!ignore) setCourses(Array.isArray(res) ? res : res?.docs || [])
      })
      .catch(() => {})
      .finally(() => {
        if (!ignore) setLoadingCourses(false)
      })
    return () => {
      ignore = true
    }
  }, [])

  const toggleCourse = (cid) => {
    const key = String(cid)
    setSelectedCourseIds((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key],
    )
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!teachingMode) {
      setError('Please select a teaching mode.')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      const res = await enrollSkillTeacher({
        ...form,
        teachingModes: [teachingMode],
        experienceYears: Number(form.experienceYears) || 0,
        assignedSkillCourseIds: selectedCourseIds,
      })
      setResult(res)
      if (onSuccess) onSuccess(res)
    } catch (err) {
      setError(err?.message || 'Failed to enroll skill-based teacher.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCopyCredentials = async () => {
    if (!result?.credentials) return
    const text = `Wellfind Academic Teacher Login\nEmail: ${result.credentials.email}\nPassword: ${result.credentials.password}`
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(15, 23, 42, 0.58)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 680,
          maxHeight: '92vh',
          overflowY: 'auto',
          background: '#fff',
          borderRadius: 16,
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)',
          border: '1px solid #e2e8f0',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid #e2e8f0',
            background: '#0f172a',
            color: '#fff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <GraduationCap size={20} color="#35D0BA" />
            <div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Enroll Skill-Based Teacher</h3>
              <p style={{ margin: '2px 0 0', fontSize: 12, color: '#94a3b8' }}>
                Direct instructor onboarding for Skill Courses · No registration fee
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#cbd5e1', cursor: 'pointer', padding: 4 }}
          >
            <X size={18} />
          </button>
        </div>

        {result ? (
          <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12, background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
              <CheckCircle2 size={22} color="#059669" />
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, color: '#065f46' }}>
                  {result.teacher?.name || form.name} enrolled as Skill-Based Teacher!
                </div>
                <div style={{ fontSize: 12, color: '#047857', marginTop: 2 }}>
                  {result.email?.sent
                    ? 'Login credentials have been emailed to the teacher.'
                    : `Email could not be sent (${result.email?.error || 'SMTP disabled'}). Share the credentials below manually.`}
                </div>
              </div>
            </div>

            <div style={{ padding: 16, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: '#475569' }}>
                  Teacher Dashboard Credentials
                </span>
                <Button size="xs" variant="outline" onClick={handleCopyCredentials}>
                  {copied ? <Check size={12} style={{ marginRight: 4 }} /> : <Copy size={12} style={{ marginRight: 4 }} />}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>
              <div style={{ fontSize: 13, color: '#0f172a', display: 'grid', gap: 6 }}>
                <div><strong>Email:</strong> <code>{result.credentials?.email}</code></div>
                <div><strong>Password:</strong> <code>{result.credentials?.password}</code></div>
                <div><strong>Assigned Courses:</strong> {selectedCourseIds.length} course(s)</div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button variant="primary" onClick={onClose}>Done</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, background: '#eff6ff', border: '1px solid #bfdbfe', fontSize: 12, color: '#1e40af' }}>
              <ShieldCheck size={16} />
              <span>
                <strong>No Registration Fee:</strong> Admin-enrolled Skill-Based Teachers are directly approved, receive dashboard credentials via email, and skip tuition enquiry &amp; fee steps.
              </span>
            </div>

            {error && (
              <div style={{ padding: '10px 12px', borderRadius: 8, background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontSize: 12.5, fontWeight: 600 }}>
                {error}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600, color: '#334155' }}>
                Full Name *
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Er. Rakesh Sharma"
                  style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600, color: '#334155' }}>
                Email Address * (Login ID)
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="instructor@wellfind.in"
                  style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600, color: '#334155' }}>
                Mobile Number *
                <input
                  required
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  placeholder="10-digit mobile"
                  style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600, color: '#334155' }}>
                Qualification *
                <input
                  required
                  value={form.qualification}
                  onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                  placeholder="e.g. B.Tech CSE, MCA"
                  style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600, color: '#334155' }}>
                Skill Track
                <select
                  value={form.skillTrack}
                  onChange={(e) => setForm({ ...form, skillTrack: e.target.value })}
                  style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                >
                  <option value="IT">IT (Coding &amp; Programming, AI)</option>
                  <option value="Non-IT">Non-IT (Video Editing, Design, Marketing)</option>
                  <option value="Both">Both (IT &amp; Non-IT)</option>
                </select>
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600, color: '#334155' }}>
                Experience (Years)
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={form.experienceYears}
                  onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
                  style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600, color: '#334155' }}>
                Skills / Technologies (comma separated)
                <input
                  value={form.skills}
                  onChange={(e) => setForm({ ...form, skills: e.target.value })}
                  placeholder="e.g. C Programming, Python, DSA"
                  style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600, color: '#334155' }}>
                City
                <input
                  value={form.locality}
                  onChange={(e) => setForm({ ...form, locality: e.target.value })}
                  placeholder="e.g. Patna"
                  style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
              </label>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: '#334155' }}>
                Teaching Mode *
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {['Fully Online', 'Hybrid (Online + Offline)', 'Fully Offline'].map((mode) => {
                  const checked = teachingMode === mode
                  return (
                    <label
                      key={mode}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 7,
                        padding: '7px 12px',
                        borderRadius: 8,
                        border: checked ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                        background: checked ? '#eff6ff' : '#fff',
                        color: checked ? '#0369a1' : '#334155',
                        fontSize: 12.5,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="radio"
                        name="skill-teacher-mode"
                        value={mode}
                        checked={checked}
                        onChange={() => setTeachingMode(mode)}
                      />
                      <span>{mode}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600, color: '#334155' }}>
              Instructor Bio / Notes
              <textarea
                rows={2}
                value={form.about}
                onChange={(e) => setForm({ ...form, about: e.target.value })}
                placeholder="Brief background or recording/teaching role..."
                style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, resize: 'vertical' }}
              />
            </label>

            <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 12, background: '#f8fafc' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#0f172a' }}>
                  <BookOpen size={14} color="#0284c7" /> Assign Skill Courses ({selectedCourseIds.length} selected)
                </span>
              </div>
              {loadingCourses ? (
                <div style={{ fontSize: 12, color: '#64748b' }}>Loading skill courses...</div>
              ) : courses.length === 0 ? (
                <div style={{ fontSize: 12, color: '#64748b' }}>No skill courses found yet. You can assign courses later too.</div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 8, maxHeight: 170, overflowY: 'auto' }}>
                  {courses.map((c) => {
                    const checked = selectedCourseIds.includes(String(c.id))
                    return (
                      <label
                        key={c.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          padding: '7px 10px',
                          borderRadius: 8,
                          border: checked ? '1px solid #0284c7' : '1px solid #e2e8f0',
                          background: checked ? '#eff6ff' : '#fff',
                          cursor: 'pointer',
                          fontSize: 12,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCourse(c.id)}
                        />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {c.title}
                          </div>
                          <div style={{ fontSize: 10.5, color: '#64748b' }}>{c.category}</div>
                        </div>
                        <Badge size="xs" variant="outline">{c.mainCategory || 'IT'}</Badge>
                      </label>
                    )
                  })}
                </div>
              )}
            </div>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600, color: '#334155' }}>
              Initial Password (optional — leave blank to auto-generate &amp; email)
              <input
                type="text"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Auto-generated strong password if left empty"
                style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 6, borderTop: '1px solid #e2e8f0' }}>
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting ? (
                  <><Loader2 size={14} className="animate-spin" style={{ marginRight: 6 }} /> Enrolling...</>
                ) : (
                  <><Mail size={14} style={{ marginRight: 6 }} /> Enroll &amp; Send Credentials</>
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
