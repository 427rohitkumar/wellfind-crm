import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, MessageCircle, Phone } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { getModel2LearnerDetail } from '@/services/adminApi'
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
    blue: { bg: '#eff6ff', border: '#bfdbfe', color: '#1d4ed8' },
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

const STEP_META = {
  confirmed: { label: 'Confirmed', tone: 'green' },
  demo_accepted: { label: 'Demo Accepted', tone: 'blue' },
  awaiting_teacher: { label: 'Stuck: Awaiting Teacher', tone: 'amber' },
  searching: { label: 'Stuck: Searching', tone: 'slate' },
  profile: { label: 'Stuck: Profile / GPS', tone: 'red' },
}

export default function Model2LearnerDetail() {
  const { id } = useParams()
  const [activeTab, setActiveTab] = useState('overview')
  const { data, loading, error } = useLoad(() => getModel2LearnerDetail(id), [id])

  if (loading) return <PageLoader label="Loading learner profile…" />
  if (error || !data?.learner) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Link to="/admin/students" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--color-primary, #338a84)', fontWeight: 600, textDecoration: 'none', fontSize: 13 }}>
          <ArrowLeft size={15} /> Back to Students &amp; Pairs
        </Link>
        <Notice error={error || 'Learner not found.'} />
      </div>
    )
  }

  const { learner: l, density, summary, smartSnapshot, matchedTeachersList = [], pairs, payments } = data
  const step = STEP_META[l.stuckStep] || STEP_META.searching
  const cleanPhone = String(l.phoneNumber || '').replace(/\D/g, '').slice(-10)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Link to="/admin/students" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#64748b', fontSize: 12.5, fontWeight: 600, textDecoration: 'none' }}>
            <ArrowLeft size={14} /> Students &amp; Pairs / #{l.id}
          </Link>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', margin: 0 }}>{l.name}</h1>
            <SoftChip label={l.lookingFor === 'self' ? 'Student' : 'Parent'} tone={l.lookingFor === 'self' ? 'slate' : 'blue'} />
            <SoftChip label={step.label} tone={step.tone} />
            {l.isSmartPlan ? <SoftChip label="Smart Plan" tone="teal" /> : null}
          </div>
          <span style={{ fontSize: 12.5, color: '#64748b' }}>
            {`Joined ${l.createdAt || '—'} · ${l.locality || 'No locality'} · ${l.phoneNumber || '—'}`}
          </span>
        </div>

        {cleanPhone ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <a href={`tel:+91${cleanPhone}`} style={{ textDecoration: 'none' }}>
              <Button size="sm" variant="outline">
                <Phone size={14} color="var(--color-primary, #338a84)" />
                <span style={{ marginLeft: 5 }}>Call</span>
              </Button>
            </a>
            <a href={`https://wa.me/91${cleanPhone}`} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
              <Button size="sm" variant="outline">
                <MessageCircle size={14} color="#16a34a" />
                <span style={{ marginLeft: 5 }}>WhatsApp</span>
              </Button>
            </a>
          </div>
        ) : null}
      </div>

      {/* Top KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
        <KpiCard
          label="Study Plan"
          value={l.isSmartPlan ? 'Smart Plan' : summary.confirmedPairs > 0 ? 'Normal Plan' : 'Not Started'}
          sub={l.budgetRange ? `Budget: ${l.budgetRange}` : 'No budget set'}
          dot={l.isSmartPlan ? 'var(--color-primary, #338a84)' : '#64748b'}
        />
        <KpiCard
          label="Nearby Teachers"
          value={`${density.matchedActiveTeachers} Matched`}
          sub={`${density.nearbyActiveTeachers} active in ${density.searchRadiusKm} km`}
          dot={density.matchedActiveTeachers > 0 ? '#16a34a' : '#d97706'}
        />
        <KpiCard
          label="Student Density (5 km)"
          value={`${density.nearbyStudents5km} Peers`}
          sub={l.hasGps ? 'Real GPS density' : 'No GPS pinned'}
          dot="#0284c7"
        />
        <KpiCard
          label="Total Paid & Classes"
          value={`₹${summary.totalPaid.toLocaleString('en-IN')}`}
          sub={`${summary.sessionsCompleted} classes completed`}
          dot="#16a34a"
        />
      </div>

      {/* Clean Page Tab Switcher */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, borderBottom: '1px solid #e2e8f0', paddingBottom: 10 }}>
        {[
          { key: 'overview', label: 'Overview' },
          { key: 'tracking', label: `Smart Tracking & History (${pairs.length})` },
        ].map((tab) => {
          const active = activeTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              style={{
                padding: '7px 14px',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                border: active ? '1px solid var(--color-primary, #338a84)' : '1px solid #cbd5e1',
                background: active ? 'var(--color-primary, #338a84)' : '#ffffff',
                color: active ? '#ffffff' : '#334155',
              }}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {activeTab === 'overview' ? (
        <>
          {/* Profile & Requirement Details — Balanced 2-Column Split */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
            <Card style={{ padding: 18 }}>
              <h2 style={{ fontSize: 14.5, fontWeight: 700, color: '#0f172a', margin: '0 0 14px' }}>
                {l.lookingFor === 'self' ? 'Student Profile' : 'Parent Profile'}
              </h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
                <InfoField label="Name" value={l.name} />
                <InfoField label="Phone" value={l.phoneNumber} />
                <InfoField label="Account Type" value={l.lookingFor === 'self' ? 'Self Student' : 'Parent (For Child)'} />
                <InfoField label="Locality" value={l.locality} />
                <InfoField label="Joined On" value={l.createdAt} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 500, color: '#64748b' }}>Map GPS</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <SoftChip
                      label={l.hasGps ? `Pinned · ${density.searchRadiusKm} km` : 'Not Pinned'}
                      tone={l.hasGps ? 'green' : 'amber'}
                    />
                    {l.hasGps && l.latitude != null && l.longitude != null ? (
                      <a
                        href={`https://www.google.com/maps?q=${l.latitude},${l.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-primary, #338a84)', textDecoration: 'none' }}
                      >
                        Open Map →
                      </a>
                    ) : null}
                  </div>
                </div>
                <div style={{ gridColumn: '1 / -1', borderTop: '1px solid #f1f5f9', paddingTop: 12 }}>
                  <InfoField
                    label="Complete Address"
                    value={l.locationAddress || l.locality || 'No address provided'}
                  />
                </div>
              </div>
            </Card>

            <Card style={{ padding: 18 }}>
              <h2 style={{ fontSize: 14.5, fontWeight: 700, color: '#0f172a', margin: '0 0 14px' }}>Tuition Requirement</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
                <InfoField label="Class & Board" value={[l.studentClass, l.board].filter(Boolean).join(' · ')} />
                <InfoField label="Preferred Timing" value={l.preferredTiming} />
                <InfoField label="Subjects" value={l.subjects} />
                <InfoField label="Budget Range" value={l.budgetRange} />
                {l.genderPreference ? <InfoField label="Tutor Gender Pref." value={l.genderPreference} /> : null}
                {l.specialNotes ? <InfoField label="Special Notes" value={l.specialNotes} /> : null}
              </div>
            </Card>
          </div>

          {/* Actionable Nearby Matched Teachers */}
          <Card style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h2 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: 0 }}>
                {`Nearby Matched Teachers (${matchedTeachersList.length})`}
              </h2>
              <SoftChip label={`${density.searchRadiusKm} km radius`} tone="slate" />
            </div>
            {matchedTeachersList.length === 0 ? (
              <div style={{ fontSize: 13, color: '#64748b' }}>
                No exact-matched live teachers found in this radius (supply gap).
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Teacher</th>
                      <th style={thStyle}>Subject &amp; Area</th>
                      <th style={thStyle}>Distance</th>
                      <th style={thStyle}>Est. Fee</th>
                      <th style={thStyle}>Mode</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Contact</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matchedTeachersList.map((mt) => {
                      const tPhone = String(mt.mobile || '').replace(/\D/g, '').slice(-10)
                      return (
                        <tr key={mt.id}>
                          <td style={tdStyle}>
                            <Link to={`/admin/teachers/${mt.id}`} style={{ fontWeight: 700, color: 'var(--color-primary, #338a84)', textDecoration: 'none' }}>
                              {mt.name}
                            </Link>
                            <div style={{ fontSize: 11.5, color: '#64748b' }}>{mt.mobile || '—'}</div>
                          </td>
                          <td style={tdStyle}>
                            <div>{mt.primarySubject || '—'}</div>
                            <div style={{ fontSize: 11.5, color: '#64748b' }}>{mt.locality || '—'}</div>
                          </td>
                          <td style={tdStyle}>{`${mt.distanceKm} km`}</td>
                          <td style={{ ...tdStyle, fontWeight: 600 }}>
                            {mt.estimatedFee ? `₹${mt.estimatedFee.toLocaleString('en-IN')}/mo` : '—'}
                          </td>
                          <td style={tdStyle}>
                            <SoftChip label={mt.saasOptIn ? 'SaaS' : 'Lead-Only'} tone={mt.saasOptIn ? 'teal' : 'slate'} />
                          </td>
                          <td style={{ ...tdStyle, textAlign: 'right' }}>
                            {tPhone ? (
                              <div style={{ display: 'inline-flex', gap: 6 }}>
                                <a href={`tel:+91${tPhone}`} title="Call teacher" style={{ color: 'var(--color-primary, #338a84)', padding: 4 }}><Phone size={14} /></a>
                                <a href={`https://wa.me/91${tPhone}`} target="_blank" rel="noreferrer" title="WhatsApp teacher" style={{ color: '#16a34a', padding: 4 }}><MessageCircle size={14} /></a>
                              </div>
                            ) : '—'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Fee Payments & Receipts */}
          <Card style={{ padding: 16 }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: '0 0 12px' }}>Fee Payments &amp; Digital Receipts</h2>
            {payments.length === 0 ? (
              <div style={{ fontSize: 13, color: '#64748b' }}>No fee payments recorded yet.</div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Amount</th>
                      <th style={thStyle}>Method</th>
                      <th style={thStyle}>Receipt #</th>
                      <th style={thStyle}>Date</th>
                      <th style={thStyle}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((pay) => (
                      <tr key={pay.id}>
                        <td style={{ ...tdStyle, fontWeight: 700 }}>{`₹${pay.amountPaid.toLocaleString('en-IN')}`}</td>
                        <td style={tdStyle}><SoftChip label={pay.method.toUpperCase()} tone="slate" /></td>
                        <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{pay.receiptNumber || '—'}</td>
                        <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{pay.paidAt || pay.monthKey || '—'}</td>
                        <td style={tdStyle}><SoftChip label={pay.verified ? 'Verified' : 'Recorded'} tone={pay.verified ? 'green' : 'teal'} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      ) : (
        <>
          {/* Smart Tracking & Demo Snapshot (Dedicated Tab) */}
          <Card style={{ padding: 18 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 14 }}>
              <h2 style={{ fontSize: 14.5, fontWeight: 700, color: '#0f172a', margin: 0 }}>Smart Tracking &amp; Demo Snapshot</h2>
              {smartSnapshot?.preferredSlot ? <SoftChip label={`Slot: ${smartSnapshot.preferredSlot}`} tone="teal" /> : null}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14 }}>
              <InfoField label="Classes Completed" value={`${smartSnapshot?.sessionsCompleted ?? 0}`} />
              <InfoField label="Syllabus Progress" value={`${smartSnapshot?.syllabusPercent ?? 0}% (${smartSnapshot?.syllabusCompleted ?? 0}/${smartSnapshot?.syllabusTotal ?? 0})`} />
              <InfoField label="Test Average" value={smartSnapshot?.testAverage != null ? `${smartSnapshot.testAverage}% (${smartSnapshot.testsCount} tests)` : 'No tests yet'} />
              <InfoField label="Weak Topics (<60%)" value={`${smartSnapshot?.weakTopicsCount ?? 0}`} />
              <InfoField label="Demo Visits" value={(smartSnapshot?.demoDays ?? 0) > 0 ? `${smartSnapshot.demoCount} / ${smartSnapshot.demoDays} days` : '—'} />
            </div>
          </Card>

          {/* Complete Teacher-Wise History & Match Pairs */}
          <Card style={{ padding: 16 }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: '0 0 12px' }}>Teacher-Wise History &amp; Match Pairs</h2>
            {pairs.length === 0 ? (
              <div style={{ fontSize: 13, color: '#64748b' }}>No teacher history or pairs recorded yet.</div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Teacher</th>
                      <th style={thStyle}>Request Direction</th>
                      <th style={thStyle}>Plan Mode</th>
                      <th style={thStyle}>Agreed Fee</th>
                      <th style={thStyle}>Status</th>
                      <th style={thStyle}>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pairs.map((p) => {
                      const fromTeacher = p.initiatedBy === 'teacher'
                      const learnerLbl = l.lookingFor === 'self' ? 'Student' : 'Parent'
                      const awaitingText = p.stage === 'pending'
                        ? (fromTeacher ? `Awaiting ${learnerLbl}` : 'Awaiting Teacher')
                        : p.stage === 'parent_booked'
                          ? 'Awaiting Teacher'
                          : ''
                      return (
                        <tr key={p.id}>
                          <td style={tdStyle}>
                            {p.teacherId ? (
                              <Link to={`/admin/teachers/${p.teacherId}`} style={{ fontWeight: 700, color: 'var(--color-primary, #338a84)', textDecoration: 'none' }}>
                                {p.teacherName}
                              </Link>
                            ) : (
                              <span style={{ fontWeight: 700, color: '#0f172a' }}>{p.teacherName}</span>
                            )}
                            <div style={{ fontSize: 11.5, color: '#64748b' }}>{p.teacherMobile || p.teacherLocality || '—'}</div>
                          </td>
                          <td style={tdStyle}>
                            <SoftChip
                              label={fromTeacher ? `Teacher → ${learnerLbl}` : `${learnerLbl} → Teacher`}
                              tone={fromTeacher ? 'teal' : 'blue'}
                            />
                          </td>
                          <td style={tdStyle}>
                            <SoftChip label={p.trackingMode === 'smart' ? 'Smart Plan' : 'Normal'} tone={p.trackingMode === 'smart' ? 'teal' : 'slate'} />
                          </td>
                          <td style={{ ...tdStyle, fontWeight: 600 }}>
                            {p.agreedMonthlyFee ? `₹${p.agreedMonthlyFee.toLocaleString('en-IN')}` : '—'}
                          </td>
                          <td style={tdStyle}>
                            <SoftChip label={p.stage.replace('_', ' ')} tone={p.stage === 'confirmed' ? 'green' : p.stage === 'accepted' ? 'blue' : 'slate'} />
                            {awaitingText ? (
                              <div style={{ fontSize: 11, color: '#b45309', marginTop: 3, fontWeight: 500 }}>{awaitingText}</div>
                            ) : null}
                          </td>
                          <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{p.startedAt || p.createdAt || '—'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
