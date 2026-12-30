import { TableLoader } from '@/components/ui/Loaders'
import { useCallback, useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronDown, ChevronUp, KeyRound, Plus, RefreshCw, Search, ShieldCheck, Trash2 } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import {
  USER_STATUSES, blockUser, createUser, deleteUser, docsOf, fmtDateTime,
  listUsers, reactivateUser, resetUserPassword, suspendUser, unblockUser, updateUser,
} from '@/services/adminApi'
import { getAuthUser } from '@/services/apiClient'
import { FormRow, Modal, Notice, Pager, StatusBadge } from './adminUi'
import { inputCls, useLoad } from './useLoad'
import { ROLE_LABELS, ROLE_SUMMARY, STAFF_ROLES } from '@/services/roles'
import { CLASS_OPTIONS } from './studyMaterialsData'
import { useAuth } from '@/hooks/useAuth'
import { fetchCourses } from '@/pages/courses/coursesService'

const SKILL_ROLE_PRESETS = [
  'Video Editor',
  'Editor',
  'Coder',
  'Programmer',
  'Web Developer',
  'Graphic Designer',
  'Data Analyst',
  'Digital Marketer',
]

const KIDS_CLASSES = ['Nursery', 'LKG', 'UKG']
const ACADEMIC_CLASSES = ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10']

