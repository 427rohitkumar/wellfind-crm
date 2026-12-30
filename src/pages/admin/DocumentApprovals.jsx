import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  ExternalLink,
  FileX2,
  MessageCircle,
  Phone,
  RefreshCw,
  RotateCw,
  Search,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { Button } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import { getModel2Teachers, verifyTeacherKyc } from '@/services/adminApi'
import { Notice } from './adminUi'
import { inputCls, useLoad } from './useLoad'

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'missing', label: 'Missing' },
  { key: 'verified', label: 'Verified' },
  { key: 'rejected', label: 'Rejected' },
]

const QUICK_REASONS = [
  'Blurry or unclear image',
  'Name does not match profile',
  'Back side of Aadhaar missing',
  'Wrong document uploaded',
]

function SoftChip({ label, tone = 'slate' }) {
  const map = {
    slate: { bg: '#f1f5f9', border: '#e2e8f0', color: '#475569' },
    green: { bg: '#f0fdf4', border: '#bbf7d0', color: '#15803d' },
    amber: { bg: '#fffbeb', border: '#fde68a', color: '#b45309' },
    red: { bg: '#fef2f2', border: '#fecaca', color: '#b91c1c' },
    teal: { bg: '#f0fdfa', border: '#99f6e4', color: 'var(--color-primary, #338a84)' },
  }
  const c = map[tone] || map.slate
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 7px',
        borderRadius: 6,
        fontSize: 11,
        fontWeight: 600,
        background: c.bg,
        border: `1px solid ${c.border}`,
        color: c.color,
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </span>
  )
}

function StatTile({ label, value, sub, dot = '#64748b' }) {
  return (
    <div
      style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: 12,
        padding: '13px 15px',
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ width: 6.5, height: 6.5, borderRadius: 99, background: dot }} />
        <span style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b' }}>{label}</span>
      </div>
      <span style={{ fontSize: 21, fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>{value}</span>
      {sub ? <span style={{ fontSize: 11, color: '#64748b' }}>{sub}</span> : null}
    </div>
  )
}

function initials(name) {
  return String(name || 'T')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')
}

function kycTone(status) {
  if (status === 'verified') return 'green'
  if (status === 'rejected') return 'red'
  if (status === 'unverified') return 'amber'
  return 'slate'
}

