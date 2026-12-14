import { useCallback, useEffect, useState } from 'react'
import { Award, Download, RefreshCw } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { usePermissions } from '@/hooks/usePermissions'
import {
  downloadCertificate,
  fetchCertificateReview,
  fetchCertificateSettings,
  fetchCertificates,
  saveCertificateSettings,
} from '@/services/certificateService'
import { CertificateDetailModal, ReviewCertificateModal, RevokeCertificateModal } from './certificateModals'
import { CERTIFICATE_STATES, formatDate } from './certificateUi'

const TABS = [
  ['approvals', 'Approvals'],
  ['issued', 'Issued Certificates'],
  ['settings', 'Signatory Settings'],
]

const muted = { fontSize: 12, color: 'var(--color-muted-foreground)' }
const toolbar = { display: 'flex', gap: 10, padding: 16, flexWrap: 'wrap', alignItems: 'center' }

function EmptyRow({ span, text }) {
  return (
    <tr>
      <td colSpan={span} style={{ textAlign: 'center', padding: 32, color: 'var(--color-muted-foreground)' }}>{text}</td>
    </tr>
  )
}

function Approvals({ canEdit }) {
  const [rows, setRows] = useState(null)
  const [filter, setFilter] = useState('pending_approval')
  const [reviewing, setReviewing] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(
    () =>
      fetchCertificateReview()
        .then((docs) => { setRows(docs); setError('') })
        .catch((err) => { setRows([]); setError(err.message || 'Could not load the approval list.') }),
    [],
  )
  useEffect(() => { load() }, [load])

  if (!rows) return <PageLoader label="Loading approvals…" />
  const shown = rows.filter((r) => filter === 'all' || r.state === filter)

  return (
    <Card>
      <div style={toolbar}>
        <select className="wf-form-select" style={{ width: 250 }} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All students ({rows.length})</option>
          {Object.entries(CERTIFICATE_STATES).map(([key, [label]]) => (
            <option key={key} value={key}>{label} ({rows.filter((r) => r.state === key).length})</option>
          ))}
        </select>
        <Button variant="outline" onClick={load}><RefreshCw size={15} style={{ marginRight: 6 }} /> Refresh</Button>
        {error && <span style={{ color: '#dc2626', fontSize: 12.5 }}>{error}</span>}
      </div>
      <div className="wf-table-wrap" style={{ overflowX: 'auto' }}>
        <table className="wf-custom-table">
          <thead>
            <tr>
              <th style={{ textAlign: 'left' }}>Student</th>
              <th style={{ textAlign: 'left' }}>Course</th>
              <th style={{ textAlign: 'left' }}>Progress</th>
              <th style={{ textAlign: 'left' }}>Certificate</th>
              <th style={{ textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && <EmptyRow span={5} text="No students here." />}
            {shown.map((r) => {
              const [label, variant] = CERTIFICATE_STATES[r.state]
              const reviewable = canEdit && ['pending_approval', 'not_eligible', 'rejected', 'revoked'].includes(r.state)
              return (
                <tr key={r.enrollmentId}>
                  <td>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>{r.studentName}</div>
                    <div style={muted}>{r.studentEmail}</div>
                  </td>
                  <td style={{ fontSize: 13, fontWeight: 600 }}>{r.courseName}</td>
                  <td style={{ fontSize: 12.5 }}>
                    {r.completionPercent}% · quiz {r.quizScore === null ? '—' : `${r.quizScore}%`}
                    <div style={muted}>{r.completedAt ? `Completed ${formatDate(r.completedAt)}` : 'Not completed'}</div>
                  </td>
                  <td><Badge size="xs" variant={variant}>{label}</Badge></td>
                  <td style={{ textAlign: 'right' }}>
                    {reviewable && <Button size="xs" variant="primary" onClick={() => setReviewing(r)}>Review</Button>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {reviewing && <ReviewCertificateModal row={reviewing} onClose={() => setReviewing(null)} onDone={load} />}
    </Card>
  )
}

function Issued({ canEdit }) {
  const [query, setQuery] = useState({ q: '', status: '', page: 1 })
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [viewing, setViewing] = useState(null)
  const [revoking, setRevoking] = useState(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      fetchCertificates(query)
        .then((res) => { if (active) { setData(res); setError('') } })
        .catch((err) => { if (active) setError(err.message || 'Could not load certificates.') })
    }, 250)
    return () => { active = false; clearTimeout(timer) }
  }, [query, version])

  const download = async (c) => {
    try {
      await downloadCertificate(c)
    } catch (err) {
      setError(err.message || 'Could not download the certificate.')
    }
  }

  const docs = data?.docs || []
  return (
    <Card>
      <div style={toolbar}>
        <input
          className="wf-form-input"
          style={{ flex: 1, minWidth: 240 }}
          placeholder="Search student name, course or certificate ID"
          value={query.q}
          onChange={(e) => setQuery({ ...query, q: e.target.value, page: 1 })}
        />
        <select className="wf-form-select" style={{ width: 160 }} value={query.status} onChange={(e) => setQuery({ ...query, status: e.target.value, page: 1 })}>
          <option value="">All statuses</option>
          <option value="valid">Valid</option>
          <option value="revoked">Revoked</option>
        </select>
        {error && <span style={{ color: '#dc2626', fontSize: 12.5 }}>{error}</span>}
      </div>
      <div className="wf-table-wrap" style={{ overflowX: 'auto' }}>
        <table className="wf-custom-table">
          <thead>
            <tr>
              <th style={{ textAlign: 'left' }}>Certificate ID</th>
              <th style={{ textAlign: 'left' }}>Student</th>
              <th style={{ textAlign: 'left' }}>Course</th>
              <th style={{ textAlign: 'left' }}>Issued</th>
              <th style={{ textAlign: 'left' }}>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {docs.length === 0 && <EmptyRow span={6} text={data ? 'No certificates found.' : 'Loading…'} />}
            {docs.map((c) => (
              <tr key={c.id}>
                <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{c.certificateId}</td>
                <td style={{ fontWeight: 600, fontSize: 13 }}>{c.studentName}</td>
                <td style={{ fontSize: 13 }}>{c.courseName}</td>
                <td style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>{formatDate(c.issueDate)}</td>
                <td><Badge size="xs" variant={c.status === 'valid' ? 'success' : 'danger'}>{c.status === 'valid' ? 'Valid' : 'Revoked'}</Badge></td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <Button size="xs" variant="ghost" onClick={() => setViewing(c)}>View</Button>
                  <Button size="xs" variant="ghost" onClick={() => download(c)} title="Download PDF" aria-label="Download PDF"><Download size={13} /></Button>
                  {canEdit && c.status === 'valid' && <Button size="xs" variant="outline" onClick={() => setRevoking(c)}>Revoke</Button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data?.totalPages > 1 && (
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', alignItems: 'center', padding: 14 }}>
          <Button size="xs" variant="outline" disabled={data.page <= 1} onClick={() => setQuery({ ...query, page: data.page - 1 })}>Previous</Button>
          <span style={muted}>Page {data.page} of {data.totalPages}</span>
          <Button size="xs" variant="outline" disabled={data.page >= data.totalPages} onClick={() => setQuery({ ...query, page: data.page + 1 })}>Next</Button>
        </div>
      )}
      {viewing && <CertificateDetailModal certificate={viewing} onClose={() => setViewing(null)} />}
      {revoking && <RevokeCertificateModal certificate={revoking} onClose={() => setRevoking(null)} onDone={() => setVersion((v) => v + 1)} />}
    </Card>
  )
}

function Settings({ canEdit }) {
  const [form, setForm] = useState({ signatoryName: '', signatoryDesignation: '' })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    fetchCertificateSettings()
      .then((res) => { if (res) setForm(res) })
      .catch((err) => setMessage(err.message || 'Could not load the settings.'))
  }, [])

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await saveCertificateSettings(form)
      setMessage('Saved. New certificates will carry these details.')
    } catch (err) {
      setMessage(err.message || 'Could not save.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card style={{ padding: 20, maxWidth: 520 }}>
      <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <label className="wf-label">Authorised signatory name *</label>
          <input className="wf-form-input" value={form.signatoryName} maxLength={80} required disabled={!canEdit} onChange={(e) => setForm({ ...form, signatoryName: e.target.value })} />
        </div>
        <div>
          <label className="wf-label">Designation *</label>
          <input className="wf-form-input" value={form.signatoryDesignation} maxLength={80} required disabled={!canEdit} onChange={(e) => setForm({ ...form, signatoryDesignation: e.target.value })} />
        </div>
        <p style={{ ...muted, margin: 0 }}>Issued by Wellfind Academic. Already issued certificates do not change.</p>
        {message && <div style={{ fontSize: 12.5 }}>{message}</div>}
        {canEdit && <div><Button type="submit" variant="primary" loading={busy}>Save</Button></div>}
      </form>
    </Card>
  )
}

export default function AdminCertificates() {
  const [tab, setTab] = useState('approvals')
  const { can } = usePermissions()
  const canEdit = can('courses', 'write')

  return (
    <div className="page__section">
      <header className="page__header" style={{ marginBottom: 16 }}>
        <div className="page__headline">
          <h1 className="page__title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Award size={22} /> Certificates
          </h1>
          <p className="page__description">Check students who finished a course, issue their certificate, or revoke one.</p>
        </div>
      </header>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {TABS.map(([key, label]) => (
          <Button key={key} variant={tab === key ? 'primary' : 'outline'} onClick={() => setTab(key)}>{label}</Button>
        ))}
      </div>
      {tab === 'approvals' && <Approvals canEdit={canEdit} />}
      {tab === 'issued' && <Issued canEdit={canEdit} />}
      {tab === 'settings' && <Settings canEdit={canEdit} />}
    </div>
  )
}
