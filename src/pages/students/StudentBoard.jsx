import { useState } from 'react'
import { useLoad } from '@/pages/admin/useLoad'
import { BOARDS } from '@/pages/admin/paperMeta'
import { usePermissions } from '@/hooks/usePermissions'
import { getStudentRecord, updateStudentRecord } from '@/services/adminApi'

/** School board of the student. It decides which library test papers their teacher sees. */
export default function StudentBoard({ recordId }) {
  const { can } = usePermissions()
  const { data, loading, reload } = useLoad(() => (recordId ? getStudentRecord(recordId) : null), [recordId])
  const [error, setError] = useState('')
  const board = data?.board || ''

  const save = async (value) => {
    setError('')
    try {
      await updateStudentRecord(recordId, { board: value })
      reload()
    } catch (e) {
      setError(e.message || 'Could not save the board.')
    }
  }

  return (
    <div>
      <span className="text-xs text-muted-foreground block mb-1 font-medium">School Board</span>
      {recordId && can('students', 'write') ? (
        <select className="field__control-select text-xs w-full" aria-label="School board" disabled={loading} value={board} onChange={(e) => save(e.target.value)}>
          <option value="">Not set</option>
          {BOARDS.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
      ) : (
        <span className="text-foreground font-medium text-sm block">{board || (recordId ? 'Not set' : 'Available after the student record is made')}</span>
      )}
      {error && <span className="text-[11px] text-danger mt-1 block">{error}</span>}
    </div>
  )
}
