import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { Button } from '@/components/ui'
import { Modal } from '@/pages/admin/adminUi'

/**
 * Reusable custom confirmation & alert modal for CRM actions
 * (replaces browser-native window.confirm / window.alert).
 */
export default function ConfirmModal({
  open,
  title = 'Please confirm',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger', // 'danger' | 'warning' | 'primary' | 'success'
  alertOnly = false,
  loading = false,
  onConfirm,
  onClose,
}) {
  if (!open) return null

  const isSuccess = variant === 'success'
  const isDanger = variant === 'danger' || variant === 'warning'
  const Icon = isSuccess ? CheckCircle2 : isDanger ? AlertTriangle : Info
  const accentBg = isSuccess ? '#f0fdf4' : isDanger ? '#fffbeb' : '#eff6ff'
  const accentBorder = isSuccess ? '#bbf7d0' : isDanger ? '#fcd34d' : '#bfdbfe'
  const accentText = isSuccess ? '#166534' : isDanger ? '#92400e' : '#1e3a8a'

  return (
    <Modal title={title} onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 10,
            background: accentBg,
            border: `1px solid ${accentBorder}`,
            color: accentText,
            display: 'flex',
            gap: 10,
            alignItems: 'flex-start',
            fontSize: 13.5,
            lineHeight: 1.5,
          }}
        >
          <Icon size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>{message}</div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          {!alertOnly && (
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={loading}>
              {cancelLabel}
            </Button>
          )}
          <Button
            type="button"
            variant={variant === 'danger' ? 'danger' : variant === 'warning' ? 'warning' : 'primary'}
            size="sm"
            onClick={alertOnly ? onClose : onConfirm}
            disabled={loading}
          >
            {loading ? 'Processing…' : alertOnly ? 'OK' : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
