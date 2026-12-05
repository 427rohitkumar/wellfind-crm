import { useMemo, useState } from 'react'
import { Button } from '@/components/ui'
import { Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { listPaperTeachers, setPaperTeachers } from '@/services/questionPaperService'

/** Choose which teachers can see a question paper and use it with their own students. */
export default function AssignTeachersModal({ paper, onClose, onSaved }) {
  const { data, loading, error } = useLoad(() => listPaperTeachers(), [])
  const [picked, setPicked] = useState(() => new Set(paper.assignedTeachers || []))
  const [q, setQ] = useState('')
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState('')

  const teachers = useMemo(() => data?.docs || [], [data])
  const shown = teachers.filter((t) => `${t.name} ${t.email}`.toLowerCase().includes(q.trim().toLowerCase()))
  const allShown = shown.length > 0 && shown.every((t) => picked.has(t.id))

  const toggle = (ids, on) => {
    setPicked((prev) => {
      const next = new Set(prev)
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)))
      return next
    })
  }

  const save = async () => {
    setSaving(true)
    setFailed('')
    try {
      // Accounts that can no longer teach are not listed, so they are dropped here.
      const ids = teachers.filter((t) => picked.has(t.id)).map((t) => t.id)
      await setPaperTeachers(paper.id, ids)
      onSaved(`${paper.code}: ${ids.length ? `assigned to ${ids.length} teacher${ids.length === 1 ? '' : 's'}.` : 'removed from all teachers.'}`)
    } catch (e) {
      setFailed(e.message || 'Could not save.')
      setSaving(false)
    }
  }

  return (
    <Modal title="Assign to teachers" description={`${paper.code} · ${paper.title}. Chosen teachers see it under Test Papers and can use it with their own students.`} onClose={onClose}>
      <Notice error={failed || error} onClose={() => setFailed('')} />
      <input type="search" className={inputCls} placeholder="Search teacher by name or email…" value={q} onChange={(e) => setQ(e.target.value)} />
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, fontWeight: 600, margin: '12px 0 6px' }}>
        <input type="checkbox" checked={allShown} disabled={!shown.length} onChange={(e) => toggle(shown.map((t) => t.id), e.target.checked)} />
        Select all shown ({shown.length}) · {picked.size} chosen
      </label>
      <div style={{ maxHeight: 280, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 10 }}>
        {loading && <p className="wf-muted" style={{ padding: 12, margin: 0 }}>Loading teachers…</p>}
        {!loading && !shown.length && <p className="wf-muted" style={{ padding: 12, margin: 0 }}>No active teacher found.</p>}
        {shown.map((t) => (
          <label key={t.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '9px 12px', borderBottom: '1px solid #f1f5f9', cursor: 'pointer' }}>
            <input type="checkbox" checked={picked.has(t.id)} onChange={(e) => toggle([t.id], e.target.checked)} />
            <span>
              <span style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>{t.name}</span>
              <span className="wf-muted" style={{ fontSize: 12 }}>{t.email}</span>
            </span>
          </label>
        ))}
      </div>
      <div className="wf-formfoot" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="button" loading={saving} disabled={loading || Boolean(error)} onClick={save}>Save</Button>
      </div>
    </Modal>
  )
}
