import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const TERRITORIES_KEY = 'wf_territories_v1'
const ACTIVE_KEY = 'wf_active_territory_v1'

// eslint-disable-next-line react-refresh/only-export-components
export const DEFAULT_TERRITORIES = [
  {
    id: 'in-br-patna',
    country: 'India',
    state: 'Bihar',
    district: 'Patna',
    lat: 25.5941,
    lng: 85.1376,
    zoom: 12,
    radiusKm: 35,
    active: true,
    isDefault: true,
  },
]

// eslint-disable-next-line react-refresh/only-export-components
export const ALL_INDIA_TERRITORY = {
  id: 'all-india',
  country: 'India',
  state: 'All States',
  district: 'All India',
  lat: 22.9734,
  lng: 78.6569,
  zoom: 5,
  radiusKm: 0,
  active: true,
  isAll: true,
}

// eslint-disable-next-line react-refresh/only-export-components
export function distanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2)
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function loadSavedTerritories() {
  if (typeof window === 'undefined') return DEFAULT_TERRITORIES
  try {
    const raw = localStorage.getItem(TERRITORIES_KEY)
    if (!raw) return DEFAULT_TERRITORIES
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_TERRITORIES
    return parsed
  } catch {
    return DEFAULT_TERRITORIES
  }
}

function slug(s) {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

const TerritoryContext = createContext(null)

export function TerritoryProvider({ children }) {
  const [territories, setTerritories] = useState(loadSavedTerritories)
  const [activeTerritoryId, setActiveTerritoryIdState] = useState(() => {
    if (typeof window === 'undefined') return 'in-br-patna'
    return localStorage.getItem(ACTIVE_KEY) || 'in-br-patna'
  })

  useEffect(() => {
    try {
      localStorage.setItem(TERRITORIES_KEY, JSON.stringify(territories))
    } catch {
      // ignore storage quota errors
    }
  }, [territories])

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_KEY, activeTerritoryId)
    } catch {
      // ignore storage quota errors
    }
  }, [activeTerritoryId])

  const activeTerritory = useMemo(() => {
    if (activeTerritoryId === ALL_INDIA_TERRITORY.id) return ALL_INDIA_TERRITORY
    return territories.find((t) => t.id === activeTerritoryId) || territories[0] || DEFAULT_TERRITORIES[0]
  }, [territories, activeTerritoryId])

  const setActiveTerritoryId = useCallback((id) => {
    setActiveTerritoryIdState(id)
  }, [])

  const addTerritory = useCallback((input) => {
    const country = String(input.country || 'India').trim()
    const state = String(input.state || '').trim()
    const district = String(input.district || '').trim()
    if (!state || !district) return null

    const id = `${slug(country)}-${slug(state)}-${slug(district)}`
    const next = {
      id,
      country,
      state,
      district,
      lat: Number(input.lat) || 25.5941,
      lng: Number(input.lng) || 85.1376,
      zoom: Number(input.zoom) || 12,
      radiusKm: Math.max(5, Number(input.radiusKm) || 30),
      active: input.active !== false,
      isDefault: false,
    }
    setTerritories((prev) => {
      if (prev.some((t) => t.id === id)) return prev
      return [...prev, next]
    })
    return next
  }, [])

  const toggleTerritoryActive = useCallback((id) => {
    setTerritories((prev) =>
      prev.map((t) => (t.id === id && !t.isDefault ? { ...t, active: !t.active } : t)),
    )
  }, [])

  const deleteTerritory = useCallback((id) => {
    setTerritories((prev) => {
      const target = prev.find((t) => t.id === id)
      if (!target || target.isDefault || prev.length <= 1) return prev
      const remaining = prev.filter((t) => t.id !== id)
      if (activeTerritoryId === id) {
        setActiveTerritoryIdState(remaining[0]?.id || 'in-br-patna')
      }
      return remaining
    })
  }, [activeTerritoryId])

  const isInActiveTerritory = useCallback(
    (lat, lng) => {
      if (!activeTerritory || activeTerritory.isAll) return true
      const la = Number(lat)
      const ln = Number(lng)
      if (!Number.isFinite(la) || !Number.isFinite(ln)) return false
      return distanceKm(activeTerritory.lat, activeTerritory.lng, la, ln) <= (Number(activeTerritory.radiusKm) || 35)
    },
    [activeTerritory],
  )

  const value = useMemo(
    () => ({
      territories,
      activeTerritory,
      activeTerritoryId: activeTerritory.id,
      setActiveTerritoryId,
      addTerritory,
      toggleTerritoryActive,
      deleteTerritory,
      isInActiveTerritory,
    }),
    [territories, activeTerritory, setActiveTerritoryId, addTerritory, toggleTerritoryActive, deleteTerritory, isInActiveTerritory],
  )

  return (
    <TerritoryContext.Provider value={value}>
      {children}
    </TerritoryContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTerritory() {
  const ctx = useContext(TerritoryContext)
  if (!ctx) throw new Error('useTerritory must be used within a TerritoryProvider')
  return ctx
}
