import { AlertTriangle, CheckCircle2, CreditCard, Info } from 'lucide-react'
import { Button } from '@/components/ui'
import { Modal } from '@/pages/admin/adminUi'

/**
 * Confirmation popup for marking or reverting a teacher's registration payment
 * as a Test-Mode / Temporary payment (deduct ₹1,000 once on 1st tuition payout).
 */
export default function TestModeFeeModal({
  teacherName,
  teacherEmail,
  fee = {},
  paymentMeta = null,
  saving = false,
  onConfirm,
  onClose,
}) {
  const isCurrentlyTestMode = Boolean(fee.isTestModePayment)
  const amount = Number(fee.amount ?? 1000).toLocaleString('en-IN')
  const paymentId = paymentMeta?.razorpayPaymentId || fee.transactionRef || 'None'
  const paidDate = paymentMeta?.paidAt
    ? new Date(paymentMeta.paidAt).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : fee.paymentDate || 'Unknown'

  const gatewayModeLabel =
    paymentMeta?.mode === 'test'
      ? 'Razorpay Test Mode (Sandbox — No Real Money)'
      : paymentMeta?.mode === 'live'
        ? 'Razorpay Live Mode'
        : fee.paymentMethod === 'razorpay'
          ? 'Razorpay Online'
          : 'Manual / Admin Marked'

  return (
    <Modal
      title={isCurrentlyTestMode ? 'Revert to Real Paid Fee?' : 'Mark as Test-Mode Payment (1st Payout Deduction)'}
      description={teacherName ? `${teacherName}${teacherEmail ? ` · ${teacherEmail}` : ''}` : undefined}
      onClose={onClose}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: 13 }}>
        {/* Highlighted Payment Details */}
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 10,
            border: '1px solid var(--color-border, #e2e8f0)',
            background: 'var(--color-muted, #f8fafc)',
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '8px 14px',
          }}
        >
          <div>
            <div style={{ fontSize: 11, color: '#64748b' }}>Registration Amount</div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>₹{amount} (1-Year Fee)</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: '#64748b' }}>Academic Year</div>
            <div style={{ fontWeight: 600 }}>{fee.year || '2026–2027'}</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: '#64748b' }}>Payment Date</div>
            <div style={{ fontWeight: 600 }}>{paidDate}</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: '#64748b' }}>Transaction / Payment ID</div>
            <div style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 600, wordBreak: 'break-all' }}>
              {paymentId}
            </div>
          </div>
          <div style={{ gridColumn: '1 / -1', paddingTop: 4, borderTop: '1px dashed #cbd5e1', display: 'flex', alignItems: 'center', gap: 6 }}>
            <CreditCard size={14} style={{ color: paymentMeta?.mode === 'test' ? '#d97706' : '#0f172a' }} />
            <span style={{ fontSize: 12, color: '#475569' }}>Gateway Mode:</span>
            <strong style={{ color: paymentMeta?.mode === 'test' ? '#b45309' : '#0f172a' }}>
              {gatewayModeLabel}
            </strong>
          </div>
        </div>

        {/* Clear Instructions */}
        {!isCurrentlyTestMode ? (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 10,
              background: '#fffbeb',
              border: '1px solid #fcd34d',
              color: '#78350f',
              display: 'flex',
              gap: 10,
              alignItems: 'flex-start',
            }}
          >
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2, color: '#d97706' }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, lineHeight: 1.45 }}>
              <b>What happens when you confirm this:</b>
              <span>1. This payment will be flagged as a <b>Temporary Test-Mode Payment</b> (system checking only).</span>
              <span>2. Teacher&apos;s Dashboard &amp; Application Status will clearly show that <b>₹{amount} (1-year fee)</b> will be deducted once from their <b>1st tuition payout</b> after student allocation.</span>
              <span>3. In <b>Teacher Payouts</b>, Admin will get the option to deduct ₹{amount} on the first payout (never deducted twice in the same year).</span>
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 10,
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              color: '#166534',
              display: 'flex',
              gap: 10,
              alignItems: 'flex-start',
            }}
          >
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: 12.5, lineHeight: 1.45 }}>
              <b>Reverting to Real Paid Fee:</b> Teacher&apos;s dashboard notice will be cleared and ₹{amount} will <b>not</b> be deducted from their 1st tuition payout.
            </div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="button"
            variant={isCurrentlyTestMode ? 'primary' : 'warning'}
            size="sm"
            onClick={onConfirm}
            disabled={saving}
          >
            <Info size={14} style={{ marginRight: 6 }} />
            {saving
              ? 'Saving…'
              : isCurrentlyTestMode
                ? 'Confirm Revert to Real Paid'
                : `Confirm · Deduct ₹${amount} on 1st Payout`}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
