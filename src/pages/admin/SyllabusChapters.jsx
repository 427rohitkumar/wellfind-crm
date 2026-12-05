import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, ChevronLeft, Pencil, Trash2, X } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { FormRow, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { usePermissions } from '@/hooks/usePermissions'
import { addChapters, deleteChapter, listChapters, renameChapter } from '@/services/questionPaperService'
import { addStudyChapters, deleteStudyChapter, listStudyChapters, renameStudyChapter } from '@/services/studyMaterialService'
import { ACADEMIC_CLASSES, BOARDS, SUBJECT_SUGGESTIONS, subjectKey } from './paperMeta'
import { STUDY_CLASSES } from './studyMaterialsData'

const PAPERS = {
  module: 'question_papers',
  back: { to: '/admin/question-papers', label: 'Question Papers' },
  intro: 'Keep the chapter list for each board, class and subject. Teachers pick from it, so papers stay arranged and are not written twice.',
  classes: ACADEMIC_CLASSES,
  api: { list: listChapters, add: addChapters, rename: renameChapter, remove: deleteChapter },
}

const STUDY = {
  module: 'study_materials',
  back: { to: '/admin/study-materials', label: 'Study Materials' },
  intro: 'Keep the chapter list for each board, class and subject. It is shared with question papers, and study notes are arranged by it.',
  classes: STUDY_CLASSES,
  api: { list: listStudyChapters, add: addStudyChapters, rename: renameStudyChapter, remove: deleteStudyChapter },
}

export function StudyChapters() {
  return <SyllabusChapters source={STUDY} />
}

/** The chapter list of every board, class and subject. Academic papers and the library are arranged by it. */
export default function SyllabusChapters({ source = PAPERS }) {
  const { api } = source
  const { can } = usePermissions()
  const canEdit = can(source.module, 'write')
  const [params, setParams] = useSearchParams()
  const board = params.get('board') || BOARDS[0]
  const studentClass = params.get('class') || 'Class 1'
  const subject = params.get('subject') || SUBJECT_SUGGESTIONS[0]
  const pick = (changes) => setParams({ board, class: studentClass, subject, ...changes }, { replace: true })

  const { data, loading, error, reload } = useLoad(() => api.list(), [source.module])
  const all = data?.docs || []
  const here = all.filter((c) => c.board === board && c.studentClass === studentClass && subjectKey(c.subject) === subjectKey(subject))
  const subjects = [...new Map([...SUBJECT_SUGGESTIONS, ...all.map((c) => c.subject)].map((s) => [subjectKey(s), s])).values()]
  const groups = [...all.reduce((map, c) => {
    const key = `${c.board}|${c.studentClass}|${subjectKey(c.subject)}`
    return map.set(key, { board: c.board, studentClass: c.studentClass, subject: c.subject, count: (map.get(key)?.count || 0) + 1 })
  }, new Map()).values()].sort((a, b) => `${a.board} ${a.studentClass} ${a.subject}`.localeCompare(`${b.board} ${b.studentClass} ${b.subject}`, undefined, { numeric: true }))

  const [names, setNames] = useState('')
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ error: '', success: '' })

  const run = async (task, success) => {
    setBusy(true)
    setMsg({ error: '', success: '' })
    try {
      const res = await task()
      setMsg({ error: '', success: typeof success === 'function' ? success(res) : success })
      reload()
      return true
    } catch (e) {
      setMsg({ error: e.message || 'Could not save.', success: '' })
      return false
    } finally {
      setBusy(false)
    }
  }

  const add = async (e) => {
    e.preventDefault()
    const list = names.split('\n').map((n) => n.trim()).filter(Boolean)
    if (!list.length) return setMsg({ error: 'Write at least one chapter name.', success: '' })
    const ok = await run(() => api.add({ board, studentClass, subject, names: list }), (res) => `Added ${res.docs.length} chapter${res.docs.length === 1 ? '' : 's'}${res.skipped ? `, ${res.skipped} already in the list` : ''}.`)
    if (ok) setNames('')
    return undefined
  }

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <nav className="breadcrumb mb-2">
            <span className="breadcrumb__item"><Link to={source.back.to} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><ChevronLeft size={14} /> {source.back.label}</Link></span>
          </nav>
          <h1 className="page__title">Chapters</h1>
          <p className="page__description">{source.intro}</p>
        </div>
      </header>

      <Notice error={msg.error || error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
        <select className={inputCls} style={{ width: 170 }} aria-label="Board" value={board} onChange={(e) => pick({ board: e.target.value })}>
          {BOARDS.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <select className={inputCls} style={{ width: 140 }} aria-label="Class" value={studentClass} onChange={(e) => pick({ class: e.target.value })}>
          {source.classes.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input className={inputCls} style={{ width: 220 }} aria-label="Subject" list="chapter-subjects" maxLength={60} value={subject} onChange={(e) => pick({ subject: e.target.value })} />
        <datalist id="chapter-subjects">{subjects.map((s) => <option key={s} value={s} />)}</datalist>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14, alignItems: 'start' }}>
        <Card>
          <div className="wf-cardhead"><h3>{board} · {studentClass} · {subject || '—'} ({here.length})</h3></div>
          <div style={{ padding: '4px 18px 14px' }}>
            {loading && <p className="wf-muted">Loading…</p>}
            {!loading && !here.length && <p className="wf-muted">No chapter yet.</p>}
            {here.map((c, i) => (
              <div key={c.id} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '7px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span className="wf-muted" style={{ width: 24, fontSize: 12 }}>{i + 1}.</span>
                {editing?.id === c.id ? (
                  <form style={{ display: 'flex', gap: 6, flex: 1 }} onSubmit={async (e) => { e.preventDefault(); if (await run(() => api.rename(c.id, editing.name), 'Chapter renamed.')) setEditing(null) }}>
                    <input className={inputCls} aria-label="Chapter name" maxLength={120} autoFocus value={editing.name} onChange={(e) => setEditing({ id: c.id, name: e.target.value })} />
                    <Button size="sm" type="submit" aria-label="Save name" loading={busy}><Check size={14} /></Button>
                    <Button size="sm" type="button" variant="ghost" aria-label="Cancel" onClick={() => setEditing(null)}><X size={14} /></Button>
                  </form>
                ) : (
                  <>
                    <span style={{ flex: 1, fontSize: 13 }}>{c.name}</span>
                    {canEdit && (
                      <>
                        <Button size="sm" variant="ghost" aria-label={`Rename ${c.name}`} onClick={() => setEditing({ id: c.id, name: c.name })}><Pencil size={14} /></Button>
                        <Button size="sm" variant="ghost" aria-label={`Delete ${c.name}`} onClick={() => setRemoving(c)}><Trash2 size={14} style={{ color: '#dc2626' }} /></Button>
                      </>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {canEdit && (
            <Card>
              <form onSubmit={add} style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <FormRow label="Add chapters" hint="One chapter on each line. You can paste the whole list of the book.">
                  <textarea className={inputCls} style={{ height: 150, resize: 'vertical' }} value={names} onChange={(e) => setNames(e.target.value)} placeholder={'Integers\nFractions and Decimals'} />
                </FormRow>
                <div><Button type="submit" loading={busy} disabled={!subject.trim()}>Add to {studentClass}</Button></div>
              </form>
            </Card>
          )}
          <Card>
            <div className="wf-cardhead"><h3>Lists made so far</h3></div>
            <div style={{ padding: '6px 18px 14px', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {!groups.length && <span className="wf-muted" style={{ fontSize: 12.5 }}>None yet.</span>}
              {groups.map((g) => (
                <Button key={`${g.board}-${g.studentClass}-${g.subject}`} size="sm" variant="outline" onClick={() => pick({ board: g.board, class: g.studentClass, subject: g.subject })}>
                  {g.board} · {g.studentClass} · {g.subject} ({g.count})
                </Button>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(removing)}
        title="Delete chapter"
        message={removing ? `Delete “${removing.name}”? A chapter used by a paper or study note cannot be deleted.` : ''}
        confirmLabel="Delete"
        loading={busy}
        onConfirm={async () => { await run(() => api.remove(removing.id), 'Chapter deleted.'); setRemoving(null) }}
        onClose={() => setRemoving(null)}
      />
    </div>
  )
}