const CLASS_GROUPS = [
  { label: 'All Classes', classes: CLASS_OPTIONS },
  { label: 'All Wellfound Kids Classes', classes: KIDS_CLASSES },
  { label: 'All Wellfound Academic Classes', classes: ACADEMIC_CLASSES },
  { label: 'Primary (1–5)', classes: ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'] },
  { label: 'Middle (6–8)', classes: ['Class 6', 'Class 7', 'Class 8'] },
  { label: 'High (9–10)', classes: ['Class 9', 'Class 10'] },
]

export default function Users() {
  const me = getAuthUser()
  const { user: authUser, token, setSession } = useAuth()
  const [searchParams] = useSearchParams()
  const initialTab = searchParams.get('tab') === 'teachers' ? 'teachers' : 'staff'
  const initialSearch = searchParams.get('search') || ''

  const [accountScope, setAccountScope] = useState(initialTab) // 'staff' | 'teachers'
  const [page, setPage] = useState(1)
  const [role, setRole] = useState('all')
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState(initialTab === 'teachers' ? '' : initialSearch)
  const [query, setQuery] = useState(initialTab === 'teachers' ? '' : initialSearch)
  const [teacherPickerSearch, setTeacherPickerSearch] = useState(initialTab === 'teachers' ? initialSearch : '')
  const [teacherPickerQuery, setTeacherPickerQuery] = useState(initialTab === 'teachers' ? initialSearch : '')
  const [msg, setMsg] = useState({ error: '', success: '' })
  const [modal, setModal] = useState(null) // {type:'create'|'edit'|'password', user?, password?}
  const [busyId, setBusyId] = useState(null)
  const [showRolesGuide, setShowRolesGuide] = useState(false)

  // Auto-search debounce as user types
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1)
      setQuery(search.trim())
    }, 250)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    const timer = setTimeout(() => {
      setTeacherPickerQuery(teacherPickerSearch.trim())
    }, 250)
    return () => clearTimeout(timer)
  }, [teacherPickerSearch])

  const effectiveRoleParam =
    accountScope === 'teachers' && role === 'all' ? 'teacher' : role

  const { data, loading, error, reload } = useLoad(
    () => listUsers({ page, limit: 100, role: effectiveRoleParam, status, search: query }),
    [page, effectiveRoleParam, status, query],
  )
  const { data: pickerData, loading: pickerLoading } = useLoad(
    () =>
      accountScope === 'teachers' && teacherPickerQuery
        ? listUsers({ page: 1, limit: 15, role: 'teacher', search: teacherPickerQuery })
        : Promise.resolve({ docs: [] }),
    [accountScope, teacherPickerQuery],
  )

  const adminStaffRoles = ['super_admin', ...STAFF_ROLES]
  const getUserRoles = (u) => {
    const raw = Array.isArray(u.roles) && u.roles.length > 0 ? u.roles : [u.role]
    return Array.from(new Set([u.role, ...raw.map((r) => (typeof r === 'object' && r ? r.value || r.role || r.id : r))].filter(Boolean)))
  }
  const users = docsOf(data).filter((u) => {
    const uRoles = getUserRoles(u)
    if (accountScope === 'teachers') {
      return uRoles.includes('teacher') && uRoles.some((r) => adminStaffRoles.includes(r))
    }
    return uRoles.some((r) => adminStaffRoles.includes(r))
  })
  const pickerTeachers = docsOf(pickerData)

  const run = async (id, fn, okMsg) => {
    setBusyId(id)
    setMsg({ error: '', success: '' })
    try {
      const res = await fn()
      setMsg({ error: '', success: okMsg })
      await reload()
      return res
    } catch (e) {
      setMsg({ error: e.message, success: '' })
    } finally {
      setBusyId(null)
    }
  }

  const onReset = async (u) => {
    if (!window.confirm(`Generate a temporary password for ${u.email}?`)) return
    const res = await run(u.id, () => resetUserPassword(u.id), 'Password reset.')
    const pw = res?.temporaryPassword || res?.tempPassword || res?.password
    setModal({ type: 'password', user: u, password: pw, raw: pw ? null : res })
  }

  const onDelete = (u) => {
    if (!window.confirm(`Permanently delete ${u.email}? This cannot be undone.`)) return
    run(u.id, () => deleteUser(u.id), 'User deleted.')
  }

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">User Management</h1>
          <p className="page__description">Create admin &amp; staff accounts, block or suspend access, reset passwords.</p>
        </div>
        <div className="page__action">
          <Button variant="outline" onClick={reload}><RefreshCw size={16} style={{ marginRight: 8 }} />Refresh</Button>
          <Button onClick={() => setModal({ type: 'create' })}><Plus size={16} style={{ marginRight: 8 }} />New user</Button>
        </div>
      </header>

      <Notice {...msg} onClose={() => setMsg({ error: '', success: '' })} />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        {[
          { id: 'staff', label: 'Admin & Staff' },
          { id: 'teachers', label: 'Teachers (Assign Admin Roles)' },
        ].map((tab) => {
          const active = accountScope === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setAccountScope(tab.id)
                setRole('all')
                setPage(1)
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 14px',
                borderRadius: 8,
                fontSize: 12.5,
                fontWeight: 600,
                cursor: 'pointer',
                border: active ? '1px solid var(--color-primary, #338a84)' : '1px solid var(--color-border-strong, #cbd5e1)',
                background: active ? 'var(--color-primary, #338a84)' : 'var(--color-surface, #fff)',
                color: active ? '#fff' : 'var(--color-foreground, #334155)',
              }}
            >
              {tab.id === 'teachers' && <ShieldCheck size={14} />}
              {tab.label}
            </button>
          )
        })}
      </div>

      {accountScope === 'teachers' && (
        <Card style={{ marginBottom: 16 }}>
          <div className="wf-sectionhead" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h3>Find Teacher to Assign Admin Role</h3>
              <p>Search any approved teacher in the database by name or email, then click to assign admin/staff roles.</p>
            </div>
            <div className="wf-searchbox" style={{ minWidth: 280, flex: '1 1 280px', maxWidth: 420 }}>
              <Search size={14} />
              <input
                className={inputCls}
                placeholder="Search teacher by name or email…"
                value={teacherPickerSearch}
                onChange={(e) => setTeacherPickerSearch(e.target.value)}
              />
            </div>
          </div>

          {teacherPickerQuery && (
            <div style={{ padding: '0 20px 18px' }}>
              {pickerLoading ? (
                <div style={{ fontSize: 12.5, color: 'var(--color-muted-foreground)', padding: '8px 0' }}>
                  Searching database…
                </div>
              ) : pickerTeachers.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--color-muted-foreground)', padding: '8px 0' }}>
                  No teacher account found matching &quot;{teacherPickerQuery}&quot;.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 10 }}>
                  {pickerTeachers.map((t) => {
                    const tRoles = getUserRoles(t)
                    const hasAdminRole = tRoles.some((r) => adminStaffRoles.includes(r))
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setModal({ type: 'edit', user: t })}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: '1px solid #cbd5e1',
                          background: '#f8fafc',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {t.fullName || t.email}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {t.email}
                          </div>
                          <div style={{ marginTop: 4, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {tRoles.map((r) => (
                              <span key={r} className="wf-badge" style={{ fontSize: 10 }}>
                                {ROLE_LABELS[r] || r}
                              </span>
                            ))}
                          </div>
                        </div>
                        <span
                          style={{
                            flexShrink: 0,
                            fontSize: 11.5,
                            fontWeight: 700,
                            padding: '5px 10px',
                            borderRadius: 8,
                            background: hasAdminRole ? '#e0f2fe' : '#0f172a',
                            color: hasAdminRole ? '#0369a1' : '#fff',
                          }}
                        >
                          {hasAdminRole ? 'Edit Roles' : 'Assign Role'}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      <Card>
        <div className="wf-sectionhead" style={{ flexWrap: 'wrap' }}>
          <div>
            <h3>{accountScope === 'teachers' ? 'Teachers with Admin Roles' : 'Accounts'}</h3>
            <p>{data ? `${users.length} shown` : 'Loading…'}</p>
          </div>
          <div className="wf-filterbar">
            <form className="wf-searchbox" onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()) }}>
              <Search size={14} />
              <input className={inputCls} placeholder="Search by email" value={search} onChange={(e) => setSearch(e.target.value)} />
            </form>
            <select className={inputCls} style={{ width: 170 }} value={role} onChange={(e) => { setPage(1); setRole(e.target.value) }} aria-label="Role">
              <option value="all">All roles</option>
              {adminStaffRoles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r] || r}</option>)}
              <option value="teacher">{ROLE_LABELS.teacher}</option>
            </select>
            <select className={inputCls} style={{ width: 150 }} value={status} onChange={(e) => { setPage(1); setStatus(e.target.value) }} aria-label="Status">
              <option value="all">All statuses</option>
              {USER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        <div className="wf-table-wrap">
          <table className="wf-table">
            <thead>
              <tr><th>Email</th><th>Role</th><th>Status</th><th>Created</th><th className="num">Actions</th></tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={5} style={{ padding: 0 }}><TableLoader columns={5} /></td></tr>}
              {!loading && error && <tr><td colSpan={5} className="wf-state is-error">{error}</td></tr>}
              {!loading && !error && users.length === 0 && (
                <tr><td colSpan={5} className="wf-state">No users found.</td></tr>
              )}
              {!loading && users.map((u) => {
                const self = me && String(me.id) === String(u.id)
                const busy = busyId === u.id
                const rawRoles = Array.isArray(u.roles) && u.roles.length > 0 ? u.roles : [u.role]
                const userRoles = Array.from(
                  new Set(
                    [
                      u.role,
                      ...rawRoles.map((r) => (typeof r === 'object' && r ? r.value || r.role || r.id : r)),
                    ].filter(Boolean)
                  )
                )
                return (
                  <tr key={u.id}>
                    <td className="wf-cell-title">{u.email}{self && <span className="wf-chip" style={{ marginLeft: 8 }}>you</span>}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        {userRoles.slice(0, 2).map((r) => {
                          let badgeStyle = {
                            display: 'inline-flex',
                            alignItems: 'center',
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontSize: '12px',
                            fontWeight: 600,
                            lineHeight: 1.2,
                          }
                          if (r === 'super_admin') {
                            badgeStyle = { ...badgeStyle, background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe' }
                          } else if (r === 'course_manager') {
                            badgeStyle = { ...badgeStyle, background: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0' }
                          } else if (r === 'teacher') {
                            badgeStyle = { ...badgeStyle, background: '#f8fafc', color: '#475569', border: '1px solid #cbd5e1' }
                          } else if (r === 'student') {
                            badgeStyle = { ...badgeStyle, background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }
                          } else {
                            badgeStyle = { ...badgeStyle, background: '#faf5ff', color: '#7e22ce', border: '1px solid #e9d5ff' }
                          }
                          return (
                            <span key={r} style={badgeStyle}>
                              {ROLE_LABELS[r] || r}
                            </span>
                          )
                        })}
                        {userRoles.length > 2 && (
                          <span
                            title={userRoles.map((r) => ROLE_LABELS[r] || r).join(', ')}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              padding: '3px 8px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              fontWeight: 600,
                              lineHeight: 1.2,
                              background: '#f1f5f9',
                              color: '#475569',
                              border: '1px solid #cbd5e1',
                              cursor: 'default',
                            }}
                          >
                            +{userRoles.length - 2} …
                          </span>
                        )}
                      </div>
                    </td>
                    <td><StatusBadge status={u.status} /></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(u.createdAt)}</td>
                    <td>
                      <div className="wf-actions" style={{ justifyContent: 'flex-end' }}>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => setModal({ type: 'edit', user: u })}>Edit</Button>
                        {!self && u.status === 'active' && (
                          <>
                            <Button size="sm" variant="outline" disabled={busy} onClick={() => run(u.id, () => suspendUser(u.id), 'User suspended.')}>Suspend</Button>
                            <Button size="sm" variant="danger" disabled={busy} onClick={() => run(u.id, () => blockUser(u.id), 'User blocked.')}>Block</Button>
                          </>
                        )}
                        {u.status === 'suspended' && (
                          <Button size="sm" variant="success" disabled={busy} onClick={() => run(u.id, () => reactivateUser(u.id), 'User reactivated.')}>Reactivate</Button>
                        )}
                        {u.status === 'blocked' && (
                          <Button size="sm" variant="success" disabled={busy} onClick={() => run(u.id, () => unblockUser(u.id), 'User unblocked.')}>Unblock</Button>
                        )}
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => onReset(u)} title="Reset password"><KeyRound size={14} /></Button>
                        {!self && <Button size="sm" variant="danger" disabled={busy} onClick={() => onDelete(u)} title="Delete"><Trash2 size={14} /></Button>}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <Pager data={data} page={page} onPage={setPage} />
      </Card>

      <Card>
        <button
          type="button"
          aria-expanded={showRolesGuide}
          onClick={() => setShowRolesGuide((prev) => !prev)}
          className="wf-sectionhead"
          style={{
            width: '100%',
            background: showRolesGuide ? '#f8fafc' : '#fff',
            border: 'none',
            borderBottom: showRolesGuide ? '1px solid #e2e8f0' : 'none',
            cursor: 'pointer',
            textAlign: 'left',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            transition: 'background 0.15s ease',
          }}
        >
          <div>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={16} color="#0284c7" />
              Roles &amp; access guide
            </h3>
            <p>Click to {showRolesGuide ? 'hide' : 'view'} what each staff role can open and manage.</p>
          </div>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 8,
              border: '1px solid #cbd5e1',
              background: '#fff',
              color: '#0f172a',
              fontSize: 12,
              fontWeight: 600,
              flexShrink: 0,
              boxShadow: '0 1px 2px rgba(15, 23, 42, 0.05)',
            }}
          >
            {showRolesGuide ? (
              <>Hide Details <ChevronUp size={14} /></>
            ) : (
              <>View Details <ChevronDown size={14} /></>
            )}
          </span>
        </button>
        {showRolesGuide && (
          <div className="wf-rolelist">
            {['super_admin', ...STAFF_ROLES].map((r) => (
              <div key={r}><b>{ROLE_LABELS[r]}</b><span>{ROLE_SUMMARY[r]}</span></div>
            ))}
          </div>
        )}
      </Card>

      {(modal?.type === 'create' || modal?.type === 'edit') && (
        <UserForm
          user={modal.user}
          onClose={() => setModal(null)}
          onSaved={(text, updatedDoc) => {
            setModal(null)
            setMsg({ error: '', success: text })
            if (updatedDoc && me && String(me.id) === String(updatedDoc.id)) {
              setSession(token, { ...authUser, ...updatedDoc })
            }
            reload()
          }}
        />
      )}
      {modal?.type === 'password' && (
        <Modal title="Temporary password" description={modal.user.email} onClose={() => setModal(null)}>
          {modal.password ? (
            <>
              <p className="wf-muted">Shown only once. Share it securely with the user.</p>
              <code className="wf-callout" style={{ fontSize: 16, userSelect: "all" }}>{modal.password}</code>
            </>
          ) : (
            <p className="wf-muted">Password reset completed. The server did not return a password value.</p>
          )}
          <div className="wf-formfoot"><Button onClick={() => setModal(null)}>Done</Button></div>
        </Modal>
      )}
    </div>
  )
}

