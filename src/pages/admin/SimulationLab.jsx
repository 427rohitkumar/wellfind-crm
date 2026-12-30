import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, FlaskConical, KeyRound, RefreshCw, ShieldAlert, Trash2, Users } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls } from '@/pages/admin/useLoad'
import {
  getSimulationStatus,
  seedSimulationAreas,
  wipeSimulationData,
} from '@/services/simulationService'

const INITIAL_AREAS = [
  { key: 'boring-road', name: 'Boring Road', lat: 25.6110, lng: 85.1160, radiusKm: 1.5, teachers: 5, students: 8, pairedCount: 4, enabled: true },
  { key: 'kankarbagh', name: 'Kankarbagh', lat: 25.5980, lng: 85.1580, radiusKm: 1.5, teachers: 5, students: 8, pairedCount: 4, enabled: true },
  { key: 'rajendra-nagar', name: 'Rajendra Nagar', lat: 25.6050, lng: 85.1650, radiusKm: 1.5, teachers: 4, students: 6, pairedCount: 3, enabled: false },
  { key: 'bailey-road', name: 'Bailey Road', lat: 25.6090, lng: 85.0850, radiusKm: 1.5, teachers: 4, students: 6, pairedCount: 3, enabled: false },
  { key: 'patliputra', name: 'Patliputra / Digha Ghat', lat: 25.6310, lng: 85.1060, radiusKm: 1.5, teachers: 4, students: 6, pairedCount: 2, enabled: false },
  { key: 'danapur', name: 'Danapur / Khagaul', lat: 25.6200, lng: 85.0400, radiusKm: 1.5, teachers: 3, students: 5, pairedCount: 2, enabled: false },
  { key: 'phulwari', name: 'Phulwari Sharif', lat: 25.5730, lng: 85.0670, radiusKm: 1.5, teachers: 3, students: 5, pairedCount: 2, enabled: false },
]