export default function DocumentApprovals() {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [activeDoc, setActiveDoc] = useState('aadhaar') // 'aadhaar' | 'qualification'
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ error: '', success: '' })

  const { data, loading, error, reload } = useLoad(() => getModel2Teachers(), [])
  const teachers = useMemo(() => (Array.isArray(data?.teachers) ? data.teachers : []), [data])
  const total = teachers.length
  const verifiedCount = teachers.filter((t) => t.kyc?.status === 'verified').length
  const pendingCount = teachers.filter((t) => t.kyc?.status === 'pending' && (t.kyc?.aadhaarUploaded || t.kyc?.qualificationUploaded)).length
  const missingCount = teachers.filter((t) => !t.kyc?.aadhaarUploaded || !t.kyc?.qualificationUploaded).length
  const rejectedCount = teachers.filter((t) => t.kyc?.status === 'rejected').length

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return teachers.filter((t) => {
      const hasAnyDoc = Boolean(t.kyc?.aadhaarUploaded || t.kyc?.qualificationUploaded)
      const missingDocs = !t.kyc?.aadhaarUploaded || !t.kyc?.qualificationUploaded
      if (filter === 'pending' && !(t.kyc?.status === 'pending' && hasAnyDoc)) return false
      if (filter === 'missing' && !missingDocs) return false
      if (filter === 'verified' && t.kyc?.status !== 'verified') return false
      if (filter === 'rejected' && t.kyc?.status !== 'rejected') return false
      if (!q) return true
      return (
        t.name.toLowerCase().includes(q)
        || t.mobile.toLowerCase().includes(q)
        || t.locality.toLowerCase().includes(q)
      )
    })
  }, [teachers, filter, search])

  const selected = filtered.find((t) => t.id === selectedId) || filtered[0] || null
  const cleanPhone = selected ? String(selected.mobile || '').replace(/\D/g, '').slice(-10) : ''
  const bothUploaded = Boolean(selected?.kyc?.aadhaarUploaded && selected?.kyc?.qualificationUploaded)

  const docUrl = activeDoc === 'aadhaar' ? selected?.kyc?.aadhaarUrl : selected?.kyc?.qualificationUrl
  const docUploaded = activeDoc === 'aadhaar' ? selected?.kyc?.aadhaarUploaded : selected?.kyc?.qualificationUploaded
  const docLabel = activeDoc === 'aadhaar' ? 'Aadhaar Card' : 'Qualification Certificate'
  const isPdf = Boolean(docUrl && /\.pdf(\?|$)/i.test(docUrl))

  const handleSelectTeacher = (teacher) => {
    setSelectedId(teacher.id)
    setZoom(1)
    setRotation(0)
    setNote(teacher.kyc?.reviewNotes || '')
    setMsg({ error: '', success: '' })
  }

  const handleSwitchDoc = (kind) => {
    setActiveDoc(kind)
    setZoom(1)
    setRotation(0)
  }

  const handleDecision = async (action) => {
    if (!selected) return
    if (action === 'approve' && !bothUploaded) {
      setMsg({ error: 'Both Aadhaar & Qualification documents must be uploaded before approving.', success: '' })
      return
    }
    if (action === 'reject' && !note.trim()) {
      setMsg({ error: 'Please add or pick a rejection reason so the teacher knows what to fix.', success: '' })
      return
    }
    setBusy(true)
    setMsg({ error: '', success: '' })
    try {
      await verifyTeacherKyc(selected.id, {
        action,
        reviewNotes: note.trim() || undefined,
      })
      setMsg({
        error: '',
        success: action === 'approve'
          ? `${selected.name} verified successfully.`
          : `${selected.name} rejected with reason sent.`,
      })
      await reload()
    } catch (e) {
      setMsg({ error: e?.message || 'Failed to update KYC decision.', success: '' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: '#0f172a', margin: 0 }}>Document Approvals</h1>
        <p style={{ fontSize: 13, color: '#64748b', marginTop: 4, marginBottom: 0 }}>
          Preview teacher Aadhaar &amp; Qualification documents (Image / PDF), verify, or reject with a reason.
        </p>
      </div>

      <div className="wf-resp-kpis">
        <StatTile label="Verified Teachers" value={`${verifiedCount} / ${total}`} sub="Out of all enrolled teachers" dot="#16a34a" />
        <StatTile label="Pending Review" value={pendingCount} sub="Uploaded, awaiting review" dot="#0d9488" />
        <StatTile label="Docs Missing" value={missingCount} sub="Not uploaded yet" dot="#d97706" />
        <StatTile label="Rejected" value={rejectedCount} sub="Needs re-upload" dot="#dc2626" />
      </div>

      <Notice error={msg.error || error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />

      {/* Master-Detail Document Review Studio */}
      <div className="wf-split-pane">
        {/* LEFT PANE: Teacher Verification Queue */}
        <div className="wf-split-pane__left">
          <div style={{ padding: 12, background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <div className="wf-searchbox" style={{ flex: 1 }}>
                <Search size={14} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search teacher, phone…"
                  className={inputCls}
                />
              </div>
              <Button variant="outline" size="sm" onClick={reload} disabled={loading} title="Refresh">
                <RefreshCw size={14} />
              </Button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {FILTERS.map((f) => {
                const active = filter === f.key
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFilter(f.key)}
                    style={{
                      padding: '4px 9px',
                      borderRadius: 7,
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: active ? '1px solid var(--color-primary, #338a84)' : '1px solid #e2e8f0',
                      background: active ? 'var(--color-primary, #338a84)' : '#ffffff',
                      color: active ? '#ffffff' : '#475569',
                    }}
                  >
                    {f.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="wf-split-pane__list">
            {loading ? (
              <div style={{ padding: 14 }}><TableLoader rows={5} cols={1} /></div>
            ) : filtered.length === 0 ? (
              <div style={{ padding: '40px 16px', textAlign: 'center', fontSize: 13, color: '#64748b' }}>
                No teachers match this filter.
              </div>
            ) : (
              filtered.map((t) => {
                const isSelected = selected?.id === t.id
                const uploadedCount = (t.kyc?.aadhaarUploaded ? 1 : 0) + (t.kyc?.qualificationUploaded ? 1 : 0)
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTeacher(t)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '12px 13px',
                      cursor: 'pointer',
                      border: 'none',
                      borderBottom: '1px solid #f1f5f9',
                      borderLeft: isSelected ? '3px solid var(--color-primary, #338a84)' : '3px solid transparent',
                      background: isSelected ? '#f0fdfa' : '#ffffff',
                    }}
                  >
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 99,
                        background: '#f1f5f9',
                        color: '#334155',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 12.5,
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                    >
                      {initials(t.name)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <span style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {t.name}
                        </span>
                        <SoftChip label={t.kyc?.status || 'pending'} tone={kycTone(t.kyc?.status)} />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <span style={{ fontSize: 11.5, color: '#64748b' }}>{t.mobile || '—'}</span>
                        <span style={{ fontSize: 11, fontWeight: 600, color: uploadedCount === 2 ? '#15803d' : '#b45309' }}>
                          {`${uploadedCount}/2 docs`}
                        </span>
                      </div>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* RIGHT PANE: Document Viewer + Review Decision */}
        <div className="wf-split-pane__right">
          {!selected ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 32, color: '#64748b', fontSize: 13.5 }}>
              Select a teacher from the left queue to inspect documents.
            </div>
          ) : (
            <>
              {/* Header */}
              <div style={{ padding: '14px 18px', background: '#ffffff', borderBottom: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>{selected.name}</span>
                    <SoftChip label={selected.kyc?.status || 'pending'} tone={kycTone(selected.kyc?.status)} />
                  </div>
                  <span style={{ fontSize: 12, color: '#64748b' }}>
                    {[selected.mobile || '—', selected.locality || 'No locality', selected.qualification || ''].filter(Boolean).join(' · ')}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {cleanPhone ? (
                    <>
                      <a href={`tel:+91${cleanPhone}`} style={{ textDecoration: 'none' }}>
                        <Button size="sm" variant="outline"><Phone size={13} color="var(--color-primary, #338a84)" /></Button>
                      </a>
                      <a href={`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Hi ${selected.name}, please upload your pending KYC documents (Aadhaar & Qualification) on the Wellfind Academic app to get your Verified badge.`)}`} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
                        <Button size="sm" variant="outline"><MessageCircle size={13} color="#16a34a" /></Button>
                      </a>
                    </>
                  ) : null}
                  <Link to={`/admin/teachers/${selected.id}`} style={{ textDecoration: 'none' }} title="Open teacher profile">
                    <Button size="sm" variant="outline"><ExternalLink size={13} /></Button>
                  </Link>
                </div>
              </div>

              {/* Document Switcher & Viewer Controls */}
              <div style={{ padding: '10px 18px', background: '#ffffff', borderBottom: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  {[
                    { key: 'aadhaar', label: 'Aadhaar Card', uploaded: Boolean(selected.kyc?.aadhaarUploaded) },
                    { key: 'qualification', label: 'Qualification', uploaded: Boolean(selected.kyc?.qualificationUploaded) },
                  ].map((d) => {
                    const active = activeDoc === d.key
                    return (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => handleSwitchDoc(d.key)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '6px 12px',
                          borderRadius: 8,
                          fontSize: 12.5,
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: active ? '1px solid var(--color-primary, #338a84)' : '1px solid #e2e8f0',
                          background: active ? '#f0fdfa' : '#ffffff',
                          color: active ? 'var(--color-primary, #338a84)' : '#475569',
                        }}
                      >
                        <span style={{ width: 6.5, height: 6.5, borderRadius: 99, background: d.uploaded ? '#16a34a' : '#d97706' }} />
                        <span>{d.label}</span>
                      </button>
                    )
                  })}
                </div>

                {docUrl ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    {!isPdf ? (
                      <>
                        <Button size="sm" variant="outline" onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))} title="Zoom out">
                          <ZoomOut size={13} />
                        </Button>
                        <span style={{ fontSize: 11.5, fontWeight: 600, color: '#475569', minWidth: 38, textAlign: 'center' }}>
                          {`${Math.round(zoom * 100)}%`}
                        </span>
                        <Button size="sm" variant="outline" onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))} title="Zoom in">
                          <ZoomIn size={13} />
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setRotation((r) => (r + 90) % 360)} title="Rotate 90°">
                          <RotateCw size={13} />
                        </Button>
                      </>
                    ) : null}
                    <a href={docUrl} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
                      <Button size="sm" variant="outline">
                        <ExternalLink size={13} />
                        <span style={{ marginLeft: 4 }}>Open</span>
                      </Button>
                    </a>
                  </div>
                ) : null}
              </div>

              {/* Document Canvas (Image / PDF / Missing State) */}
              <div style={{ flex: 1, minHeight: 280, padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'auto' }}>
                {!docUploaded || !docUrl ? (
                  <div
                    style={{
                      width: '100%',
                      maxWidth: 460,
                      padding: '36px 24px',
                      borderRadius: 12,
                      background: '#ffffff',
                      border: '1px dashed #cbd5e1',
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <div style={{ width: 44, height: 44, borderRadius: 12, background: '#fffbeb', color: '#b45309', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <FileX2 size={22} />
                    </div>
                    <div style={{ fontSize: 14.5, fontWeight: 700, color: '#0f172a' }}>
                      {`${docLabel} not uploaded yet`}
                    </div>
                    <div style={{ fontSize: 12.5, color: '#64748b' }}>
                      {`Ask ${selected.name} to upload a clear photo or PDF of their ${docLabel.toLowerCase()} from the Wellfind app.`}
                    </div>
                    {cleanPhone ? (
                      <a
                        href={`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Hi ${selected.name}, please upload your ${docLabel} on the Wellfind Academic app for KYC verification.`)}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ textDecoration: 'none', marginTop: 4 }}
                      >
                        <Button size="sm" variant="outline">
                          <MessageCircle size={14} color="#16a34a" />
                          <span style={{ marginLeft: 5 }}>Remind on WhatsApp</span>
                        </Button>
                      </a>
                    ) : null}
                  </div>
                ) : isPdf ? (
                  <iframe
                    title={`${selected.name} — ${docLabel}`}
                    src={docUrl}
                    style={{ width: '100%', height: 360, border: '1px solid #cbd5e1', borderRadius: 10, background: '#ffffff' }}
                  />
                ) : (
                  <img
                    src={docUrl}
                    alt={`${selected.name} — ${docLabel}`}
                    style={{
                      maxHeight: 360,
                      maxWidth: '100%',
                      objectFit: 'contain',
                      borderRadius: 10,
                      border: '1px solid #e2e8f0',
                      background: '#ffffff',
                      transform: `scale(${zoom}) rotate(${rotation}deg)`,
                      transition: 'transform 0.15s ease',
                    }}
                  />
                )}
              </div>

              {/* Bottom Decision & Rejection Reason Bar */}
              <div style={{ padding: '14px 18px', background: '#ffffff', borderTop: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {QUICK_REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setNote(r)}
                      style={{
                        padding: '3px 9px',
                        borderRadius: 99,
                        fontSize: 11,
                        fontWeight: 500,
                        cursor: 'pointer',
                        border: note === r ? '1px solid #dc2626' : '1px solid #e2e8f0',
                        background: note === r ? '#fef2f2' : '#f8fafc',
                        color: note === r ? '#b91c1c' : '#475569',
                      }}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Add review note or rejection reason (required when rejecting)…"
                    className={inputCls}
                    style={{ flex: '1 1 240px' }}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || selected.kyc?.status === 'rejected'}
                    onClick={() => handleDecision('reject')}
                  >
                    <XCircle size={14} color="#dc2626" />
                    <span style={{ marginLeft: 5, color: '#b91c1c' }}>Reject</span>
                  </Button>
                  <Button
                    size="sm"
                    disabled={busy || !bothUploaded || selected.kyc?.status === 'verified'}
                    onClick={() => handleDecision('approve')}
                    title={!bothUploaded ? 'Both Aadhaar & Qualification documents must be uploaded first' : 'Approve & Verify'}
                  >
                    <CheckCircle2 size={14} />
                    <span style={{ marginLeft: 5 }}>{busy ? 'Saving…' : 'Approve & Verify'}</span>
                  </Button>
                </div>

                {!bothUploaded ? (
                  <span style={{ fontSize: 11, color: '#b45309' }}>
                    Both Aadhaar &amp; Qualification documents must be uploaded before approving this teacher.
                  </span>
                ) : null}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
