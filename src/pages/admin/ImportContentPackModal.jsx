import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, FileJson, Upload, X } from 'lucide-react'
import { Button } from '@/components/ui'
import { importContentPack } from '@/services/studyMaterialService'

export default function ImportContentPackModal({ open, onClose, onImported }) {
  const [rawJson, setRawJson] = useState('')
  const [fileName, setFileName] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const [overwrite, setOverwrite] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const parsed = useMemo(() => {
    const trimmed = rawJson.trim()
    if (!trimmed) return null
    try {
      const data = JSON.parse(trimmed)
      if (!data || typeof data !== 'object') return { error: 'JSON root must be an object.' }
      return {
        data,
        books: Array.isArray(data.books) ? data.books.length : 0,
        chapters: Array.isArray(data.chapters) ? data.chapters.length : 0,
        materials: Array.isArray(data.materials) ? data.materials.length : 0,
        papers: Array.isArray(data.questionPapers) ? data.questionPapers.length : 0,
      }
    } catch {
      return { error: 'Invalid JSON syntax. Please check brackets and commas.' }
    }
  }, [rawJson])

  useEffect(() => {
    if (!result) return undefined
    const t = setTimeout(() => {
      onClose?.()
      setResult(null)
      setRawJson('')
      setFileName('')
      setError('')
    }, 1800)
    return () => clearTimeout(t)
  }, [result, onClose])

  if (!open) return null

  const handleClose = () => {
    setResult(null)
    setRawJson('')
    setFileName('')
    setError('')
    onClose?.()
  }

  const readJsonFile = async (file) => {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.json') && file.type && !file.type.includes('json')) {
      setError('Please drop or select a valid .json file.')
      return
    }
    setError('')
    setResult(null)
    try {
      const text = await file.text()
      setRawJson(text)
      setFileName(file.name)
    } catch {
      setError('Could not read the selected file.')
    }
  }

  const handleFile = async (e) => {
    const file = e.target.files?.[0]
    await readJsonFile(file)
    e.target.value = ''
  }

  const handleDrop = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    const file = e.dataTransfer?.files?.[0]
    await readJsonFile(file)
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isDragging) setIsDragging(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleImport = async () => {
    if (!parsed || parsed.error) return
    setBusy(true)
    setError('')
    setResult(null)
    try {
      const res = await importContentPack({ ...parsed.data, overwrite })
      setResult(res)
      await onImported?.(res)
    } catch (err) {
      setError(err?.message || 'Failed to import content pack.')
    } finally {
      setBusy(false)
    }
  }

  const canImport = Boolean(parsed && !parsed.error && (parsed.books + parsed.chapters + parsed.materials + parsed.papers > 0))

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.58)',
        zIndex: 1800,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 640,
          background: 'var(--color-surface, #ffffff)',
          color: 'var(--color-foreground, #0f172a)',
          border: '1px solid var(--color-border, #e2e8f0)',
          borderRadius: 16,
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          maxHeight: '90vh',
          overflowY: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileJson size={18} color="var(--color-primary, #338a84)" />
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Import School Content Pack (JSON)</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', padding: 4 }}
          >
            <X size={18} />
          </button>
        </div>

        <p className="wf-muted" style={{ margin: 0, fontSize: 12.5 }}>
          School track only (<code>study-books</code> → <code>syllabus-chapters</code> → <code>study-materials</code> → <code>question-papers</code>). Idempotent: existing records are skipped automatically.
        </p>

        <label
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragEnter={handleDragOver}
          onDragLeave={handleDragLeave}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            width: '100%',
            padding: '22px 16px',
            borderRadius: 12,
            border: `2px dashed ${isDragging ? '#338a84' : 'rgba(51, 138, 132, 0.55)'}`,
            background: isDragging ? 'rgba(51, 138, 132, 0.16)' : 'rgba(51, 138, 132, 0.06)',
            color: 'var(--color-primary, #338a84)',
            textAlign: 'center',
            cursor: 'pointer',
            transition: 'all .15s ease',
          }}
        >
          <Upload size={22} />
          <span style={{ fontSize: 13.5, fontWeight: 700 }}>
            {isDragging ? 'Drop your .json file here' : 'Drag & drop a .json file here, or click to browse'}
          </span>
          <span className="wf-muted" style={{ fontSize: 11.5 }}>
            {fileName ? `Loaded: ${fileName}` : 'Supports Wellfind School Content Pack (.json)'}
          </span>
          <input type="file" accept=".json,application/json" onChange={handleFile} style={{ display: 'none' }} />
        </label>

        <textarea
          value={rawJson}
          onChange={(e) => {
            setRawJson(e.target.value)
            setResult(null)
            setError('')
          }}
          placeholder='{"books": [...], "chapters": [...], "materials": [...], "questionPapers": [...]}'
          rows={9}
          style={{
            width: '100%',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
            fontSize: 12,
            padding: 12,
            borderRadius: 10,
            border: '1px solid var(--color-border, #cbd5e1)',
            background: 'var(--color-surface-2, #f8fafc)',
            color: 'inherit',
            resize: 'vertical',
          }}
        />

        {parsed?.error && (
          <div style={{ fontSize: 12.5, color: '#dc2626', fontWeight: 600 }}>{parsed.error}</div>
        )}

        {parsed && !parsed.error && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div
              style={{
                fontSize: 13,
                fontWeight: 600,
                padding: '9px 12px',
                borderRadius: 10,
                background: 'rgba(51, 138, 132, 0.1)',
                border: '1px solid rgba(51, 138, 132, 0.28)',
                color: 'var(--color-primary, #338a84)',
              }}
            >
              Preview: {parsed.books} Books · {parsed.chapters} Chapters · {parsed.materials} Notes · {parsed.papers} Question Papers
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer', color: 'inherit' }}>
              <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} />
              Update existing notes if title already matches (keeps books, chapters &amp; papers deduplicated)
            </label>
          </div>
        )}

        {error && (
          <div style={{ fontSize: 12.5, color: '#dc2626', fontWeight: 600 }}>{error}</div>
        )}

        {result && (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 10,
              background: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              fontSize: 12.5,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: '#059669' }}>
              <CheckCircle2 size={15} /> Import Complete
            </div>
            <div>Books: {result.booksCreated} created, {result.booksSkipped} skipped</div>
            <div>Chapters: {result.chaptersCreated} created, {result.chaptersSkipped} skipped</div>
            <div>Notes: {result.materialsCreated} created, {result.materialsUpdated || 0} updated, {result.materialsSkipped} skipped</div>
            <div>Question Papers: {result.papersCreated} created, {result.papersSkipped} skipped</div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
          {result ? (
            <Button onClick={handleClose}>Done</Button>
          ) : (
            <>
              <Button variant="outline" onClick={handleClose}>Close</Button>
              <Button disabled={!canImport || busy} onClick={handleImport}>
                {busy ? 'Importing…' : 'Import Pack'}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
