import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, MapPin, RefreshCw, Search } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import { getModel2Teachers } from '@/services/adminApi'
import { Notice } from './adminUi'
import Model2DropoffsTab from './Model2DropoffsTab'
import Model2LearnersTab from './Model2LearnersTab'
import { pillBtnStyle, tdStyle, thStyle } from './model2Styles'
import { inputCls, useLoad } from './useLoad'

const FILTERS = [
  { key: 'all', label: 'All Teachers' },
  { key: 'live', label: 'Live' },
  { key: 'paired', label: 'Paired' },
  { key: 'smart_teaching', label: 'Smart Plan' },
  { key: 'docs_missing', label: 'Docs Missing' },
  { key: 'stuck', label: 'Stuck / Unpaid' },
  { key: 'lead_only', label: 'Lead-Only' },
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

const STEP_META = {
  live: { label: 'Live · Verified', tone: 'green' },
  unverified: { label: 'Onboarded · Unverified', tone: 'slate' },
  payment: { label: 'Stuck: Fee Pending', tone: 'red' },
  profile: { label: 'Stuck: Profile / Loc', tone: 'amber' },
}

function TeacherStatTile({ label, value, sub, dot = '#64748b', extra }) {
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
        <span style={{ width: 6.5, height: 6.5, borderRadius: 99, background: dot, flexShrink: 0 }} />
        <span style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b' }}>{label}</span>
      </div>
      <span style={{ fontSize: 21, fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>{value}</span>
      {extra}
      {sub ? <span style={{ fontSize: 11, color: '#64748b' }}>{sub}</span> : null}
    </div>
  )
}

function TeacherEnrollmentTab() {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  const { data, loading, error, reload } = useLoad(() => getModel2Teachers(), [])
  const stats = data?.stats || {
    total: 0,
    liveCount: 0,
    stuckCount: 0,
    stuckByStep: { profile: 0, docs: 0, payment: 0 },
    feePaid: 0,
    feeUnpaid: 0,
    docsUploaded: 0,
    docsMissing: 0,
    docsVerified: 0,
    docsPendingReview: 0,
    genderStats: { male: 0, female: 0, other: 0 },
    saasEnabled: 0,
    leadOnly: 0,
    pairedTeachersCount: 0,
    totalPairedStudents: 0,
    smartTeachersCount: 0,
    totalSmartStudents: 0,
    avgNearbyDensity: 0,
    totalStudentLeadsWithGps: 0,
  }
  const teachers = useMemo(() => (Array.isArray(data?.teachers) ? data.teachers : []), [data])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return teachers.filter((t) => {
      if (filter === 'live' && t.onboardingStep !== 'live') return false
      if (filter === 'paired' && !(t.pairedStudentsCount > 0)) return false
      if (filter === 'smart_teaching' && !(t.smartStudentsCount > 0 || t.saasOptIn)) return false
      if (filter === 'docs_missing' && (t.kyc?.aadhaarUploaded && t.kyc?.qualificationUploaded)) return false
      if (filter === 'stuck' && !t.isStuck && t.feePaid) return false
      if (filter === 'lead_only' && t.saasOptIn) return false
      if (!q) return true
      return (
        t.name.toLowerCase().includes(q)
        || t.mobile.toLowerCase().includes(q)
        || t.email.toLowerCase().includes(q)
        || t.locality.toLowerCase().includes(q)
        || t.primarySubject.toLowerCase().includes(q)
      )
    })
  }, [teachers, filter, search])

  const male = stats.genderStats?.male ?? 0
  const female = stats.genderStats?.female ?? 0
  const genderedTotal = male + female
  const malePct = genderedTotal > 0 ? Math.round((male / genderedTotal) * 100) : 0

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: 12,
        }}
      >
        <TeacherStatTile
          label="Onboarded Teachers"
          value={`${stats.liveCount} / ${stats.total}`}
          sub={stats.stuckCount > 0 ? `Stuck: Profile ${stats.stuckByStep?.profile ?? 0} · Fee ${stats.stuckByStep?.payment ?? 0}` : '0 stuck (Profile, Loc & Fee done)'}
          dot={stats.stuckCount > 0 ? '#d97706' : '#16a34a'}
        />
        <TeacherStatTile
          label="Documents & KYC"
          value={`${stats.docsVerified} / ${stats.total} Verified`}
          sub={`${stats.docsMissing} missing doc${stats.docsMissing === 1 ? '' : 's'} · ${stats.docsPendingReview ?? 0} pending`}
          dot={stats.docsMissing > 0 ? '#d97706' : '#16a34a'}
        />
        <TeacherStatTile
          label="Male / Female Ratio"
          value={`${male}M : ${female}F`}
          sub={genderedTotal > 0 ? `${malePct}% Male · ${100 - malePct}% Female` : 'Gender not recorded yet'}
          dot="var(--color-primary, #338a84)"
          extra={genderedTotal > 0 ? (
            <div style={{ display: 'flex', height: 5, borderRadius: 99, overflow: 'hidden', background: '#e2e8f0', marginTop: 2 }}>
              <div style={{ width: `${malePct}%`, background: 'var(--color-primary, #338a84)' }} />
              <div style={{ width: `${100 - malePct}%`, background: '#64748b' }} />
            </div>
          ) : null}
        />
        <TeacherStatTile
          label="Paired Teachers"
          value={`${stats.pairedTeachersCount} / ${stats.total}`}
          sub={`${stats.totalPairedStudents} active student${stats.totalPairedStudents === 1 ? '' : 's'}`}
          dot="#0284c7"
        />
        <TeacherStatTile
          label="Smart Plan Active"
          value={`${stats.smartTeachersCount} / ${stats.saasEnabled}`}
          sub={`${stats.totalSmartStudents} smart student${stats.totalSmartStudents === 1 ? '' : 's'} · ${stats.saasEnabled} SaaS opted`}
          dot="#16a34a"
        />
        <TeacherStatTile
          label="Student Density (5 km)"
          value={`Avg ${stats.avgNearbyDensity}`}
          sub={`${stats.totalStudentLeadsWithGps} GPS student leads`}
          dot="#64748b"
        />
      </div>

      <Notice error={error} />

      <Card style={{ padding: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <div className="wf-searchbox" style={{ minWidth: 240, flex: '1 1 240px', maxWidth: 330 }}>
            <Search size={14} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, area, subject..."
              className={inputCls}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                style={pillBtnStyle(filter === f.key)}
              >
                {f.label}
              </button>
            ))}
            <Button variant="outline" size="sm" onClick={reload} disabled={loading}>
              <RefreshCw size={14} />
            </Button>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          {loading ? (
            <TableLoader rows={6} cols={7} />
          ) : filtered.length === 0 ? (
            <div style={{ padding: '36px 12px', textAlign: 'center', fontSize: 13, color: '#64748b' }}>
              No teachers match the selected filter.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Teacher</th>
                  <th style={thStyle}>Onboarding</th>
                  <th style={thStyle}>Subjects &amp; Area</th>
                  <th style={thStyle}>Pairs &amp; Density</th>
                  <th style={thStyle}>Plan &amp; Fee</th>
                  <th style={thStyle}>KYC &amp; Docs</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Profile</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => {
                  const step = STEP_META[t.onboardingStep] || STEP_META.live
                  const missingDocs = !t.kyc?.aadhaarUploaded || !t.kyc?.qualificationUploaded
                  const kycTone = t.kyc?.status === 'verified' ? 'green' : t.kyc?.status === 'rejected' ? 'red' : 'slate'
                  return (
                    <tr key={t.id}>
                      <td style={tdStyle}>
                        <Link
                          to={`/admin/teachers/${t.id}`}
                          style={{ fontWeight: 700, color: '#0f172a', textDecoration: 'none' }}
                        >
                          {t.name}
                        </Link>
                        <div style={{ fontSize: 12, color: '#64748b' }}>{t.mobile || '—'}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>
                          {[t.experienceYears ? `${t.experienceYears} yrs exp` : null, t.gender ? t.gender[0].toUpperCase() + t.gender.slice(1) : null].filter(Boolean).join(' · ') || (t.email || '—')}
                        </div>
                      </td>

                      <td style={tdStyle}>
                        <SoftChip label={step.label} tone={step.tone} />
                        {t.pendingRequestsCount > 0 ? (
                          <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>
                            {t.pendingRequestsCount} pending req
                          </div>
                        ) : null}
                      </td>

                      <td style={tdStyle}>
                        <div style={{ maxWidth: 220, fontWeight: 500, color: '#0f172a' }}>
                          {t.primarySubject || '—'}
                        </div>
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                          {t.locality || 'No locality'}
                          {t.qualification ? ` • ${t.qualification}` : ''}
                        </div>
                      </td>

                      <td style={tdStyle}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
                          <SoftChip
                            label={t.pairedStudentsCount > 0 ? `${t.pairedStudentsCount} Paired` : 'Unpaired'}
                            tone={t.pairedStudentsCount > 0 ? 'green' : 'slate'}
                          />
                          {t.smartStudentsCount > 0 ? (
                            <SoftChip label={`${t.smartStudentsCount} Smart`} tone="teal" />
                          ) : null}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11.5, color: '#64748b', marginTop: 4 }}>
                          <MapPin size={12} />
                          <span>
                            {t.hasGps
                              ? `${t.nearbyStudents5km} student${t.nearbyStudents5km === 1 ? '' : 's'} in 5 km`
                              : 'No GPS set'}
                          </span>
                        </div>
                      </td>

                      <td style={tdStyle}>
                        <SoftChip label={t.feePaid ? 'Paid · Live' : 'Fee Unpaid'} tone={t.feePaid ? 'green' : 'amber'} />
                        <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>
                          {t.planType === '1_year'
                            ? '6 Mo (₹499)'
                            : t.planType === '6_months'
                              ? '3 Mo (₹299)'
                              : 'No plan yet'}
                        </div>
                        <div style={{ fontSize: 11, fontWeight: 600, color: t.saasOptIn ? 'var(--color-primary, #338a84)' : '#64748b', marginTop: 2 }}>
                          {t.saasOptIn ? `SaaS (+₹${t.saasAddonFee})` : 'Lead-Only'}
                        </div>
                      </td>

                      <td style={tdStyle}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <SoftChip label={t.kyc?.status || 'pending'} tone={kycTone} />
                          <Link
                            to="/admin/document-approvals"
                            style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-primary, #338a84)', textDecoration: 'none' }}
                          >
                            Review
                          </Link>
                        </div>
                        <div style={{ display: 'flex', gap: 10, fontSize: 11.5, color: missingDocs ? '#b45309' : '#64748b', marginTop: 4, fontWeight: missingDocs ? 500 : 400 }}>
                          <span>{t.kyc?.aadhaarUploaded ? 'Aadhaar ✓' : 'Aadhaar ✗'}</span>
                          <span>{t.kyc?.qualificationUploaded ? 'Qual ✓' : 'Qual ✗'}</span>
                        </div>
                      </td>

                      <td style={{ ...tdStyle, textAlign: 'right' }}>
                        <Link to={`/admin/teachers/${t.id}`} title="Open teacher details">
                          <Button size="sm" variant="outline">
                            <ExternalLink size={13} />
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  )
}

