import { API_BASE_URL, apiRequest, getAuthToken } from './apiClient'

const unwrap = (res) => (res && typeof res === 'object' && 'success' in res && 'data' in res ? res.data : res)

const qs = (params = {}) => {
  const sp = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => v !== undefined && v !== '' && v !== 'all' && sp.set(k, String(v)))
  const s = sp.toString()
  return s ? `?${s}` : ''
}

/** Logged-in teacher's own profile + registration fee (GET /api/teachers/me). */
export async function getMyProfile() {
  return unwrap(await apiRequest('/api/teachers/me'))
}

/** Logged-in teacher's allocations (GET /api/teacher-allocations/my). */
export async function listMyAllocations(params) {
  const data = unwrap(await apiRequest(`/api/teacher-allocations/my${qs(params)}`))
  return Array.isArray(data) ? { docs: data } : data
}

/** Teachers may only set `accepted` or `rejected` on their own allocation. */
export async function respondToAllocation(id, status, reason) {
  const res = unwrap(
    await apiRequest(`/api/teacher-allocations/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(reason ? { reason } : {}) }),
    }),
  )
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wf:teacher-allocations'))
  }
  return res
}

/** Teacher confirms the tuition joining date & starts the monthly billing cycle. */
export async function confirmAllocationJoining(id, body = {}) {
  const res = unwrap(
    await apiRequest(`/api/teacher-allocations/${id}/joining`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  )
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wf:teacher-allocations'))
  }
  return res
}

/** The logged-in teacher's own application: stages, documents, registration fee and payment details. */
export async function getMyApplication() {
  const app = unwrap(await apiRequest('/api/teacher-applications/me'))
  const isApproved = Boolean(app?.approved && app?.status === 'approved')
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wf:teacher-approval', { detail: { approved: isApproved } }))
  }
  return app
}

/** Upload or replace documents. `formData` may hold aadhaarDocument and/or qualificationDocument. */
export async function uploadMyDocuments(formData, onProgress) {
  if (typeof onProgress !== 'function' || typeof XMLHttpRequest === 'undefined') {
    return unwrap(await apiRequest('/api/teacher-applications/me/documents', { method: 'POST', body: formData }))
  }
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_BASE_URL}/api/teacher-applications/me/documents`)
    xhr.withCredentials = true
    xhr.timeout = 60000
    const token = getAuthToken()
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    let serverTimer = null
    let currentPct = 0
    const stopTimer = () => { if (serverTimer) { clearInterval(serverTimer); serverTimer = null } }
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) {
        currentPct = Math.min(75, Math.round((e.loaded / e.total) * 75))
        onProgress(currentPct)
      }
    }
    xhr.upload.onload = () => {
      if (currentPct < 75) { currentPct = 75; onProgress(75) }
      stopTimer()
      serverTimer = setInterval(() => {
        currentPct = Math.min(95, currentPct + 3)
        onProgress(currentPct)
        if (currentPct >= 95) stopTimer()
      }, 300)
    }
    xhr.onload = () => {
      stopTimer()
      let body = null
      try { body = JSON.parse(xhr.responseText || '{}') } catch { /* ignore */ }
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100)
        resolve(unwrap(body))
      } else {
        reject(new Error(body?.message || body?.error || `Upload failed (${xhr.status})`))
      }
    }
    xhr.onerror = () => { stopTimer(); reject(new Error('Network error while uploading documents.')) }
    xhr.ontimeout = () => { stopTimer(); reject(new Error('Upload timed out. Please try again.')) }
    xhr.onabort = () => { stopTimer(); reject(new Error('Upload cancelled.')) }
    xhr.send(formData)
  })
}

/** Tell us the registration fee was paid: { method: 'upi'|'bank_transfer'|'other', transactionRef }. */
export async function submitMyPayment(body) {
  return unwrap(
    await apiRequest('/api/teacher-applications/me/payment', { method: 'POST', body: JSON.stringify(body) }),
  )
}

/** Starts an online registration payment. Returns what Razorpay Checkout needs (key, order id, amount, prefill). */
export async function createPaymentOrder() {
  return unwrap(await apiRequest('/api/teacher-applications/me/payment/order', { method: 'POST' }))
}

/** Sends the Razorpay checkout result to the server, which verifies it and settles the fee. */
export async function verifyPayment(result) {
  return unwrap(
    await apiRequest('/api/teacher-applications/me/payment/verify', { method: 'POST', body: JSON.stringify(result) }),
  )
}

/** Captures and locks the teacher's current base location and service radius. */
export async function saveMyBaseLocation(body) {
  return unwrap(
    await apiRequest('/api/teacher-applications/me/location', { method: 'POST', body: JSON.stringify(body) }),
  )
}

