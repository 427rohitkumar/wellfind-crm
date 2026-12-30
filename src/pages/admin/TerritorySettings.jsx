import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, MapPin, Plus, Trash2 } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { ALL_INDIA_TERRITORY, useTerritory } from '@/context/TerritoryContext'
import { inputCls } from '@/pages/admin/useLoad'

const BIHAR_PRESETS = [
  { state: 'Bihar', district: 'Gaya', lat: 24.7955, lng: 85.0002, radiusKm: 30 },
  { state: 'Bihar', district: 'Muzaffarpur', lat: 26.1209, lng: 85.3647, radiusKm: 30 },
  { state: 'Bihar', district: 'Bhagalpur', lat: 25.2425, lng: 86.9842, radiusKm: 28 },
  { state: 'Bihar', district: 'Darbhanga', lat: 26.1542, lng: 85.8918, radiusKm: 25 },
  { state: 'Bihar', district: 'Purnia', lat: 25.7771, lng: 87.4753, radiusKm: 28 },
  { state: 'Jharkhand', district: 'Ranchi', lat: 23.3441, lng: 85.3096, radiusKm: 32 },
  { state: 'Uttar Pradesh', district: 'Lucknow', lat: 26.8467, lng: 80.9462, radiusKm: 35 },
]

const INDIAN_STATES = [
  'Bihar', 'Jharkhand', 'Uttar Pradesh', 'Delhi', 'West Bengal', 'Maharashtra',
  'Madhya Pradesh', 'Rajasthan', 'Gujarat', 'Karnataka', 'Telangana',
  'Tamil Nadu', 'Haryana', 'Punjab', 'Uttarakhand', 'Odisha', 'Assam',
]

