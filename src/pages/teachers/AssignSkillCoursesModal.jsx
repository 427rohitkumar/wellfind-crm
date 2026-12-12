import { useEffect, useState } from 'react'
import { X, BookOpen, Loader2, CheckCircle2 } from 'lucide-react'
import { Button, Badge } from '@/components/ui'
import { fetchCourses } from '@/pages/courses/coursesService'
import { assignTeacherSkillCourses } from '@/services/teacherService'

export function AssignSkillCoursesModal({ teacher, onClose, onSaved }) {
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedIds, setSelectedIds] = useState(
    Array.isArray(teacher?.assignedSkillCourseIds)
      ? teacher.assignedSkillCourseIds.map(String)
      : [],
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let ignore = false
    fetchCourses()
      .then((res) => {
        if (!ignore) setCourses(Array.isArray(res) ? res : res?.docs || [])
      })
      .catch(() => {})
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [])

  const toggle = (cid) => {
    const key = String(cid)
    setSelectedIds((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key],
    )
  }

  const handleSave = async () => {
    setSaving(true)
    setError('')
    try {
      const updated = await assignTeacherSkillCourses(teacher.id, selectedIds)
      if (onSaved) onSaved(updated)
      onClose()
    } catch (err) {
      setError(err?.message || 'Failed to update assigned courses.')
    } finally {
      setSaving(false)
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
          maxWidth: 540,
          background: '#fff',
          borderRadius: 16,
          overflow: 'hidden',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)',
          border: '1px solid #e2e8f0',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            background: '#0f172a',
            color: '#fff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BookOpen size={18} color="#35D0BA" />
            <div>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Assign Skill Courses</h3>
              <p style={{ margin: '2px 0 0', fontSize: 11.5, color: '#94a3b8' }}>
                {teacher?.name} ({teacher?.teacherCategory === 'skill_based' ? 'Skill-Based Teacher' : 'Normal Teacher'})
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#cbd5e1', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {error && (
            <div style={{ padding: '8px 10px', borderRadius: 8, background: '#fef2f2', color: '#b91c1c', fontSize: 12 }}>
              {error}
            </div>
          )}

          {loading ? (
            <div style={{ fontSize: 13, color: '#64748b', padding: 16, textAlign: 'center' }}>Loading courses...</div>
          ) : courses.length === 0 ? (
            <div style={{ fontSize: 13, color: '#64748b', padding: 16, textAlign: 'center' }}>No skill courses available yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 300, overflowY: 'auto' }}>
              {courses.map((c) => {
                const checked = selectedIds.includes(String(c.id))
                return (
                  <label
                    key={c.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 10,
                      border: checked ? '1px solid #0284c7' : '1px solid #e2e8f0',
                      background: checked ? '#eff6ff' : '#fff',
                      cursor: 'pointer',
                    }}
                  >
                    <input type="checkbox" checked={checked} onChange={() => toggle(c.id)} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>{c.title}</div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>
                        {c.category} · {c.skillLevel || 'Beginner'}
                      </div>
                    </div>
                    <Badge size="xs" variant="outline">{c.mainCategory || 'IT'}</Badge>
                  </label>
                )
              })}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 8, borderTop: '1px solid #e2e8f0' }}>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="button" variant="primary" disabled={saving} onClick={handleSave}>
              {saving ? (
                <><Loader2 size={14} className="animate-spin" style={{ marginRight: 6 }} /> Saving...</>
              ) : (
                <><CheckCircle2 size={14} style={{ marginRight: 6 }} /> Save Assignments ({selectedIds.length})</>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
