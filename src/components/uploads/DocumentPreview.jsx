import { useEffect, useState } from 'react'
import { Download, ExternalLink, RotateCw, ZoomIn, ZoomOut } from 'lucide-react'
import { Button } from '@/components/ui'
import { Spinner } from '@/components/ui/Loaders'
import { Modal } from '@/pages/admin/adminUi'
import { fetchPrivateDocumentBlob } from '@/services/apiClient'

const blobCache = new Map()
const MAX_CACHE = 20

function getCachedEntry(url) {
  const hit = blobCache.get(url)
  if (!hit) return null
  blobCache.delete(url)
  blobCache.set(url, hit)
  return hit
}

function setCachedEntry(url, entry) {
  if (blobCache.has(url)) blobCache.delete(url)
  blobCache.set(url, entry)
  if (blobCache.size > MAX_CACHE) {
    const oldestKey = blobCache.keys().next().value
    const oldest = blobCache.get(oldestKey)
    if (oldest?.objectUrl) URL.revokeObjectURL(oldest.objectUrl)
    blobCache.delete(oldestKey)
  }
}

/**
 * Preview of a private document, inside a dialog. Images are shown with zoom/rotate and PDFs in a viewer.
 * Caches fetched blobs in memory so reopening a document is instant.
 */
export function DocumentPreviewModal({ doc, onClose }) {
  const cached = getCachedEntry(doc.url)
  const [fetched, setFetched] = useState({ url: '', loading: true, error: '', objectUrl: '', kind: '' })
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)

  useEffect(() => {
    if (getCachedEntry(doc.url)) return undefined
    let alive = true
    fetchPrivateDocumentBlob(doc.url)
      .then((blob) => {
        if (!alive) return
        const type = blob.type || doc.mimeType || ''
        const kind = type.startsWith('image/') ? 'image' : type === 'application/pdf' || /\.pdf($|\?)/i.test(doc.url) ? 'pdf' : 'other'
        const objectUrl = URL.createObjectURL(blob.type ? blob : new Blob([blob], { type: doc.mimeType || 'application/octet-stream' }))
        setCachedEntry(doc.url, { objectUrl, kind })
        setFetched({ url: doc.url, loading: false, error: '', objectUrl, kind })
      })
      .catch((e) => alive && setFetched({ url: doc.url, loading: false, error: e.message || 'Could not load the document.', objectUrl: '', kind: '' }))
    return () => { alive = false }
  }, [doc.url, doc.mimeType])

  const state = cached
    ? { loading: false, error: '', objectUrl: cached.objectUrl, kind: cached.kind }
    : fetched.url === doc.url
      ? fetched
      : { loading: true, error: '', objectUrl: '', kind: '' }

  const resetView = () => {
    setZoom(1)
    setRotation(0)
  }

  return (
    <Modal wide title={doc.name || 'Document'} description={state.kind ? `${state.kind.toUpperCase()} preview` : 'Document preview'} onClose={onClose}>
      {state.loading && (
        <div
          style={{
            minHeight: 320,
            borderRadius: 12,
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            color: '#475569',
            fontSize: 13,
          }}
        >
          <Spinner size={24} />
          <span>Fetching secure document…</span>
        </div>
      )}

      {state.error && <div className="wf-docview__state is-error">{state.error}</div>}

      {!state.loading && !state.error && (
        <>
          {state.kind === 'image' && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                  style={{ border: '1px solid #cbd5e1', background: '#fff', borderRadius: 8, padding: '4px 10px', fontSize: 12, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <ZoomOut size={14} /> Zoom out
                </button>
                <button
                  type="button"
                  onClick={resetView}
                  style={{ border: '1px solid #cbd5e1', background: '#f8fafc', borderRadius: 8, padding: '4px 10px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                  style={{ border: '1px solid #cbd5e1', background: '#fff', borderRadius: 8, padding: '4px 10px', fontSize: 12, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <ZoomIn size={14} /> Zoom in
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  style={{ border: '1px solid #cbd5e1', background: '#fff', borderRadius: 8, padding: '4px 10px', fontSize: 12, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <RotateCw size={14} /> Rotate
                </button>
              </div>
              <span style={{ fontSize: 11, color: '#64748b' }}>Cached for instant reopen</span>
            </div>
          )}

          <div
            style={{
              background: state.kind === 'image' ? '#0f172a' : '#f8fafc',
              borderRadius: 12,
              border: '1px solid #e2e8f0',
              overflow: 'auto',
              maxHeight: '66vh',
              minHeight: 340,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: state.kind === 'image' ? 16 : 0,
            }}
          >
            {state.kind === 'image' && (
              <img
                src={state.objectUrl}
                alt={doc.name || 'Document'}
                style={{
                  maxWidth: '100%',
                  maxHeight: '60vh',
                  objectFit: 'contain',
                  borderRadius: 6,
                  transform: `scale(${zoom}) rotate(${rotation}deg)`,
                  transition: 'transform 160ms ease',
                }}
              />
            )}
            {state.kind === 'pdf' && (
              <iframe
                src={state.objectUrl}
                title={doc.name || 'PDF document'}
                style={{ width: '100%', height: '66vh', border: 0, borderRadius: 12 }}
              />
            )}
            {state.kind === 'other' && (
              <div className="wf-docview__state">This file type cannot be previewed. Use Download.</div>
            )}
          </div>

          <div className="wf-formfoot" style={{ marginTop: 14, gap: 8 }}>
            <a
              className="button button--sm"
              style={{ background: '#f1f5f9', borderColor: '#cbd5e1', color: '#0f172a' }}
              href={state.objectUrl}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink size={14} style={{ marginRight: 6 }} />Open in new tab
            </a>
            <a className="button button--sm" href={state.objectUrl} download={doc.name || 'document'}>
              <Download size={14} style={{ marginRight: 6 }} />Download
            </a>
            <Button
              size="sm"
              style={{ background: '#f1f5f9', borderColor: '#cbd5e1', color: '#0f172a' }}
              onClick={onClose}
            >
              Close
            </Button>
          </div>
        </>
      )}
    </Modal>
  )
}