function UserForm({ user, onClose, onSaved }) {
  const editing = Boolean(user)
  const defaultStaffRole = 'operations_manager'
  const rawRoles = Array.isArray(user?.roles) && user.roles.length > 0 ? user.roles : (user?.role ? [user.role] : [defaultStaffRole])
  const initialRoles = Array.from(
    new Set([
      user?.role,
      ...rawRoles.map((r) => (typeof r === 'object' && r ? r.value || r.role || r.id : r)),
    ].filter(Boolean))
  )
  const initialTeacherProfile = user?.teacherProfile || null
  const [form, setForm] = useState({
    email: user?.email || '',
    password: '',
    role: user?.role || initialRoles[0] || defaultStaffRole,
    roles: initialRoles.length > 0 ? initialRoles : [defaultStaffRole],
    contentClasses: Array.isArray(user?.contentClasses) ? user.contentClasses : [],
    status: user?.status || 'active',
    waiveRegistrationFee: true,
    teacherCategory: initialTeacherProfile?.teacherCategory || 'normal',
    skillTrack: initialTeacherProfile?.skillTrack || 'IT',
    skills: Array.isArray(initialTeacherProfile?.skills) ? initialTeacherProfile.skills : [],
    customSkills: '',
    assignedSkillCourseIds: Array.isArray(initialTeacherProfile?.assignedSkillCourseIds)
      ? initialTeacherProfile.assignedSkillCourseIds.map(String)
      : [],
  })
  const [skillCourses, setSkillCourses] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const hasTeacherRole = form.role === 'teacher' || form.roles.includes('teacher')
  const loadingCourses = hasTeacherRole && form.teacherCategory === 'skill_based' && skillCourses === null
  useEffect(() => {
    if (!hasTeacherRole || form.teacherCategory !== 'skill_based' || skillCourses !== null) return
    let ignore = false
    fetchCourses()
      .then((res) => {
        if (!ignore) setSkillCourses(Array.isArray(res) ? res : res?.docs || [])
      })
      .catch(() => {
        if (!ignore) setSkillCourses([])
      })
    return () => {
      ignore = true
    }
  }, [hasTeacherRole, form.teacherCategory, skillCourses])

  const toggleSkillPreset = (skill) => {
    setForm((f) => ({
      ...f,
      skills: f.skills.includes(skill)
        ? f.skills.filter((s) => s !== skill)
        : [...f.skills, skill],
    }))
  }

  const toggleSkillCourse = (cid) => {
    const key = String(cid)
    setForm((f) => ({
      ...f,
      assignedSkillCourseIds: f.assignedSkillCourseIds.includes(key)
        ? f.assignedSkillCourseIds.filter((id) => id !== key)
        : [...f.assignedSkillCourseIds, key],
    }))
  }

  const toggleAssignedRole = (r) => {
    setForm((f) => {
      const exists = f.roles.includes(r)
      const nextRoles = exists ? f.roles.filter((x) => x !== r) : [...f.roles, r]
      const finalRoles = nextRoles.length > 0 ? nextRoles : [r]
      const nextPrimary = finalRoles.includes(f.role) ? f.role : finalRoles[0]
      return { ...f, roles: finalRoles, role: nextPrimary }
    })
  }

  const handlePrimaryRoleChange = (e) => {
    const newRole = e.target.value
    setForm((f) => ({
      ...f,
      role: newRole,
      roles: f.roles.includes(newRole) ? f.roles : [...f.roles, newRole],
    }))
  }

  const toggleContentClass = (cls) => {
    setForm((f) => ({
      ...f,
      contentClasses: f.contentClasses.includes(cls)
        ? f.contentClasses.filter((c) => c !== cls)
        : [...f.contentClasses, cls],
    }))
  }

  const toggleClassGroup = (groupClasses) => {
    setForm((f) => {
      const allSelected = groupClasses.every((c) => f.contentClasses.includes(c))
      const next = allSelected
        ? f.contentClasses.filter((c) => !groupClasses.includes(c))
        : Array.from(new Set([...f.contentClasses, ...groupClasses]))
      return { ...f, contentClasses: next }
    })
  }

  const submit = useCallback(async (e) => {
    e.preventDefault()
    setError('')
    if (!editing && form.password.length < 8) return setError('Password must be at least 8 characters.')
    setSaving(true)
    try {
      const finalRoles = Array.from(new Set([form.role, ...form.roles])).filter(Boolean)
      const finalClasses = finalRoles.includes('content_manager') ? form.contentClasses : []
      const extraSkills = String(form.customSkills || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      const mergedSkills = Array.from(new Set([...form.skills, ...extraSkills]))
      if (finalRoles.includes('teacher') && form.teacherCategory === 'skill_based' && mergedSkills.length === 0) {
        setSaving(false)
        return setError('Select at least one skill role (e.g. Video Editor, Coder, Programmer).')
      }
      const teacherConfig = finalRoles.includes('teacher')
        ? {
            teacherCategory: form.teacherCategory,
            ...(form.teacherCategory === 'skill_based'
              ? {
                  skillTrack: form.skillTrack,
                  skills: mergedSkills,
                  assignedSkillCourseIds: form.assignedSkillCourseIds,
                }
              : {}),
          }
        : undefined
      if (editing) {
        const isAdminTeacher = finalRoles.includes('teacher') && finalRoles.some((r) => r !== 'teacher' && r !== 'student')
        const res = await updateUser(user.id, {
          email: form.email.trim(),
          role: form.role,
          roles: finalRoles,
          contentClasses: finalClasses,
          status: form.status,
          ...(isAdminTeacher ? { waiveRegistrationFee: form.waiveRegistrationFee } : {}),
          ...(teacherConfig ? { teacherConfig } : {}),
        })
        onSaved('User updated.', {
          ...user,
          role: form.role,
          roles: finalRoles,
          contentClasses: finalClasses,
          status: form.status,
          ...(res?.user?.teacherProfile ? { teacherProfile: res.user.teacherProfile } : {}),
        })
      } else {
        await createUser({
          ...form,
          email: form.email.trim(),
          roles: finalRoles,
          contentClasses: finalClasses,
          ...(teacherConfig ? { teacherConfig } : {}),
        })
        onSaved('User created.')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }, [editing, form, onSaved, user])

  const hasStudentRole = form.role === 'student' || form.roles.includes('student')
  const selectableRoles = ['super_admin', ...STAFF_ROLES, 'teacher', ...(hasStudentRole ? ['student'] : [])]

  return (
    <Modal title={editing ? 'Edit user' : 'New user'} onClose={onClose}>
      <form onSubmit={submit} className="wf-form">
        <Notice error={error} />
        <FormRow label="Email"><input required type="email" className={inputCls} value={form.email} onChange={set('email')} /></FormRow>
        {!editing && (
          <FormRow label="Password" hint="Minimum 8 characters.">
            <input required type="password" minLength={8} className={inputCls} value={form.password} onChange={set('password')} autoComplete="new-password" />
          </FormRow>
        )}
        <div className="wf-grid-2">
          <FormRow label="Primary Role">
            <select className={inputCls} value={form.role} onChange={handlePrimaryRoleChange}>
              <optgroup label="Course & LMS">
                <option value="course_manager">{ROLE_LABELS.course_manager}</option>
              </optgroup>
              <optgroup label="Admin side (CRM staff)">
                <option value="super_admin">{ROLE_LABELS.super_admin}</option>
                {STAFF_ROLES.filter((r) => r !== 'course_manager').map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </optgroup>
              <optgroup label="Portals">
                <option value="teacher">{ROLE_LABELS.teacher}</option>
                {hasStudentRole && <option value="student">{ROLE_LABELS.student}</option>}
              </optgroup>
            </select>
          </FormRow>
          <FormRow label="Status">
            <select className={inputCls} value={form.status} onChange={set('status')}>{USER_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
          </FormRow>
        </div>

        {/* Multi-role assignment checkboxes */}
        <div style={{ marginTop: 12, marginBottom: 12, padding: '12px 14px', background: 'var(--color-card-muted, rgba(0,0,0,0.02))', borderRadius: 8, border: '1px solid var(--color-border)' }}>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
            Assigned Roles (Multi-Role Switcher):
          </label>
          <p style={{ fontSize: 12, color: 'var(--color-muted-foreground)', margin: '0 0 10px' }}>
            Check all roles this user can switch between in their portal:
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 8 }}>
            {selectableRoles.map((r) => {
              const checked = form.roles.includes(r)
              const isPrimary = form.role === r
              return (
                <label
                  key={r}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 12,
                    cursor: 'pointer',
                    padding: '4px 8px',
                    borderRadius: 6,
                    background: checked ? 'rgba(37, 99, 235, 0.08)' : 'transparent',
                    border: checked ? '1px solid rgba(37, 99, 235, 0.3)' : '1px solid transparent',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleAssignedRole(r)}
                  />
                  <span>{ROLE_LABELS[r] || r}</span>
                  {isPrimary && <small style={{ color: '#2563eb', fontWeight: 600 }}>(Primary)</small>}
                </label>
              )
            })}
          </div>
        </div>

        {/* Teacher Type & Skill-Based Assignment (when Teacher role is checked) */}
        {hasTeacherRole && (
          <div
            style={{
              marginTop: 8,
              marginBottom: 12,
              padding: '12px 14px',
              background: '#f8fafc',
              borderRadius: 8,
              border: '1px solid #cbd5e1',
            }}
          >
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
              Teacher Type:
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 8, marginBottom: form.teacherCategory === 'skill_based' ? 12 : 0 }}>
              {[
                { id: 'normal', title: 'Normal Teacher', sub: 'Home tuition (UKG – Class 10)' },
                { id: 'skill_based', title: 'Skill-Based Teacher', sub: 'Skill courses (Coding, Video Editing, etc.)' },
              ].map((opt) => {
                const active = form.teacherCategory === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, teacherCategory: opt.id }))}
                    style={{
                      textAlign: 'left',
                      padding: '8px 12px',
                      borderRadius: 8,
                      cursor: 'pointer',
                      border: active ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                      background: active ? '#eff6ff' : '#ffffff',
                    }}
                  >
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: active ? '#1d4ed8' : '#0f172a' }}>
                      {opt.title}
                    </div>
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{opt.sub}</div>
                  </button>
                )
              })}
            </div>

            {form.teacherCategory === 'skill_based' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                    Skill Track:
                  </label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {['IT', 'Non-IT', 'Both'].map((track) => {
                      const active = form.skillTrack === track
                      return (
                        <button
                          key={track}
                          type="button"
                          onClick={() => setForm((f) => ({ ...f, skillTrack: track }))}
                          style={{
                            fontSize: 11.5,
                            fontWeight: 600,
                            padding: '4px 12px',
                            borderRadius: 999,
                            cursor: 'pointer',
                            border: active ? '1px solid #2563eb' : '1px solid #cbd5e1',
                            background: active ? '#2563eb' : '#ffffff',
                            color: active ? '#ffffff' : '#334155',
                          }}
                        >
                          {track}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                    Skill Role / Specialization:
                  </label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                    {SKILL_ROLE_PRESETS.map((skill) => {
                      const active = form.skills.includes(skill)
                      return (
                        <button
                          key={skill}
                          type="button"
                          onClick={() => toggleSkillPreset(skill)}
                          style={{
                            fontSize: 11.5,
                            fontWeight: 600,
                            padding: '4px 10px',
                            borderRadius: 999,
                            cursor: 'pointer',
                            border: active ? '1px solid #0f766e' : '1px solid #cbd5e1',
                            background: active ? '#ccfbf1' : '#ffffff',
                            color: active ? '#0f766e' : '#334155',
                          }}
                        >
                          {active ? '✓ ' : '+ '}
                          {skill}
                        </button>
                      )
                    })}
                  </div>
                  <input
                    type="text"
                    className={inputCls}
                    placeholder="Other skills (comma-separated, e.g. Premiere Pro, React, Python)"
                    value={form.customSkills}
                    onChange={set('customSkills')}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                    Assign Skill Courses (Optional):
                  </label>
                  {loadingCourses ? (
                    <div style={{ fontSize: 12, color: '#64748b' }}>Loading courses…</div>
                  ) : !skillCourses || skillCourses.length === 0 ? (
                    <div style={{ fontSize: 12, color: '#64748b' }}>No skill courses found.</div>
                  ) : (
                    <div style={{ maxHeight: 130, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 6 }}>
                      {skillCourses.map((c) => {
                        const checked = form.assignedSkillCourseIds.includes(String(c.id))
                        return (
                          <label
                            key={c.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              fontSize: 12,
                              padding: '5px 8px',
                              borderRadius: 6,
                              cursor: 'pointer',
                              background: checked ? 'rgba(37, 99, 235, 0.08)' : '#ffffff',
                              border: checked ? '1px solid rgba(37, 99, 235, 0.3)' : '1px solid #e2e8f0',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSkillCourse(c.id)}
                            />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {c.title}
                            </span>
                          </label>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Admin-Teacher 1-Year Registration Fee Waiver */}
        {editing && form.roles.includes('teacher') && form.roles.some((r) => r !== 'teacher' && r !== 'student') && (
          <label
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              marginBottom: 12,
              padding: '10px 12px',
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              borderRadius: 8,
              fontSize: 12,
              color: '#166534',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={form.waiveRegistrationFee}
              onChange={(e) => setForm((f) => ({ ...f, waiveRegistrationFee: e.target.checked }))}
              style={{ marginTop: 2 }}
            />
            <span>
              <strong>Waive 1-Year Registration Fee (Admin-Teacher):</strong> Skips registration fee &amp; 1st payout deduction for this admin-teacher and excludes it from revenue/finance reports.
            </span>
          </label>
        )}

        {/* Class-wise Content Manager Allocation */}
        {(form.role === 'content_manager' || form.roles.includes('content_manager')) && (
          <div style={{ marginTop: 8, marginBottom: 12, padding: '12px 14px', background: '#f8fafc', borderRadius: 8, border: '1px solid #cbd5e1' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <label style={{ fontSize: 13, fontWeight: 600 }}>
                Content Manager Class Allocation:
              </label>
              {form.contentClasses.length > 0 && (
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, contentClasses: [] }))}
                  style={{ fontSize: 11, color: '#2563eb', background: 'none', border: 'none', cursor: 'pointer' }}
                >
                  Clear (Allow All Classes)
                </button>
              )}
            </div>
            <p style={{ fontSize: 12, color: 'var(--color-muted-foreground)', margin: '0 0 8px' }}>
              Select classes or groups this Content Manager will manage &amp; approve. Leave empty to allow all classes.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {CLASS_GROUPS.map((g) => {
                const active = g.classes.every((c) => form.contentClasses.includes(c))
                return (
                  <button
                    key={g.label}
                    type="button"
                    onClick={() => toggleClassGroup(g.classes)}
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '4px 10px',
                      borderRadius: 999,
                      cursor: 'pointer',
                      border: active ? '1px solid #2563eb' : '1px solid #cbd5e1',
                      background: active ? '#dbeafe' : '#ffffff',
                      color: active ? '#1d4ed8' : '#334155',
                    }}
                  >
                    {g.label}
                  </button>
                )
              })}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(105px, 1fr))', gap: 6 }}>
              {CLASS_OPTIONS.map((cls) => {
                const checked = form.contentClasses.includes(cls)
                return (
                  <label
                    key={cls}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      cursor: 'pointer',
                      padding: '4px 8px',
                      borderRadius: 6,
                      background: checked ? 'rgba(37, 99, 235, 0.08)' : '#ffffff',
                      border: checked ? '1px solid rgba(37, 99, 235, 0.3)' : '1px solid #e2e8f0',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleContentClass(cls)}
                    />
                    <span>{cls}</span>
                  </label>
                )
              })}
            </div>
          </div>
        )}

        <div className="wf-callout">
          <b>{ROLE_LABELS[form.role] || form.role}</b>
          <span>{ROLE_SUMMARY[form.role] || 'Assigned user role.'}</span>
        </div>
        <div className="wf-formfoot">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>{editing ? 'Save' : 'Create'}</Button>
        </div>
      </form>
    </Modal>
  )
}
