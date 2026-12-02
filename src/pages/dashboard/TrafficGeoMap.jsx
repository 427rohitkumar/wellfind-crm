import { useMemo, useState } from 'react'
import { Globe2, MapPin, Users } from 'lucide-react'
import { Badge, Card, CardBody, CardHeader } from '../../components/ui'

const numberFormat = new Intl.NumberFormat('en-IN')
const fmt = (n) => numberFormat.format(Math.round(Number(n) || 0))

// Lat/Lon coordinates [lat, lon] for countries (by ISO alpha-2 code) and major cities.
const COUNTRY_COORDS = {
  IN: [22.5, 79.0], US: [39.8, -98.6], GB: [54.0, -2.5], CA: [56.1, -106.3],
  AU: [-25.3, 133.8], AE: [24.2, 54.4], SG: [1.35, 103.8], DE: [51.2, 10.4],
  FR: [46.2, 2.2], JP: [36.2, 138.3], CN: [35.9, 104.2], BR: [-14.2, -51.9],
  RU: [61.5, 105.3], NP: [28.4, 84.1], BD: [23.7, 90.4], PK: [30.4, 69.3],
  LK: [7.9, 80.7], SA: [23.9, 45.1], QA: [25.3, 51.2], MY: [4.2, 101.9],
  ID: [-0.8, 113.9], NL: [52.1, 5.3], IT: [41.9, 12.6], ES: [40.5, -3.7],
  SE: [60.1, 18.6], CH: [46.8, 8.2], IE: [53.4, -8.2], KR: [35.9, 127.8],
  ZA: [-30.6, 22.9], NG: [9.1, 8.7], KE: [-0.02, 37.9], NZ: [-40.9, 174.9],
}

const CITY_COORDS = {
  patna: [25.59, 85.14], gaya: [24.80, 85.00], muzaffarpur: [26.12, 85.39],
  bhagalpur: [25.24, 86.98], darbhanga: [26.15, 85.90], purnia: [25.78, 87.48],
  ranchi: [23.34, 85.31], jamshedpur: [22.80, 86.20], dhanbad: [23.80, 86.43],
  kolkata: [22.57, 88.36], delhi: [28.61, 77.21], 'new delhi': [28.61, 77.21],
  noida: [28.54, 77.39], gurugram: [28.46, 77.03], gurgaon: [28.46, 77.03],
  faridabad: [28.41, 77.32], ghaziabad: [28.67, 77.45], lucknow: [26.85, 80.95],
  kanpur: [26.45, 80.33], varanasi: [25.32, 82.97], prayagraj: [25.44, 81.85],
  allahabad: [25.44, 81.85], agra: [27.18, 78.01], jaipur: [26.91, 75.79],
  chandigarh: [30.73, 76.78], mumbai: [19.08, 72.88], pune: [18.52, 73.86],
  nagpur: [21.15, 79.09], ahmedabad: [23.02, 72.57], surat: [21.17, 72.83],
  bengaluru: [12.97, 77.59], bangalore: [12.97, 77.59], hyderabad: [17.39, 78.49],
  chennai: [13.08, 80.27], kochi: [9.93, 76.27], bhopal: [23.26, 77.41],
  indore: [22.72, 75.86], bhubaneswar: [20.30, 85.82], guwahati: [26.14, 91.74],
  singapore: [1.35, 103.82], dubai: [25.20, 55.27], london: [51.51, -0.13],
  'new york': [40.71, -74.01], toronto: [43.65, -79.38], sydney: [-33.87, 151.21],
  ashburn: [39.04, -77.49], 'san jose': [37.34, -121.89], frankfurt: [50.11, 8.68],
}

const REGION_COORDS = {
  bihar: [25.6, 85.3], jharkhand: [23.6, 85.3], 'uttar pradesh': [27.1, 80.9],
  'west bengal': [22.9, 87.8], delhi: [28.6, 77.2], maharashtra: [19.7, 75.7],
  karnataka: [14.5, 75.7], telangana: [17.8, 79.1], 'tamil nadu': [11.1, 78.6],
  gujarat: [22.3, 71.2], rajasthan: [27.0, 74.2], 'madhya pradesh': [23.5, 78.0],
  haryana: [29.0, 76.1], punjab: [31.1, 75.3], odisha: [20.9, 85.1], assam: [26.2, 92.9],
}

