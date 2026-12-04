import { TableLoader } from '@/components/ui/Loaders'
import { useCallback, useState, useEffect } from 'react'
import { KeyRound, Plus, RefreshCw, Search, Trash2 } from 'lucide-react'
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

const CLASS_GROUPS = [
  { label: 'Kids (Nursery–UKG)', classes: ['Nursery', 'LKG', 'UKG'] },
  { label: 'Primary (1–5)', classes: ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'] },
  { label: 'Middle (6–8)', classes: ['Class 6', 'Class 7', 'Class 8'] },
  { label: 'High (9–10)', classes: ['Class 9', 'Class 10'] },
]

export default function Users() {
  const me = getAuthUser()
  const { user: authUser, token, setSession } = useAuth()
  const [page, setPage] = useState(1)
  const [role, setRole] = useState('all')
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [msg, setMsg] = useState({ error: '', success: '' })
  const [modal, setModal] = useState(null) // {type:'create'|'edit'|'password', user?, password?}
  const [busyId, setBusyId] = useState(null)

  // Auto-search debounce as user types
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1)
      setQuery(search.trim())
    }, 250)
    return () => clearTimeout(timer)
  }, [search])

  const { data, loading, error, reload } = useLoad(
    () => listUsers({ page, limit: 100, role, status, search: query }),
    [page, role, status, query],
  )
  const adminStaffRoles = ['super_admin', ...STAFF_ROLES]
  const getUserRoles = (u) => {
    const raw = Array.isArray(u.roles) && u.roles.length > 0 ? u.roles : [u.role]
    return Array.from(new Set([u.role, ...raw.map((r) => (typeof r === 'object' && r ? r.value || r.role || r.id : r))].filter(Boolean)))
  }
  const users = docsOf(data).filter((u) => getUserRoles(u).some((r) => adminStaffRoles.includes(r)))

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

      <Card>
        <div className="wf-sectionhead" style={{ flexWrap: 'wrap' }}>
          <div><h3>Accounts</h3><p>{data ? `${users.length} total` : 'Loading…'}</p></div>
          <div className="wf-filterbar">
            <form className="wf-searchbox" onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()) }}>
              <Search size={14} />
              <input className={inputCls} placeholder="Search by email" value={search} onChange={(e) => setSearch(e.target.value)} />
            </form>
            <select className={inputCls} style={{ width: 170 }} value={role} onChange={(e) => { setPage(1); setRole(e.target.value) }} aria-label="Role">
              <option value="all">All roles</option>
              {adminStaffRoles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r] || r}</option>)}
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
                        {userRoles.map((r) => {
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
                        {u.roles?.includes('content_manager') && Array.isArray(u.contentClasses) && u.contentClasses.length > 0 && (
                          <span style={{ fontSize: 11, color: '#475569', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: 999, padding: '2px 8px' }}>
                            Classes: {u.contentClasses.join(', ')}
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
                        {u.roles?.includes('content_manager') && Array.isArray(u.contentClasses) && u.contentClasses.length > 0 && (
                          <span style={{ fontSize: 11, color: '#475569', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: 999, padding: '2px 8px' }}>
                            Classes: {u.contentClasses.join(', ')}
                          </span>
                        )}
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
        <div className="wf-sectionhead"><div><h3>Roles &amp; access</h3><p>What each staff role can open. Create an account with the role that matches the person&apos;s job.</p></div></div>
        <div className="wf-rolelist">
          {['super_admin', ...STAFF_ROLES].map((r) => (
            <div key={r}><b>{ROLE_LABELS[r]}</b><span>{ROLE_SUMMARY[r]}</span></div>
          ))}
        </div>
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
  const [form, setForm] = useState({
    email: user?.email || '',
    password: '',
    role: user?.role || initialRoles[0] || defaultStaffRole,
    roles: initialRoles.length > 0 ? initialRoles : [defaultStaffRole],
    contentClasses: Array.isArray(user?.contentClasses) ? user.contentClasses : [],
    status: user?.status || 'active',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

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
      if (editing) {
        await updateUser(user.id, {
          email: form.email.trim(),
          role: form.role,
          roles: finalRoles,
          contentClasses: finalClasses,
          status: form.status,
        })
        onSaved('User updated.', { ...user, role: form.role, roles: finalRoles, contentClasses: finalClasses, status: form.status })
      } else {
        await createUser({
          ...form,
          email: form.email.trim(),
          roles: finalRoles,
          contentClasses: finalClasses,
        })
        onSaved('User created.')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }, [editing, form, onSaved, user])

  const selectableRoles = editing && (form.roles.includes('teacher') || form.roles.includes('student'))
    ? ['super_admin', ...STAFF_ROLES, 'teacher', 'student']
    : ['super_admin', ...STAFF_ROLES]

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
              {editing && (form.role === 'teacher' || form.role === 'student') && (
                <optgroup label="Portals">
                  <option value="teacher">{ROLE_LABELS.teacher}</option>
                  <option value="student">{ROLE_LABELS.student}</option>
                </optgroup>
              )}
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
