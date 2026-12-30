import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  Crosshair,
  GraduationCap,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { useTerritory } from '@/context/TerritoryContext'
import { Notice } from '@/pages/admin/adminUi'
import { pillBtnStyle, tdStyle, thStyle } from '@/pages/admin/model2Styles'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { getModel2Locations } from '@/services/adminApi'

const PATNA_CENTER = [25.5941, 85.1376]
const INDIA_BOUNDS = L.latLngBounds([6.2, 67.5], [37.5, 98.0])

const ROLE_COLORS = {
  T: '#338a84', // Teacher — Brand Teal
  P: '#0284c7', // Parent — Blue
  S: '#d97706', // Student — Amber
}

function makeMarkerIcon(kind, active) {
  const bg = ROLE_COLORS[kind] || '#338a84'
  const ring = active ? '#ffffff' : '#cbd5e1'
  const opacity = active ? '1' : '0.72'
  return L.divIcon({
    className: 'wf-loc-pin-wrap',
    html: `<div style="
      width: 28px;
      height: 28px;
      border-radius: 999px;
      background: ${bg};
      border: 2.5px solid ${ring};
      color: #ffffff;
      font-size: 12px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 3px 10px rgba(0,0,0,0.32);
      opacity: ${opacity};
    ">${kind}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  })
}

function KpiTile({ label, value, sub, dot = '#338a84' }) {
  return (
    <div
      style={{
        background: 'var(--color-surface, #ffffff)',
        border: '1px solid var(--color-border, #e2e8f0)',
        borderRadius: 12,
        padding: '13px 15px',
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ width: 7, height: 7, borderRadius: 99, background: dot }} />
        <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-muted-foreground, #64748b)' }}>{label}</span>
      </div>
      <span style={{ fontSize: 21, fontWeight: 800, color: 'var(--color-foreground, #0f172a)', lineHeight: 1.2 }}>{value}</span>
      {sub ? <span style={{ fontSize: 11, color: 'var(--color-muted-foreground, #64748b)' }}>{sub}</span> : null}
    </div>
  )
}

const BOUNDARY_CACHE_PREFIX = 'wf_geo_boundary_'

function pointInRing(lat, lng, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0]
    const yi = ring[i][1]
    const xj = ring[j][0]
    const yj = ring[j][1]
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi
    if (intersect) inside = !inside
  }
  return inside
}

function pointInGeoJson(lat, lng, geometry) {
  if (!geometry) return true
  if (geometry.type === 'Polygon') {
    const rings = geometry.coordinates
    if (!Array.isArray(rings) || rings.length === 0) return false
    if (!pointInRing(lat, lng, rings[0])) return false
    for (let i = 1; i < rings.length; i++) {
      if (pointInRing(lat, lng, rings[i])) return false
    }
    return true
  }
  if (geometry.type === 'MultiPolygon') {
    for (const poly of geometry.coordinates || []) {
      if (pointInGeoJson(lat, lng, { type: 'Polygon', coordinates: poly })) return true
    }
    return false
  }
  return true
}

function buildInverseMaskLatLngs(geometry) {
  const outer = [
    [-90, -180],
    [-90, 180],
    [90, 180],
    [90, -180],
  ]
  const holes = []
  if (geometry?.type === 'Polygon' && Array.isArray(geometry.coordinates?.[0])) {
    holes.push(geometry.coordinates[0].map(([lng, lat]) => [lat, lng]))
  } else if (geometry?.type === 'MultiPolygon') {
    for (const poly of geometry.coordinates || []) {
      if (Array.isArray(poly?.[0])) {
        holes.push(poly[0].map(([lng, lat]) => [lat, lng]))
      }
    }
  }
  return [outer, ...holes]
}

async function fetchDistrictBoundary(territory) {
  if (!territory || territory.isAll) return null
  const cacheKey = `${BOUNDARY_CACHE_PREFIX}${territory.id}`
  try {
    const cached = localStorage.getItem(cacheKey)
    if (cached) {
      const parsed = JSON.parse(cached)
      if (parsed?.geometry?.type === 'Polygon' || parsed?.geometry?.type === 'MultiPolygon') {
        return parsed.geometry
      }
    }
  } catch {
    // ignore storage errors
  }

  const query = encodeURIComponent(`${territory.district} district, ${territory.state}, ${territory.country || 'India'}`)
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${query}&format=geojson&polygon_geojson=1&limit=1`,
    { headers: { Accept: 'application/json' } },
  )
  if (!res.ok) return null
  const json = await res.json()
  const feat = json?.features?.[0]
  const geom = feat?.geometry
  if (geom && (geom.type === 'Polygon' || geom.type === 'MultiPolygon')) {
    try {
      localStorage.setItem(cacheKey, JSON.stringify({ geometry: geom }))
    } catch {
      // ignore storage quota errors
    }
    return geom
  }
  return null
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export default function LocationMap() {
  const navigate = useNavigate()
  const { activeTerritory, isInActiveTerritory } = useTerritory()
  const { data, loading, error, reload } = useLoad(() => getModel2Locations(), [])

  const [roleFilter, setRoleFilter] = useState('ALL') // ALL | T | P | S
  const [statusFilter, setStatusFilter] = useState('all') // all | active | inactive
  const [planFilter, setPlanFilter] = useState('all') // all | smart | base | none
  const [genderFilter, setGenderFilter] = useState('all') // all | male | female
  const [expFilter, setExpFilter] = useState('all') // all | 0-1 | 2-4 | 5+
  const [classFilter, setClassFilter] = useState('all')
  const [boardFilter, setBoardFilter] = useState('all')
  const [localityFilter, setLocalityFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [showDensity, setShowDensity] = useState(true)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [mapMode, setMapMode] = useState('satellite') // satellite (default) | street
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [fsAreaMenuOpen, setFsAreaMenuOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const refreshTimerRef = useRef(null)
  const filterPopoverRef = useRef(null)
  const fsAreaMenuRef = useRef(null)

  useEffect(() => () => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current)
  }, [])

  const handleRefresh = () => {
    if (refreshing || loading) return
    setRefreshing(true)
    Promise.resolve(reload()).finally(() => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current)
      refreshTimerRef.current = setTimeout(() => setRefreshing(false), 650)
    })
  }

  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const tileLayerRef = useRef(null)
  const labelsLayerRef = useRef(null)
  const boundaryLayerRef = useRef(null)
  const markersLayerRef = useRef(null)
  const densityLayerRef = useRef(null)
  const [boundaryGeom, setBoundaryGeom] = useState(null)
  const [boundaryLoadedFor, setBoundaryLoadedFor] = useState(null)

  const points = useMemo(() => (Array.isArray(data?.points) ? data.points : []), [data])
  const unpinned = data?.unpinnedCounts || { teachers: 0, parents: 0, students: 0 }
  const opts = data?.filterOptions || { localities: [], classes: [], boards: [] }

  const activeBoundary = boundaryLoadedFor === activeTerritory?.id ? boundaryGeom : null

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return points.filter((p) => {
      if (activeTerritory && !activeTerritory.isAll) {
        if (activeBoundary) {
          if (!pointInGeoJson(p.lat, p.lng, activeBoundary)) return false
        } else if (!isInActiveTerritory(p.lat, p.lng)) {
          return false
        }
      }
      if (roleFilter !== 'ALL' && p.kind !== roleFilter) return false
      if (statusFilter === 'active' && !p.active) return false
      if (statusFilter === 'inactive' && p.active) return false
      if (planFilter !== 'all' && p.planMode !== planFilter) return false
      if (genderFilter !== 'all' && p.gender !== genderFilter) return false
      if (expFilter !== 'all') {
        if (p.kind !== 'T') return false
        const yrs = Number(p.experienceYears || 0)
        if (expFilter === '0-1' && yrs > 1) return false
        if (expFilter === '2-4' && (yrs < 2 || yrs > 4)) return false
        if (expFilter === '5+' && yrs < 5) return false
      }
      if (classFilter !== 'all' && !p.classes.some((c) => c.toLowerCase() === classFilter.toLowerCase())) return false
      if (boardFilter !== 'all' && !p.boards.some((b) => b.toLowerCase() === boardFilter.toLowerCase())) return false
      if (localityFilter !== 'all' && p.locality !== localityFilter) return false
      if (q) {
        const hay = `${p.name} ${p.phone} ${p.locality} ${p.primarySubject}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [points, activeTerritory, activeBoundary, isInActiveTerritory, roleFilter, statusFilter, planFilter, genderFilter, expFilter, classFilter, boardFilter, localityFilter, search])

  const counts = useMemo(() => {
    let T = 0
    let P = 0
    let S = 0
    let smart = 0
    let base = 0
    let active = 0
    for (const p of filtered) {
      if (p.kind === 'T') T += 1
      else if (p.kind === 'P') P += 1
      else if (p.kind === 'S') S += 1
      if (p.planMode === 'smart') smart += 1
      else if (p.planMode === 'base') base += 1
      if (p.active) active += 1
    }
    return { total: filtered.length, T, P, S, smart, base, active }
  }, [filtered])

  const areaDensity = useMemo(() => {
    const map = new Map()
    for (const p of filtered) {
      const key = p.locality || 'Unknown Area'
      if (!map.has(key)) {
        map.set(key, { locality: key, T: 0, P: 0, S: 0, smart: 0, base: 0, total: 0, latSum: 0, lngSum: 0 })
      }
      const row = map.get(key)
      row[p.kind] += 1
      row.total += 1
      if (p.planMode === 'smart') row.smart += 1
      if (p.planMode === 'base') row.base += 1
      row.latSum += p.lat
      row.lngSum += p.lng
    }
    return Array.from(map.values())
      .map((r) => ({ ...r, lat: r.latSum / r.total, lng: r.lngSum / r.total }))
      .sort((a, b) => b.total - a.total)
  }, [filtered])

  // Initialize Leaflet Map once
  useEffect(() => {
    const container = mapContainerRef.current
    if (!container || mapRef.current) return undefined

    const map = L.map(container, {
      center: PATNA_CENTER,
      zoom: 12,
      minZoom: 5,
      maxZoom: 18,
      maxBounds: INDIA_BOUNDS,
      maxBoundsViscosity: 1.0,
      zoomControl: true,
    })

    boundaryLayerRef.current = L.layerGroup().addTo(map)
    densityLayerRef.current = L.layerGroup().addTo(map)
    markersLayerRef.current = L.layerGroup().addTo(map)
    mapRef.current = map

    // Wire popup "Open Profile" button clicks via event delegation
    const onPopupClick = (e) => {
      const btn = e.target.closest?.('[data-wf-profile-path]')
      if (!btn) return
      const path = btn.getAttribute('data-wf-profile-path')
      if (path) navigate(path)
    }
    container.addEventListener('click', onPopupClick)

    return () => {
      container.removeEventListener('click', onPopupClick)
      map.remove()
      mapRef.current = null
      tileLayerRef.current = null
      labelsLayerRef.current = null
      boundaryLayerRef.current = null
      markersLayerRef.current = null
      densityLayerRef.current = null
    }
  }, [navigate])

  // Switch between free OpenStreetMap (Street) and free Esri World Imagery (Satellite + place labels)
  useEffect(() => {
      const map = mapRef.current
      if (!map) return
      if (tileLayerRef.current) {
        map.removeLayer(tileLayerRef.current)
        tileLayerRef.current = null
      }
      if (labelsLayerRef.current) {
        map.removeLayer(labelsLayerRef.current)
        labelsLayerRef.current = null
      }

      if (mapMode === 'satellite') {
        tileLayerRef.current = L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          {
            attribution: 'Tiles &copy; Esri',
            maxZoom: 18,
            keepBuffer: 6,
            updateWhenIdle: false,
            className: 'wf-tile-satellite',
          },
        ).addTo(map)
        labelsLayerRef.current = L.tileLayer(
          'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
          {
            attribution: '',
            maxZoom: 18,
            keepBuffer: 6,
            updateWhenIdle: false,
            className: 'wf-tile-satellite',
          },
        ).addTo(map)
      } else {
        tileLayerRef.current = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 18,
          keepBuffer: 6,
          updateWhenIdle: false,
          className: 'wf-tile-street',
        }).addTo(map)
      }
  }, [mapMode])

  // Fetch real administrative district GeoJSON boundary from OpenStreetMap Nominatim (cached in localStorage)
  useEffect(() => {
    if (!activeTerritory || activeTerritory.isAll) return undefined
    let cancelled = false
    fetchDistrictBoundary(activeTerritory)
      .then((geom) => {
        if (cancelled) return
        setBoundaryGeom(geom)
        setBoundaryLoadedFor(activeTerritory.id)
      })
      .catch(() => {
        if (cancelled) return
        setBoundaryGeom(null)
        setBoundaryLoadedFor(activeTerritory.id)
      })
    return () => {
      cancelled = true
    }
  }, [activeTerritory])

  // Recalculate Leaflet map size, lock body scroll & allow Esc key to exit fullscreen
  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    if (isFullscreen) {
      document.body.style.overflow = 'hidden'
    }

    const redraw = () => {
      const map = mapRef.current
      if (!map) return
      map.invalidateSize({ animate: false, pan: false })
      tileLayerRef.current?.redraw?.()
      labelsLayerRef.current?.redraw?.()
    }
    const t1 = setTimeout(redraw, 50)
    const t2 = setTimeout(redraw, 220)

    if (!isFullscreen) {
      return () => {
        clearTimeout(t1)
        clearTimeout(t2)
        document.body.style.overflow = prevOverflow
      }
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsFullscreen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isFullscreen])

  // Draw highlighted real district border + dim outside mask, and auto-fit map bounds
  useEffect(() => {
    const map = mapRef.current
    const boundaryLayer = boundaryLayerRef.current
    if (!map || !boundaryLayer || !activeTerritory) return

    boundaryLayer.clearLayers()

    if (activeTerritory.isAll) {
      map.setMaxBounds(INDIA_BOUNDS)
      map.setMinZoom(5)
      map.fitBounds(INDIA_BOUNDS, { padding: [16, 16], animate: true })
      return
    }

    if (activeBoundary) {
      // Softly dim everything outside the active district so only Patna (or selected district) stands out
      L.polygon(buildInverseMaskLatLngs(activeBoundary), {
        stroke: false,
        fillColor: '#0f172a',
        fillOpacity: 0.28,
        interactive: false,
      }).addTo(boundaryLayer)

      // Crisp brand-teal highlight border around the exact real district polygon
      const outline = L.geoJSON(activeBoundary, {
        style: {
          color: '#338a84',
          weight: 3.5,
          opacity: 0.95,
          fillColor: '#338a84',
          fillOpacity: 0.05,
        },
        interactive: false,
      }).addTo(boundaryLayer)

      const bounds = outline.getBounds()
      if (bounds.isValid()) {
        const paddedBounds = bounds.pad(0.12)
        // Lock zoom-out & panning strictly to the selected district!
        map.setMinZoom(5)
        map.fitBounds(paddedBounds, { padding: [16, 16], animate: false })
        const fitZoom = map.getBoundsZoom(paddedBounds, false)
        map.setMinZoom(Math.max(8, fitZoom))
        map.setMaxBounds(paddedBounds)
      }
    } else if (activeTerritory.radiusKm > 0) {
      const circle = L.circle([activeTerritory.lat, activeTerritory.lng], {
        radius: activeTerritory.radiusKm * 1000,
        color: '#338a84',
        weight: 2.5,
        opacity: 0.75,
        dashArray: '6 6',
        fillColor: '#338a84',
        fillOpacity: 0.04,
        interactive: false,
      }).addTo(boundaryLayer)
      const bounds = circle.getBounds()
      if (bounds.isValid()) {
        const paddedBounds = bounds.pad(0.15)
        map.setMinZoom(5)
        map.fitBounds(paddedBounds, { padding: [16, 16], animate: false })
        const fitZoom = map.getBoundsZoom(paddedBounds, false)
        map.setMinZoom(Math.max(8, fitZoom))
        map.setMaxBounds(paddedBounds)
      }
    }
  }, [activeTerritory, activeBoundary])

  // Plot T/P/S markers and area density circles whenever filters change
  useEffect(() => {
    const map = mapRef.current
    const markersLayer = markersLayerRef.current
    const densityLayer = densityLayerRef.current
    if (!map || !markersLayer || !densityLayer) return

    markersLayer.clearLayers()
    densityLayer.clearLayers()

    if (showDensity) {
      for (const area of areaDensity) {
        const radius = Math.min(2200, Math.max(380, area.total * 240))
        const color = area.T >= area.P + area.S ? '#338a84' : '#0284c7'
        L.circle([area.lat, area.lng], {
          radius,
          color,
          weight: 1.5,
          opacity: 0.45,
          fillColor: color,
          fillOpacity: 0.14,
          interactive: false,
        }).addTo(densityLayer)
      }
    }

    // Spread overlapping pins slightly in a tight circle so every T/P/S marker is visible & clickable
    const coordCounts = new Map()
    for (const p of filtered) {
      const key = `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`
      const idx = coordCounts.get(key) || 0
      coordCounts.set(key, idx + 1)

      let plotLat = p.lat
      let plotLng = p.lng
      if (idx > 0) {
        const angle = (idx * 2 * Math.PI) / 6
        const offset = 0.0022 * Math.ceil(idx / 6)
        plotLat += Math.sin(angle) * offset
        plotLng += Math.cos(angle) * offset
      }

      const marker = L.marker([plotLat, plotLng], { icon: makeMarkerIcon(p.kind, p.active) })
      const cleanPhone = String(p.phone || '').replace(/\D/g, '').slice(-10)
      const planLabel = p.planMode === 'smart' ? 'Smart Plan' : p.planMode === 'base' ? 'Base Plan' : 'No Plan Yet'
      const metaLine = p.kind === 'T'
        ? `${p.primarySubject || 'Teacher'} · ${p.experienceYears || 0} yr exp`
        : `${p.classes.join(', ') || 'Class N/A'}${p.boards.length ? ` · ${p.boards.join(', ')}` : ''}`

      const popupHtml = `
        <div style="min-width: 210px; font-family: inherit; line-height: 1.4;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:4px;">
            <strong style="font-size:13.5px; color:#0f172a;">${escapeHtml(p.name)}</strong>
            <span style="padding:1px 7px; border-radius:99px; font-size:10.5px; font-weight:700; background:${ROLE_COLORS[p.kind]}; color:#fff;">${p.kind} · ${p.roleLabel}</span>
          </div>
          <div style="font-size:11.5px; color:#475569;">${escapeHtml(p.locality)}</div>
          <div style="font-size:11.5px; color:#334155; margin-top:3px;">${escapeHtml(metaLine)}</div>
          <div style="display:flex; flex-wrap:wrap; gap:5px; margin-top:7px;">
            <span style="font-size:10.5px; padding:2px 6px; border-radius:5px; background:${p.active ? '#dcfce7' : '#f1f5f9'}; color:${p.active ? '#166534' : '#475569'}; font-weight:600;">${p.active ? 'Active' : 'Inactive'}</span>
            <span style="font-size:10.5px; padding:2px 6px; border-radius:5px; background:${p.planMode === 'smart' ? '#ccfbf1' : '#f1f5f9'}; color:${p.planMode === 'smart' ? '#115e59' : '#475569'}; font-weight:600;">${planLabel}</span>
            ${p.gender !== 'unknown' ? `<span style="font-size:10.5px; padding:2px 6px; border-radius:5px; background:#eff6ff; color:#1d4ed8; font-weight:600; text-transform:capitalize;">${p.gender}</span>` : ''}
          </div>
          <div style="display:flex; gap:6px; margin-top:9px;">
            ${cleanPhone ? `<a href="tel:+91${cleanPhone}" style="flex:1; text-align:center; padding:5px 7px; border-radius:6px; border:1px solid #cbd5e1; font-size:11px; font-weight:600; color:#338a84; text-decoration:none;">Call</a>` : ''}
            ${cleanPhone ? `<a href="https://wa.me/91${cleanPhone}" target="_blank" rel="noreferrer" style="flex:1; text-align:center; padding:5px 7px; border-radius:6px; border:1px solid #bbf7d0; font-size:11px; font-weight:600; color:#15803d; text-decoration:none;">WhatsApp</a>` : ''}
            <button type="button" data-wf-profile-path="${escapeHtml(p.detailPath)}" style="flex:1.2; padding:5px 7px; border-radius:6px; border:none; background:#338a84; color:#fff; font-size:11px; font-weight:700; cursor:pointer;">Profile →</button>
          </div>
        </div>
      `
      marker.bindPopup(popupHtml)
      marker.addTo(markersLayer)
    }
  }, [filtered, areaDensity, showDensity])

  // Close fullscreen area menu on outside click
  useEffect(() => {
    if (!fsAreaMenuOpen) return undefined
    const onMouseDown = (e) => {
      if (fsAreaMenuRef.current && !fsAreaMenuRef.current.contains(e.target)) {
        setFsAreaMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [fsAreaMenuOpen])

  // Close filter popover on outside click or Escape
  useEffect(() => {
    if (!filtersOpen) return undefined
    const onMouseDown = (e) => {
      if (filterPopoverRef.current && !filterPopoverRef.current.contains(e.target)) {
        setFiltersOpen(false)
      }
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setFiltersOpen(false)
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [filtersOpen])

  const activeFilterChips = useMemo(() => {
    const list = []
    if (statusFilter !== 'all') {
      list.push({ key: 'status', label: statusFilter === 'active' ? 'Active Only' : 'Non-Active Only', clear: () => setStatusFilter('all') })
    }
    if (planFilter !== 'all') {
      const m = { smart: 'Smart Plan', base: 'Base Plan', none: 'No Plan Yet' }
      list.push({ key: 'plan', label: m[planFilter] || planFilter, clear: () => setPlanFilter('all') })
    }
    if (genderFilter !== 'all') {
      list.push({ key: 'gender', label: genderFilter === 'male' ? 'Male' : 'Female', clear: () => setGenderFilter('all') })
    }
    if (expFilter !== 'all') {
      list.push({ key: 'exp', label: `Exp: ${expFilter} yrs`, clear: () => setExpFilter('all') })
    }
    if (classFilter !== 'all') {
      list.push({ key: 'class', label: `Class: ${classFilter}`, clear: () => setClassFilter('all') })
    }
    if (boardFilter !== 'all') {
      list.push({ key: 'board', label: `Board: ${boardFilter}`, clear: () => setBoardFilter('all') })
    }
    if (localityFilter !== 'all') {
      list.push({ key: 'locality', label: `Area: ${localityFilter}`, clear: () => setLocalityFilter('all') })
    }
    return list
  }, [statusFilter, planFilter, genderFilter, expFilter, classFilter, boardFilter, localityFilter])

  const resetFilters = () => {
    setRoleFilter('ALL')
    setStatusFilter('all')
    setPlanFilter('all')
    setGenderFilter('all')
    setExpFilter('all')
    setClassFilter('all')
    setBoardFilter('all')
    setLocalityFilter('all')
    setSearch('')
  }

  const centerOnTerritory = () => {
    if (!activeTerritory) return
    if (activeTerritory.isAll) {
      mapRef.current?.fitBounds(INDIA_BOUNDS, { padding: [16, 16], animate: true })
      return
    }
    mapRef.current?.setView([activeTerritory.lat, activeTerritory.lng], activeTerritory.zoom || 12, { animate: true })
  }

  const zoomToArea = (area) => {
    mapRef.current?.setView([area.lat, area.lng], 14, { animate: true })
    setLocalityFilter(area.locality)
  }

  const selectStyle = {
    height: 34,
    borderRadius: 8,
    border: '1px solid var(--color-border-strong, #cbd5e1)',
    background: 'var(--color-surface, #ffffff)',
    color: 'var(--color-foreground, #0f172a)',
    padding: '0 10px',
    fontSize: 12.5,
    fontWeight: 500,
    cursor: 'pointer',
  }

  return (
    <div className="page__section" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">
            {activeTerritory.isAll ? 'Location Map — All India' : `Location Map — ${activeTerritory.district}, ${activeTerritory.state}`}
          </h1>
          <p className="page__description">
            {activeTerritory.isAll
              ? 'Showing Teachers (T), Parents (P), and Students (S) across all Indian territories.'
              : `Scoped to ${activeTerritory.country} → ${activeTerritory.state} → ${activeTerritory.district} (${activeTerritory.radiusKm} km territory radius).`}
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button size="sm" variant="outline" onClick={centerOnTerritory}>
            <Crosshair size={14} style={{ marginRight: 5 }} />{activeTerritory.isAll ? 'India Center' : `${activeTerritory.district} Center`}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setShowDensity((v) => !v)}>
            <Layers size={14} style={{ marginRight: 5 }} />{showDensity ? 'Hide Density' : 'Show Density'}
          </Button>
          <Button size="sm" variant="outline" onClick={handleRefresh} disabled={loading || refreshing}>
            <RefreshCw
              size={14}
              className={loading || refreshing ? 'wf-spin' : ''}
              style={{ marginRight: 5 }}
            />
            {refreshing || loading ? 'Refreshing…' : 'Refresh'}
          </Button>
        </div>
      </header>

      <Notice error={error} />

      {/* KPI Summary Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: 10 }}>
        <KpiTile label="Total Pinned" value={counts.total} sub={`${counts.active} active in view`} dot="#338a84" />
        <KpiTile label="T · Teachers" value={counts.T} sub={`${unpinned.teachers} without GPS`} dot={ROLE_COLORS.T} />
        <KpiTile label="P · Parents" value={counts.P} sub={`${unpinned.parents} without GPS`} dot={ROLE_COLORS.P} />
        <KpiTile label="S · Students" value={counts.S} sub={`${unpinned.students} without GPS`} dot={ROLE_COLORS.S} />
        <KpiTile label="Smart / Base" value={`${counts.smart} · ${counts.base}`} sub="Filtered plan split" dot="#0284c7" />
        <KpiTile label="Areas Covered" value={areaDensity.length} sub="Patna localities" dot="#64748b" />
      </div>

      {/* Modern Compact Single-Row Toolbar + Filter Popover */}
      <Card style={{ padding: 12, position: 'relative', zIndex: 600 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          {/* Role Filter Pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
            {[
              { id: 'ALL', label: `All (${counts.total})` },
              { id: 'T', label: `T · Teachers (${counts.T})` },
              { id: 'P', label: `P · Parents (${counts.P})` },
              { id: 'S', label: `S · Students (${counts.S})` },
            ].map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRoleFilter(r.id)}
                style={pillBtnStyle(roleFilter === r.id, r.id === 'P' ? '#0284c7' : r.id === 'S' ? '#d97706' : 'var(--color-primary, #338a84)')}
              >
                {r.label}
              </button>
            ))}
          </div>

          {/* Wide Search Box */}
          <div className="wf-searchbox" style={{ flex: '1 1 240px', minWidth: 200 }}>
            <Search size={14} />
            <input
              type="text"
              className={inputCls}
              style={{ width: '100%' }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, area, subject…"
            />
          </div>

          {/* Grouped Modern Filter Icon Button + Popover */}
          <div ref={filterPopoverRef} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              aria-label="Open map filters"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                height: 36,
                padding: '0 13px',
                borderRadius: 999,
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                border: filtersOpen || activeFilterChips.length > 0
                  ? '1px solid var(--color-primary, #338a84)'
                  : '1px solid var(--color-border-strong, #cbd5e1)',
                background: filtersOpen
                  ? 'var(--color-primary, #338a84)'
                  : activeFilterChips.length > 0
                    ? 'var(--wf-primary-soft, rgba(51,138,132,0.12))'
                    : 'var(--color-surface, #ffffff)',
                color: filtersOpen
                  ? '#ffffff'
                  : activeFilterChips.length > 0
                    ? 'var(--color-primary-emphasis, #266b66)'
                    : 'var(--color-foreground, #334155)',
                transition: 'all 0.15s ease',
              }}
            >
              <SlidersHorizontal size={14} />
              <span>Filters</span>
              {activeFilterChips.length > 0 && (
                <span
                  style={{
                    minWidth: 18,
                    height: 18,
                    padding: '0 5px',
                    borderRadius: 999,
                    fontSize: 11,
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: filtersOpen ? '#ffffff' : 'var(--color-primary, #338a84)',
                    color: filtersOpen ? 'var(--color-primary, #338a84)' : '#ffffff',
                  }}
                >
                  {activeFilterChips.length}
                </span>
              )}
            </button>

            {(activeFilterChips.length > 0 || search || roleFilter !== 'ALL') && (
              <Button size="sm" variant="outline" onClick={resetFilters} title="Reset all filters">
                <RotateCcw size={13} />
              </Button>
            )}

            {filtersOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 8px)',
                  right: 0,
                  width: 370,
                  maxWidth: 'calc(100vw - 32px)',
                  background: 'var(--color-surface, #ffffff)',
                  border: '1px solid var(--color-border-strong, #cbd5e1)',
                  borderRadius: 14,
                  boxShadow: '0 16px 40px rgba(0, 0, 0, 0.22)',
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                  zIndex: 900,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10, borderBottom: '1px solid var(--color-border, #e2e8f0)' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13.5, fontWeight: 700, color: 'var(--color-foreground, #0f172a)' }}>
                    <SlidersHorizontal size={14} color="var(--color-primary, #338a84)" />
                    <span>Filter Map Users</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFiltersOpen(false)}
                    aria-label="Close filters"
                    style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--color-muted-foreground, #64748b)', padding: 2 }}
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Chip Groups */}
                {[
                  {
                    label: 'Status',
                    value: statusFilter,
                    onChange: setStatusFilter,
                    items: [
                      { value: 'all', label: 'All' },
                      { value: 'active', label: 'Active' },
                      { value: 'inactive', label: 'Non-Active' },
                    ],
                  },
                  {
                    label: 'Plan Type',
                    value: planFilter,
                    onChange: setPlanFilter,
                    items: [
                      { value: 'all', label: 'All' },
                      { value: 'smart', label: 'Smart Plan' },
                      { value: 'base', label: 'Base Plan' },
                      { value: 'none', label: 'No Plan' },
                    ],
                  },
                  {
                    label: 'Gender',
                    value: genderFilter,
                    onChange: setGenderFilter,
                    items: [
                      { value: 'all', label: 'All' },
                      { value: 'male', label: 'Male' },
                      { value: 'female', label: 'Female' },
                    ],
                  },
                  {
                    label: 'Teacher Experience',
                    value: expFilter,
                    onChange: setExpFilter,
                    items: [
                      { value: 'all', label: 'Any' },
                      { value: '0-1', label: '0–1 yr' },
                      { value: '2-4', label: '2–4 yrs' },
                      { value: '5+', label: '5+ yrs' },
                    ],
                  },
                ].map((group) => (
                  <div key={group.label} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <span style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-muted-foreground, #64748b)' }}>
                      {group.label}
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {group.items.map((item) => {
                        const active = group.value === item.value
                        return (
                          <button
                            key={item.value}
                            type="button"
                            onClick={() => group.onChange(item.value)}
                            style={{
                              padding: '5px 11px',
                              borderRadius: 999,
                              fontSize: 12,
                              fontWeight: 600,
                              cursor: 'pointer',
                              border: active ? '1px solid var(--color-primary, #338a84)' : '1px solid var(--color-border-strong, #cbd5e1)',
                              background: active ? 'var(--color-primary, #338a84)' : 'var(--color-surface-2, #f8fafc)',
                              color: active ? '#ffffff' : 'var(--color-foreground, #334155)',
                            }}
                          >
                            {item.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}

                {/* Compact Area / Class / Board Selects */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-muted-foreground, #64748b)' }}>Class</span>
                    <select style={{ ...selectStyle, width: '100%' }} value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
                      <option value="all">All Classes</option>
                      {opts.classes.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-muted-foreground, #64748b)' }}>Board</span>
                    <select style={{ ...selectStyle, width: '100%' }} value={boardFilter} onChange={(e) => setBoardFilter(e.target.value)}>
                      <option value="all">All Boards</option>
                      {opts.boards.map((b) => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </label>
                </div>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-muted-foreground, #64748b)' }}>Area / Locality</span>
                  <select style={{ ...selectStyle, width: '100%' }} value={localityFilter} onChange={(e) => setLocalityFilter(e.target.value)}>
                    <option value="all">
                      {activeTerritory.isAll ? 'All Areas (India)' : `All Areas (${activeTerritory.district})`}
                    </option>
                    {opts.localities.map((loc) => <option key={loc} value={loc}>{loc}</option>)}
                  </select>
                </label>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid var(--color-border, #e2e8f0)' }}>
                  <button
                    type="button"
                    onClick={resetFilters}
                    style={{ border: 'none', background: 'transparent', fontSize: 12, fontWeight: 600, color: 'var(--color-muted-foreground, #64748b)', cursor: 'pointer', padding: 0 }}
                  >
                    Reset all
                  </button>
                  <Button size="sm" onClick={() => setFiltersOpen(false)}>
                    {`Show ${counts.total} Pin${counts.total === 1 ? '' : 's'}`}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Dismissible Active Filter Chips */}
        {activeFilterChips.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 10, paddingTop: 9, borderTop: '1px solid var(--color-border, #e2e8f0)' }}>
            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.clear}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '3px 9px',
                  borderRadius: 999,
                  fontSize: 11.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: '1px solid rgba(51, 138, 132, 0.35)',
                  background: 'var(--wf-primary-soft, rgba(51, 138, 132, 0.12))',
                  color: 'var(--color-primary-emphasis, #266b66)',
                }}
              >
                <span>{chip.label}</span>
                <X size={12} />
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Interactive Leaflet Map with floating Satellite / Map + Fullscreen overlay controls */}
      <Card style={{ padding: 0, overflow: isFullscreen ? 'visible' : 'hidden', position: 'relative', zIndex: isFullscreen ? 2000 : 1 }}>
        <div
          style={
            isFullscreen
              ? {
                  position: 'fixed',
                  inset: 0,
                  zIndex: 2000,
                  width: '100vw',
                  height: '100vh',
                  background: '#1a2329',
                }
              : { position: 'relative', width: '100%', height: 480, background: '#1a2329' }
          }
        >
          <div
            ref={mapContainerRef}
            style={{ width: '100%', height: '100%', zIndex: 1 }}
          />
          <div
            style={{
              position: 'absolute',
              top: 12,
              right: 12,
              zIndex: isFullscreen ? 2050 : 500,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
            }}
          >
            {/* Fullscreen-only icon filter bar (Teacher / Parent / Student / Area dropdown) */}
            {isFullscreen && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: 3,
                  borderRadius: 9,
                  background: 'rgba(25, 26, 27, 0.86)',
                  border: '1px solid rgba(255, 255, 255, 0.18)',
                  backdropFilter: 'blur(6px)',
                  boxShadow: '0 4px 14px rgba(0,0,0,0.28)',
                }}
              >
                {[
                  { id: 'T', title: `Teachers (${counts.T})`, color: ROLE_COLORS.T, Icon: GraduationCap },
                  { id: 'P', title: `Parents (${counts.P})`, color: ROLE_COLORS.P, Icon: Users },
                  { id: 'S', title: `Students (${counts.S})`, color: ROLE_COLORS.S, Icon: UserRound },
                ].map(({ id, title, color, Icon }) => {
                  const active = roleFilter === id
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setRoleFilter((prev) => (prev === id ? 'ALL' : id))}
                      title={active ? `Showing ${title} — click for All` : `Filter: ${title}`}
                      aria-label={title}
                      aria-pressed={active}
                      style={{
                        width: 30,
                        height: 28,
                        borderRadius: 6,
                        border: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        background: active ? color : 'transparent',
                        color: active ? '#ffffff' : '#e5e7eb',
                        transition: 'background 0.15s ease',
                      }}
                    >
                      <Icon size={15} />
                    </button>
                  )
                })}

                <div style={{ width: 1, height: 18, background: 'rgba(255,255,255,0.18)', margin: '0 2px' }} />

                {/* Area-wise dropdown icon */}
                <div ref={fsAreaMenuRef} style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={() => setFsAreaMenuOpen((v) => !v)}
                    title={localityFilter === 'all' ? 'Filter by area' : `Area: ${localityFilter}`}
                    aria-label="Filter by area"
                    aria-expanded={fsAreaMenuOpen}
                    style={{
                      width: 30,
                      height: 28,
                      borderRadius: 6,
                      border: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      background: localityFilter !== 'all' || fsAreaMenuOpen ? 'var(--color-primary, #338a84)' : 'transparent',
                      color: localityFilter !== 'all' || fsAreaMenuOpen ? '#ffffff' : '#e5e7eb',
                    }}
                  >
                    <MapPin size={15} />
                  </button>

                  {fsAreaMenuOpen && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 8px)',
                        right: 0,
                        width: 215,
                        maxHeight: 280,
                        overflowY: 'auto',
                        background: 'rgba(25, 26, 27, 0.96)',
                        border: '1px solid rgba(255, 255, 255, 0.18)',
                        borderRadius: 10,
                        boxShadow: '0 12px 30px rgba(0,0,0,0.42)',
                        padding: 5,
                        backdropFilter: 'blur(8px)',
                        zIndex: 1300,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setLocalityFilter('all')
                          setFsAreaMenuOpen(false)
                          centerOnTerritory()
                        }}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '7px 10px',
                          borderRadius: 7,
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: 12,
                          fontWeight: localityFilter === 'all' ? 700 : 500,
                          background: localityFilter === 'all' ? 'rgba(51, 138, 132, 0.3)' : 'transparent',
                          color: '#f3f4f6',
                        }}
                      >
                        {activeTerritory.isAll ? 'All Areas (India)' : `All Areas (${activeTerritory.district})`}
                      </button>
                      {opts.localities.map((loc) => {
                        const active = localityFilter === loc
                        const areaObj = areaDensity.find((a) => a.locality === loc)
                        return (
                          <button
                            key={loc}
                            type="button"
                            onClick={() => {
                              setLocalityFilter(loc)
                              setFsAreaMenuOpen(false)
                              if (areaObj) {
                                mapRef.current?.setView([areaObj.lat, areaObj.lng], 14, { animate: true })
                              }
                            }}
                            style={{
                              width: '100%',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              textAlign: 'left',
                              padding: '7px 10px',
                              borderRadius: 7,
                              border: 'none',
                              cursor: 'pointer',
                              fontSize: 12,
                              fontWeight: active ? 700 : 500,
                              background: active ? 'rgba(51, 138, 132, 0.3)' : 'transparent',
                              color: '#f3f4f6',
                            }}
                          >
                            <span>{loc}</span>
                            {areaObj ? <span style={{ fontSize: 10.5, color: '#9ca3af' }}>{areaObj.total}</span> : null}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div
              style={{
                display: 'inline-flex',
                padding: 3,
                borderRadius: 9,
                background: 'rgba(25, 26, 27, 0.86)',
                border: '1px solid rgba(255, 255, 255, 0.18)',
                backdropFilter: 'blur(6px)',
                boxShadow: '0 4px 14px rgba(0,0,0,0.28)',
              }}
            >
              {[
                { id: 'satellite', label: 'Satellite' },
                { id: 'street', label: 'Map' },
              ].map((m) => {
                const active = mapMode === m.id
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMapMode(m.id)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: 'none',
                      background: active ? 'var(--color-primary, #338a84)' : 'transparent',
                      color: active ? '#ffffff' : '#e5e7eb',
                    }}
                  >
                    {m.label}
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              title={isFullscreen ? 'Exit full screen (Esc)' : 'Expand map to full screen'}
              aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                background: 'rgba(25, 26, 27, 0.86)',
                border: '1px solid rgba(255, 255, 255, 0.18)',
                color: '#f3f4f6',
                backdropFilter: 'blur(6px)',
                boxShadow: '0 4px 14px rgba(0,0,0,0.28)',
              }}
            >
              {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          </div>
        </div>
        <div style={{ padding: '8px 14px', borderTop: '1px solid var(--color-border, #e2e8f0)', display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 12, color: 'var(--color-muted-foreground, #64748b)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: 99, background: ROLE_COLORS.T }} /> <strong>T</strong> = Teacher
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: 99, background: ROLE_COLORS.P }} /> <strong>P</strong> = Parent
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: 99, background: ROLE_COLORS.S }} /> <strong>S</strong> = Student
          </span>
          <span>Click any pin for contact details &amp; profile link · <strong>Teal border</strong> = Active district boundary (only inside users shown)</span>
        </div>
      </Card>

      {/* Area-wise Population Density Table */}
      <Card style={{ padding: 16 }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-foreground, #0f172a)', margin: '0 0 10px' }}>
          Area-Wise Population Density ({areaDensity.length})
        </h2>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={thStyle}>Locality / Area</th>
                <th style={thStyle}>T · Teachers</th>
                <th style={thStyle}>P · Parents</th>
                <th style={thStyle}>S · Students</th>
                <th style={thStyle}>Total Pinned</th>
                <th style={thStyle}>Smart / Base</th>
                <th style={thStyle}>Action</th>
              </tr>
            </thead>
            <tbody>
              {areaDensity.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ ...tdStyle, textAlign: 'center', color: 'var(--color-muted-foreground, #64748b)' }}>
                    No pinned users match the current filters.
                  </td>
                </tr>
              ) : (
                areaDensity.map((area) => (
                  <tr key={area.locality}>
                    <td style={{ ...tdStyle, fontWeight: 700 }}>{area.locality}</td>
                    <td style={{ ...tdStyle, color: ROLE_COLORS.T, fontWeight: 700 }}>{area.T}</td>
                    <td style={{ ...tdStyle, color: ROLE_COLORS.P, fontWeight: 700 }}>{area.P}</td>
                    <td style={{ ...tdStyle, color: ROLE_COLORS.S, fontWeight: 700 }}>{area.S}</td>
                    <td style={{ ...tdStyle, fontWeight: 800 }}>{area.total}</td>
                    <td style={tdStyle}>{`${area.smart} Smart · ${area.base} Base`}</td>
                    <td style={tdStyle}>
                      <Button size="sm" variant="outline" onClick={() => zoomToArea(area)}>
                        Zoom →
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
