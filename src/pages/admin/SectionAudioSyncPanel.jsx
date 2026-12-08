import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, FileText, Headphones, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui'
import { deleteStudyAudio, uploadStudyAudio } from '@/services/studyMaterialService'
import { formatCueTime, parseSrt } from './articleData'
import { apiImageUrl } from './noteHtml'

/**
 * Admin upload & live sync preview panel for English section TTS audio + .srt transcript.
 */
export default function SectionAudioSyncPanel({ section, onUpdate }) {
  const audioInputRef = useRef(null)
  const srtInputRef = useRef(null)
  const audioElRef = useRef(null)
  const activeCueRef = useRef(null)

  const [uploadingAudio, setUploadingAudio] = useState(false)
  const [uploadPercent, setUploadPercent] = useState(0)
  const [deletingAudio, setDeletingAudio] = useState(false)
  const [error, setError] = useState('')
  const [currentTime, setCurrentTime] = useState(0)

  const audioUrl = section?.audioUrl || ''
  const audioSrtName = section?.audioSrtName || ''
  const cues = Array.isArray(section?.audioSync) ? section.audioSync : []

  const activeCueIdx = cues.findIndex((c) => currentTime >= c.start && currentTime <= c.end)

  useEffect(() => {
    if (activeCueIdx >= 0 && activeCueRef.current) {
      activeCueRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }, [activeCueIdx])

  const handleAudioPick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    setUploadingAudio(true)
    setUploadPercent(0)
    const previousUrl = audioUrl
    try {
      const res = await uploadStudyAudio(file, (pct) => setUploadPercent(pct))
      onUpdate({ audioUrl: res.url })
      if (previousUrl && previousUrl !== res.url) {
        deleteStudyAudio(previousUrl).catch(() => {})
      }
    } catch (err) {
      setError(err.message || 'Could not upload audio.')
    } finally {
      setUploadingAudio(false)
      setUploadPercent(0)
    }
  }

  const handleRemoveAudio = async () => {
    if (!audioUrl || deletingAudio) return
    setError('')
    setDeletingAudio(true)
    try {
      await deleteStudyAudio(audioUrl)
      onUpdate({ audioUrl: '' })
    } catch (err) {
      setError(err.message || 'Could not delete audio from server.')
    } finally {
      setDeletingAudio(false)
    }
  }

  const handleSrtPick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    try {
      const text = await file.text()
      const parsed = parseSrt(text)
      if (parsed.length === 0) {
        setError('Could not find valid .srt timestamps in this file.')
        return
      }
      onUpdate({ audioSync: parsed, audioSrtName: file.name })
    } catch {
      setError('Could not read the .srt file.')
    }
  }

  const seekTo = (sec) => {
    if (!audioElRef.current) return
    audioElRef.current.currentTime = sec
    audioElRef.current.play().catch(() => {})
  }

  return (
    <div
      style={{
        marginTop: 4,
        padding: 14,
        borderRadius: 12,
        background: '#F8FAFC',
        border: '1px solid #E2E8F0',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 30,
              height: 30,
              borderRadius: 8,
              background: '#101D36',
              color: '#35D0BA',
            }}
          >
            <Headphones size={15} />
          </span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#101D36' }}>
              English AI Audio &amp; .srt Sync
            </div>
            <div style={{ fontSize: 11.5, color: '#64748B' }}>
              Upload TTS audio (.mp3/.wav/.m4a) and its matching .srt transcript file for synced reading.
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.webm"
            style={{ display: 'none' }}
            onChange={handleAudioPick}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={uploadingAudio || deletingAudio}
            onClick={() => audioInputRef.current?.click()}
          >
            <Upload size={13} />
            {uploadingAudio ? `Uploading ${uploadPercent}%…` : audioUrl ? 'Replace Audio' : 'Upload Audio'}
          </Button>
          {audioUrl && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={deletingAudio || uploadingAudio}
              title="Delete audio from server"
              aria-label="Delete audio from server"
              onClick={handleRemoveAudio}
            >
              <Trash2 size={13} />
            </Button>
          )}

          <input
            ref={srtInputRef}
            type="file"
            accept=".srt,text/plain"
            style={{ display: 'none' }}
            onChange={handleSrtPick}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => srtInputRef.current?.click()}
          >
            <FileText size={13} />
            {cues.length > 0 ? 'Replace .srt' : 'Upload .srt'}
          </Button>
          {cues.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              title="Clear .srt transcript"
              aria-label="Clear .srt transcript"
              onClick={() => onUpdate({ audioSync: [], audioSrtName: '' })}
            >
              <Trash2 size={13} />
            </Button>
          )}
        </div>
      </div>

      {uploadingAudio && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 600, color: '#101D36' }}>
            <span>Uploading audio to server…</span>
            <span>{uploadPercent}%</span>
          </div>
          <div style={{ height: 7, width: '100%', borderRadius: 9999, background: '#E2E8F0', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${uploadPercent}%`,
                background: 'linear-gradient(90deg, #101D36 0%, #35D0BA 100%)',
                borderRadius: 9999,
                transition: 'width 150ms ease',
              }}
            />
          </div>
        </div>
      )}

      {error && (
        <div style={{ fontSize: 12.5, color: '#B91C1C', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 8, padding: '8px 10px' }}>
          {error}
        </div>
      )}

      {(audioUrl || cues.length > 0) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            {audioUrl && (
              <audio
                ref={audioElRef}
                controls
                src={apiImageUrl(audioUrl)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                style={{ flex: '1 1 280px', height: 38 }}
              />
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, color: '#475569' }}>
              {audioUrl && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#047857', fontWeight: 600 }}>
                  <CheckCircle2 size={13} /> Audio attached
                </span>
              )}
              {cues.length > 0 && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#101D36', fontWeight: 600 }}>
                  <CheckCircle2 size={13} color="#0D9488" />
                  {cues.length} synced lines{audioSrtName ? ` (${audioSrtName})` : ''}
                </span>
              )}
            </div>
          </div>

          {cues.length > 0 && (
            <div
              aria-label="Synced transcript preview"
              style={{
                maxHeight: 190,
                overflowY: 'auto',
                borderRadius: 10,
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                padding: 8,
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              {cues.map((cue, idx) => {
                const isActive = idx === activeCueIdx
                return (
                  <button
                    key={`${cue.start}-${idx}`}
                    ref={isActive ? activeCueRef : null}
                    type="button"
                    onClick={() => seekTo(cue.start)}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      width: '100%',
                      padding: '6px 9px',
                      borderRadius: 8,
                      border: isActive ? '1px solid #35D0BA' : '1px solid transparent',
                      background: isActive ? '#ECFEFF' : 'transparent',
                      color: isActive ? '#101D36' : '#334155',
                      fontSize: 12.5,
                      fontWeight: isActive ? 700 : 400,
                      textAlign: 'left',
                      cursor: audioUrl ? 'pointer' : 'default',
                    }}
                  >
                    <span
                      style={{
                        flexShrink: 0,
                        fontFamily: 'ui-monospace, monospace',
                        fontSize: 11,
                        color: isActive ? '#0F766E' : '#64748B',
                        marginTop: 2,
                      }}
                    >
                      {formatCueTime(cue.start)}
                    </span>
                    <span style={{ lineHeight: 1.45 }}>{cue.text}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