function CopyPill({ value, label }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard?.writeText(value).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1400)
  }
  return (
    <button
      type="button"
      onClick={copy}
      title={`Copy ${label}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '3px 8px',
        borderRadius: 6,
        fontSize: 11.5,
        fontFamily: 'monospace',
        background: 'var(--color-surface-2, #f1f5f9)',
        border: '1px solid var(--color-border, #e2e8f0)',
        color: 'inherit',
        cursor: 'pointer',
      }}
    >
      <span>{value}</span>
      {copied ? <Check size={12} color="#338A84" /> : <Copy size={12} />}
    </button>
  )
}

export default function SimulationLab() {
  const { user, activeRole } = useAuth()
  const currentRole = activeRole || user?.activeRole || user?.role
  const [areas, setAreas] = useState(INITIAL_AREAS)
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ error: '', success: '' })
  const [wipeOpen, setWipeOpen] = useState(false)
  const [confirmText, setConfirmText] = useState('')

  const loadStatus = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getSimulationStatus()
      setStatus(res)
    } catch (e) {
      setMsg({ error: e.message || 'Could not load simulation status.', success: '' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (currentRole !== 'super_admin') return undefined
    let alive = true
    getSimulationStatus()
      .then((res) => {
        if (alive) setStatus(res)
      })
      .catch((e) => {
        if (alive) setMsg({ error: e.message || 'Could not load simulation status.', success: '' })
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [currentRole])

  if (currentRole !== 'super_admin') {
    return (
      <div className="page__section">
        <Notice error="403 — Simulation Lab is strictly accessible to Super Admin only." />
      </div>
    )
  }

  const updateArea = (key, patch) => {
    setAreas((prev) => prev.map((a) => (a.key === key ? { ...a, ...patch } : a)))
  }

  const selectedAreas = areas.filter((a) => a.enabled)
  const totalReqTeachers = selectedAreas.reduce((s, a) => s + (Number(a.teachers) || 0), 0)
  const totalReqStudents = selectedAreas.reduce((s, a) => s + (Number(a.students) || 0), 0)
  const totalReqPaired = selectedAreas.reduce(
    (s, a) => s + Math.min(Number(a.students) || 0, Number(a.pairedCount) || 0),
    0,
  )

  const handleGenerate = async () => {
    if (!selectedAreas.length) {
      return setMsg({ error: 'Select at least one Patna locality first.', success: '' })
    }
    setBusy(true)
    setMsg({ error: '', success: '' })
    try {
      const res = await seedSimulationAreas(
        selectedAreas.map(({ name, lat, lng, radiusKm, teachers, students, pairedCount }) => ({
          name,
          lat,
          lng,
          radiusKm: Number(radiusKm) || 1.5,
          teachers: Number(teachers) || 0,
          students: Number(students) || 0,
          pairedCount: Number(pairedCount) || 0,
        })),
      )
      setMsg({ error: '', success: res?.message || 'Simulation data generated.' })
      await loadStatus()
    } catch (e) {
      setMsg({ error: e.message || 'Failed to generate simulation data.', success: '' })
    } finally {
      setBusy(false)
    }
  }

  const handleWipe = async () => {
    if (confirmText !== 'DELETE_SIM_DATA') return
    setBusy(true)
    setMsg({ error: '', success: '' })
    try {
      const res = await wipeSimulationData(confirmText)
      setWipeOpen(false)
      setConfirmText('')
      setMsg({ error: '', success: res?.message || 'All simulation data wiped.' })
      await loadStatus()
    } catch (e) {
      setMsg({ error: e.message || 'Failed to wipe simulation data.', success: '' })
    } finally {
      setBusy(false)
    }
  }

  const totals = status?.totals || {}

  return (
    <div className="page__section" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FlaskConical size={22} color="#338A84" /> Simulation Lab
            <Badge size="sm" variant="info">Super Admin Only</Badge>
          </h1>
          <p className="page__description">
            Generate area-wise paired Patna ecosystems (`sim.*@wellfind.sim`, `900000XXXX`). Zero real SMS/Push/Razorpay calls.
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8 }}>
          <Button
            variant="outline"
            style={{ border: '1px solid var(--color-border, #cbd5e1)', borderRadius: 10 }}
            onClick={loadStatus}
            disabled={loading || busy}
          >
            <RefreshCw size={14} /> Refresh
          </Button>
          <Button onClick={handleGenerate} loading={busy} disabled={!selectedAreas.length}>
            Generate Selected Areas ({selectedAreas.length})
          </Button>
        </div>
      </header>

      <Notice error={msg.error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />

      {/* Section 2: Live Status Summary */}
      <div className="wf-stat-grid">
        {[
          { label: 'Sim Teachers', value: totals.teachers ?? 0 },
          { label: 'Sim Students / Parents', value: totals.students ?? 0 },
          { label: 'Paired Smart Tuitions', value: totals.pairedSmartTuitions ?? 0, accent: true },
          { label: 'Vacant Map Dots', value: totals.vacantMapDots ?? 0 },
          { label: 'Sessions / Tests', value: `${totals.sessions ?? 0} / ${totals.tests ?? 0}` },
        ].map((k) => (
          <Card key={k.label} style={{ padding: 15 }}>
            <div className="wf-muted" style={{ fontSize: 12 }}>{k.label}</div>
            <div
              style={{
                fontSize: 22,
                fontWeight: 700,
                marginTop: 4,
                color: k.accent ? 'var(--color-primary, #338a84)' : 'inherit',
              }}
            >
              {loading ? '…' : k.value}
            </div>
          </Card>
        ))}
      </div>

      {/* Section 1: Multi-Area Configurator */}
      <Card style={{ overflow: 'hidden' }}>
        <div className="wf-cardhead">
          <h3>Multi-Area Configurator (Patna Localities)</h3>
          <span className="wf-muted" style={{ fontSize: 12 }}>
            Queued: {totalReqTeachers} teachers · {totalReqStudents} students ({totalReqPaired} paired, {Math.max(0, totalReqStudents - totalReqPaired)} vacant)
          </span>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="table" style={{ width: '100%', borderCollapse: 'collapse', minWidth: 740 }}>
            <thead>
              <tr style={{ background: 'var(--color-surface-2, #f8fafc)' }}>
                <th style={{ padding: '10px 16px', textAlign: 'left', fontSize: 12, width: 42 }}>On</th>
                <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: 12 }}>Locality &amp; Coords</th>
                <th style={{ padding: '10px 10px', textAlign: 'left', fontSize: 12, width: 110 }}>Teachers</th>
                <th style={{ padding: '10px 10px', textAlign: 'left', fontSize: 12, width: 125 }}>Parents/Students</th>
                <th style={{ padding: '10px 10px', textAlign: 'left', fontSize: 12, width: 130 }}>Paired Smart</th>
                <th style={{ padding: '10px 16px', textAlign: 'left', fontSize: 12, width: 115 }}>Radius (km)</th>
              </tr>
            </thead>
            <tbody>
              {areas.map((a) => (
                <tr key={a.key} style={{ opacity: a.enabled ? 1 : 0.6 }}>
                  <td style={{ padding: '10px 16px', borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>
                    <input
                      type="checkbox"
                      checked={a.enabled}
                      onChange={(e) => updateArea(a.key, { enabled: e.target.checked })}
                      aria-label={`Enable ${a.name}`}
                      style={{ width: 16, height: 16, accentColor: '#338A84', cursor: 'pointer' }}
                    />
                  </td>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700 }}>{a.name}</div>
                    <div className="wf-muted" style={{ fontSize: 11.5 }}>{a.lat.toFixed(4)}, {a.lng.toFixed(4)}</div>
                  </td>
                  <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>
                    <input
                      type="number"
                      min={0}
                      max={25}
                      className={inputCls}
                      value={a.teachers}
                      onChange={(e) => updateArea(a.key, { teachers: e.target.value })}
                    />
                  </td>
                  <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>
                    <input
                      type="number"
                      min={0}
                      max={40}
                      className={inputCls}
                      value={a.students}
                      onChange={(e) => updateArea(a.key, { students: e.target.value })}
                    />
                  </td>
                  <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>
                    <input
                      type="number"
                      min={0}
                      max={Number(a.students) || 0}
                      className={inputCls}
                      value={a.pairedCount}
                      onChange={(e) => updateArea(a.key, { pairedCount: e.target.value })}
                    />
                  </td>
                  <td style={{ padding: '8px 16px', borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>
                    <input
                      type="number"
                      min={0.3}
                      max={10}
                      step={0.1}
                      className={inputCls}
                      value={a.radiusKm}
                      onChange={(e) => updateArea(a.key, { radiusKm: e.target.value })}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Per-Area Breakdown */}
      {(status?.byArea || []).length > 0 && (
        <Card style={{ overflow: 'hidden' }}>
          <div className="wf-cardhead">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Users size={15} /> Live Simulation Breakdown by Area
            </h3>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--color-surface-2, #f8fafc)' }}>
                  <th style={{ padding: '9px 16px', textAlign: 'left', fontSize: 12 }}>Area</th>
                  <th style={{ padding: '9px 12px', textAlign: 'left', fontSize: 12 }}>Teachers</th>
                  <th style={{ padding: '9px 12px', textAlign: 'left', fontSize: 12 }}>Students</th>
                  <th style={{ padding: '9px 12px', textAlign: 'left', fontSize: 12 }}>Paired Smart</th>
                  <th style={{ padding: '9px 16px', textAlign: 'left', fontSize: 12 }}>Vacant Dots</th>
                </tr>
              </thead>
              <tbody>
                {status.byArea.map((row) => (
                  <tr key={row.area}>
                    <td style={{ padding: '9px 16px', fontWeight: 600, fontSize: 13, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>{row.area}</td>
                    <td style={{ padding: '9px 12px', fontSize: 13, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>{row.teachers}</td>
                    <td style={{ padding: '9px 12px', fontSize: 13, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>{row.students}</td>
                    <td style={{ padding: '9px 12px', fontSize: 13, fontWeight: 700, color: 'var(--color-primary, #338a84)', borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>{row.paired}</td>
                    <td style={{ padding: '9px 16px', fontSize: 13, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>{row.vacant}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Section 3: Fixed Test Login Credentials Card */}
      <Card style={{ padding: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <KeyRound size={16} color="#338A84" />
          <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Test Login Credentials (Two-Sided App Testing)</h3>
        </div>
        {(status?.credentials || []).length === 0 ? (
          <p className="wf-muted" style={{ margin: 0, fontSize: 13 }}>
            Generate at least one area with paired Smart Tuitions to view ready-to-use Teacher &amp; Parent login pairs.
          </p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 12 }}>
            {status.credentials.map((c, idx) => (
              <div
                key={`${c.teacherEmail}-${c.parentEmail}`}
                style={{
                  border: '1px solid var(--color-border, #e2e8f0)',
                  borderRadius: 12,
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  background: 'var(--color-surface-2, #f8fafc)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 13 }}>Pair #{idx + 1} · {c.area}</strong>
                  <Badge size="sm" variant="success">{c.board} · {c.studentClass}</Badge>
                </div>
                <div style={{ fontSize: 12 }}>
                  <div className="wf-muted" style={{ marginBottom: 3 }}>Teacher Login:</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    <CopyPill value={c.teacherEmail} label="teacher email" />
                    <CopyPill value={c.teacherPhone} label="teacher phone" />
                  </div>
                </div>
                <div style={{ fontSize: 12 }}>
                  <div className="wf-muted" style={{ marginBottom: 3 }}>Parent / Student Login:</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    <CopyPill value={c.parentEmail} label="parent email" />
                    <CopyPill value={c.parentPhone} label="parent phone" />
                  </div>
                </div>
                <div style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="wf-muted">Password:</span>
                  <CopyPill value={c.password} label="password" />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Section 4: Danger Zone */}
      <Card style={{ padding: 18, borderColor: 'rgba(220, 38, 38, 0.35)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0, color: '#dc2626', display: 'flex', alignItems: 'center', gap: 6 }}>
              <ShieldAlert size={16} /> Danger Zone — Simulation Cleanup
            </h3>
            <p className="wf-muted" style={{ margin: '4px 0 0', fontSize: 12.5 }}>
              Deletes only `sim.*@wellfind.sim` users and their linked records in safe reverse dependency order. Real data is never touched.
            </p>
          </div>
          <Button
            variant="danger"
            disabled={busy || (totals.users ?? 0) === 0}
            onClick={() => { setConfirmText(''); setWipeOpen(true) }}
          >
            <Trash2 size={14} /> Wipe All Simulation Data
          </Button>
        </div>
      </Card>

      {wipeOpen && (
        <Modal
          title="Confirm Simulation Wipe"
          description="Type DELETE_SIM_DATA below to permanently delete all simulation users and linked records."
          onClose={() => setWipeOpen(false)}
        >
          <input
            className={inputCls}
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="DELETE_SIM_DATA"
            autoFocus
          />
          <div className="wf-formfoot" style={{ marginTop: 14 }}>
            <Button variant="ghost" onClick={() => setWipeOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              loading={busy}
              disabled={confirmText !== 'DELETE_SIM_DATA'}
              onClick={handleWipe}
            >
              Delete All Sim Data
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
