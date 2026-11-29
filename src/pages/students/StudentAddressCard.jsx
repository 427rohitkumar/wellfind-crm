import { useEffect, useState } from 'react'
import { Check, Copy, Edit2, MapPin, MessageCircle, Plus, Save } from 'lucide-react'
import { Alert, Badge, Button, Card, CardBody, CardHeader } from '@/components/ui'
import { createStudentAddressLink, getStudentRecord, updateStudentRecord } from '@/services/adminApi'

export default function StudentAddressCard({ studentId }) {
  const [record, setRecord] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [fullAddress, setFullAddress] = useState('')
  const [landmark, setLandmark] = useState('')
  const [pincode, setPincode] = useState('')
  const [busy, setBusy] = useState('')
  const [copied, setCopied] = useState(false)
  const [msg, setMsg] = useState({ ok: '', err: '' })
  const [linkInfo, setLinkInfo] = useState(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const res = await getStudentRecord(studentId)
        if (!active) return
        const doc = res?.data || res
        setRecord(doc)
        setFullAddress(doc?.fullAddress || '')
        setLandmark(doc?.addressLandmark || '')
        setPincode(doc?.pincode || '')
      } catch {
        if (active) setMsg({ ok: '', err: 'Could not load student address.' })
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [studentId])

  const saveAddress = async (e) => {
    e.preventDefault()
    setBusy('save')
    setMsg({ ok: '', err: '' })
    try {
      const res = await updateStudentRecord(studentId, {
        fullAddress: fullAddress.trim(),
        addressLandmark: landmark.trim(),
        pincode: pincode.trim(),
      })
      const doc = res?.data || res
      setRecord(doc)
      setEditing(false)
      setMsg({ ok: 'Student address updated.', err: '' })
    } catch (err) {
      setMsg({ ok: '', err: err.message || 'Could not update address.' })
    } finally {
      setBusy('')
    }
  }

  const handleLink = async (openWhatsapp) => {
    setBusy(openWhatsapp ? 'wa' : 'copy')
    setMsg({ ok: '', err: '' })
    setCopied(false)
    try {
      const res = await createStudentAddressLink(studentId)
      const data = res?.data || res
      setLinkInfo(data)
      if (openWhatsapp && data?.whatsappUrl) {
        window.open(data.whatsappUrl, '_blank', 'noopener,noreferrer')
        setMsg({ ok: 'WhatsApp address form message opened.', err: '' })
      } else if (data?.addressUrl) {
        await navigator.clipboard?.writeText(data.addressUrl).catch(() => {})
        setCopied(true)
        setMsg({ ok: 'Unique address link copied to clipboard.', err: '' })
      }
    } catch (err) {
      setMsg({ ok: '', err: err.message || 'Could not generate address link.' })
    } finally {
      setBusy('')
    }
  }

  const hasAddress = Boolean(record?.fullAddress)

  return (
    <Card>
      <CardHeader className="border-b border-border py-3.5 px-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <MapPin size={18} className="text-primary shrink-0" />
          <h3 className="card__title">Complete Home Address</h3>
          {!loading && (
            <Badge size="sm" variant={hasAddress ? 'success' : 'warning'}>
              {hasAddress ? 'Saved' : 'Pending'}
            </Badge>
          )}
        </div>
        {!loading && (
          <Button size="sm" onClick={() => setEditing((v) => !v)}>
            {editing ? (
              'Cancel'
            ) : hasAddress ? (
              <><Edit2 size={14} className="mr-1.5" />Edit address</>
            ) : (
              <><Plus size={14} className="mr-1.5" />Add address</>
            )}
          </Button>
        )}
      </CardHeader>

      <CardBody className="p-5" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {msg.err && <Alert variant="error" title={msg.err} />}
        {msg.ok && <Alert variant="success" title={msg.ok} />}

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading address…</p>
        ) : editing ? (
          <form onSubmit={saveAddress} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label className="text-xs font-semibold block mb-1.5">Full Home Address *</label>
              <textarea
                rows={2}
                required
                maxLength={500}
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                placeholder="House / Flat No., Building, Street, Mohalla"
                className="field__control-textarea text-xs w-full"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold block mb-1.5">Landmark</label>
                <input
                  type="text"
                  maxLength={200}
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Nearby landmark"
                  className="field__control-input text-xs w-full"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1.5">Pincode</label>
                <input
                  type="text"
                  maxLength={10}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="800020"
                  className="field__control-input text-xs w-full"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" loading={busy === 'save'}>
                <Save size={14} className="mr-1.5" />Save Address
              </Button>
            </div>
          </form>
        ) : hasAddress ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <p className="text-sm font-medium text-foreground" style={{ margin: 0 }}>{record.fullAddress}</p>
            {(record.addressLandmark || record.pincode || record.addressUpdatedAt) && (
              <p className="text-xs text-muted-foreground" style={{ margin: 0 }}>
                {[
                  record.addressLandmark ? `Landmark: ${record.addressLandmark}` : '',
                  record.pincode ? `PIN: ${record.pincode}` : '',
                  record.addressUpdatedAt ? `Updated ${new Date(record.addressUpdatedAt).toLocaleString('en-IN')} (${record.addressUpdatedBy || 'admin'})` : '',
                ].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground" style={{ margin: 0 }}>
            Complete home address has not been added yet.
          </p>
        )}

        <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span className="text-xs text-muted-foreground">
            Send a unique link to the parent/student so they can fill their home address directly into this student&apos;s record:
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <Button
              size="sm"
              loading={busy === 'wa'}
              onClick={() => handleLink(true)}
              style={{ background: '#16a34a', borderColor: '#16a34a', color: '#ffffff' }}
            >
              <MessageCircle size={14} className="mr-1.5" />Send Address Link on WhatsApp
            </Button>
            <Button
              size="sm"
              loading={busy === 'copy'}
              onClick={() => handleLink(false)}
              style={{ color: '#ffffff' }}
            >
              {copied ? <Check size={14} className="mr-1.5" /> : <Copy size={14} className="mr-1.5" />}
              {copied ? 'Link Copied!' : 'Copy Address Link'}
            </Button>
          </div>
          {linkInfo?.addressUrl && (
            <div className="text-xs text-muted-foreground break-all">
              Link:{' '}
              <a href={linkInfo.addressUrl} target="_blank" rel="noreferrer" className="underline text-foreground">
                {linkInfo.addressUrl}
              </a>
            </div>
          )}
        </div>
      </CardBody>
    </Card>
  )
}
