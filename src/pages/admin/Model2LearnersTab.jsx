import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, MapPin, RefreshCw, Search } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import { getModel2Learners } from '@/services/adminApi'
import { Notice } from './adminUi'
import { pillBtnStyle, tdStyle, thStyle } from './model2Styles'
import { inputCls, useLoad } from './useLoad'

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

function LearnerStatTile({ label, value, sub, dot = '#64748b' }) {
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

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'parents', label: 'Parents' },
  { key: 'students', label: 'Students' },
  { key: 'smart', label: 'Smart Plan' },
  { key: 'normal', label: 'Normal / No Plan' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'stuck', label: 'Stuck / Searching' },
  { key: 'supply_gap', label: '0 Matched' },
]

export default function Model2LearnersTab() {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  const { data, loading, error, reload } = useLoad(() => getModel2Learners(), [])
  const stats = data?.stats || {
    totalParents: 0,
    totalStudents: 0,
    totalLearners: 0,
    confirmedPairs: 0,
    requestLevelPairs: 0,
    parentBookedPairs: 0,
    smartPlanCount: 0,
    normalPlanCount: 0,
    stuckCount: 0,
    stuckByStep: { profile: 0, searching: 0, awaitingTeacher: 0 },
    avgNearbyTeachers: 0,
    avgNearbyStudents: 0,
  }

  const allRows = useMemo(() => {
    const p = Array.isArray(data?.parents) ? data.parents : []
    const s = Array.isArray(data?.students) ? data.students : []
    return [...p, ...s]
  }, [data])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allRows.filter((r) => {
      if (filter === 'parents' && r.lookingFor === 'self') return false
      if (filter === 'students' && r.lookingFor !== 'self') return false
      if (filter === 'smart' && !r.isSmartPlan) return false
      if (filter === 'normal' && r.isSmartPlan) return false
      if (filter === 'confirmed' && r.pairStage !== 'confirmed') return false
      if (filter === 'stuck' && !r.isStuck) return false
      if (filter === 'supply_gap' && (r.matchedActiveTeachers ?? 0) > 0) return false
      if (!q) return true
      return (
        r.name.toLowerCase().includes(q)
        || r.phoneNumber.toLowerCase().includes(q)
        || r.locality.toLowerCase().includes(q)
        || r.studentClass.toLowerCase().includes(q)
        || (r.matchedTeacherName || '').toLowerCase().includes(q)
      )
    })
  }, [allRows, filter, search])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: 12,
        }}
      >
        <LearnerStatTile
          label="Total Enrolled"
          value={`${stats.totalLearners ?? (stats.totalParents + stats.totalStudents)}`}
          sub={`${stats.totalParents} Parents · ${stats.totalStudents} Students`}
          dot="#0284c7"
        />
        <LearnerStatTile
          label="Confirmed Pairs"
          value={`${stats.confirmedPairs}`}
          sub={`${stats.requestLevelPairs} in pipeline · ${stats.parentBookedPairs} awaiting`}
          dot="#16a34a"
        />
        <LearnerStatTile
          label="Smart Study Plan"
          value={`${stats.smartPlanCount ?? 0} Smart`}
          sub={`${stats.normalPlanCount ?? 0} Normal · ${Math.max(0, (stats.totalLearners ?? (stats.totalParents + stats.totalStudents)) - (stats.smartPlanCount ?? 0) - (stats.normalPlanCount ?? 0))} No Plan Yet`}
          dot="var(--color-primary, #338a84)"
        />
        <LearnerStatTile
          label="Stuck Pipeline"
          value={`${stats.stuckCount ?? 0}`}
          sub={`Profile ${stats.stuckByStep?.profile ?? 0} · Search ${stats.stuckByStep?.searching ?? 0} · Wait ${stats.stuckByStep?.awaitingTeacher ?? 0}`}
          dot={(stats.stuckCount ?? 0) > 0 ? '#d97706' : '#16a34a'}
        />
        <LearnerStatTile
          label="Teacher Density"
          value={`Avg ${stats.avgNearbyTeachers ?? 0}`}
          sub="Live teachers in search radius"
          dot="#64748b"
        />
        <LearnerStatTile
          label="Student Density (5 km)"
          value={`Avg ${stats.avgNearbyStudents ?? 0}`}
          sub="Nearby peers per learner"
          dot="#64748b"
        />
      </div>

      <Notice error={error} />

      <Card style={{ padding: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <div className="wf-searchbox" style={{ minWidth: 240, flex: '1 1 240px', maxWidth: 320 }}>
            <Search size={14} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, area, teacher..."
              className={inputCls}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
            {FILTERS.map((f) => (
              <button key={f.key} type="button" onClick={() => setFilter(f.key)} style={pillBtnStyle(filter === f.key)}>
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
              No parents or students match the selected filter.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Learner / Parent</th>
                  <th style={thStyle}>Step &amp; Process</th>
                  <th style={thStyle}>Class &amp; Subjects</th>
                  <th style={thStyle}>Area &amp; Peer Density</th>
                  <th style={thStyle}>Study Plan &amp; Budget</th>
                  <th style={thStyle}>Teacher Density</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Profile</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const step = STEP_META[r.stuckStep] || STEP_META.searching
                  return (
                    <tr key={r.id}>
                      <td style={tdStyle}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <Link
                            to={`/admin/students/${r.id}`}
                            style={{ fontWeight: 700, color: '#0f172a', textDecoration: 'none' }}
                          >
                            {r.name}
                          </Link>
                          <SoftChip label={r.lookingFor === 'self' ? 'Student' : 'Parent'} tone={r.lookingFor === 'self' ? 'slate' : 'blue'} />
                        </div>
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{r.phoneNumber || '—'}</div>
                      </td>

                      <td style={tdStyle}>
                        <SoftChip label={step.label} tone={step.tone} />
                        {r.matchedTeacherName ? (
                          <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>
                            {r.matchedTeacherId ? (
                              <Link to={`/admin/teachers/${r.matchedTeacherId}`} style={{ color: 'var(--color-primary, #338a84)', textDecoration: 'none', fontWeight: 600 }}>
                                {`Teacher: ${r.matchedTeacherName}`}
                              </Link>
                            ) : `Teacher: ${r.matchedTeacherName}`}
                          </div>
                        ) : null}
                      </td>

                      <td style={tdStyle}>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>
                          {r.studentClass || '—'}
                          {r.board ? ` • ${r.board}` : ''}
                        </div>
                        <div style={{ maxWidth: 220, fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                          {r.subjects || '—'}
                        </div>
                      </td>

                      <td style={tdStyle}>
                        <div>{r.locality || 'No locality'}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>{r.preferredTiming || 'Flexible'}</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                          <MapPin size={12} />
                          <span>{r.hasGps ? `${r.nearbyStudents5km ?? 0} peers in 5 km` : 'No GPS set'}</span>
                        </div>
                      </td>

                      <td style={tdStyle}>
                        <SoftChip
                          label={r.isSmartPlan ? 'Smart Plan' : r.pairStage === 'confirmed' ? 'Normal Plan' : 'No Plan Yet'}
                          tone={r.isSmartPlan ? 'teal' : 'slate'}
                        />
                        <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4, fontWeight: 500 }}>
                          {r.agreedMonthlyFee ? `Agreed ₹${r.agreedMonthlyFee.toLocaleString('en-IN')}/mo` : (r.budgetRange || '—')}
                        </div>
                      </td>

                      <td style={tdStyle}>
                        <SoftChip
                          label={`${r.matchedActiveTeachers ?? 0} Matched`}
                          tone={r.matchedActiveTeachers > 0 ? 'green' : 'amber'}
                        />
                        <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>
                          {`${r.nearbyActiveTeachers ?? 0} active in ${r.searchRadiusKm ?? 3} km`}
                        </div>
                      </td>

                      <td style={{ ...tdStyle, textAlign: 'right' }}>
                        <Link to={`/admin/students/${r.id}`} title="Open learner details">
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