export default function TerritorySettings() {
  const {
    territories,
    activeTerritoryId,
    setActiveTerritoryId,
    addTerritory,
    toggleTerritoryActive,
    deleteTerritory,
  } = useTerritory()

  const [country, setCountry] = useState('India')
  const [state, setState] = useState('Bihar')
  const [district, setDistrict] = useState('')
  const [lat, setLat] = useState('25.5941')
  const [lng, setLng] = useState('85.1376')
  const [radiusKm, setRadiusKm] = useState('30')
  const [msg, setMsg] = useState('')

  const grouped = useMemo(() => {
    const map = new Map()
    for (const t of territories) {
      const key = `${t.country} → ${t.state}`
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(t)
    }
    return Array.from(map.entries())
  }, [territories])

  const handleAdd = (e) => {
    e.preventDefault()
    if (!district.trim() || !state.trim()) {
      setMsg('Please enter both State and District name.')
      return
    }
    const created = addTerritory({
      country,
      state,
      district,
      lat: Number(lat) || 25.5941,
      lng: Number(lng) || 85.1376,
      radiusKm: Number(radiusKm) || 30,
      zoom: 12,
      active: true,
    })
    if (created) {
      setMsg(`Added territory: ${created.district}, ${created.state} (${created.country}).`)
      setDistrict('')
    }
  }

  const applyPreset = (p) => {
    setCountry('India')
    setState(p.state)
    setDistrict(p.district)
    setLat(String(p.lat))
    setLng(String(p.lng))
    setRadiusKm(String(p.radiusKm))
    setMsg('')
  }

  return (
    <div className="page__section" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Settings — Multi-Territory Management</h1>
          <p className="page__description">
            Manage Wellfind&apos;s geographic hierarchy (<strong>India → State → District</strong>). Switching the active territory in the top header filters the Location Map and dashboard focus.
          </p>
        </div>
        <div className="page__action">
          <Link to="/admin/locations" style={{ textDecoration: 'none' }}>
            <Button variant="outline" size="sm">Open Location Map →</Button>
          </Link>
        </div>
      </header>

      {/* Active Overview */}
      <Card style={{ padding: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--color-muted-foreground, #64748b)' }}>
              Active Territories Hierarchy
            </div>
            <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--color-foreground, #0f172a)', marginTop: 3 }}>
              {territories.length} District{territories.length === 1 ? '' : 's'} configured under India · Switch anytime from the top header
            </div>
          </div>
          <Button
            size="sm"
            variant={activeTerritoryId === ALL_INDIA_TERRITORY.id ? 'primary' : 'outline'}
            onClick={() => setActiveTerritoryId(ALL_INDIA_TERRITORY.id)}
          >
            {activeTerritoryId === ALL_INDIA_TERRITORY.id ? 'Viewing All India ✓' : 'View All India'}
          </Button>
        </div>
      </Card>

      {/* Territory List grouped by Country -> State */}
      <Card style={{ padding: 16 }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-foreground, #0f172a)', margin: '0 0 12px' }}>
          Configured Territories (District-Level)
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {grouped.map(([groupLabel, list]) => (
            <div key={groupLabel}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--color-primary, #338a84)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 8 }}>
                {groupLabel}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
                {list.map((t) => {
                  const isActive = activeTerritoryId === t.id
                  return (
                    <div
                      key={t.id}
                      style={{
                        padding: '13px 15px',
                        borderRadius: 12,
                        border: isActive ? '1.5px solid var(--color-primary, #338a84)' : '1px solid var(--color-border, #e2e8f0)',
                        background: isActive ? 'rgba(51, 138, 132, 0.08)' : 'var(--color-surface, #ffffff)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                          <MapPin size={15} color="var(--color-primary, #338a84)" />
                          <strong style={{ fontSize: 14.5, color: 'var(--color-foreground, #0f172a)' }}>{t.district}</strong>
                        </div>
                        <span
                          style={{
                            fontSize: 10.5,
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: 99,
                            background: t.active ? 'rgba(22, 163, 74, 0.14)' : 'var(--color-surface-3, #f1f5f9)',
                            color: t.active ? '#15803d' : 'var(--color-muted-foreground, #64748b)',
                          }}
                        >
                          {t.isDefault ? 'Launch Territory' : t.active ? 'Active' : 'Paused'}
                        </span>
                      </div>

                      <div style={{ fontSize: 12, color: 'var(--color-muted-foreground, #64748b)' }}>
                        {`${t.country} · ${t.state} · Radius ${t.radiusKm} km`}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--color-muted-foreground, #64748b)' }}>
                        {`Center: ${Number(t.lat).toFixed(4)}, ${Number(t.lng).toFixed(4)}`}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                        <Button
                          size="sm"
                          variant={isActive ? 'primary' : 'outline'}
                          onClick={() => setActiveTerritoryId(t.id)}
                          style={{ flex: 1 }}
                        >
                          {isActive ? <><Check size={13} style={{ marginRight: 4 }} />Active</> : 'Set Active'}
                        </Button>
                        {!t.isDefault && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => toggleTerritoryActive(t.id)}>
                              {t.active ? 'Pause' : 'Enable'}
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => deleteTerritory(t.id)} title="Remove territory">
                              <Trash2 size={13} color="#dc2626" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Add New Territory Form */}
      <Card style={{ padding: 16 }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-foreground, #0f172a)', margin: '0 0 6px' }}>
          Add New Territory (District)
        </h2>
        <p style={{ fontSize: 12.5, color: 'var(--color-muted-foreground, #64748b)', margin: '0 0 12px' }}>
          Ready for expansion! Pick a quick preset below or enter custom State, District &amp; GPS coordinates.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
          {BIHAR_PRESETS.map((p) => (
            <button
              key={`${p.state}-${p.district}`}
              type="button"
              onClick={() => applyPreset(p)}
              style={{
                padding: '4px 10px',
                borderRadius: 99,
                fontSize: 11.5,
                fontWeight: 600,
                cursor: 'pointer',
                border: '1px solid var(--color-border-strong, #cbd5e1)',
                background: 'var(--color-surface-2, #f8fafc)',
                color: 'var(--color-foreground, #334155)',
              }}
            >
              {`+ ${p.district} (${p.state})`}
            </button>
          ))}
        </div>

        <form onSubmit={handleAdd} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
          <div>
            <label style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-muted-foreground, #64748b)', display: 'block', marginBottom: 4 }}>Country</label>
            <input className={inputCls} value={country} onChange={(e) => setCountry(e.target.value)} readOnly />
          </div>
          <div>
            <label style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-muted-foreground, #64748b)', display: 'block', marginBottom: 4 }}>State</label>
            <select className={inputCls} value={state} onChange={(e) => setState(e.target.value)}>
              {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-muted-foreground, #64748b)', display: 'block', marginBottom: 4 }}>District Name</label>
            <input className={inputCls} value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="e.g. Gaya, Muzaffarpur" />
          </div>
          <div>
            <label style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-muted-foreground, #64748b)', display: 'block', marginBottom: 4 }}>Center Latitude</label>
            <input className={inputCls} type="number" step="0.0001" value={lat} onChange={(e) => setLat(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-muted-foreground, #64748b)', display: 'block', marginBottom: 4 }}>Center Longitude</label>
            <input className={inputCls} type="number" step="0.0001" value={lng} onChange={(e) => setLng(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-muted-foreground, #64748b)', display: 'block', marginBottom: 4 }}>Coverage Radius (km)</label>
            <input className={inputCls} type="number" min="5" max="200" value={radiusKm} onChange={(e) => setRadiusKm(e.target.value)} />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <Button type="submit" style={{ width: '100%' }}>
              <Plus size={14} style={{ marginRight: 5 }} />Add Territory
            </Button>
          </div>
        </form>

        {msg && (
          <div style={{ marginTop: 10, fontSize: 12.5, fontWeight: 600, color: 'var(--color-primary, #338a84)' }}>
            {msg}
          </div>
        )}
      </Card>
    </div>
  )
}
