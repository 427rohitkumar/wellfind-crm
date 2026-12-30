export const TONE_MAP = {
  slate: { bg: '#ffffff', border: '#e2e8f0', accent: '#0f172a' },
  green: { bg: '#f0fdf4', border: '#bbf7d0', accent: '#15803d' },
  amber: { bg: '#fffbeb', border: '#fde68a', accent: '#b45309' },
  blue: { bg: '#f0f9ff', border: '#bae6fd', accent: '#0369a1' },
}

export const statGridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
  gap: 12,
  marginBottom: 16,
}

export function pillBtnStyle(active, activeColor = 'var(--color-primary, #338a84)') {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 13px',
    borderRadius: 999,
    fontSize: 12.5,
    fontWeight: 600,
    cursor: 'pointer',
    border: active ? `1px solid ${activeColor}` : '1px solid var(--color-border-strong, #cbd5e1)',
    background: active ? activeColor : 'var(--color-surface, #ffffff)',
    color: active ? '#ffffff' : 'var(--color-foreground, #334155)',
    transition: 'all 0.15s ease',
  }
}

export const thStyle = {
  padding: '10px 12px',
  fontSize: 11.5,
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: '#64748b',
  borderBottom: '1px solid #e2e8f0',
  textAlign: 'left',
  whiteSpace: 'nowrap',
}

export const tdStyle = {
  padding: '12px',
  fontSize: 13,
  color: '#0f172a',
  borderBottom: '1px solid #f1f5f9',
  verticalAlign: 'top',
}
