import { useState } from 'react'
import { FlaskConical, RotateCcw, AlertTriangle } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogClose,
  Button,
} from '@/components/ui'

/**
 * Clear, bordered toggle pill for tagging/untagging a record as a Test Record.
 * Always requires explicit confirmation in a modal dialog before toggling.
 */
export default function TestRecordToggle({ isTest, onToggle }) {
  const [busy, setBusy] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const handleConfirm = async () => {
    if (busy) return
    setBusy(true)
    try {
      await onToggle(!isTest)
      setConfirmOpen(false)
    } finally {
      setBusy(false)
    }
  }

  const modal = (
    <Dialog open={confirmOpen} onOpenChange={(open) => !open && !busy && setConfirmOpen(false)}>
      <DialogContent size="sm">
        <DialogHeader
          title={isTest ? 'Remove Test Record Tag?' : 'Mark as Test Record?'}
          description={
            isTest
              ? 'Include this record in live analytics again'
              : 'Exclude this record from live finance analytics'
          }
          action={!busy ? <DialogClose /> : null}
        />
        <DialogBody>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              padding: 14,
              borderRadius: 10,
              background: '#fffbeb',
              border: '1px solid #fde68a',
              color: '#92400e',
              fontSize: 13,
              lineHeight: 1.5,
            }}
          >
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2, color: '#d97706' }} />
            <span>
              {isTest
                ? 'Are you sure you want to remove the Test Record tag? This record will be counted in live revenue, commission, and analytics again.'
                : 'Are you sure you want to mark this as a Test Record? It will be excluded from live revenue, commission, and payout analytics.'}
            </span>
          </div>
        </DialogBody>
        <DialogFooter justify="end">
          <Button variant="ghost" onClick={() => setConfirmOpen(false)} disabled={busy}>
            Cancel
          </Button>
          <Button variant={isTest ? 'primary' : 'warning'} onClick={handleConfirm} disabled={busy}>
            {busy ? 'Saving…' : isTest ? 'Confirm Remove Tag' : 'Confirm Mark as Test'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )

  if (isTest) {
    return (
      <>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '4px 6px 4px 10px',
            borderRadius: 8,
            background: '#fef3c7',
            border: '1px solid #f59e0b',
            color: '#92400e',
            fontSize: 12.5,
            fontWeight: 700,
          }}
        >
          <FlaskConical size={13} />
          <span>Test Record</span>
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirmOpen(true)}
            title="Undo / Remove Test Record tag"
            aria-label="Undo Test Record tag"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '3px 7px',
              borderRadius: 6,
              border: '1px solid #d97706',
              background: '#ffffff',
              color: '#92400e',
              fontSize: 11.5,
              fontWeight: 600,
              cursor: busy ? 'wait' : 'pointer',
            }}
          >
            <RotateCcw size={12} />
            <span>{busy ? '…' : 'Undo'}</span>
          </button>
        </div>
        {modal}
      </>
    )
  }

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => setConfirmOpen(true)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 12px',
          borderRadius: 8,
          border: '1px solid #cbd5e1',
          background: '#ffffff',
          color: '#1e293b',
          fontSize: 12.5,
          fontWeight: 600,
          cursor: busy ? 'wait' : 'pointer',
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.05)',
        }}
      >
        <FlaskConical size={14} style={{ color: '#d97706' }} />
        <span>{busy ? 'Saving…' : 'Mark as Test Record'}</span>
      </button>
      {modal}
    </>
  )
}
