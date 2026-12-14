import React from 'react'
import { API_BASE_URL, getAuthToken } from '@/services/apiClient'

const unwrap = (res) => (res && typeof res === 'object' && 'success' in res && 'data' in res ? res.data : res)

function xhrUploadWithProgress(purpose, file, onProgress) {
  const body = new FormData()
  body.append('purpose', purpose)
  body.append('file', file)

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_BASE_URL}/api/uploads`)
    xhr.withCredentials = true
    const token = getAuthToken()
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && typeof onProgress === 'function') {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)))
      }
    }

    xhr.onload = () => {
      let json = null
      try {
        json = xhr.responseText ? JSON.parse(xhr.responseText) : null
      } catch {
        // ignore non-JSON
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        if (typeof onProgress === 'function') onProgress(100)
        resolve(unwrap(json))
      } else {
        reject(new Error(json?.message || json?.error || `Upload failed (${xhr.status}).`))
      }
    }

    xhr.onerror = () => reject(new Error('Network error while uploading file.'))
    xhr.send(body)
  })
}

/**
 * Accurately extracts a YouTube Video ID from any valid YouTube URL or raw ID.
 * Supports:
 * - https://www.youtube.com/watch?v=dQw4w9WgXcQ
 * - https://youtu.be/dQw4w9WgXcQ
 * - https://www.youtube.com/embed/dQw4w9WgXcQ
 * - https://www.youtube.com/shorts/dQw4w9WgXcQ
 * - https://m.youtube.com/watch?v=dQw4w9WgXcQ
 * - dQw4w9WgXcQ
 */
export function parseYouTubeId(input) {
  if (!input || typeof input !== 'string') return null
  const str = input.trim()
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str
  const match = str.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/)
  return match ? match[1] : null
}

export function getYouTubeEmbedUrl(videoIdOrUrl) {
  const id = parseYouTubeId(videoIdOrUrl) || videoIdOrUrl
  if (!id) return ''
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`
}

export function getYouTubeThumbnailUrl(videoIdOrUrl, quality = 'maxres') {
  const id = parseYouTubeId(videoIdOrUrl) || videoIdOrUrl
  if (!id) return ''
  return quality === 'maxres'
    ? `https://img.youtube.com/vi/${id}/maxresdefault.jpg`
    : `https://img.youtube.com/vi/${id}/hqdefault.jpg`
}

export function formatVideoDuration(seconds) {
  if (isNaN(seconds) || seconds === null || seconds === undefined) return '0:00'
  const totalSec = Math.round(Number(seconds))
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60
  if (mins === 0) return `${secs}s`
  return `${mins}:${secs < 10 ? '0' : ''}${secs} min${mins > 1 ? 's' : ''}`
}

/**
 * Inspects video file metadata in browser before uploading to get exact duration.
 */
export function inspectVideoFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('No file provided.'))
    if (!file.type.startsWith('video/')) {
      return reject(new Error('Selected file is not a valid video.'))
    }
    const video = document.createElement('video')
    video.preload = 'metadata'
    const blobUrl = URL.createObjectURL(file)
    video.src = blobUrl

    video.onloadedmetadata = () => {
      const duration = video.duration
      const width = video.videoWidth
      const height = video.videoHeight
      URL.revokeObjectURL(blobUrl)
      resolve({
        duration, // in seconds
        width,
        height,
        isOverOneMinute: duration > 60,
        formattedDuration: formatVideoDuration(duration),
      })
    }

    video.onerror = () => {
      URL.revokeObjectURL(blobUrl)
      reject(new Error('Unable to read video file format or duration.'))
    }
  })
}

/**
 * Uploads course thumbnail image to Cloudinary via backend API
 */
export function uploadCourseThumbnail(file, onProgress) {
  return xhrUploadWithProgress('course-thumbnail', file, onProgress)
}

/**
 * Uploads short intro video (<= 1 min) to Cloudinary via backend API
 */
export function uploadCourseVideo(file, onProgress) {
  return xhrUploadWithProgress('course-video', file, onProgress)
}

/**
 * Standard YouTube Icon component written with pure React.createElement so it works in any JS/JSX context.
 */
export function YoutubeIcon({ size = 16, color = '#ef4444', style, ...props }) {
  return React.createElement(
    'svg',
    {
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      style: { display: 'inline-block', verticalAlign: 'middle', flexShrink: 0, ...style },
      ...props,
    },
    React.createElement('path', {
      d: 'M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z',
      fill: color,
    }),
    React.createElement('polygon', {
      points: '9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02',
      fill: '#ffffff',
    })
  )
}
