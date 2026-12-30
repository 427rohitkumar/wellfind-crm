import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ExternalLink, Loader2, MessageCircle, Phone, RefreshCw, Search, X } from 'lucide-react'
import { Button } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import { getModel2Dropoffs } from '@/services/adminApi'
import { Notice } from './adminUi'
import { inputCls } from './useLoad'

const PAGE_SIZE = 30

const TEACHER_STEPS = [
  { num: 1, key: '1_auth_only', title: 'Account Signup', desc: 'Phone / OTP authentication completed' },
  { num: 2, key: '2_academic', title: 'Profile & Qualification', desc: 'Name, qualification & experience saved' },
  { num: 3, key: '3_fees', title: 'Subjects & Classes', desc: 'Teaching subjects, classes & boards added' },
  { num: 4, key: '4_location', title: 'Location & Map GPS', desc: 'Locality & map pin coordinates saved' },
  { num: 5, key: '5_plan_payment', title: 'Registration Fee & Live', desc: 'Plan fee paid & profile live on map' },
  { num: 6, key: '6_kyc_docs', title: 'KYC Documents (Verification)', desc: 'Aadhaar & Qualification docs for Verified badge' },
]

const LEARNER_STEPS = [
  { num: 1, key: '1_auth_only', title: 'Account Signup', desc: 'Phone / OTP authentication completed' },
  { num: 2, key: '2_class_subjects', title: 'Class & Subjects', desc: 'Class, board & subjects entered' },
  { num: 3, key: '3_preferences', title: 'Location & Budget', desc: 'Area pin, timing & monthly budget set' },
  { num: 4, key: '4_location', title: 'Teacher Match & Confirm', desc: 'Demo requested & teacher confirmed' },
]

const TEACHER_STEP_FILTER_OPTIONS = [
  { key: '1_auth_only', label: 'Step 1 · Auth Only' },
  { key: '1_personal', label: 'Step 1 · Personal Info' },
  { key: '2_academic', label: 'Step 2 · Academic Info' },
  { key: '3_fees', label: 'Step 3 · Fees Matrix' },
  { key: '4_location', label: 'Step 4 · Location Pin' },
  { key: '5_plan_payment', label: 'Step 5 · Fee / Plan Pending' },
  { key: '6_kyc_docs', label: 'Step 6 · KYC Docs Pending' },
]

const LEARNER_STEP_FILTER_OPTIONS = [
  { key: '1_auth_only', label: 'Step 1 · Auth Only' },
  { key: '2_class_subjects', label: 'Step 2 · Class & Subjects' },
  { key: '3_preferences', label: 'Step 3 · Budget / Preferences' },
  { key: '4_location', label: 'Step 4 · Location Pin' },
]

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

function StatTile({ label, value, sub, dot = '#64748b', active = false, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        background: active ? '#f0fdfa' : '#ffffff',
        border: active ? '1px solid var(--color-primary, #338a84)' : '1px solid #e2e8f0',
        borderRadius: 12,
        padding: '13px 15px',
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        textAlign: 'left',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'border-color 0.15s ease, background 0.15s ease',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ width: 6.5, height: 6.5, borderRadius: 99, background: dot }} />
        <span style={{ fontSize: 11.5, fontWeight: 600, color: active ? 'var(--color-primary, #338a84)' : '#64748b' }}>{label}</span>
      </div>
      <span style={{ fontSize: 21, fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>{value}</span>
      {sub ? <span style={{ fontSize: 11, color: '#64748b' }}>{sub}</span> : null}
    </button>
  )
}

