/** How one class test record is shown to the teacher. */
export const recordState = (r) => {
  if (r.status === 'graded') return { label: 'Marked', variant: 'success' }
  if (r.status === 'submitted') return { label: r.onlineSubmitted ? 'Check written answers' : 'Submitted', variant: 'info' }
  if (r.status === 'missed') return { label: 'Missed', variant: 'danger' }
  return { label: r.online ? 'Waiting for student' : 'Marks pending', variant: 'warning' }
}
