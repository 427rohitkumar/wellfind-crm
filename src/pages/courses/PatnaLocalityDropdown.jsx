import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, MapPin, Plus, Search, X } from 'lucide-react'
import { fetchPatnaLocations } from '@/services/studyMaterialService'

/**
 * Searchable multi-select dropdown for Patna, Bihar localities backed by OpenStreetMap (/api/locations/patna).
 */
export default function PatnaLocalityDropdown({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [customLoc, setCustomLoc] = useState('')
  const [locations, setLocations] = useState([])
  const [loading, setLoading] = useState(true)
  const [source, setSource] = useState('')
  const boxRef = useRef(null)

  useEffect(() => {
    let active = true
    fetchPatnaLocations()
      .then((res) => {
        if (!active) return
        setLocations(Array.isArray(res?.locations) ? res.locations : [])
        setSource(res?.source || '')
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!open) return undefined
    const onDocClick = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [open])

  const selectedList = useMemo(() => {
    const raw = String(value || '').trim()
    if (!raw) return []
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  }, [value])

  const isAllPatna = selectedList.includes('Patna (All Areas)')

  const toggleLocality = (name) => {
    if (name === 'Patna (All Areas)') {
      onChange(isAllPatna ? '' : 'Patna (All Areas)')
      return
    }
    const withoutAll = selectedList.filter((s) => s !== 'Patna (All Areas)')
    const exists = withoutAll.includes(name)
    const next = exists ? withoutAll.filter((s) => s !== name) : [...withoutAll, name]
    onChange(next.join(', '))
  }

  const addCustomLocality = () => {
    const trimmed = customLoc.trim()
    if (!trimmed) return
    const withoutAll = selectedList.filter((s) => s !== 'Patna (All Areas)')
    if (!withoutAll.includes(trimmed)) {
      onChange([...withoutAll, trimmed].join(', '))
    }
    setCustomLoc('')
  }

  const filteredLocations = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return locations
    return locations.filter((loc) => loc.name.toLowerCase().includes(q))
  }, [locations, search])

  return (
    <div ref={boxRef} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        style={{
          width: '100%',
          minHeight: 40,
          padding: '8px 12px',
          borderRadius: 8,
          border: '1px solid #f59e0b',
          background: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          cursor: 'pointer',
          textAlign: 'left',
          fontSize: 13,
          color: '#1e293b',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: 1 }}>
          <MapPin size={14} style={{ color: '#b45309', flexShrink: 0 }} />
          {selectedList.length === 0 ? (
            <span style={{ color: '#94a3b8' }}>Select Patna, Bihar localities...</span>
          ) : (
            selectedList.map((loc) => (
              <span
                key={loc}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: '#fef3c7',
                  border: '1px solid #fcd34d',
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: '#92400e',
                }}
              >
                {loc}
                <X
                  size={11}
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleLocality(loc)
                  }}
                />
              </span>
            ))
          )}
        </span>
        <ChevronDown size={15} style={{ color: '#78350f', flexShrink: 0 }} />
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            zIndex: 40,
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: 10,
            boxShadow: '0 12px 28px rgba(15, 23, 42, 0.14)',
            padding: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderRadius: 8, border: '1px solid #e2e8f0', background: '#f8fafc', marginBottom: 8 }}>
            <Search size={14} style={{ color: '#64748b' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Patna, Bihar area (e.g. Kankarbagh, Boring Road)..."
              style={{ border: 'none', outline: 'none', background: 'transparent', width: '100%', fontSize: 12.5 }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#64748b', marginBottom: 6, padding: '0 2px' }}>
            <span>
              {loading
                ? 'Loading Patna localities from OpenStreetMap...'
                : `${filteredLocations.length} Patna, Bihar areas${source === 'openstreetmap' ? ' (OpenStreetMap)' : ''}`}
            </span>
            {selectedList.length > 0 && (
              <button
                type="button"
                onClick={() => onChange('')}
                style={{ border: 'none', background: 'none', color: '#dc2626', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
              >
                Clear all
              </button>
            )}
          </div>

          <div style={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2, paddingRight: 2 }}>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 8px',
                borderRadius: 6,
                cursor: 'pointer',
                fontSize: 12.5,
                fontWeight: 700,
                color: '#92400e',
                background: isAllPatna ? '#fef3c7' : '#fffbeb',
              }}
            >
              <input
                type="checkbox"
                checked={isAllPatna}
                onChange={() => toggleLocality('Patna (All Areas)')}
              />
              <span>Patna (All Areas)</span>
            </label>

            {filteredLocations.map((loc) => {
              const checked = isAllPatna || selectedList.includes(loc.name)
              return (
                <label
                  key={loc.name}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '5px 8px',
                    borderRadius: 6,
                    cursor: 'pointer',
                    fontSize: 12.5,
                    background: checked && !isAllPatna ? '#eff6ff' : 'transparent',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={isAllPatna}
                      onChange={() => toggleLocality(loc.name)}
                    />
                    <span style={{ color: '#0f172a', fontWeight: checked ? 600 : 400 }}>{loc.name}</span>
                  </span>
                  <span style={{ fontSize: 10.5, color: '#94a3b8' }}>{loc.type}</span>
                </label>
              )
            })}
          </div>

          <div style={{ display: 'flex', gap: 6, marginTop: 8, paddingTop: 8, borderTop: '1px solid #e2e8f0' }}>
            <input
              type="text"
              value={customLoc}
              onChange={(e) => setCustomLoc(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addCustomLocality()
                }
              }}
              placeholder="Add custom Patna area..."
              style={{ flex: 1, padding: '6px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
            />
            <button
              type="button"
              onClick={addCustomLocality}
              style={{
                padding: '6px 10px',
                borderRadius: 6,
                border: '1px solid #101d36',
                background: '#101d36',
                color: '#ffffff',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Plus size={12} /> Add
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
