import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { Card } from '@/components/ui'
import { TableLoader } from '@/components/ui/Loaders'
import { Notice } from '@/pages/admin/adminUi'
import { pillBtnStyle, tdStyle, thStyle } from '@/pages/admin/model2Styles'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { getModel2Finance } from '@/services/adminApi'

function SoftChip({ label, tone = 'slate' }) {
  const map = {
    slate: { bg: '#f1f5f9', border: '#e2e8f0', color: '#475569' },
    green: { bg: '#f0fdf4', border: '#bbf7d0', color: '#15803d' },
    teal: { bg: '#f0fdfa', border: '#99f6e4', color: 'var(--color-primary, #338a84)' },
    blue: { bg: '#eff6ff', border: '#bfdbfe', color: '#1d4ed8' },
  }
  const c = map[tone] || map.slate
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 8px',
        borderRadius: 6,
        fontSize: 11.5,
        fontWeight: 600,
        background: c.bg,
        border: `1px solid ${c.border}`,
        color: c.color,
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </span>
  )
}

const fmtINR = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`

export default function Model2RevenueTab({ refreshTick }) {
  const [subTab, setSubTab] = useState('registration')
  const [search, setSearch] = useState('')
  const { data, loading, error } = useLoad(() => getModel2Finance(), [refreshTick])

  const s = data?.stats || {}
  const regRows = useMemo(() => (Array.isArray(data?.registrationRows) ? data.registrationRows : []), [data])
  const smartRows = useMemo(() => (Array.isArray(data?.smartPaymentRows) ? data.smartPaymentRows : []), [data])
  const q = search.trim().toLowerCase()

  const filteredReg = useMemo(
    () => regRows.filter((r) => !q || `${r.name} ${r.plan} ${r.ref}`.toLowerCase().includes(q)),
    [regRows, q],
  )
  const filteredSmart = useMemo(
    () => smartRows.filter((r) => !q || `${r.name} ${r.receiptNumber} ${r.monthKey}`.toLowerCase().includes(q)),
    [smartRows, q],
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Notice error={error} />

      <Card style={{ padding: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button type="button" onClick={() => setSubTab('registration')} style={pillBtnStyle(subTab === 'registration')}>
              {`Registration Fees (${regRows.length} · ${fmtINR(s.registrationRevenue)})`}
            </button>
            <button type="button" onClick={() => setSubTab('smart')} style={pillBtnStyle(subTab === 'smart')}>
              {`Smart Plan Advances (${smartRows.length} · ${fmtINR(s.smartCollectedTotal)})`}
            </button>
          </div>

          <div className="wf-searchbox" style={{ minWidth: 230, maxWidth: 300 }}>
            <Search size={14} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, plan, ref…"
              className={inputCls}
            />
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          {loading ? (
            <TableLoader rows={5} cols={5} />
          ) : subTab === 'registration' ? (
            filteredReg.length === 0 ? (
              <div style={{ padding: '32px 12px', textAlign: 'center', fontSize: 13, color: '#64748b' }}>
                No registration fee payments match this filter.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Teacher</th>
                    <th style={thStyle}>Plan</th>
                    <th style={thStyle}>Amount</th>
                    <th style={thStyle}>Reference</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReg.map((r) => (
                    <tr key={r.id}>
                      <td style={tdStyle}>
                        <Link to={`/admin/teachers/${r.teacherId}`} style={{ fontWeight: 700, color: 'var(--color-primary, #338a84)', textDecoration: 'none' }}>
                          {r.name}
                        </Link>
                      </td>
                      <td style={tdStyle}><SoftChip label={r.plan} tone="teal" /></td>
                      <td style={{ ...tdStyle, fontWeight: 700, color: '#15803d' }}>{fmtINR(r.amount)}</td>
                      <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{r.ref || '—'}</td>
                      <td style={tdStyle}><SoftChip label="Paid" tone="green" /></td>
                      <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{r.date || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : filteredSmart.length === 0 ? (
            <div style={{ padding: '32px 12px', textAlign: 'center', fontSize: 13, color: '#64748b' }}>
              No Smart Plan online advance payments yet.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Parent / Student</th>
                  <th style={thStyle}>Month</th>
                  <th style={thStyle}>Amount</th>
                  <th style={thStyle}>Receipt #</th>
                  <th style={thStyle}>Status</th>
                  <th style={thStyle}>Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredSmart.map((r) => (
                  <tr key={r.id}>
                    <td style={{ ...tdStyle, fontWeight: 700, color: '#0f172a' }}>{r.name}</td>
                    <td style={tdStyle}>{r.monthKey || '—'}</td>
                    <td style={{ ...tdStyle, fontWeight: 700, color: '#15803d' }}>{fmtINR(r.amount)}</td>
                    <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{r.receiptNumber || '—'}</td>
                    <td style={tdStyle}><SoftChip label={String(r.status || 'paid').toUpperCase()} tone="blue" /></td>
                    <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{r.date || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  )
}