function initials(name) {
  return String(name || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString('en-IN')
}

export default function Model2DropoffsTab() {
  const [roleFilter, setRoleFilter] = useState('all')
  const [stepFilter, setStepFilter] = useState('all')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [selectedKey, setSelectedKey] = useState(null)

  const [items, setItems] = useState([])
  const [stats, setStats] = useState({
    totalStuck: 0,
    teachersStuck: 0,
    learnersStuck: 0,
    teacherAuthOnly: 0,
    teacherPlanPending: 0,
    teacherKycPending: 0,
    truncated: false,
  })
  const [teacherFunnel, setTeacherFunnel] = useState({})
  const [learnerFunnel, setLearnerFunnel] = useState({})
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
    hasMore: false,
  })
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const requestSeq = useRef(0)

  // Debounce search so typing never spams the server or freezes large lists
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
    }, 280)
    return () => clearTimeout(timer)
  }, [searchInput])

  const loadPage = useCallback(
    async ({ page, append }) => {
      const seq = ++requestSeq.current
      if (append) {
        setLoadingMore(true)
      } else {
        setLoading(true)
        setError(null)
      }

      try {
        const res = await getModel2Dropoffs({
          role: roleFilter,
          step: stepFilter,
          search: debouncedSearch,
          page,
          limit: PAGE_SIZE,
        })
        if (seq !== requestSeq.current) return

        const nextItems = Array.isArray(res?.items) ? res.items : []
        setItems((prev) => {
          if (!append) return nextItems
          const seen = new Set(prev.map((x) => x.uid))
          const merged = [...prev]
          for (const row of nextItems) {
            if (!seen.has(row.uid)) merged.push(row)
          }
          return merged
        })
        if (res?.stats) setStats(res.stats)
        if (res?.teacherFunnel) setTeacherFunnel(res.teacherFunnel)
        if (res?.learnerFunnel) setLearnerFunnel(res.learnerFunnel)
        if (res?.pagination) setPagination(res.pagination)
      } catch (err) {
        if (seq !== requestSeq.current) return
        setError(err?.message || 'Failed to load onboarding drop-offs.')
      } finally {
        if (seq === requestSeq.current) {
          setLoading(false)
          setLoadingMore(false)
        }
      }
    },
    [roleFilter, stepFilter, debouncedSearch],
  )

  // Reset to page 1 whenever filters, debounced search, or manual refresh change
  useEffect(() => {
    const seq = ++requestSeq.current
    getModel2Dropoffs({
      role: roleFilter,
      step: stepFilter,
      search: debouncedSearch,
      page: 1,
      limit: PAGE_SIZE,
    })
      .then((res) => {
        if (seq !== requestSeq.current) return
        const nextItems = Array.isArray(res?.items) ? res.items : []
        setItems(nextItems)
        if (res?.stats) setStats(res.stats)
        if (res?.teacherFunnel) setTeacherFunnel(res.teacherFunnel)
        if (res?.learnerFunnel) setLearnerFunnel(res.learnerFunnel)
        if (res?.pagination) setPagination(res.pagination)
        setError(null)
      })
      .catch((err) => {
        if (seq !== requestSeq.current) return
        setError(err?.message || 'Failed to load onboarding drop-offs.')
      })
      .finally(() => {
        if (seq === requestSeq.current) {
          setLoading(false)
          setLoadingMore(false)
        }
      })
  }, [roleFilter, stepFilter, debouncedSearch, refreshTick])

  const handleLoadMore = () => {
    if (loadingMore || !pagination.hasMore) return
    loadPage({ page: pagination.page + 1, append: true })
  }

  const handleRoleChange = (nextRole) => {
    setRoleFilter(nextRole)
    setStepFilter('all')
    setSelectedKey(null)
  }

  const handleResetFilters = () => {
    setRoleFilter('all')
    setStepFilter('all')
    setSearchInput('')
    setDebouncedSearch('')
    setSelectedKey(null)
  }

  const stepOptions = useMemo(() => {
    if (roleFilter === 'teachers') {
      return TEACHER_STEP_FILTER_OPTIONS.map((o) => ({
        ...o,
        count: teacherFunnel[o.key] || 0,
      }))
    }
    if (roleFilter === 'learners') {
      return LEARNER_STEP_FILTER_OPTIONS.map((o) => ({
        ...o,
        count: learnerFunnel[o.key] || 0,
      }))
    }
    return [
      ...TEACHER_STEP_FILTER_OPTIONS.map((o) => ({
        key: o.key,
        label: `Teacher · ${o.label}`,
        count: teacherFunnel[o.key] || 0,
      })),
      ...LEARNER_STEP_FILTER_OPTIONS.filter((o) => o.key !== '1_auth_only' && o.key !== '4_location').map((o) => ({
        key: o.key,
        label: `Learner · ${o.label}`,
        count: learnerFunnel[o.key] || 0,
      })),
    ]
  }, [roleFilter, teacherFunnel, learnerFunnel])

  const selected = useMemo(() => {
    const found = items.find((r) => r.uid === selectedKey)
    return found || items[0] || null
  }, [items, selectedKey])

  const selectedSteps = selected?.kind === 'learner' ? LEARNER_STEPS : TEACHER_STEPS
  const cleanPhone = selected ? String(selected.phone || '').replace(/\D/g, '').slice(-10) : ''
  const hasActiveFilter = roleFilter !== 'all' || stepFilter !== 'all' || Boolean(debouncedSearch)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="wf-resp-kpis">
        <StatTile
          label="Teacher Drop-Offs"
          value={formatNumber(stats.teachersStuck)}
          sub="Incomplete onboarding"
          dot={stats.teachersStuck > 0 ? '#dc2626' : '#16a34a'}
          active={roleFilter === 'teachers' && stepFilter === 'all'}
          onClick={() => handleRoleChange('teachers')}
        />
        <StatTile
          label="Learner Drop-Offs"
          value={formatNumber(stats.learnersStuck)}
          sub="Parents & Students stuck"
          dot={stats.learnersStuck > 0 ? '#d97706' : '#16a34a'}
          active={roleFilter === 'learners' && stepFilter === 'all'}
          onClick={() => handleRoleChange('learners')}
        />
        <StatTile
          label="Auth Only (Teachers)"
          value={formatNumber(stats.teacherAuthOnly)}
          sub="Signed up, profile not started"
          dot="#0284c7"
          active={roleFilter === 'teachers' && stepFilter === '1_auth_only'}
          onClick={() => {
            setRoleFilter('teachers')
            setStepFilter('1_auth_only')
            setSelectedKey(null)
          }}
        />
        <StatTile
          label="Plan / Fee Pending"
          value={formatNumber(stats.teacherPlanPending)}
          sub="Awaiting payment step"
          dot="#64748b"
          active={roleFilter === 'teachers' && stepFilter === '5_plan_payment'}
          onClick={() => {
            setRoleFilter('teachers')
            setStepFilter('5_plan_payment')
            setSelectedKey(null)
          }}
        />
      </div>

      <Notice error={error} />

      {stats.truncated ? (
        <div
          style={{
            padding: '8px 12px',
            borderRadius: 10,
            background: '#fffbeb',
            border: '1px solid #fde68a',
            fontSize: 12,
            color: '#92400e',
          }}
        >
          Showing the latest 5,000 accounts. Use search or step filters to narrow down specific users.
        </div>
      ) : null}

      {/* WhatsApp Web-Style Split Panel */}
      <div className="wf-split-pane">
        {/* LEFT PANE: Paginated Drop-Off Contacts List */}
        <div className="wf-split-pane__left">
          <div style={{ padding: 12, borderBottom: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: 9, background: '#f8fafc', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <div className="wf-searchbox" style={{ flex: 1 }}>
                <Search size={14} />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search name, phone, area…"
                  className={inputCls}
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRefreshTick((t) => t + 1)}
                disabled={loading}
                title="Refresh"
              >
                <RefreshCw size={14} />
              </Button>
            </div>

            <div style={{ display: 'flex', gap: 5 }}>
              {[
                { key: 'all', label: `All (${formatNumber(stats.totalStuck)})` },
                { key: 'teachers', label: `Teachers (${formatNumber(stats.teachersStuck)})` },
                { key: 'learners', label: `Learners (${formatNumber(stats.learnersStuck)})` },
              ].map((tab) => {
                const active = roleFilter === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => handleRoleChange(tab.key)}
                    style={{
                      flex: 1,
                      padding: '5px 6px',
                      borderRadius: 7,
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: active ? '1px solid var(--color-primary, #338a84)' : '1px solid #e2e8f0',
                      background: active ? 'var(--color-primary, #338a84)' : '#ffffff',
                      color: active ? '#ffffff' : '#475569',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>

            <select
              value={stepFilter}
              onChange={(e) => {
                setStepFilter(e.target.value)
                setSelectedKey(null)
              }}
              aria-label="Filter by stuck step"
              style={{
                width: '100%',
                height: 33,
                borderRadius: 8,
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                padding: '0 9px',
                fontSize: 12,
                color: '#334155',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              <option value="all">All Stuck Steps</option>
              {stepOptions.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {`${opt.label} (${formatNumber(opt.count)})`}
                </option>
              ))}
            </select>
          </div>

          <div className="wf-split-pane__list">
            {loading ? (
              <div style={{ padding: 14 }}><TableLoader rows={6} cols={1} /></div>
            ) : items.length === 0 ? (
              <div style={{ padding: '40px 16px', textAlign: 'center', fontSize: 13, color: '#64748b', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <span>No drop-off users match these filters.</span>
                {hasActiveFilter ? (
                  <Button size="sm" variant="outline" onClick={handleResetFilters}>
                    Reset Filters
                  </Button>
                ) : null}
              </div>
            ) : (
              <>
                {items.map((item) => {
                  const isSelected = selected?.uid === item.uid
                  return (
                    <button
                      key={item.uid}
                      type="button"
                      onClick={() => setSelectedKey(item.uid)}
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
                          background: item.kind === 'teacher' ? '#e0f2fe' : '#f1f5f9',
                          color: item.kind === 'teacher' ? '#0369a1' : '#334155',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 12.5,
                          fontWeight: 700,
                          flexShrink: 0,
                        }}
                      >
                        {initials(item.name)}
                      </div>

                      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <span style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.name}
                          </span>
                          <SoftChip label={`Step ${item.stepNumber}/${item.totalSteps}`} tone="red" />
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <span style={{ fontSize: 11.5, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.stuckLabel || item.phone || '—'}
                          </span>
                          <span style={{ fontSize: 10.5, fontWeight: 600, color: '#94a3b8', flexShrink: 0 }}>
                            {item.roleLabel}
                          </span>
                        </div>
                      </div>
                    </button>
                  )
                })}

                {pagination.hasMore ? (
                  <div style={{ padding: 12, display: 'flex', justifyContent: 'center', borderBottom: '1px solid #f1f5f9' }}>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleLoadMore}
                      disabled={loadingMore}
                      style={{ width: '100%' }}
                    >
                      {loadingMore ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <Loader2 size={13} className="animate-spin" />
                          Loading more…
                        </span>
                      ) : (
                        `Load more (${formatNumber(pagination.total - items.length)} remaining)`
                      )}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </div>

          <div
            style={{
              padding: '8px 12px',
              borderTop: '1px solid #e2e8f0',
              background: '#f8fafc',
              fontSize: 11.5,
              color: '#64748b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexShrink: 0,
            }}
          >
            <span>
              Showing <strong style={{ color: '#0f172a' }}>{formatNumber(items.length)}</strong> of{' '}
              <strong style={{ color: '#0f172a' }}>{formatNumber(pagination.total)}</strong>
            </span>
            {hasActiveFilter ? (
              <button
                type="button"
                onClick={handleResetFilters}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--color-primary, #338a84)',
                  fontSize: 11.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                Clear filters
              </button>
            ) : null}
          </div>
        </div>

        {/* RIGHT PANE: Vertical Step-by-Step Progress Tracker */}
        <div className="wf-split-pane__right">
          {!selected ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 32, color: '#64748b', fontSize: 13.5 }}>
              Select a teacher or student from the left list to inspect their onboarding progress.
            </div>
          ) : (
            <>
              {/* Selected User Header */}
              <div style={{ padding: '14px 20px', background: '#ffffff', borderBottom: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexShrink: 0 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>{selected.name}</span>
                    <SoftChip label={selected.roleLabel} tone={selected.kind === 'teacher' ? 'blue' : 'slate'} />
                    <SoftChip label={`Stuck at Step ${selected.stepNumber}/${selected.totalSteps}`} tone="red" />
                  </div>
                  <span style={{ fontSize: 12, color: '#64748b' }}>
                    {[selected.phone || 'No phone', selected.locality || 'Locality not set'].join(' · ')}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  {cleanPhone ? (
                    <>
                      <a href={`tel:+91${cleanPhone}`} style={{ textDecoration: 'none' }}>
                        <Button size="sm" variant="outline">
                          <Phone size={13} color="var(--color-primary, #338a84)" />
                          <span style={{ marginLeft: 4 }}>Call</span>
                        </Button>
                      </a>
                      <a href={`https://wa.me/91${cleanPhone}`} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
                        <Button size="sm" variant="outline">
                          <MessageCircle size={13} color="#16a34a" />
                          <span style={{ marginLeft: 4 }}>WhatsApp</span>
                        </Button>
                      </a>
                    </>
                  ) : null}
                  {selected.kind === 'teacher' && selected.profileId ? (
                    <Link to={`/admin/teachers/${selected.profileId}`} style={{ textDecoration: 'none' }} title="Open teacher details">
                      <Button size="sm" variant="outline">
                        <ExternalLink size={13} />
                      </Button>
                    </Link>
                  ) : null}
                  {selected.kind === 'learner' && selected.enquiryId ? (
                    <Link to={`/admin/students/${selected.enquiryId}`} style={{ textDecoration: 'none' }} title="Open learner details">
                      <Button size="sm" variant="outline">
                        <ExternalLink size={13} />
                      </Button>
                    </Link>
                  ) : null}
                </div>
              </div>

              {/* Vertical Progress Tracker */}
              <div style={{ padding: '22px 24px', flex: 1, minHeight: 0, overflowY: 'auto' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 16 }}>
                  Onboarding Progress Tracker
                </div>

                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {selectedSteps.map((step, idx) => {
                    const isLast = idx === selectedSteps.length - 1
                    const isDone = step.num < selected.stepNumber
                    const isStuck = step.num === selected.stepNumber

                    const circleBg = isDone ? '#16a34a' : isStuck ? '#dc2626' : '#f1f5f9'
                    const circleBorder = isDone ? '#16a34a' : isStuck ? '#dc2626' : '#cbd5e1'
                    const lineColor = isDone ? '#86efac' : '#e2e8f0'

                    return (
                      <div key={step.num} style={{ display: 'flex', gap: 14, alignItems: 'stretch' }}>
                        {/* Indicator Column */}
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 28, flexShrink: 0 }}>
                          <div
                            style={{
                              width: 26,
                              height: 26,
                              borderRadius: 99,
                              background: circleBg,
                              border: `2px solid ${circleBorder}`,
                              color: isDone || isStuck ? '#ffffff' : '#94a3b8',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 11.5,
                              fontWeight: 800,
                              flexShrink: 0,
                            }}
                          >
                            {isDone ? <Check size={14} strokeWidth={3} /> : isStuck ? <X size={14} strokeWidth={3} /> : step.num}
                          </div>
                          {!isLast ? (
                            <div
                              style={{
                                width: 2,
                                flex: 1,
                                minHeight: 26,
                                background: lineColor,
                                margin: '3px 0',
                              }}
                            />
                          ) : null}
                        </div>

                        {/* Step Card */}
                        <div
                          style={{
                            flex: 1,
                            marginBottom: isLast ? 0 : 12,
                            padding: '11px 14px',
                            borderRadius: 10,
                            background: isStuck ? '#fef2f2' : '#ffffff',
                            border: isStuck ? '1px solid #fecaca' : '1px solid #e2e8f0',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                            <span style={{ fontSize: 13.5, fontWeight: 700, color: isStuck ? '#991b1b' : isDone ? '#0f172a' : '#64748b' }}>
                              {`Step ${step.num}: ${step.title}`}
                            </span>
                            {isDone ? (
                              <SoftChip label="Completed" tone="green" />
                            ) : isStuck ? (
                              <SoftChip label="Stuck Here" tone="red" />
                            ) : (
                              <SoftChip label="Pending" tone="slate" />
                            )}
                          </div>
                          <div style={{ fontSize: 12, color: isStuck ? '#b91c1c' : '#64748b', marginTop: 3 }}>
                            {isStuck
                              ? (selected.missing || selected.stuckLabel || step.desc)
                              : step.desc}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
