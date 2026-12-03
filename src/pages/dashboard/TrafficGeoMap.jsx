import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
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

export default function TrafficGeoMap({ geography = [], cities = [], totalUsers = 0, loading = false }) {
  const [mapView, setMapView] = useState('india')
  const [listMode, setListMode] = useState('cities')
  const [activeKey, setActiveKey] = useState(null)
  const mapContainerRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const markersLayerRef = useRef(null)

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
        const ratio = item.users / maxUsers
        const r = Math.max(6, Math.min(20, 6 + Math.sqrt(ratio) * 14))
        const key = `${item.city || item.country}-${item.region}-${idx}`
        const name = item.city && item.city !== '(not set)' ? item.city : (item.region && item.region !== '(not set)' ? item.region : item.country)
        const subtitle = [item.region, item.country].filter((v) => v && v !== '(not set)' && v !== name).join(', ')
        return { ...item, key, name, subtitle, lat, lon, r }
      })
      .filter(Boolean)
  }, [mapView, validCities, validCountries])

  const selectedPoint = mapPoints.find((p) => p.key === activeKey) || mapPoints[0] || null
  const tableRows = listMode === 'cities' ? validCities : validCountries
  const maxRowUsers = Math.max(1, ...tableRows.map((r) => r.users ?? r.value ?? 0))

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return undefined
    const map = L.map(mapContainerRef.current, {
      center: [22.5, 80.5],
      zoom: 5,
      minZoom: 2,
      maxZoom: 14,
      worldCopyJump: true,
    })

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)

    const layer = L.layerGroup().addTo(map)
    mapInstanceRef.current = map
    markersLayerRef.current = layer

    return () => {
      map.remove()
      mapInstanceRef.current = null
      markersLayerRef.current = null
    }
  }, [])

  // Update map viewport when switching India Focus / World Map
  useEffect(() => {
    const map = mapInstanceRef.current
    if (!map) return
    if (mapView === 'india') {
      map.setView([22.5, 80.5], 4.6, { animate: true })
    } else {
      map.setView([20, 15], 2, { animate: true })
    }
  }, [mapView])

  // Render interactive circle markers on the Leaflet map
  useEffect(() => {
    const layer = markersLayerRef.current
    if (!layer) return
    layer.clearLayers()

    for (const pt of mapPoints) {
      const isSelected = selectedPoint?.key === pt.key
      const marker = L.circleMarker([pt.lat, pt.lon], {
        radius: pt.r,
        color: '#ffffff',
        weight: 2,
        fillColor: isSelected ? '#1f6feb' : '#10b981',
        fillOpacity: isSelected ? 0.92 : 0.78,
      })

      marker.bindTooltip(
        `<div style="font-size:12px;"><strong>${pt.name}</strong><br/>${fmt(pt.users)} users · ${fmt(pt.sessions)} sessions</div>`,
        { direction: 'top', offset: [0, -pt.r] },
      )
      marker.on('click', () => setActiveKey(pt.key))
      marker.addTo(layer)
    }
  }, [mapPoints, selectedPoint?.key])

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
          {/* Real Interactive Leaflet Map */}
          <div style={{ position: 'relative', background: '#f8fafc', border: '1px solid var(--color-border)', borderRadius: '10px', padding: '12px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '360px', gap: '10px' }}>
            <div
              ref={mapContainerRef}
              style={{ width: '100%', height: '310px', borderRadius: '8px', overflow: 'hidden', zIndex: 1 }}
              aria-label={mapView === 'india' ? 'India traffic map' : 'World traffic map'}
            />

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
                    onClick={() => {
                      if (matchingPin) {
                        setActiveKey(matchingPin.key)
                        mapInstanceRef.current?.setView([matchingPin.lat, matchingPin.lon], mapView === 'india' ? 6 : 4, { animate: true })
                      }
                    }}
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
