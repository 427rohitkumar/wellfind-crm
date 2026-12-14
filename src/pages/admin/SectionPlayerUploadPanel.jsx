import { useMemo, useRef, useState } from 'react'
import { CheckCircle2, Film, Play, Trash2, Upload, X } from 'lucide-react'
import { Button } from '@/components/ui'
import { deleteStudyPlayer, uploadStudyPlayer } from '@/services/studyMaterialService'
import { apiImageUrl } from './noteHtml'

export function isInteractivePlayerUrl(url) {
  return /\.(player\.js|js|manifest\.json)(\?|$)/i.test(String(url || '').trim())
}

export function buildPlayerSrcDoc(scriptUrl) {
  const safeUrl = JSON.stringify(scriptUrl)
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #090d16; font-family: system-ui, -apple-system, sans-serif; }
    motioncraft-player { width: 100%; height: 100%; display: block; }
    #wf-loading { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; color: #cbd5e1; font-size: 13px; }
    #wf-spinner { width: 26px; height: 26px; border: 3px solid rgba(53,208,186,0.25); border-top-color: #35d0ba; border-radius: 50%; animation: spin 0.8s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
  </style>
</head>
<body>
  <div id="wf-loading"><div id="wf-spinner"></div><span id="wf-msg">Loading interactive video player...</span></div>
  <script>
    (function() {
      var url = ${safeUrl};
      var msgEl = document.getElementById('wf-msg');
      function mountScript(src) {
        var s = document.createElement('script');
        s.src = src;
        s.onload = function() {
          var el = document.getElementById('wf-loading');
          if (el) el.remove();
          var player = document.createElement('motioncraft-player');
          player.setAttribute('controls', 'true');
          document.body.appendChild(player);
        };
        s.onerror = function() {
          var el = document.getElementById('wf-loading');
          if (el) el.innerHTML = '<span style="color:#f87171;">Failed to load interactive player script.</span>';
        };
        document.body.appendChild(s);
      }
      if (/\\.manifest\\.json(\\?|$)/i.test(url)) {
        fetch(url).then(function(r) {
          if (!r.ok) throw new Error('Manifest load failed');
          return r.json();
        }).then(function(manifest) {
          var chunks = Array.isArray(manifest.chunks) ? manifest.chunks : [];
          var done = 0;
          return Promise.all(chunks.map(function(cUrl) {
            return fetch(cUrl).then(function(r) {
              if (!r.ok) throw new Error('Chunk load failed');
              return r.text();
            }).then(function(txt) {
              done += 1;
              if (msgEl) msgEl.textContent = 'Loading interactive video (' + done + '/' + chunks.length + ')...';
              return txt;
            });
          }));
        }).then(function(parts) {
          var blobUrl = URL.createObjectURL(new Blob(parts, { type: 'application/javascript' }));
          mountScript(blobUrl);
        }).catch(function() {
          var el = document.getElementById('wf-loading');
          if (el) el.innerHTML = '<span style="color:#f87171;">Failed to load interactive player chunks.</span>';
        });
      } else {
        mountScript(url);
      }
    })();
  </script>
</body>
</html>`
}

/**
 * Top-of-Section-1 interactive `.player.js` video bundle uploader & preview for Course Materials.
 */
export default function SectionPlayerUploadPanel({ section, onUpdate }) {
  const fileInputRef = useRef(null)
  const [uploading, setUploading] = useState(false)
  const [uploadPercent, setUploadPercent] = useState(0)
  const [deleting, setDeleting] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const [error, setError] = useState('')

  const playerUrl = section?.playerUrl || ''
  const playerName = section?.playerName || ''
  const resolvedUrl = playerUrl ? apiImageUrl(playerUrl) : ''
  const srcDoc = useMemo(() => (resolvedUrl ? buildPlayerSrcDoc(resolvedUrl) : ''), [resolvedUrl])

  const handleFilePick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    setUploading(true)
    setUploadPercent(0)
    const previousUrl = playerUrl
    try {
      const res = await uploadStudyPlayer(file, (pct) => setUploadPercent(pct))
      onUpdate({ playerUrl: res.url, playerName: res.name || file.name })
      if (previousUrl && previousUrl !== res.url) {
        deleteStudyPlayer(previousUrl).catch(() => {})
      }
    } catch (err) {
      setError(err.message || 'Could not upload interactive video player.')
    } finally {
      setUploading(false)
      setUploadPercent(0)
    }
  }

  const handleRemove = async () => {
    if (!playerUrl || deleting) return
    setError('')
    setDeleting(true)
    try {
      await deleteStudyPlayer(playerUrl)
      onUpdate({ playerUrl: '', playerName: '' })
      setShowPreview(false)
    } catch (err) {
      setError(err.message || 'Could not delete interactive player from server.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div
      style={{
        padding: '12px 14px',
        borderRadius: 12,
        border: '1px solid #C7D2FE',
        background: 'linear-gradient(135deg, #F8FAFF 0%, #EFF6FF 100%)',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              background: '#101D36',
              color: '#35D0BA',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Film size={15} />
          </span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#101D36' }}>
              Module Interactive Video Player (.player.js)
            </div>
            <div style={{ fontSize: 11.5, color: '#475569' }}>
              Module-level interactive video — plays at the top of Section 1 on Wellfind Students (Cloudinary).
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".js,.player.js,application/javascript,text/javascript"
            style={{ display: 'none' }}
            onChange={handleFilePick}
          />
          <Button
            type="button"
            size="sm"
            variant={playerUrl ? 'outline' : 'primary'}
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={13} />
            {uploading
              ? `Uploading ${uploadPercent}%…`
              : playerUrl
                ? 'Replace .player.js'
                : 'Upload .player.js'}
          </Button>

          {playerUrl && (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowPreview((p) => !p)}
              >
                {showPreview ? <X size={13} /> : <Play size={13} />}
                {showPreview ? 'Hide Preview' : 'Preview Video'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={deleting}
                onClick={handleRemove}
                style={{ color: '#DC2626' }}
              >
                <Trash2 size={13} />
                {deleting ? 'Removing…' : 'Remove'}
              </Button>
            </>
          )}
        </div>
      </div>

      {uploading && (
        <div style={{ width: '100%', height: 6, borderRadius: 99, background: '#DBEAFE', overflow: 'hidden' }}>
          <div
            style={{
              width: `${uploadPercent}%`,
              height: '100%',
              background: '#2563EB',
              transition: 'width 150ms ease',
            }}
          />
        </div>
      )}

      {playerUrl && !uploading && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            color: '#065F46',
            background: '#ECFDF5',
            border: '1px solid #A7F3D0',
            borderRadius: 8,
            padding: '6px 10px',
          }}
        >
          <CheckCircle2 size={14} style={{ flexShrink: 0 }} />
          <span style={{ fontWeight: 600 }}>{playerName || 'Interactive video bundle'}</span>
          <span style={{ color: '#64748B', fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            — {playerUrl}
          </span>
        </div>
      )}

      {error && (
        <div style={{ fontSize: 12, color: '#B91C1C', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 8, padding: '6px 10px' }}>
          {error}
        </div>
      )}

      {showPreview && srcDoc && (
        <div style={{ aspectRatio: '16 / 9', width: '100%', borderRadius: 12, overflow: 'hidden', border: '1px solid #CBD5E1', background: '#090D16' }}>
          <iframe
            key={resolvedUrl}
            srcDoc={srcDoc}
            title={playerName || 'Interactive Video Preview'}
            style={{ width: '100%', height: '100%', border: 0, display: 'block' }}
            allow="autoplay; fullscreen"
            allowFullScreen
          />
        </div>
      )}
    </div>
  )
}
