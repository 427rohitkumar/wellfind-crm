import { useState } from 'react'
import { Copy, KeyRound, MessageCircle } from 'lucide-react'
import { Badge, Button } from '@/components/ui'
import { createOnlineTestLink } from '@/services/adminApi'
import { fmtWhen } from './testShared'

const SUBMISSION = {
  not_started: ['Waiting for student', 'warning'],
  in_progress: ['Opened by student', 'info'],
  submitted: ['Submitted', 'success'],
}

/** Staff view of an online test: its time window, the link and PIN to send, and what the student did. */
export default function OnlineTestPanel({ test, canWrite, onChanged }) {
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState(false)
  const [link, setLink] = useState('')
  const ot = test.onlineTest || {}
  const booked = ['scheduled', 'conducted'].includes(test.status)
  const [label, variant] = SUBMISSION[ot.submissionStatus] || SUBMISSION.not_started

  const share = async (how) => {
    setBusy(how)
    setErr('')
    try {
      const res = await createOnlineTestLink(test.id)
      setLink(res.testUrl)
      if (how === 'whatsapp') window.open(res.whatsappUrl, '_blank', 'noopener,noreferrer')
      else {
        await navigator.clipboard.writeText(res.whatsappMessage)
        setCopied(true)
      }
      await onChanged()
    } catch (e) {
      setErr(e.message || 'Could not create the test link.')
    } finally {
      setBusy('')
    }
  }

  if (!booked) return <p className="wf-muted" style={{ margin: 0 }}>Assign a question paper and schedule the test. The student link and PIN can be sent after that.</p>

  return (
    <>
      <p className="wf-muted" style={{ margin: 0 }}>
        {ot.window
          ? `Opens ${fmtWhen(ot.window.startsAt)} and closes ${fmtWhen(ot.window.endsAt)} (${ot.window.durationMinutes} minutes). Outside this time the student cannot take it.`
          : 'Assign a question paper and a test time to create the student link.'}
      </p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <Badge size="sm" variant={variant}>{label}</Badge>
        {ot.submissionStatus !== 'submitted' && ot.window?.state === 'expired' && <Badge size="sm" variant="danger">Time over: set a new time to reopen</Badge>}
        {ot.accessPin && <span style={{ fontSize: 13 }}><KeyRound size={14} style={{ display: 'inline', marginRight: 4 }} />PIN <b>{ot.accessPin}</b></span>}
        {ot.submissionStatus === 'submitted' && (
          <span style={{ fontSize: 13 }}>Objective score <b>{ot.objectiveScore ?? 0}</b> of {ot.maxScore ?? '—'}{ot.totalScore == null ? ' · written answers wait for the teacher' : ''}</span>
        )}
      </div>
      {err && <div style={{ color: '#dc2626', fontSize: 12 }}>{err}</div>}
      {link && <div style={{ fontSize: 12, wordBreak: 'break-all' }}>Student link: <a href={link} target="_blank" rel="noreferrer">{link}</a></div>}
      {canWrite && ot.window && ot.submissionStatus !== 'submitted' && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button size="sm" loading={busy === 'whatsapp'} onClick={() => share('whatsapp')}><MessageCircle size={14} style={{ marginRight: 6 }} />Send link &amp; PIN on WhatsApp</Button>
          <Button size="sm" variant="outline" loading={busy === 'copy'} onClick={() => share('copy')}><Copy size={14} style={{ marginRight: 6 }} />{copied ? 'Copied!' : 'Copy message'}</Button>
        </div>
      )}
    </>
  )
}