function hashJitter(label) {
  let h = 0
  for (let i = 0; i < label.length; i += 1) h = ((h << 5) - h + label.charCodeAt(i)) | 0
  return [((h % 7) - 3) * 0.35, (((h >> 3) % 7) - 3) * 0.35]
}

function resolveCoords(item) {
  const cityKey = String(item.city || '').trim().toLowerCase()
  if (cityKey && cityKey !== '(not set)' && CITY_COORDS[cityKey]) return CITY_COORDS[cityKey]
  const regKey = String(item.region || '').trim().toLowerCase()
  if (regKey && REGION_COORDS[regKey]) {
    const [dLat, dLon] = hashJitter(cityKey || regKey)
    return [REGION_COORDS[regKey][0] + dLat, REGION_COORDS[regKey][1] + dLon]
  }
  const code = String(item.countryCode || '').trim().toUpperCase()
  if (code && COUNTRY_COORDS[code]) {
    if (!item.city) return COUNTRY_COORDS[code]
    const [dLat, dLon] = hashJitter(cityKey || item.country || code)
    return [COUNTRY_COORDS[code][0] + dLat, COUNTRY_COORDS[code][1] + dLon]
  }
  return null
}

// Equirectangular projection helpers
const projectWorld = (lat, lon) => [((lon + 180) / 360) * 1000, ((90 - lat) / 180) * 500]
const projectIndia = (lat, lon) => [((lon - 67) / 31) * 460, ((38 - lat) / 32) * 500]

// Simplified continent silhouettes (equirectangular 1000x500)
const WORLD_CONTINENTS = [
  // North America
  'M 95,70 L 220,55 L 305,75 L 325,115 L 270,155 L 245,205 L 210,225 L 185,195 L 155,155 L 105,120 Z',
  // South America
  'M 255,235 L 320,245 L 355,295 L 325,375 L 285,435 L 265,425 L 270,355 L 245,290 Z',
  // Europe
  'M 465,70 L 560,65 L 590,105 L 555,145 L 495,148 L 460,125 Z',
  // Africa
  'M 455,160 L 545,158 L 595,215 L 575,310 L 535,380 L 495,370 L 470,295 L 445,220 Z',
  // Asia
  'M 565,65 L 810,60 L 875,110 L 840,175 L 780,215 L 725,245 L 680,225 L 620,185 L 570,145 Z',
  // Australia
  'M 775,305 L 865,295 L 890,355 L 845,395 L 780,375 Z',
]

// Simplified India silhouette in lon [67..98], lat [6..38] -> 460x500
const INDIA_OUTLINE =
  'M 135,28 L 185,18 L 225,52 L 195,95 L 215,135 L 270,162 L 335,168 L 385,145 L 420,170 L 395,215 L 350,215 L 330,240 L 285,295 L 235,365 L 195,435 L 172,480 L 145,445 L 118,370 L 95,295 L 55,248 L 30,210 L 75,175 L 95,120 L 125,75 Z'

