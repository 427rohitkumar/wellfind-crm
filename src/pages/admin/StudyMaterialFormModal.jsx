import { useMemo, useState } from 'react'
import { AlertTriangle, Save, Send } from 'lucide-react'
import {
  Button,
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from '@/components/ui'
import { BOARD_OPTIONS, CLASS_OPTIONS, CONTENT_TYPES } from './studyMaterialsData'

function buildKey(board, studentClass, subject, chapterTitle, contentType) {
  const norm = (v) => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ')
  return [norm(board), norm(studentClass), norm(subject), norm(chapterTitle), norm(contentType)].join('::')
}

export function StudyMaterialFormModal({
  isOpen,
  onClose,
  initialItem = null,
  existingMaterials = [],
  allocatedClasses = null,
  isTeacher = false,
  onSave,
}) {
  const editing = Boolean(initialItem)
  const allowedClasses = useMemo(() => {
    if (!allocatedClasses || allocatedClasses.length === 0) return CLASS_OPTIONS
    return CLASS_OPTIONS.filter((c) => allocatedClasses.includes(c))
  }, [allocatedClasses])

  const [form, setForm] = useState(() => ({
    title: initialItem?.title || '',
    board: initialItem?.board || 'CBSE',
    studentClass: initialItem?.studentClass || allowedClasses[0] || 'Class 8',
    subject: initialItem?.subject || '',
    chapterNumber: initialItem?.chapterNumber ?? '',
    chapterTitle: initialItem?.chapterTitle || '',
    contentType: initialItem?.contentType || 'Chapter Notes',
    summary: initialItem?.summary || '',
    body: initialItem?.body || '',
    attachmentUrl: initialItem?.attachmentUrl || '',
  }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const setField = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }))
    if (error) setError('')
  }

  const slotConflict = useMemo(() => {
    if (!form.subject.trim() || !form.chapterTitle.trim()) return null
    const key = buildKey(form.board, form.studentClass, form.subject, form.chapterTitle, form.contentType)
    return existingMaterials.find(
      (m) => m.status === 'published' && m.slotKey === key && m.id !== initialItem?.id,
    ) || null
  }, [form.board, form.studentClass, form.subject, form.chapterTitle, form.contentType, existingMaterials, initialItem?.id])

  const handleSubmit = async (targetStatus) => {
    setError('')
    if (!form.title.trim()) return setError('Title is required.')
    if (!form.subject.trim()) return setError('Subject is required.')
    if (!form.chapterTitle.trim()) return setError('Chapter title is required.')
    if (targetStatus === 'published' && slotConflict) {
      return setError('Published master content already exists for this Board, Class, Subject, Chapter & Type.')
    }

    setSaving(true)
    try {
      await onSave({
        title: form.title.trim(),
        board: form.board,
        studentClass: form.studentClass,
        subject: form.subject.trim(),
        chapterNumber: form.chapterNumber !== '' ? Number(form.chapterNumber) : null,
        chapterTitle: form.chapterTitle.trim(),
        contentType: form.contentType,
        summary: form.summary.trim(),
        body: form.body.trim(),
        attachmentUrl: form.attachmentUrl.trim(),
        status: targetStatus,
      })
      onClose()
    } catch (err) {
      setError(err?.message || 'Failed to save study material.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="lg">
        <DialogHeader
          title={editing ? 'Edit Study Material' : 'Create Study Material'}
          description={
            isTeacher
              ? 'Save as draft or submit for Academic Content Manager approval.'
              : 'Create or publish master class-wise & board-wise study content.'
          }
          action={<DialogClose />}
        />

        <DialogBody className="space-y-4 max-h-[72vh] overflow-y-auto pr-1">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {slotConflict && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
              <div>
                <strong>Master Content Already Published:</strong> “{slotConflict.title}” already covers{' '}
                {form.board} · {form.studentClass} · {form.subject} · {form.chapterTitle} ({form.contentType}).
                Edit the existing master item instead of publishing a duplicate.
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-foreground mb-1">
              Material Title <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              className="field__input w-full"
              value={form.title}
              onChange={setField('title')}
              placeholder="e.g. Real Numbers — Complete Chapter Notes"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-foreground mb-1">
                Board <span className="text-danger">*</span>
              </label>
              <select className="select w-full" value={form.board} onChange={setField('board')}>
                {BOARD_OPTIONS.map((b) => (
                  <option key={b.key} value={b.key}>{b.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1">
                Class <span className="text-danger">*</span>
              </label>
              <select className="select w-full" value={form.studentClass} onChange={setField('studentClass')}>
                {allowedClasses.map((cls) => (
                  <option key={cls} value={cls}>{cls}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1">
                Content Type <span className="text-danger">*</span>
              </label>
              <select className="select w-full" value={form.contentType} onChange={setField('contentType')}>
                {CONTENT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-foreground mb-1">
                Subject <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                className="field__input w-full"
                value={form.subject}
                onChange={setField('subject')}
                placeholder="e.g. Mathematics, Science"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1">
                Chapter No.
              </label>
              <input
                type="number"
                min={1}
                className="field__input w-full"
                value={form.chapterNumber}
                onChange={setField('chapterNumber')}
                placeholder="1"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1">
                Chapter Title <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                className="field__input w-full"
                value={form.chapterTitle}
                onChange={setField('chapterTitle')}
                placeholder="e.g. Crop Production & Management"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1">
              Short Summary
            </label>
            <textarea
              rows={2}
              className="field__input w-full text-xs"
              value={form.summary}
              onChange={setField('summary')}
              placeholder="Brief overview of what this material covers..."
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1">
              Study Notes / Content Body
            </label>
            <textarea
              rows={5}
              className="field__input w-full text-xs"
              value={form.body}
              onChange={setField('body')}
              placeholder="Write structured notes, key formulas, or teaching points..."
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1">
              Resource / PDF Link (Optional)
            </label>
            <input
              type="url"
              className="field__input w-full text-xs font-mono"
              value={form.attachmentUrl}
              onChange={setField('attachmentUrl')}
              placeholder="https://..."
            />
          </div>
        </DialogBody>

        <DialogFooter className="flex flex-wrap items-center justify-end gap-2">
          <Button variant="neutral" type="button" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="outline" type="button" onClick={() => handleSubmit('draft')} disabled={saving}>
            <Save className="w-4 h-4 mr-1.5" />
            Save as Draft
          </Button>
          {isTeacher ? (
            <Button variant="primary" type="button" onClick={() => handleSubmit('pending_review')} disabled={saving}>
              <Send className="w-4 h-4 mr-1.5" />
              Submit for Review
            </Button>
          ) : (
            <Button
              variant="primary"
              type="button"
              onClick={() => handleSubmit('published')}
              disabled={saving || Boolean(slotConflict)}
            >
              <Send className="w-4 h-4 mr-1.5" />
              Publish Master Content
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
