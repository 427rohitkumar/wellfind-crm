import { useState, useRef, useEffect } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Link as LinkIcon,
  Loader2,
  PlayCircle,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  Video,
} from 'lucide-react'
import { Button, Badge } from '@/components/ui'
import { uploadStudyPlayer } from '@/services/studyMaterialService'
import { buildPlayerSrcDoc, isInteractivePlayerUrl } from '@/pages/admin/SectionPlayerUploadPanel'
import {
  parseYouTubeId,
  getYouTubeEmbedUrl,
  getYouTubeThumbnailUrl,
  inspectVideoFile,
  formatVideoDuration,
  uploadCourseThumbnail,
  uploadCourseVideo,
  YoutubeIcon,
} from './courseMediaHelper'

export function CourseMediaSection({
  thumbnail,
  setThumbnail,
  introVideoUrl,
  setIntroVideoUrl,
  introVideoSource,
  setIntroVideoSource,
  introVideoDuration,
  setIntroVideoDuration,
}) {
  const [thumbnailUploading, setThumbnailUploading] = useState(false)
  const [thumbnailProgress, setThumbnailProgress] = useState(0)
  const [videoUploading, setVideoUploading] = useState(false)
  const [videoProgress, setVideoProgress] = useState(0)
  const [uploadProgressMsg, setUploadProgressMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [detectedDuration, setDetectedDuration] = useState(null)
  const [overOneMinWarning, setOverOneMinWarning] = useState(false)
  const [selectedFileName, setSelectedFileName] = useState('')
  const [playerProgress, setPlayerProgress] = useState(0)
  const [videoInputMode, setVideoInputMode] = useState(
    introVideoSource === 'youtube' || (introVideoUrl && introVideoUrl.includes('youtu'))
      ? 'youtube'
      : isInteractivePlayerUrl(introVideoUrl)
        ? 'player'
        : 'upload',
  )
  const [youtubeInput, setYoutubeInput] = useState(
    introVideoSource === 'youtube' ? introVideoUrl : ''
  )
  const [customThumbnailUrl, setCustomThumbnailUrl] = useState('')
  const [showUrlThumbnailInput, setShowUrlThumbnailInput] = useState(false)

  const thumbnailFileRef = useRef(null)
  const videoFileRef = useRef(null)
  const playerFileRef = useRef(null)

  // Sync YouTube input when introVideoUrl changes from outside
  useEffect(() => {
    if (introVideoSource === 'youtube' && introVideoUrl) {
      setYoutubeInput(introVideoUrl)
    }
  }, [introVideoUrl, introVideoSource])

  // Handle Thumbnail File Upload
  const handleThumbnailPick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (JPG, PNG, or WebP).')
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Thumbnail image size must be 10MB or smaller.')
      return
    }

    setErrorMsg('')
    setThumbnailUploading(true)
    setThumbnailProgress(0)
    setUploadProgressMsg('Uploading thumbnail to Cloudinary...')

    try {
      const res = await uploadCourseThumbnail(file, (pct) => setThumbnailProgress(pct))
      if (res?.url) {
        setThumbnail(res.url)
      } else {
        throw new Error('No URL returned from server.')
      }
    } catch (err) {
      console.warn('API upload failed, creating local object preview:', err)
      // Client-side fallback so admin is never blocked
      const reader = new FileReader()
      reader.onload = () => {
        setThumbnail(reader.result)
      }
      reader.readAsDataURL(file)
    } finally {
      setThumbnailUploading(false)
      setThumbnailProgress(0)
      setUploadProgressMsg('')
    }
  }

  // Handle Video File Selection & Duration Check
  const handleVideoFilePick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!file.type.startsWith('video/')) {
      setErrorMsg('Please select a valid video file (MP4, WebM, or MOV).')
      return
    }

    setErrorMsg('')
    setSelectedFileName(file.name)
    setUploadProgressMsg('Analyzing video duration & metadata...')
    setVideoUploading(true)
    setVideoProgress(0)

    try {
      const meta = await inspectVideoFile(file)
      setDetectedDuration(meta.duration)
      const durationFormatted = meta.formattedDuration
      setIntroVideoDuration(durationFormatted)

      // RULE CHECK:
      // <= 60 seconds -> Upload to Cloudinary
      // > 60 seconds -> Prompt for YouTube upload with YouTube Server Preview
      if (meta.isOverOneMinute) {
        setOverOneMinWarning(true)
        setVideoUploading(false)
        setUploadProgressMsg('')
        setVideoInputMode('youtube')
        return
      }

      // Duration is <= 1 min (60 seconds) -> Upload to Cloudinary!
      setOverOneMinWarning(false)
      setUploadProgressMsg(`Video is ${durationFormatted} (<= 1 min). Uploading directly to Cloudinary Video CDN...`)

      try {
        const res = await uploadCourseVideo(file, (pct) => setVideoProgress(pct))
        if (res?.url) {
          setIntroVideoUrl(res.url)
          setIntroVideoSource('cloudinary')
          setIntroVideoDuration(durationFormatted)
        } else {
          throw new Error('Cloudinary returned no URL')
        }
      } catch (uploadErr) {
        console.warn('Backend Cloudinary upload failed, using local object stream preview:', uploadErr)
        // Local preview fallback
        const localBlob = URL.createObjectURL(file)
        setIntroVideoUrl(localBlob)
        setIntroVideoSource('cloudinary')
        setIntroVideoDuration(durationFormatted)
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to inspect video duration.')
    } finally {
      setVideoUploading(false)
      setVideoProgress(0)
      setUploadProgressMsg('')
    }
  }

  // Handle YouTube URL Input
  const handleYouTubeChange = (val) => {
    setYoutubeInput(val)
    const ytId = parseYouTubeId(val)
    if (ytId) {
      setIntroVideoUrl(val.trim())
      setIntroVideoSource('youtube')
      setErrorMsg('')
    } else if (val.trim() === '') {
      setIntroVideoUrl('')
      setIntroVideoSource('')
    }
  }

  // Apply YouTube High-Res Thumbnail as Course Thumbnail
  const applyYouTubeThumbnail = () => {
    const ytId = parseYouTubeId(introVideoUrl || youtubeInput)
    if (ytId) {
      const ytThumb = getYouTubeThumbnailUrl(ytId, 'maxres')
      setThumbnail(ytThumb)
    }
  }

  const currentYouTubeId = parseYouTubeId(introVideoUrl || youtubeInput)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Error / Alert notification */}
      {errorMsg && (
        <div
          style={{
            padding: '12px 16px',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: 8,
            color: '#dc2626',
            fontSize: 13,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Grid: Left Column = Course Thumbnail | Right Column = Intro Video */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 22 }}>
        
        {/* ========================================================================= */}
        {/* 1. COURSE THUMBNAIL UPLOADER */}
        {/* ========================================================================= */}
        <div
          style={{
            background: 'var(--color-surface, #ffffff)',
            borderRadius: 12,
            border: '1px solid var(--color-border)',
            padding: 20,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: 'rgba(37, 99, 235, 0.1)',
                  color: '#2563eb',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ImageIcon size={18} />
              </div>
              <div>
                <b style={{ fontSize: 14, color: 'var(--color-foreground)' }}>Course Thumbnail Image</b>
                <span style={{ display: 'block', fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>
                  Cover graphic for cards & catalog
                </span>
              </div>
            </div>

            {thumbnail && (
              <Badge variant="primary" size="xs">
                {thumbnail.includes('cloudinary') ? 'Cloudinary Hosted' : thumbnail.includes('youtube') ? 'YouTube Cover' : 'Custom Image'}
              </Badge>
            )}
          </div>

          {/* Hidden File Input for Thumbnail */}
          <input
            ref={thumbnailFileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleThumbnailPick}
            style={{ display: 'none' }}
          />

          {/* Thumbnail Preview or Upload Box */}
          {thumbnail ? (
            <div style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', border: '1px solid var(--color-border)', marginBottom: 14 }}>
              <img
                src={thumbnail}
                alt="Course Thumbnail Preview"
                style={{
                  width: '100%',
                  height: 180,
                  objectFit: 'cover',
                  display: 'block',
                  background: '#0f172a',
                }}
                onError={(e) => {
                  e.target.src = 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80'
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'linear-gradient(to top, rgba(0,0,0,0.6) 0%, transparent 50%)',
                  pointerEvents: 'none',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  bottom: 8,
                  left: 10,
                  right: 10,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: 11, color: '#ffffff', fontWeight: 600, textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}>
                  16:9 Aspect Ratio Banner
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => thumbnailFileRef.current?.click()}
                    disabled={thumbnailUploading}
                    style={{
                      background: 'rgba(255,255,255,0.9)',
                      border: 'none',
                      color: '#0f172a',
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '4px 8px',
                      borderRadius: 6,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <RefreshCw size={12} /> Replace
                  </button>
                  <button
                    type="button"
                    onClick={() => setThumbnail('')}
                    style={{
                      background: 'rgba(239,68,68,0.9)',
                      border: 'none',
                      color: '#ffffff',
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '4px 8px',
                      borderRadius: 6,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <Trash2 size={12} /> Remove
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              onClick={() => thumbnailFileRef.current?.click()}
              style={{
                border: '2px dashed var(--color-border)',
                borderRadius: 10,
                padding: '24px 16px',
                textAlign: 'center',
                cursor: 'pointer',
                background: 'var(--color-surface-2)',
                transition: 'border-color 0.2s',
                marginBottom: 12,
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const file = e.dataTransfer?.files?.[0]
                if (file) handleThumbnailPick({ target: { files: [file] } })
              }}
            >
              {thumbnailUploading ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '16px 8px' }}>
                  <Loader2 size={26} className="animate-spin" style={{ color: 'var(--color-primary)' }} />
                  <span style={{ fontSize: 13, fontWeight: 600 }}>
                    {uploadProgressMsg || 'Uploading to Cloudinary...'} ({thumbnailProgress}%)
                  </span>
                  <div style={{ width: '100%', maxWidth: 260, height: 6, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden' }}>
                    <div style={{ width: `${thumbnailProgress}%`, height: '100%', background: '#2563eb', transition: 'width 150ms ease' }} />
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: '50%',
                      background: 'rgba(37, 99, 235, 0.08)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--color-primary)',
                      marginBottom: 4,
                    }}
                  >
                    <Upload size={20} />
                  </div>
                  <b style={{ fontSize: 13, color: 'var(--color-foreground)' }}>
                    Click or Drag & Drop Thumbnail
                  </b>
                  <span style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>
                    JPG, PNG, or WebP (1280 × 720 recommended, max 10MB)
                  </span>
                  <span style={{ fontSize: 10.5, color: '#16a34a', fontWeight: 600, marginTop: 4 }}>
                    ☁️ Automatically stored on Cloudinary
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Action Row for Thumbnail */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 'auto', paddingTop: 8 }}>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => thumbnailFileRef.current?.click()}
              disabled={thumbnailUploading}
            >
              <Upload size={12} style={{ marginRight: 5 }} />
              {thumbnail ? 'Change Image' : 'Browse Computer'}
            </Button>

            {currentYouTubeId && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={applyYouTubeThumbnail}
                style={{ borderColor: '#ef4444', color: '#ef4444' }}
                title="Use YouTube video's high-definition thumbnail as the course cover"
              >
                <Sparkles size={12} style={{ marginRight: 5 }} />
                Use YouTube Cover
              </Button>
            )}

            <button
              type="button"
              onClick={() => setShowUrlThumbnailInput(!showUrlThumbnailInput)}
              style={{
                background: 'none',
                border: 'none',
                fontSize: 12,
                color: 'var(--color-muted-foreground)',
                cursor: 'pointer',
                marginLeft: 'auto',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <LinkIcon size={12} /> {showUrlThumbnailInput ? 'Hide URL' : 'Paste Image Link'}
            </button>
          </div>

          {/* Optional Paste Image URL Input */}
          {showUrlThumbnailInput && (
            <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
              <input
                type="url"
                className="wf-form-input"
                style={{ height: 34, fontSize: 12 }}
                placeholder="https://example.com/cover.jpg"
                value={customThumbnailUrl}
                onChange={(e) => setCustomThumbnailUrl(e.target.value)}
              />
              <Button
                type="button"
                size="xs"
                variant="primary"
                onClick={() => {
                  if (customThumbnailUrl.trim()) {
                    setThumbnail(customThumbnailUrl.trim())
                    setCustomThumbnailUrl('')
                    setShowUrlThumbnailInput(false)
                  }
                }}
              >
                Apply
              </Button>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* 2. INTRO VIDEO UPLOADER & PREVIEW (CLOUDINARY <= 1 MIN | YOUTUBE > 1 MIN)  */}
        {/* ========================================================================= */}
        <div
          style={{
            background: 'var(--color-surface, #ffffff)',
            borderRadius: 12,
            border: '1px solid var(--color-border)',
            padding: 20,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Section Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: 'rgba(239, 68, 68, 0.1)',
                  color: '#ef4444',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Video size={18} />
              </div>
              <div>
                <b style={{ fontSize: 14, color: 'var(--color-foreground)' }}>Course Intro / Trailer Video</b>
                <span style={{ display: 'block', fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>
                  Cloudinary (≤ 1 min) • YouTube Server (&gt; 1 min)
                </span>
              </div>
            </div>

            {introVideoUrl && (
              <Badge variant={introVideoSource === 'cloudinary' ? 'success' : 'primary'} size="xs">
                {introVideoSource === 'cloudinary' ? 'Cloudinary Hosted' : 'YouTube Server'}
              </Badge>
            )}
          </div>

          {/* Mode Switcher Tabs */}
          <div
            style={{
              display: 'flex',
              background: 'var(--color-surface-2)',
              borderRadius: 8,
              padding: 3,
              marginBottom: 14,
              border: '1px solid var(--color-border)',
            }}
          >
            <button
              type="button"
              onClick={() => setVideoInputMode('upload')}
              style={{
                flex: 1,
                padding: '6px 8px',
                borderRadius: 6,
                border: 'none',
                background: videoInputMode === 'upload' ? 'var(--color-surface, #ffffff)' : 'transparent',
                fontWeight: videoInputMode === 'upload' ? 600 : 500,
                fontSize: 11.5,
                color: videoInputMode === 'upload' ? 'var(--color-foreground)' : 'var(--color-muted-foreground)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                boxShadow: videoInputMode === 'upload' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              <Upload size={13} /> Video File
            </button>
            <button
              type="button"
              onClick={() => setVideoInputMode('player')}
              style={{
                flex: 1,
                padding: '6px 8px',
                borderRadius: 6,
                border: 'none',
                background: videoInputMode === 'player' ? 'var(--color-surface, #ffffff)' : 'transparent',
                fontWeight: videoInputMode === 'player' ? 600 : 500,
                fontSize: 11.5,
                color: videoInputMode === 'player' ? '#2563eb' : 'var(--color-muted-foreground)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                boxShadow: videoInputMode === 'player' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              <Sparkles size={13} /> Interactive (.player.js)
            </button>
            <button
              type="button"
              onClick={() => setVideoInputMode('youtube')}
              style={{
                flex: 1,
                padding: '6px 8px',
                borderRadius: 6,
                border: 'none',
                background: videoInputMode === 'youtube' ? 'var(--color-surface, #ffffff)' : 'transparent',
                fontWeight: videoInputMode === 'youtube' ? 600 : 500,
                fontSize: 11.5,
                color: videoInputMode === 'youtube' ? '#ef4444' : 'var(--color-muted-foreground)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                boxShadow: videoInputMode === 'youtube' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              <YoutubeIcon size={14} /> YouTube Link
            </button>
          </div>

          {/* Hidden File Input for Video */}
          <input
            ref={videoFileRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/m4v"
            onChange={handleVideoFilePick}
            style={{ display: 'none' }}
          />
          <input
            ref={playerFileRef}
            type="file"
            accept=".js,.player.js,application/javascript,text/javascript"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              setErrorMsg('')
              setSelectedFileName(file.name)
              setOverOneMinWarning(false)
              setVideoUploading(true)
              setPlayerProgress(0)
              setUploadProgressMsg('Uploading interactive .player.js bundle to Cloudinary...')
              try {
                const res = await uploadStudyPlayer(file, (pct) => setPlayerProgress(pct))
                if (res?.url) {
                  setIntroVideoUrl(res.url)
                  setIntroVideoSource('cloudinary')
                  setIntroVideoDuration('Interactive')
                } else {
                  throw new Error('No URL returned from Cloudinary.')
                }
              } catch (err) {
                setErrorMsg(err.message || 'Could not upload .player.js bundle.')
              } finally {
                setVideoUploading(false)
                setPlayerProgress(0)
                setUploadProgressMsg('')
              }
            }}
            style={{ display: 'none' }}
          />

          {/* ------------------------------------------------------------- */}
          {/* TAB 1: UPLOAD VIDEO FILE (Automatic Duration Inspection)     */}
          {/* ------------------------------------------------------------- */}
          {videoInputMode === 'upload' && (
            <div>
              {/* Over 1 Minute Warning Banner */}
              {overOneMinWarning && (
                <div
                  style={{
                    background: 'rgba(245, 158, 11, 0.1)',
                    border: '1.5px solid #f59e0b',
                    borderRadius: 10,
                    padding: 14,
                    marginBottom: 14,
                    fontSize: 12.5,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, color: '#b45309' }}>
                    <AlertCircle size={18} />
                    <b style={{ fontSize: 13 }}>Video Exceeds 1 Minute Limit ({introVideoDuration})</b>
                  </div>
                  <p style={{ margin: '0 0 10px', color: '#92400e', lineHeight: 1.45 }}>
                    File <b>&ldquo;{selectedFileName}&rdquo;</b> is <b>{introVideoDuration}</b> long. Cloudinary storage is limited to 1 minute max.
                    Long videos should be hosted on YouTube to stream without buffering.
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <a
                      href="https://studio.youtube.com/channel/upload"
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ textDecoration: 'none' }}
                    >
                      <Button size="xs" variant="primary" style={{ background: '#ef4444', borderColor: '#ef4444' }}>
                        <YoutubeIcon size={13} style={{ marginRight: 5 }} />
                        Upload on YouTube Studio <ExternalLink size={11} style={{ marginLeft: 4 }} />
                      </Button>
                    </a>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => setVideoInputMode('youtube')}
                    >
                      Paste YouTube Link Below
                    </Button>
                  </div>
                </div>
              )}

              {/* Upload Dropzone */}
              <div
                onClick={() => videoFileRef.current?.click()}
                style={{
                  border: '2px dashed var(--color-border)',
                  borderRadius: 10,
                  padding: '20px 16px',
                  textAlign: 'center',
                  cursor: 'pointer',
                  background: 'var(--color-surface-2)',
                  marginBottom: 12,
                }}
              >
                {videoUploading ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '12px 8px' }}>
                    <Loader2 size={26} className="animate-spin" style={{ color: '#ef4444' }} />
                    <b style={{ fontSize: 13 }}>
                      {uploadProgressMsg} {videoProgress > 0 ? `(${videoProgress}%)` : ''}
                    </b>
                    <div style={{ width: '100%', maxWidth: 280, height: 6, borderRadius: 99, background: '#fee2e2', overflow: 'hidden' }}>
                      <div style={{ width: `${videoProgress}%`, height: '100%', background: '#ef4444', transition: 'width 150ms ease' }} />
                    </div>
                    <span style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>
                      Evaluating duration (≤ 1 min: Cloudinary | &gt; 1 min: YouTube)...
                    </span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: '50%',
                        background: 'rgba(239, 68, 68, 0.08)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#ef4444',
                        marginBottom: 4,
                      }}
                    >
                      <Film size={20} />
                    </div>
                    <b style={{ fontSize: 13, color: 'var(--color-foreground)' }}>
                      Select Intro Video to Check & Upload
                    </b>
                    <span style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>
                      MP4, WebM, or MOV up to 60MB
                    </span>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        marginTop: 4,
                        fontSize: 11,
                        color: 'var(--color-muted-foreground)',
                      }}
                    >
                      <span style={{ color: '#16a34a', fontWeight: 600 }}>✓ ≤ 60s: Cloudinary CDN</span>
                      <span>•</span>
                      <span style={{ color: '#ef4444', fontWeight: 600 }}>▶ &gt; 60s: YouTube Link</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ------------------------------------------------------------- */}
          {/* TAB 2: INTERACTIVE .PLAYER.JS BUNDLE (Chunked Cloudinary CDN)  */}
          {/* ------------------------------------------------------------- */}
          {videoInputMode === 'player' && (
            <div style={{ marginBottom: 14 }}>
              <div
                onClick={() => !videoUploading && playerFileRef.current?.click()}
                style={{
                  border: '2px dashed #93c5fd',
                  borderRadius: 10,
                  padding: '20px 16px',
                  textAlign: 'center',
                  cursor: videoUploading ? 'wait' : 'pointer',
                  background: '#eff6ff',
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    background: '#101d36',
                    color: '#35d0ba',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 8,
                  }}
                >
                  <Sparkles size={18} />
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#101d36' }}>
                  {videoUploading
                    ? `Uploading .player.js (${playerProgress}%)...`
                    : 'Click to Upload Interactive .player.js File'}
                </div>
                <div style={{ fontSize: 11.5, color: '#475569', marginTop: 4 }}>
                  Self-contained HTML + Audio Sync player • Auto-chunked to Cloudinary CDN
                </div>
                {videoUploading && (
                  <div style={{ width: '100%', height: 6, borderRadius: 99, background: '#dbeafe', overflow: 'hidden', marginTop: 10 }}>
                    <div style={{ width: `${playerProgress}%`, height: '100%', background: '#2563eb', transition: 'width 150ms ease' }} />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ------------------------------------------------------------- */}
          {/* TAB 3: YOUTUBE VIDEO LINK (Direct YouTube Input)             */}
          {/* ------------------------------------------------------------- */}
          {videoInputMode === 'youtube' && (
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 5 }}>
                YouTube Video Link or ID (Unlisted or Public)
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className="wf-form-input"
                  style={{ height: 38, fontSize: 12.5 }}
                  placeholder="e.g. https://www.youtube.com/watch?v=dQw4w9WgXcQ or shorts/id"
                  value={youtubeInput}
                  onChange={(e) => handleYouTubeChange(e.target.value)}
                />
                <a
                  href="https://studio.youtube.com/channel/upload"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ textDecoration: 'none' }}
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    style={{ height: 38, borderColor: '#ef4444', color: '#ef4444', whiteSpace: 'nowrap' }}
                    title="Open YouTube Studio upload window"
                  >
                    <YoutubeIcon size={14} style={{ marginRight: 5 }} /> Studio <ExternalLink size={11} style={{ marginLeft: 3 }} />
                  </Button>
                </a>
              </div>
              <small style={{ color: 'var(--color-muted-foreground)', fontSize: 11, marginTop: 4, display: 'block' }}>
                Streams directly from YouTube servers. Supports full URLs, youtu.be shortlinks, or 11-char Video IDs.
              </small>
            </div>
          )}

          {/* ------------------------------------------------------------- */}
          {/* LIVE INTRO VIDEO PREVIEW PLAYER (Cloudinary or YouTube)      */}
          {/* ------------------------------------------------------------- */}
          {introVideoUrl && (
            <div
              style={{
                borderRadius: 10,
                overflow: 'hidden',
                border: '1.5px solid var(--color-border)',
                background: '#000000',
                marginTop: 'auto',
              }}
            >
              {/* Header inside preview */}
              <div
                style={{
                  padding: '6px 12px',
                  background: 'var(--color-surface-2)',
                  borderBottom: '1px solid var(--color-border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600 }}>
                  {introVideoSource === 'youtube' || currentYouTubeId ? (
                    <>
                      <YoutubeIcon size={14} color="#ef4444" />
                      <span style={{ color: 'var(--color-foreground)' }}>YouTube Server Live Stream</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={14} color="#16a34a" />
                      <span style={{ color: 'var(--color-foreground)' }}>Cloudinary Fast Video CDN</span>
                    </>
                  )}
                  {introVideoDuration && (
                    <span style={{ fontSize: 11, color: 'var(--color-muted-foreground)', fontWeight: 400 }}>
                      ({introVideoDuration})
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIntroVideoUrl('')
                    setIntroVideoSource('')
                    setYoutubeInput('')
                    setOverOneMinWarning(false)
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#ef4444',
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 3,
                  }}
                >
                  <Trash2 size={12} /> Clear Video
                </button>
              </div>

              {/* Player element: YouTube Embed Iframe, Interactive .player.js, OR HTML5 Video */}
              <div style={{ position: 'relative', width: '100%', paddingTop: '56.25%' }}>
                {introVideoSource === 'youtube' || currentYouTubeId ? (
                  <iframe
                    src={getYouTubeEmbedUrl(currentYouTubeId || introVideoUrl)}
                    title="Course Intro Video - YouTube Server Preview"
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      border: 'none',
                    }}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                ) : isInteractivePlayerUrl(introVideoUrl) ? (
                  <iframe
                    key={introVideoUrl}
                    srcDoc={buildPlayerSrcDoc(introVideoUrl)}
                    title="Course Intro Interactive Video Preview"
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      border: 'none',
                    }}
                    allow="autoplay; fullscreen"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={introVideoUrl}
                    poster={thumbnail || undefined}
                    controls
                    playsInline
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                    }}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
