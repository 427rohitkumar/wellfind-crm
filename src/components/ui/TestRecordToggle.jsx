import { useState } from 'react'
import { FlaskConical, RotateCcw } from 'lucide-react'

/**
 * Clear, bordered toggle pill for tagging/untagging a record as a Test Record.
 * When active, renders a distinct amber "Test Record" pill with an attached Undo button.
 */
export default function TestRecordToggle({ isTest, onToggle }) {
  const [busy, setBusy] = useState(false)

  const handleClick = async () => {
    if (busy) return
    setBusy(true)
    try {
      await onToggle(!isTest)
    } finally {
      setBusy(false)
    }
  }

  if (isTest) {
    return (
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
          onClick={handleClick}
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
    )
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={handleClick}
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
  )
}
