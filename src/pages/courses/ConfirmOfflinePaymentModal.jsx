import { useState } from 'react'
import { AlertCircle, CheckCircle2, X } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { confirmEnrollmentPayment } from './coursesService'

export function ConfirmOfflinePaymentModal({ enrollment, onClose, onSuccess }) {
  const [form, setForm] = useState({
    paidAt: new Date().toISOString().slice(0, 10),
    amountPaid: String(enrollment?.amountPaid ?? ''),
    paymentMethod: 'Cash',
    paymentRef: '',
    notes: '',
    sendEmail: true,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!enrollment) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.paidAt) {
      setError('Please select the payment date.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await confirmEnrollmentPayment(enrollment.id, {
        paidAt: form.paidAt,
        amountPaid: form.amountPaid !== '' ? Number(form.amountPaid) : enrollment.amountPaid,
        paymentMethod: form.paymentMethod,
        paymentRef: form.paymentRef.trim(),
        notes: form.notes.trim(),
        sendEmail: form.sendEmail,
      })
      onSuccess?.()
      onClose()
    } catch (err) {
      setError(err.message || 'Could not confirm payment.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 96,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'var(--color-surface, #fff)',
          borderRadius: 14,
          width: '100%',
          maxWidth: 500,
          boxShadow: '0 24px 48px rgba(0,0,0,0.22)',
          border: '1px solid var(--color-border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--color-border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={18} style={{ color: '#16a34a' }} />
              Confirm Offline Payment
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--color-muted-foreground)' }}>
              Mark this student&apos;s course payment as received and activate access.
            </p>
          </div>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {error && (
            <div style={{ padding: '10px 12px', background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 8, fontSize: 12.5 }}>
              <AlertCircle size={14} style={{ display: 'inline', marginRight: 6 }} />
              {error}
            </div>
          )}

          <Card style={{ padding: 12, background: 'var(--color-surface-2)' }}>
            <div style={{ fontWeight: 700, fontSize: 13.5 }}>{enrollment.studentName}</div>
            <div style={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}>
              {enrollment.studentEmail}{enrollment.studentPhone ? ` · ${enrollment.studentPhone}` : ''}
            </div>
            <div style={{ fontSize: 12, marginTop: 4 }}>
              Course: <b>{enrollment.courseTitle || `Course #${enrollment.courseId}`}</b>
            </div>
          </Card>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <div>
              <label className="wf-label">Payment Date *</label>
              <input
                type="date"
                className="wf-form-input"
                value={form.paidAt}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setForm({ ...form, paidAt: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="wf-label">Amount Paid (₹) *</label>
              <input
                type="number"
                min="0"
                className="wf-form-input"
                value={form.amountPaid}
                onChange={(e) => setForm({ ...form, amountPaid: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="wf-label">Payment Mode</label>
              <select
                className="wf-form-select"
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              >
                <option value="Cash">Cash</option>
                <option value="UPI (Offline)">UPI (Offline)</option>
                <option value="Bank Transfer">Bank Transfer / NEFT</option>
                <option value="Cheque">Cheque</option>
                <option value="Card">Card / POS</option>
              </select>
            </div>
            <div>
              <label className="wf-label">Receipt / Ref No. (optional)</label>
              <input
                type="text"
                className="wf-form-input"
                value={form.paymentRef}
                onChange={(e) => setForm({ ...form, paymentRef: e.target.value })}
                placeholder="e.g. REC-104 / UTR"
              />
            </div>
          </div>

          <div>
            <label className="wf-label">Notes (optional)</label>
            <input
              type="text"
              className="wf-form-input"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="e.g. Offline fee collected at office"
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.sendEmail}
              onChange={(e) => setForm({ ...form, sendEmail: e.target.checked })}
            />
            Send enrollment confirmation &amp; course syllabus email to student
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="primary" loading={busy}>
              <CheckCircle2 size={15} style={{ marginRight: 6 }} />
              Confirm Payment &amp; Activate
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
