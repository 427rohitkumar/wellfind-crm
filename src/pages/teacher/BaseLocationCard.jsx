import { useState } from 'react'
import {
  AlertTriangle, CheckCircle2, Clock, ExternalLink, Lock, MapPin, Navigation, RefreshCw, Unlock,
} from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { Spinner } from '@/components/ui/Loaders'
import { requestMyLocationUpdate, saveMyBaseLocation } from '@/services/teacherPortalService'
import { formatDateTime } from './teacherApplicationUtils'

const RADIUS_OPTIONS = [2, 3, 5, 7, 10, 15]
const inputCls = 'form__input form__input--lg'

/**
 * Teacher Base Location card for /teacher/application#location.
 * Handles one-time GPS capture + radius lock, and reason-based update requests.
 */
export default function BaseLocationCard({ app, onDone, onSuccess, onError }) {
  const loc = app.baseLocation || {}
  const updateReq = loc.updateRequest || {}
  const eligible = ['shortlisted', 'evaluation_completed', 'approved'].includes(app.status)
  const canEdit = Boolean(loc.canEdit)
  const isLocked = Boolean(loc.locked) && updateReq.status !== 'approved'

  const [coords, setCoords] = useState(() => (
    typeof loc.latitude === 'number' && typeof loc.longitude === 'number'
      ? { lat: loc.latitude, lng: loc.longitude }
      : null
  ))
  const [address, setAddress] = useState(loc.address || '')
  const [radiusKm, setRadiusKm] = useState(loc.serviceRadiusKm || 5)
  const [detecting, setDetecting] = useState(false)
  const [saving, setSaving] = useState(false)

  const [showRequestForm, setShowRequestForm] = useState(false)
  const [reason, setReason] = useState('')
  const [requesting, setRequesting] = useState(false)

  const detectLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onError('Your browser does not support location detection. Please use a modern mobile or desktop browser.')
      return
    }
    setDetecting(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        })
        setDetecting(false)
      },
      (err) => {
        setDetecting(false)
        if (err.code === 1) {
          onError('Location permission was denied. Please allow location access in your browser settings and try again.')
        } else if (err.code === 3) {
          onError('Location request timed out. Please try again in an open area or on your phone browser.')
        } else {
          onError('Could not detect your current location. Please check your device GPS/location settings.')
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    )
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!coords) {
      onError('Please detect your current location first.')
      return
    }
    setSaving(true)
    try {
      await saveMyBaseLocation({
        latitude: coords.lat,
        longitude: coords.lng,
        address: address.trim(),
        serviceRadiusKm: Number(radiusKm),
      })
      onSuccess('Your base location has been saved and locked for student matching.')
      onDone()
    } catch (err) {
      onError(err.message || 'Failed to save base location.')
    } finally {
      setSaving(false)
    }
  }

  const handleRequestUpdate = async (e) => {
    e.preventDefault()
    if (reason.trim().length < 10) {
      onError('Please enter a clear reason (at least 10 characters).')
      return
    }
    setRequesting(true)
    try {
      await requestMyLocationUpdate({ reason: reason.trim() })
      setShowRequestForm(false)
      setReason('')
      onSuccess('Location update request sent to admin for approval.')
      onDone()
    } catch (err) {
      onError(err.message || 'Failed to submit location update request.')
    } finally {
      setRequesting(false)
    }
  }

  const statusBadge = !eligible
    ? { label: 'Locked', cls: 'pending' }
    : isLocked
      ? { label: 'Locked & Verified', cls: 'paid' }
      : updateReq.status === 'approved'
        ? { label: 'Update Unlocked', cls: 'waived' }
        : { label: 'Action Required', cls: 'pending' }

  const mapsUrl = coords
    ? `https://www.google.com/maps?q=${coords.lat},${coords.lng}`
    : (typeof loc.latitude === 'number' && typeof loc.longitude === 'number'
      ? `https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`
      : null)

  return (
    <Card variant="hover" id="location">
      <div className="wf-cardhead">
        <h3><MapPin size={18} />Base Location &amp; Service Radius</h3>
        <span className={`wf-feebadge wf-feebadge--${statusBadge.cls}`}>{statusBadge.label}</span>
      </div>

      {!eligible ? (
        <div className="wf-paystate">
          <Lock size={20} />
          <div>
            <b>Opens after shortlisting</b>
            <span>Once you are shortlisted, you will set your one-time current location and teaching radius here.</span>
          </div>
        </div>
      ) : canEdit ? (
        <form onSubmit={handleSave} className="wf-form" style={{ gap: 12 }}>
          {updateReq.status === 'approved' ? (
            <div style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #bbf7d0', background: '#f0fdf4', color: '#166534', fontSize: 13, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <Unlock size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                <b>Update Request Approved:</b> Admin has unlocked your location for a one-time update. Capture your new location and confirm below — it will lock again immediately after saving.
              </span>
            </div>
          ) : (
            <div style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #fcd34d', background: '#fffbeb', color: '#78350f', fontSize: 13, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                <b>Important — One-Time Location Setup:</b> This location is captured once from where you currently are and will be used whenever matching nearby students to you. Please make sure you are at your actual residence / teaching base before confirming.
              </span>
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <Button type="button" variant="outline" onClick={detectLocation} disabled={detecting || saving}>
              {detecting ? <Spinner size={15} /> : <Navigation size={15} style={{ marginRight: 6 }} />}
              {coords ? 'Re-detect Current Location' : 'Detect My Current Location'}
            </Button>
            {coords && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: '#0f172a', flexWrap: 'wrap' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#15803d', fontWeight: 600 }}>
                  <CheckCircle2 size={15} />
                  {coords.lat}, {coords.lng}
                </span>
                {mapsUrl && (
                  <a href={mapsUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#2563eb', fontWeight: 500, textDecoration: 'underline' }}>
                    Verify pin on Map <ExternalLink size={13} />
                  </a>
                )}
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <label className="wf-field">
              <span className="wf-field__label">Teaching Service Radius (km)</span>
              <select
                className={inputCls}
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
                disabled={saving}
              >
                {RADIUS_OPTIONS.map((km) => (
                  <option key={km} value={km}>Up to {km} km from my location</option>
                ))}
              </select>
            </label>

            <label className="wf-field">
              <span className="wf-field__label">Area / Landmark (optional)</span>
              <input
                className={inputCls}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Near Shiv Mandir, Kankarbagh"
                maxLength={500}
                disabled={saving}
              />
            </label>
          </div>

          <div className="wf-formfoot" style={{ marginTop: 2 }}>
            <span className="wf-muted" style={{ marginRight: 'auto' }}>
              Next steps remain locked until you confirm your base location.
            </span>
            <Button type="submit" disabled={!coords || saving}>
              {saving ? <Spinner size={15} /> : <><Lock size={14} style={{ marginRight: 6 }} />Confirm &amp; Lock Location</>}
            </Button>
          </div>
        </form>
      ) : (
        <div className="wf-feebody">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, padding: '10px 12px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
            <div>
              <small className="wf-muted">Coordinates</small>
              <div style={{ fontWeight: 600, fontSize: 13 }}>
                {loc.latitude}, {loc.longitude}{' '}
                {mapsUrl && (
                  <a href={mapsUrl} target="_blank" rel="noreferrer" style={{ color: '#2563eb', marginLeft: 4 }}>
                    <ExternalLink size={12} style={{ display: 'inline' }} />
                  </a>
                )}
              </div>
            </div>
            <div>
              <small className="wf-muted">Service Radius</small>
              <div style={{ fontWeight: 600, fontSize: 13 }}>Up to {loc.serviceRadiusKm || 5} km</div>
            </div>
            {loc.address && (
              <div>
                <small className="wf-muted">Area / Landmark</small>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{loc.address}</div>
              </div>
            )}
            {loc.capturedAt && (
              <div>
                <small className="wf-muted">Locked On</small>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{formatDateTime(loc.capturedAt)}</div>
              </div>
            )}
          </div>

          {updateReq.status === 'pending' && (
            <div style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1e3a8a', fontSize: 13, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <Clock size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <div>
                <b>Location Update Request Pending:</b> Waiting for admin approval.
                {updateReq.reason && <div style={{ marginTop: 4 }}>Reason: &ldquo;{updateReq.reason}&rdquo;</div>}
              </div>
            </div>
          )}

          {updateReq.status === 'rejected' && (
            <div style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #fecaca', background: '#fef2f2', color: '#991b1b', fontSize: 13 }}>
              <b>Previous Update Request Declined</b>
              {updateReq.adminNote ? `: ${updateReq.adminNote}` : '.'}
            </div>
          )}

          {updateReq.status !== 'pending' && !showRequestForm && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <span className="wf-muted" style={{ fontSize: 12 }}>
                <Lock size={12} style={{ display: 'inline', marginRight: 4 }} />
                Location is locked. Need to change it because you shifted?
              </span>
              <Button type="button" size="sm" variant="outline" onClick={() => setShowRequestForm(true)}>
                <RefreshCw size={13} style={{ marginRight: 6 }} />Request Location Update
              </Button>
            </div>
          )}

          {showRequestForm && (
            <form onSubmit={handleRequestUpdate} className="wf-form" style={{ gap: 10, padding: '10px 12px', borderRadius: 10, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <label className="wf-field">
                <span className="wf-field__label">Reason for location update</span>
                <textarea
                  className={inputCls}
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. I have shifted my residence from Kankarbagh to Boring Road."
                  minLength={10}
                  maxLength={1000}
                  required
                  disabled={requesting}
                />
              </label>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <Button type="button" size="sm" variant="outline" onClick={() => { setShowRequestForm(false); setReason('') }} disabled={requesting}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={requesting || reason.trim().length < 10}>
                  {requesting ? <Spinner size={14} /> : 'Submit Request'}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </Card>
  )
}
