import { useEffect } from 'react'

export function formatDateTime(v) {
  if (!v) return ''
  const d = new Date(v)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** First time the application reached `status`, from the status history. */
function reachedAt(app, status) {
  return app.history?.find((h) => h.to === status)?.at || null
}

/**
 * Stepper model for the teacher: Under review, Shortlisted, Registration payment, Approved.
 * state: done | active | idle | blocked
 */
export function buildSteps(app) {
  const s = app.status
  const feeStatus = app.registrationFee?.status
  const feeDone = feeStatus === 'paid' || feeStatus === 'waived'
  const shortlisted = ['shortlisted', 'evaluation_completed', 'approved'].includes(s)
  const approved = s === 'approved'
  const rejected = s === 'rejected'
  const aadhaar = app.documents?.aadhaar
  const qual = app.documents?.qualification
  const docsUploaded = Boolean(aadhaar?.uploaded && qual?.uploaded)
  const docsRejected = aadhaar?.verificationStatus === 'rejected' || qual?.verificationStatus === 'rejected'
  const locSet = Boolean(app.baseLocation?.isSet)
  const locReqStatus = app.baseLocation?.updateRequest?.status

  return [
    {
      key: 'under_review',
      label: 'Under review',
      note: 'Our team reviews your profile and contacts you.',
      state: shortlisted ? 'done' : rejected ? 'blocked' : 'active',
      at: reachedAt(app, 'under_review') || app.submittedAt,
    },
    {
      key: 'shortlisted',
      label: 'Shortlisted',
      note: shortlisted ? 'You are shortlisted for the next steps.' : 'Shortlisting is decided after the review.',
      state: shortlisted ? 'done' : 'idle',
      at: reachedAt(app, 'shortlisted'),
    },
    {
      key: 'location',
      label: 'Base location',
      note: locSet
        ? `Locked (${app.baseLocation?.serviceRadiusKm || 5} km radius)`
        : locReqStatus === 'approved'
          ? 'Location update approved — please set and lock your new location.'
          : shortlisted && !rejected
            ? 'Set and lock your current location to proceed.'
            : 'Opens after you are shortlisted.',
      state: locSet ? 'done' : shortlisted && !rejected ? 'active' : 'idle',
      at: app.baseLocation?.capturedAt || null,
    },
    {
      key: 'payment',
      label: 'Registration payment',
      note: feeStatus === 'waived'
        ? 'Fee skipped for your application.'
        : feeStatus === 'paid'
          ? 'Registration fee received.'
          : feeStatus === 'submitted'
            ? 'Payment submitted. Verification pending.'
            : shortlisted && !locSet
              ? 'Lock your base location first to unlock payment.'
              : shortlisted
                ? 'Pay the registration fee (valid for 1 year) to continue.'
                : 'Opens after you are shortlisted.',
      state: feeDone && shortlisted ? 'done' : shortlisted && locSet && !rejected ? 'active' : 'idle',
      at: feeDone ? app.registrationFee.paidAt : app.registrationFee?.submittedAt || null,
    },
    {
      key: 'approved',
      label: 'Approved',
      note: approved
        ? 'Welcome aboard! Your teacher profile is active.'
        : docsRejected
          ? 'Approval pending — uploaded document was rejected. Please re-upload a valid document.'
          : shortlisted && !locSet
            ? 'Complete your base location setup first.'
            : shortlisted && feeDone && !docsUploaded
              ? 'Upload both Aadhaar Card & Qualification Certificate for verification.'
              : 'Final approval by the Wellfind team.',
      state: approved ? 'done' : docsRejected ? 'blocked' : shortlisted && locSet && feeDone && !rejected ? 'active' : 'idle',
      at: reachedAt(app, 'approved'),
    },
  ]
}

/** 0-100 progress through the four steps. */
export function progressPercent(app) {
  const steps = buildSteps(app)
  const done = steps.filter((st) => st.state === 'done').length
  return Math.round((done / steps.length) * 100)
}

/** Reload the active teacher view automatically when background polling detects admin approval. */
export function useAutoRefreshPendingApproval(app, reload) {
  useEffect(() => {
    if (!app || app.approved || app.rejected) return undefined
    const onApproval = (e) => {
      if (e?.detail?.approved) reload()
    }
    window.addEventListener('wf:teacher-approval', onApproval)
    return () => window.removeEventListener('wf:teacher-approval', onApproval)
  }, [app, reload])
}
