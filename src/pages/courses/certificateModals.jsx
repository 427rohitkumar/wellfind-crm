import { useEffect, useState } from 'react'
import { Badge, Button } from '@/components/ui'
import { Modal } from '@/pages/admin/adminUi'
import {
  approveCertificate,
  fetchCertificate,
  rejectCertificate,
  revokeCertificate,
} from '@/services/certificateService'
import { formatDate } from './certificateUi'

function ErrorLine({ text }) {
  if (!text) return null
  return <div style={{ color: '#dc2626', fontSize: 12.5, marginBottom: 10 }}>{text}</div>
}

function Facts({ items }) {
  return (
    <dl style={{ display: 'grid', gridTemplateColumns: 'minmax(120px, auto) 1fr', gap: '6px 14px', fontSize: 13, margin: '0 0 14px' }}>
      {items.map(([label, value]) => (
        <div key={label} style={{ display: 'contents' }}>
          <dt style={{ color: 'var(--color-muted-foreground)' }}>{label}</dt>
          <dd style={{ margin: 0, fontWeight: 600, wordBreak: 'break-word' }}>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

const actions = { display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14, flexWrap: 'wrap' }

/** Staff check the student's work, then issue the certificate or refuse it with a reason. */
export function ReviewCertificateModal({ row, onClose, onDone }) {
  const [studentName, setStudentName] = useState(row.studentName || '')
  const [reason, setReason] = useState('')
  const [rejecting, setRejecting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = async (action) => {
    setBusy(true)
    setError('')
    try {
      await action()
      await onDone()
      onClose()
    } catch (err) {
      setError(err.message || 'Could not update the certificate.')
      setBusy(false)
    }
  }

  return (
    <Modal title="Review certificate" description={`${row.studentName} · ${row.courseName}`} onClose={onClose}>
      <ErrorLine text={error} />
      <Facts
        items={[
          ['Email', row.studentEmail],
          ['Progress', `${row.completionPercent}%`],
          ['Lessons', `${row.completedLessons} of ${row.totalLessons}`],
          ['Questions', `${row.completedQuestions} of ${row.totalQuestions}`],
          ['Quiz score', row.quizScore === null ? 'No scored quiz' : `${row.quizScore}%`],
          ['Completed on', formatDate(row.completedAt)],
          ...(row.rejectionReason ? [['Rejected earlier', row.rejectionReason]] : []),
        ]}
      />
      {!row.eligible && row.reasons?.length > 0 && (
        <div
          style={{
            marginTop: 10,
            padding: '8px 10px',
            borderRadius: 8,
            background: '#fffbeb',
            border: '1px solid #fcd34d',
            color: '#92400e',
            fontSize: 12,
          }}
        >
          <strong>Performance Note:</strong> {row.reasons.join(' ')} (Admin can still approve manually after reviewing test &amp; quiz performance.)
        </div>
      )}

      {rejecting ? (
        <>
          <label className="wf-label">Reason for rejecting *</label>
          <textarea className="wf-form-textarea" rows={3} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          <div style={actions}>
            <Button variant="outline" onClick={() => setRejecting(false)}>Back</Button>
            <Button variant="danger" loading={busy} disabled={reason.trim().length < 5} onClick={() => run(() => rejectCertificate(row.enrollmentId, reason))}>
              Reject
            </Button>
          </div>
        </>
      ) : (
        <>
          <label className="wf-label">Name to print on the certificate</label>
          <input className="wf-form-input" value={studentName} maxLength={80} onChange={(e) => setStudentName(e.target.value)} />
          <div style={actions}>
            <Button variant="outline" onClick={() => setRejecting(true)}>Reject</Button>
            <Button variant="primary" loading={busy} disabled={studentName.trim().length < 2} onClick={() => run(() => approveCertificate(row.enrollmentId, studentName))}>
              Approve &amp; Issue
            </Button>
          </div>
        </>
      )}
    </Modal>
  )
}

export function RevokeCertificateModal({ certificate, onClose, onDone }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await revokeCertificate(certificate.id, reason)
      await onDone()
      onClose()
    } catch (err) {
      setError(err.message || 'Could not revoke the certificate.')
      setBusy(false)
    }
  }

  return (
    <Modal title="Revoke certificate" description={`${certificate.studentName} · ${certificate.certificateId}`} onClose={onClose}>
      <ErrorLine text={error} />
      <p style={{ fontSize: 13, marginTop: 0 }}>The public verification page will show REVOKED immediately. This cannot be undone.</p>
      <label className="wf-label">Reason *</label>
      <textarea className="wf-form-textarea" rows={3} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
      <div style={actions}>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button variant="danger" loading={busy} disabled={reason.trim().length < 5} onClick={submit}>Revoke</Button>
      </div>
    </Modal>
  )
}

export function CertificateDetailModal({ certificate, onClose }) {
  const [detail, setDetail] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetchCertificate(certificate.id)
      .then((res) => { if (active) setDetail(res) })
      .catch((err) => { if (active) setError(err.message || 'Could not load the certificate.') })
    return () => { active = false }
  }, [certificate.id])

  const c = detail || certificate
  return (
    <Modal title="Certificate details" description={c.certificateId} onClose={onClose}>
      <ErrorLine text={error} />
      <Facts
        items={[
          ['Status', <Badge key="s" size="xs" variant={c.status === 'valid' ? 'success' : 'danger'}>{c.status === 'valid' ? 'Valid' : 'Revoked'}</Badge>],
          ['Student', c.studentName],
          ['Course', c.courseName],
          ['Completed on', formatDate(c.completionDate)],
          ['Issued on', formatDate(c.issueDate)],
          ['Signatory', `${c.signatoryName}, ${c.signatoryDesignation}`],
          ['Verify link', <a key="v" href={c.verificationUrl} target="_blank" rel="noreferrer">{c.verificationUrl}</a>],
          ...(c.revocationReason ? [['Revoked because', c.revocationReason]] : []),
        ]}
      />
      <strong style={{ fontSize: 13 }}>Issuance history</strong>
      <ul style={{ fontSize: 12.5, paddingLeft: 18, margin: '6px 0 0' }}>
        {(detail?.history || []).map((h) => (
          <li key={`${h.action}-${h.at}`}>
            {h.action === 'issued' ? 'Issued' : 'Revoked'} by {h.by} on {formatDate(h.at)}
            {h.note ? ` · ${h.note}` : ''}
          </li>
        ))}
      </ul>
    </Modal>
  )
}