const VIEW_META = {
  teachers: {
    title: 'Teachers',
    desc: 'Onboarding pipeline, verified KYC ratio, male/female split, paired students, Smart Plan adoption & 5 km density.',
  },
  learners: {
    title: 'Students & Pairs',
    desc: 'Parents, enrolled students, and active teacher-student match pairs.',
  },
  dropoffs: {
    title: 'Onboarding Drop-Offs',
    desc: 'Incomplete teacher and parent signups awaiting follow-up.',
  },
}

export default function Model2Dashboard({ defaultTab = 'teachers' }) {
  const meta = VIEW_META[defaultTab] || VIEW_META.teachers
  const [dropoffsRefreshTick, setDropoffsRefreshTick] = useState(0)
  const [dropoffsRefreshing, setDropoffsRefreshing] = useState(false)
  const [minSpinActive, setMinSpinActive] = useState(false)
  const spinTimerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) clearTimeout(spinTimerRef.current)
    }
  }, [])

  const isSpinning = dropoffsRefreshing || minSpinActive

  const handleDropoffsRefresh = () => {
    if (isSpinning) return
    setMinSpinActive(true)
    if (spinTimerRef.current) clearTimeout(spinTimerRef.current)
    spinTimerRef.current = setTimeout(() => {
      setMinSpinActive(false)
      spinTimerRef.current = null
    }, 650)
    setDropoffsRefreshTick((t) => t + 1)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: '#0f172a', margin: 0 }}>{meta.title}</h1>
          <p style={{ fontSize: 13, color: '#64748b', marginTop: 4, marginBottom: 0 }}>
            {meta.desc}
          </p>
        </div>
        {defaultTab === 'dropoffs' ? (
          <Button
            variant="outline"
            size="sm"
            onClick={handleDropoffsRefresh}
            disabled={isSpinning}
            title="Refresh onboarding drop-offs"
            style={{ gap: 6, flexShrink: 0 }}
          >
            <RefreshCw size={14} className={isSpinning ? 'wf-spin' : ''} />
            <span>{isSpinning ? 'Refreshing…' : 'Refresh'}</span>
          </Button>
        ) : null}
      </div>

      {defaultTab === 'teachers' ? <TeacherEnrollmentTab /> : null}
      {defaultTab === 'learners' ? <Model2LearnersTab /> : null}
      {defaultTab === 'dropoffs' ? (
        <Model2DropoffsTab
          externalRefreshTick={dropoffsRefreshTick}
          onRefreshingChange={setDropoffsRefreshing}
        />
      ) : null}
    </div>
  )
}
