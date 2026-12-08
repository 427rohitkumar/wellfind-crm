import { useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui'
import { inputCls } from '@/pages/admin/useLoad'
import { uploadStudyImage } from '@/services/studyMaterialService'
import BookCover from './BookCover'

const MAX_COVER = 4 * 1024 * 1024

/**
 * Picture and description of a book or a course collection. `save({ thumbnail })` or `save({ description })`
 * stores the change; without a picture the default cover is shown.
 */
export default function CoverEditor({ cover, save, onChange, what = 'book' }) {
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const [about, setAbout] = useState(cover.description || '')

  const run = async (patch, success) => {
    setBusy(true)
    try {
      await save(patch)
      onChange({ error: '', success })
    } catch (e) {
      onChange({ error: e.message || 'Could not save.', success: '' })
    } finally {
      setBusy(false)
    }
  }
  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return onChange({ error: 'Choose a JPG, PNG or WebP picture.', success: '' })
    if (file.size > MAX_COVER) return onChange({ error: 'The picture must be 4 MB or smaller.', success: '' })
    setBusy(true)
    try {
      const { url } = await uploadStudyImage(file)
      await save({ thumbnail: url })
      onChange({ error: '', success: 'Picture saved.' })
    } catch (err) {
      onChange({ error: err.message || 'Could not upload the picture.', success: '' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="wf-covercard">
      <BookCover book={cover} size="large" />
      <div className="wf-covercard__text">
        <strong>Picture and description</strong>
        <span className="wf-muted">{cover.thumbnail ? `This picture is shown on the ${what} card.` : 'No picture yet, so the default cover is shown.'} Best size 1280 x 800 (16:10), JPG, PNG or WebP, up to 4 MB.</span>
        <textarea className={inputCls} rows={3} maxLength={400} value={about} onChange={(e) => setAbout(e.target.value)} placeholder={`Description: one or two lines about this ${what} (shown on its card)`} aria-label="Description" />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button size="sm" loading={busy} disabled={about.trim() === (cover.description || '')} onClick={() => run({ description: about }, 'Description saved.')}>Save description</Button>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
          <Button size="sm" variant="outline" disabled={busy} onClick={() => input.current?.click()}><ImagePlus size={14} /> {cover.thumbnail ? 'Change picture' : 'Add picture'}</Button>
          {cover.thumbnail && <Button size="sm" variant="ghost" disabled={busy} onClick={() => run({ thumbnail: '' }, 'Default cover restored.')}><Trash2 size={14} /> Remove</Button>}
        </div>
      </div>
    </div>
  )
}
