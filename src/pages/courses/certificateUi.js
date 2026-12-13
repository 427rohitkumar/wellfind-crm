export const formatDate = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

/** Label and badge colour for each state of the approval queue. */
export const CERTIFICATE_STATES = {
  pending_approval: ['Waiting for approval', 'warning'],
  issued: ['Issued', 'success'],
  revoked: ['Revoked', 'danger'],
  rejected: ['Rejected', 'danger'],
  in_progress: ['Course in progress', 'primary'],
  not_applicable: ['No certificate', 'primary'],
}
