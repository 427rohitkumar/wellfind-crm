import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Ban, CheckCircle2, Eye, ShieldAlert, Star, X } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { getModel2TeacherDetail, updateModel2TeacherAccount } from '@/services/adminApi'
import { Notice } from './adminUi'
import { tdStyle, thStyle } from './model2Styles'
import { useLoad } from './useLoad'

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
        padding: '2px 8px',
        borderRadius: 6,
        fontSize: 11.5,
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

function InfoField({ label, value }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span style={{ fontSize: 11.5, fontWeight: 500, color: '#64748b' }}>{label}</span>
      <span style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a' }}>{value || '—'}</span>
    </div>
  )
}

function KpiCard({ label, value, sub, dot = '#64748b' }) {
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

export default function Model2TeacherDetail() {
  const { id } = useParams()
  const { data, loading, error, reload } = useLoad(() => getModel2TeacherDetail(id), [id])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ error: '', success: '' })
  const [confirmAction, setConfirmAction] = useState(null) // 'activate' | 'suspend' | 'block'
  const [preview, setPreview] = useState(null) // { title, url }

  const handleAccountAction = async () => {
    if (!confirmAction) return
    setBusy(true)
    setMsg({ error: '', success: '' })
    try {
      const res = await updateModel2TeacherAccount(id, { action: confirmAction })
      setMsg({ error: '', success: res?.message || 'Account updated.' })
      setConfirmAction(null)
      await reload()
    } catch (e) {
      setMsg({ error: e?.message || 'Failed to update teacher account.', success: '' })
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <PageLoader label="Loading teacher profile…" />
  if (error || !data?.teacher) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Link to="/admin/teachers" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--color-primary, #338a84)', fontWeight: 600, textDecoration: 'none', fontSize: 13 }}>
          <ArrowLeft size={15} /> Back to Teachers
        </Link>
        <Notice error={error || 'Teacher not found.'} />
      </div>
    )
  }

  const { teacher: t, payoutSettings: ps, earnings, registrationHistory, teachingHistory, feedback } = data
  const accTone = t.accountStatus === 'active' ? 'green' : t.accountStatus === 'suspended' ? 'amber' : 'red'
  const accLabel = t.accountStatus === 'active' ? 'Active' : t.accountStatus === 'suspended' ? 'Suspended' : 'Blocked'
  const kycTone = t.kyc.status === 'verified' ? 'green' : t.kyc.status === 'rejected' ? 'red' : 'amber'
  const hasBank = Boolean(ps.bankName || ps.accountNumber || ps.upiId)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Link to="/admin/teachers" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#64748b', fontSize: 12.5, fontWeight: 600, textDecoration: 'none' }}>
            <ArrowLeft size={14} /> Teachers / #{t.id}
          </Link>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', margin: 0 }}>{t.name}</h1>
            <SoftChip label={accLabel} tone={accTone} />
            <SoftChip label={t.kyc.status === 'verified' ? 'KYC Verified' : 'Unverified'} tone={kycTone} />
            {t.saasOptIn ? <SoftChip label={`SaaS (+₹${t.saasAddonFee})`} tone="teal" /> : <SoftChip label="Lead-Only" tone="slate" />}
          </div>
          <span style={{ fontSize: 12.5, color: '#64748b' }}>
            {`Joined ${t.joinedAt || '—'} · ${t.locality || 'No locality'} · ${t.mobile || '—'}`}
          </span>
        </div>

        {/* Account Restriction Controls */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          {t.accountStatus !== 'active' ? (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setConfirmAction('activate')}>
              <CheckCircle2 size={14} color="#16a34a" />
              <span style={{ marginLeft: 5 }}>Restore Account</span>
            </Button>
          ) : null}
          {t.accountStatus !== 'suspended' ? (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setConfirmAction('suspend')}>
              <ShieldAlert size={14} color="#d97706" />
              <span style={{ marginLeft: 5 }}>Suspend</span>
            </Button>
          ) : null}
          {t.accountStatus !== 'inactive' ? (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setConfirmAction('block')}>
              <Ban size={14} color="#dc2626" />
              <span style={{ marginLeft: 5 }}>Block</span>
            </Button>
          ) : null}
        </div>
      </div>

      <Notice error={msg.error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />

      {/* Top Earnings & Operations KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
        <KpiCard
          label="Total Earnings Released"
          value={`₹${earnings.totalEarnings.toLocaleString('en-IN')}`}
          sub={`₹${earnings.monthlyExpected.toLocaleString('en-IN')}/mo expected from active pairs`}
          dot="#16a34a"
        />
        <KpiCard
          label="Active Student Pairs"
          value={`${earnings.activePairsCount}`}
          sub={`${earnings.smartPairsCount} Smart Plan · ${Math.max(0, earnings.activePairsCount - earnings.smartPairsCount)} Normal`}
          dot="var(--color-primary, #338a84)"
        />
        <KpiCard
          label="KYC & Documents"
          value={t.kyc.status === 'verified' ? 'Verified' : 'Unverified'}
          sub={`Aadhaar ${t.kyc.aadhaarUploaded ? '✓' : '✗'} · Qual ${t.kyc.qualificationUploaded ? '✓' : '✗'}`}
          dot={t.kyc.status === 'verified' ? '#16a34a' : '#d97706'}
        />
        <KpiCard
          label="Rating & Feedback"
          value={feedback.ratingAvg > 0 ? `${feedback.ratingAvg.toFixed(1)} ★` : '—'}
          sub={`${feedback.reviewCount} review${feedback.reviewCount === 1 ? '' : 's'}`}
          dot="#0284c7"
        />
      </div>

      {/* Personal & Professional + Payout & Bank Details */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
        <Card style={{ padding: 16 }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: '0 0 14px' }}>Profile &amp; Teaching Details</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
            <InfoField label="Full Name" value={t.name} />
            <InfoField label="Mobile" value={t.mobile} />
            <InfoField label="Email" value={t.email} />
            <InfoField label="Gender" value={t.gender ? t.gender[0].toUpperCase() + t.gender.slice(1) : '—'} />
            <InfoField label="Qualification" value={t.qualification} />
            <InfoField label="Experience" value={t.experienceYears ? `${t.experienceYears} years` : '—'} />
            <InfoField label="Subjects" value={t.primarySubject} />
            <InfoField label="Classes" value={t.classLevels} />
            <InfoField label="Boards" value={t.boards} />
            <InfoField label="Availability" value={t.teachingSchedule} />
            <InfoField label="Locality" value={t.locality} />
            <InfoField label="Map GPS" value={t.hasGps ? 'Pinned on Map ✓' : 'Not set'} />
          </div>
        </Card>

        <Card style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: 0 }}>Payout &amp; Bank Details</h2>
            {ps.preferredMethod ? <SoftChip label={ps.preferredMethod.toUpperCase()} tone="slate" /> : null}
          </div>
          {!hasBank ? (
            <div style={{ padding: '20px 12px', textAlign: 'center', fontSize: 13, color: '#64748b', background: '#f8fafc', borderRadius: 10, border: '1px dashed #cbd5e1' }}>
              Teacher has not added bank or UPI payout details yet.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
              <InfoField label="Account Holder" value={ps.accountHolderName} />
              <InfoField label="Bank Name" value={ps.bankName} />
              <InfoField label="Account Number" value={ps.accountNumber} />
              <InfoField label="IFSC Code" value={ps.ifscCode} />
              <InfoField label="UPI ID" value={ps.upiId} />
              <InfoField label="Pending Payout" value={`₹${earnings.pendingPayout.toLocaleString('en-IN')}`} />
            </div>
          )}

          <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a' }}>KYC Documents</span>
              <Link to="/admin/document-approvals" style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-primary, #338a84)', textDecoration: 'none' }}>
                Open Doc Approvals →
              </Link>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <SoftChip label={`Aadhaar: ${t.kyc.aadhaarUploaded ? 'Uploaded' : 'Missing'}`} tone={t.kyc.aadhaarUploaded ? 'green' : 'amber'} />
              {t.kyc.aadhaarUrl ? (
                <button type="button" onClick={() => setPreview({ title: `${t.name} — Aadhaar`, url: t.kyc.aadhaarUrl })} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12, color: 'var(--color-primary, #338a84)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}>
                  <Eye size={13} /> View
                </button>
              ) : null}
              <SoftChip label={`Qualification: ${t.kyc.qualificationUploaded ? 'Uploaded' : 'Missing'}`} tone={t.kyc.qualificationUploaded ? 'green' : 'amber'} />
              {t.kyc.qualificationUrl ? (
                <button type="button" onClick={() => setPreview({ title: `${t.name} — Qualification`, url: t.kyc.qualificationUrl })} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12, color: 'var(--color-primary, #338a84)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}>
                  <Eye size={13} /> View
                </button>
              ) : null}
            </div>
          </div>
        </Card>
      </div>

      {/* Registration History */}
      <Card style={{ padding: 16 }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: '0 0 12px' }}>Registration History</h2>
        {registrationHistory.length === 0 ? (
          <div style={{ fontSize: 13, color: '#64748b' }}>No registration fee records found.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Plan</th>
                  <th style={thStyle}>Amount</th>
                  <th style={thStyle}>Status</th>
                  <th style={thStyle}>Payment Date</th>
                  <th style={thStyle}>Valid Until</th>
                  <th style={thStyle}>Reference</th>
                </tr>
              </thead>
              <tbody>
                {registrationHistory.map((r) => (
                  <tr key={r.id}>
                    <td style={tdStyle}>{r.planType}</td>
                    <td style={{ ...tdStyle, fontWeight: 700 }}>{`₹${r.amount.toLocaleString('en-IN')}`}</td>
                    <td style={tdStyle}><SoftChip label={r.status.toUpperCase()} tone={r.status === 'paid' ? 'green' : 'amber'} /></td>
                    <td style={tdStyle}>{r.paidAt || '—'}</td>
                    <td style={tdStyle}>{r.validUntil || '—'}</td>
                    <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{r.transactionRef || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Teaching History & Match Pairs */}
      <Card style={{ padding: 16 }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: '0 0 12px' }}>Teaching History &amp; Match Pairs</h2>
        {teachingHistory.length === 0 ? (
          <div style={{ fontSize: 13, color: '#64748b' }}>No teaching pairs or student requests recorded yet.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Student</th>
                  <th style={thStyle}>Request Direction</th>
                  <th style={thStyle}>Class &amp; Subject</th>
                  <th style={thStyle}>Plan Mode</th>
                  <th style={thStyle}>Monthly Fee</th>
                  <th style={thStyle}>Status</th>
                  <th style={thStyle}>Date</th>
                </tr>
              </thead>
              <tbody>
                {teachingHistory.map((row) => {
                  const fromTeacher = row.initiatedBy === 'teacher'
                  const awaitingText = row.status === 'pending'
                    ? (fromTeacher ? 'Awaiting Parent' : 'Awaiting Teacher')
                    : ''
                  return (
                    <tr key={row.id}>
                      <td style={tdStyle}>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{row.studentName}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>{row.parentPhone || row.locality || '—'}</div>
                      </td>
                      <td style={tdStyle}>
                        <SoftChip
                          label={fromTeacher ? 'Teacher → Parent' : 'Parent → Teacher'}
                          tone={fromTeacher ? 'teal' : 'slate'}
                        />
                      </td>
                      <td style={tdStyle}>
                        <div>{row.subject || '—'}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>{row.studentClass || '—'}</div>
                      </td>
                      <td style={tdStyle}>
                        <SoftChip label={row.trackingMode === 'smart' ? 'Smart Plan' : 'Normal'} tone={row.trackingMode === 'smart' ? 'teal' : 'slate'} />
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 600 }}>
                        {row.agreedMonthlyFee > 0 ? `₹${row.agreedMonthlyFee.toLocaleString('en-IN')}` : '—'}
                      </td>
                      <td style={tdStyle}>
                        <SoftChip label={row.status.replace('_', ' ')} tone={row.isActivePair ? 'green' : 'slate'} />
                        {awaitingText ? (
                          <div style={{ fontSize: 11, color: '#b45309', marginTop: 3, fontWeight: 500 }}>{awaitingText}</div>
                        ) : null}
                      </td>
                      <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{row.startedAt || row.createdAt || '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Parent & Student Feedback & Rating */}
      <Card style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: 0 }}>Parent &amp; Student Feedback</h2>
          {feedback.ratingAvg > 0 ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13.5, fontWeight: 700, color: '#0f172a' }}>
              <Star size={14} fill="#f59e0b" color="#f59e0b" />
              {`${feedback.ratingAvg.toFixed(1)} (${feedback.reviewCount})`}
            </span>
          ) : null}
        </div>
        {feedback.reviews.length === 0 ? (
          <div style={{ fontSize: 13, color: '#64748b' }}>No parent or student feedback submitted yet.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {feedback.reviews.map((rev) => (
              <div key={rev.id} style={{ padding: 12, borderRadius: 10, border: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>{rev.author}</span>
                  <span style={{ fontSize: 12, color: '#64748b' }}>{`${rev.rating}/5 ★ · ${rev.createdAt || ''}`}</span>
                </div>
                {rev.comment ? <p style={{ margin: 0, fontSize: 13, color: '#334155' }}>{rev.comment}</p> : null}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Confirm Account Action Modal */}
      {confirmAction ? (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
          onClick={() => setConfirmAction(null)}
        >
          <div style={{ background: '#ffffff', borderRadius: 14, maxWidth: 420, width: '100%', padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ fontWeight: 700, fontSize: 15.5, color: '#0f172a' }}>
              {confirmAction === 'activate' ? 'Restore Teacher Account?' : confirmAction === 'suspend' ? 'Suspend Teacher Account?' : 'Block Teacher Account?'}
            </div>
            <p style={{ margin: 0, fontSize: 13, color: '#475569', lineHeight: 1.5 }}>
              {confirmAction === 'activate'
                ? `${t.name} will be restored to Active status and visible on the parent map again (if registration fee is paid).`
                : confirmAction === 'suspend'
                  ? `${t.name} will be temporarily suspended and hidden from the parent map until restored.`
                  : `${t.name} will be blocked/deactivated and removed from the parent map. You can restore later if needed.`}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button size="sm" variant="outline" onClick={() => setConfirmAction(null)}>Cancel</Button>
              <Button size="sm" disabled={busy} onClick={handleAccountAction}>
                {busy ? 'Updating…' : 'Confirm'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Document Preview Modal */}
      {preview ? (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }} onClick={() => setPreview(null)}>
          <div style={{ background: '#ffffff', borderRadius: 14, maxWidth: 720, width: '100%', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 700, fontSize: 15, color: '#0f172a' }}>{preview.title}</span>
              <button type="button" onClick={() => setPreview(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={18} />
              </button>
            </div>
            {preview.url.toLowerCase().endsWith('.pdf') ? (
              <iframe title={preview.title} src={preview.url} style={{ width: '100%', height: 480, border: '1px solid #e2e8f0', borderRadius: 10 }} />
            ) : (
              <img src={preview.url} alt={preview.title} style={{ maxHeight: 480, width: '100%', objectFit: 'contain', borderRadius: 10, background: '#f8fafc' }} />
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