export default function TrafficGeoMap({ geography = [], cities = [], totalUsers = 0, loading = false }) {
  const [mapView, setMapView] = useState('india')
  const [listMode, setListMode] = useState('cities')
  const [activeKey, setActiveKey] = useState(null)

  const validCountries = useMemo(
    () => geography.filter((g) => g.label && g.label !== 'No data' && g.value > 0),
    [geography],
  )
  const validCities = useMemo(
    () => cities.filter((c) => c.city && c.users > 0),
    [cities],
  )

  const mapPoints = useMemo(() => {
    const source = mapView === 'india'
      ? validCities.filter((c) => !c.countryCode || c.countryCode.toUpperCase() === 'IN' || c.country === 'India')
      : (validCities.length ? validCities : validCountries.map((g) => ({
        city: '',
        region: '',
        country: g.label,
        countryCode: g.countryCode,
        users: g.value,
        sessions: g.sessions || 0,
      })))

    const maxUsers = Math.max(1, ...source.map((s) => s.users))
    return source
      .map((item, idx) => {
        const coords = resolveCoords(item)
        if (!coords) return null
        const [lat, lon] = coords
        if (mapView === 'india' && (lat < 6 || lat > 38 || lon < 67 || lon > 98)) return null
        const [x, y] = mapView === 'india' ? projectIndia(lat, lon) : projectWorld(lat, lon)
        const ratio = item.users / maxUsers
        const r = Math.max(5, Math.min(20, 5 + Math.sqrt(ratio) * 15))
        const key = `${item.city || item.country}-${item.region}-${idx}`
        const name = item.city && item.city !== '(not set)' ? item.city : (item.region && item.region !== '(not set)' ? item.region : item.country)
        const subtitle = [item.region, item.country].filter((v) => v && v !== '(not set)' && v !== name).join(', ')
        return { ...item, key, name, subtitle, x, y, r }
      })
      .filter(Boolean)
  }, [mapView, validCities, validCountries])

  const selectedPoint = mapPoints.find((p) => p.key === activeKey) || mapPoints[0] || null
  const tableRows = listMode === 'cities' ? validCities : validCountries
  const maxRowUsers = Math.max(1, ...tableRows.map((r) => r.users ?? r.value ?? 0))

  return (
    <Card className="website-analytics-card website-analytics__wide">
      <CardHeader>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', width: '100%' }}>
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Globe2 size={18} style={{ color: 'var(--color-primary)' }} />
              Traffic Geography Map
            </h2>
            <p>Live visitor locations from Google Analytics 4 — switch between India city view and World view.</p>
          </div>
          <div style={{ display: 'flex', gap: '6px', background: 'var(--color-surface-2)', padding: '4px', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
            {[
              { id: 'india', label: 'India Focus' },
              { id: 'world', label: 'World Map' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => { setMapView(tab.id); setActiveKey(null) }}
                style={{
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: 600,
                  borderRadius: '6px',
                  border: 0,
                  cursor: 'pointer',
                  background: mapView === tab.id ? 'var(--color-primary)' : 'transparent',
                  color: mapView === tab.id ? '#fff' : 'var(--color-muted-foreground)',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardBody>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.45fr) minmax(260px, 1fr)', gap: '16px', alignItems: 'stretch' }}>
          {/* Interactive SVG Map */}
          <div style={{ position: 'relative', background: '#f8fafc', border: '1px solid var(--color-border)', borderRadius: '10px', padding: '12px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '340px' }}>
            <svg
              viewBox={mapView === 'india' ? '0 0 460 500' : '0 0 1000 500'}
              style={{ width: '100%', height: mapView === 'india' ? '310px' : '290px', display: 'block' }}
              role="img"
              aria-label={mapView === 'india' ? 'India traffic map' : 'World traffic map'}
            >
              {/* Subtle grid */}
              {[0.25, 0.5, 0.75].map((f) => (
                <g key={f} stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 4">
                  <line x1="0" y1={(mapView === 'india' ? 500 : 500) * f} x2={mapView === 'india' ? 460 : 1000} y2={(mapView === 'india' ? 500 : 500) * f} />
                  <line x1={(mapView === 'india' ? 460 : 1000) * f} y1="0" x2={(mapView === 'india' ? 460 : 1000) * f} y2="500" />
                </g>
              ))}

              {/* Landmass */}
              {mapView === 'india' ? (
                <path d={INDIA_OUTLINE} fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.8" strokeLinejoin="round" />
              ) : (
                WORLD_CONTINENTS.map((d, i) => (
                  <path key={i} d={d} fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="1.2" strokeLinejoin="round" />
                ))
              )}

              {/* Traffic pins */}
              {mapPoints.map((pt) => {
                const isSelected = selectedPoint?.key === pt.key
                return (
                  <g
                    key={pt.key}
                    transform={`translate(${pt.x}, ${pt.y})`}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setActiveKey(pt.key)}
                    onClick={() => setActiveKey(pt.key)}
                  >
                    <circle r={pt.r * 1.55} fill={isSelected ? 'rgba(31, 111, 235, 0.24)' : 'rgba(16, 185, 129, 0.18)'} />
                    <circle
                      r={pt.r}
                      fill={isSelected ? '#1f6feb' : '#10b981'}
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    {(isSelected || pt.r >= 10) && (
                      <text
                        y={-pt.r - 5}
                        textAnchor="middle"
                        fontSize={mapView === 'india' ? '11' : '12'}
                        fontWeight="600"
                        fill="#0f172a"
                      >
                        {pt.name} ({fmt(pt.users)})
                      </text>
                    )}
                  </g>
                )
              })}
            </svg>

            {/* Bottom info bar */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px', paddingTop: '10px', borderTop: '1px solid #e2e8f0', fontSize: '12px' }}>
              {selectedPoint ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#0f172a', fontWeight: 600 }}>
                    <MapPin size={14} style={{ color: '#1f6feb' }} />
                    <span>{selectedPoint.name}</span>
                    {selectedPoint.subtitle && <span style={{ color: '#64748b', fontWeight: 400 }}>· {selectedPoint.subtitle}</span>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: '#334155' }}>
                    <span><strong>{fmt(selectedPoint.users)}</strong> users</span>
                    <span><strong>{fmt(selectedPoint.sessions)}</strong> sessions</span>
                    {totalUsers > 0 && (
                      <Badge variant="success" size="sm">
                        {((selectedPoint.users / totalUsers) * 100).toFixed(1)}% share
                      </Badge>
                    )}
                  </div>
                </>
              ) : (
                <span style={{ color: '#64748b' }}>
                  {loading ? 'Loading location data from Google Analytics 4…' : 'No location coordinates available for this period yet.'}
                </span>
              )}
            </div>
          </div>

          {/* Ranked Locations Breakdown */}
          <div style={{ border: '1px solid var(--color-border)', borderRadius: '10px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px', minHeight: '340px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-foreground)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Users size={14} style={{ color: 'var(--color-primary)' }} />
                Top Locations
              </span>
              <div style={{ display: 'flex', gap: '4px', background: 'var(--color-surface-2)', padding: '2px', borderRadius: '6px' }}>
                {[
                  { id: 'cities', label: `Cities (${validCities.length})` },
                  { id: 'countries', label: `Countries (${validCountries.length})` },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setListMode(m.id)}
                    style={{
                      padding: '4px 8px',
                      fontSize: '11px',
                      fontWeight: 600,
                      borderRadius: '4px',
                      border: 0,
                      cursor: 'pointer',
                      background: listMode === m.id ? 'var(--color-surface)' : 'transparent',
                      color: listMode === m.id ? 'var(--color-foreground)' : 'var(--color-muted-foreground)',
                    }}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', overflowY: 'auto', maxHeight: '285px', paddingRight: '4px' }}>
              {tableRows.length === 0 && (
                <div style={{ color: 'var(--color-muted-foreground)', fontSize: '12px', padding: '24px 0', textAlign: 'center' }}>
                  No {listMode} data recorded for this period.
                </div>
              )}
              {tableRows.map((row, idx) => {
                const users = row.users ?? row.value ?? 0
                const sessions = row.sessions ?? 0
                const label = listMode === 'cities'
                  ? (row.city === '(not set)' ? (row.region || row.country || 'Unknown') : row.city)
                  : row.label
                const sub = listMode === 'cities'
                  ? [row.region, row.country].filter((v) => v && v !== '(not set)' && v !== label).join(', ')
                  : (row.countryCode || '')
                const pct = Math.min(100, Math.round((users / maxRowUsers) * 100))
                const matchingPin = mapPoints.find((p) => p.name === label && (!row.region || p.region === row.region))

                return (
                  <button
                    key={`${label}-${idx}`}
                    type="button"
                    onClick={() => { if (matchingPin) setActiveKey(matchingPin.key) }}
                    style={{
                      textAlign: 'left',
                      background: matchingPin && selectedPoint?.key === matchingPin.key ? 'rgba(31, 111, 235, 0.06)' : 'transparent',
                      border: '1px solid var(--color-border)',
                      borderRadius: '8px',
                      padding: '8px 10px',
                      cursor: matchingPin ? 'pointer' : 'default',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', fontSize: '12px' }}>
                      <span style={{ fontWeight: 600, color: 'var(--color-foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {idx + 1}. {label}
                        {sub && <span style={{ color: 'var(--color-muted-foreground)', fontWeight: 400, marginLeft: '5px', fontSize: '11px' }}>({sub})</span>}
                      </span>
                      <span style={{ whiteSpace: 'nowrap', fontSize: '11px', color: 'var(--color-foreground)' }}>
                        <strong>{fmt(users)}</strong> users · {fmt(sessions)} sess.
                      </span>
                    </div>
                    <div style={{ marginTop: '6px', height: '5px', borderRadius: '999px', background: 'var(--color-surface-2)', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: 'var(--color-primary)', borderRadius: '999px' }} />
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </CardBody>
    </Card>
  )
}