/** Submits a request (with reason) to unlock and update a locked base location. */
export async function requestMyLocationUpdate(body) {
  return unwrap(
    await apiRequest('/api/teacher-applications/me/location/request', { method: 'POST', body: JSON.stringify(body) }),
  )
}

let checkoutScript = null
/** Loads Razorpay Checkout once. */
export function loadRazorpayCheckout() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Not in a browser.'))
  if (window.Razorpay) return Promise.resolve(window.Razorpay)
  checkoutScript ||= new Promise((resolve, reject) => {
    const el = document.createElement('script')
    el.src = 'https://checkout.razorpay.com/v1/checkout.js'
    el.async = true
    el.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Payment window could not load.')))
    el.onerror = () => { checkoutScript = null; reject(new Error('Could not load the payment window. Check your internet connection.')) }
    document.head.appendChild(el)
  })
  return checkoutScript
}

const STORAGE_KEY_PREFIX = 'wellfind_teacher_payout_settings_'

export function normalizePayoutData(raw, defaultName = '') {
  if (!raw) return { methods: [], primaryId: null }
  if (Array.isArray(raw.methods)) {
    const methods = raw.methods
    const primary = methods.find((m) => m.isPrimary) || methods[0]
    return {
      methods,
      primaryId: raw.primaryId || (primary ? primary.id : null),
    }
  }

  // Convert legacy single-object schema to methods array
  const methods = []
  if (raw.accountNumber) {
    methods.push({
      id: 'method_bank_1',
      type: 'bank',
      accountHolderName: raw.accountHolderName || defaultName || 'Rakesh Sharma',
      bankName: raw.bankName || 'State Bank of India',
      accountNumber: raw.accountNumber,
      ifscCode: raw.ifscCode || 'SBIN0001234',
      accountType: raw.accountType || 'savings',
      branchName: raw.branchName || '',
      isPrimary: raw.preferredMethod === 'bank_transfer' || raw.preferredMethod === 'both' || !raw.preferredMethod,
      createdAt: raw.lastSavedAt || new Date().toISOString(),
    })
  }
  if (raw.upiId || raw.qrCodeUrl) {
    methods.push({
      id: 'method_upi_1',
      type: 'upi',
      accountHolderName: raw.accountHolderName || defaultName || 'Rakesh Sharma',
      upiId: raw.upiId || 'rakesh@okhdfcbank',
      qrCodeUrl: raw.qrCodeUrl || '',
      qrFileName: raw.qrFileName || '',
      isPrimary: raw.preferredMethod === 'upi',
      createdAt: raw.lastSavedAt || new Date().toISOString(),
    })
  }

  const primary = methods.find((m) => m.isPrimary) || methods[0]
  return {
    methods,
    primaryId: primary ? primary.id : null,
  }
}

/** Load logged-in teacher's payout settings (Bank + UPI). */
export async function getMyPayoutSettings(userKey = 'default', defaultName = '') {
  let data = null
  // First check API
  try {
    const res = await apiRequest('/api/teachers/me/payout-settings')
    if (res && typeof res === 'object') {
      const unwrapped = unwrap(res)
      if (unwrapped) data = unwrapped
    }
  } catch {}

  // Fallback to localStorage
  if (!data) {
    try {
      const local = localStorage.getItem(`${STORAGE_KEY_PREFIX}${userKey}`)
      if (local) {
        data = JSON.parse(local)
      } else {
        const generic = localStorage.getItem(`${STORAGE_KEY_PREFIX}default`)
        if (generic) data = JSON.parse(generic)
      }
    } catch {}
  }

  return normalizePayoutData(data, defaultName)
}

/** Save logged-in teacher's payout settings (Bank + UPI). */
export async function saveMyPayoutSettings(userKey = 'default', payload) {
  // Always persist locally as baseline
  try {
    const serialized = JSON.stringify(payload)
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${userKey}`, serialized)
    localStorage.setItem(`${STORAGE_KEY_PREFIX}default`, serialized)
    localStorage.setItem('wellfind_latest_teacher_payout_details', serialized)
  } catch {}

  // Sync to API with Cloudinary upload for QR/docs and database persistence
  const res = await apiRequest('/api/teachers/me/payout-settings', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  const data = unwrap(res)
  if (data) {
    try {
      const serialized = JSON.stringify(data)
      localStorage.setItem(`${STORAGE_KEY_PREFIX}${userKey}`, serialized)
      localStorage.setItem(`${STORAGE_KEY_PREFIX}default`, serialized)
      localStorage.setItem('wellfind_latest_teacher_payout_details', serialized)
    } catch {}
    return data
  }
  return payload
}

/** Logged-in teacher's assigned Skill Courses + track metadata (GET /api/teachers/me/skill-courses). */
export async function getMySkillCourses() {
  return unwrap(await apiRequest('/api/teachers/me/skill-courses'))
}

