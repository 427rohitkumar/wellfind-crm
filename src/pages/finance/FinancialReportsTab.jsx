import { useState } from 'react'
import { Download, FileSpreadsheet, Printer } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { fmtDateIst, fmtInr, getFinancialReport } from '@/services/financeService'
import { downloadCSV, downloadExcelXML, printFinancialReport } from '@/utils/exportData'

const REPORT_CATEGORIES = [
  { id: 'monthly_pnl', label: '1. Monthly Profit & Loss Statement' },
  { id: 'annual_pnl', label: '2. Annual Profit & Loss Statement' },
  { id: 'revenue_breakdown', label: '3. Revenue Breakdown' },
  { id: 'expense_breakdown', label: '4. Expense Breakdown' },
  { id: 'teacher_commission', label: '5. Teacher Commission Report' },
  { id: 'teacher_payout', label: '6. Teacher Payout Report' },
  { id: 'assessment_revenue', label: '7. Assessment Revenue Report' },
  { id: 'cash_flow', label: '8. Cash Flow Report' },
  { id: 'outstanding_receivables', label: '9. Outstanding Receivables Report' },
  { id: 'outstanding_payables', label: '10. Outstanding Payables Report' },
  { id: 'transaction_ledger', label: '11. Transaction Ledger Report' },
  { id: 'held_registration_deposits', label: '12. Held Registration Deposits (Refund-Protected)' },
]

export default function FinancialReportsTab({ period, from, to, includeTest, refreshTick }) {
  const [reportType, setReportType] = useState('monthly_pnl')
  const { data, loading, error } = useLoad(
    () => getFinancialReport({ type: reportType, period, from, to, includeTest }),
    [reportType, period, from, to, includeTest, refreshTick],
  )

  const columns = (data?.columns || []).map((c) => ({
    header: c.label,
    value: (r) => r[c.key] ?? '',
  }))
  const rows = data?.rows || []
  const reportTitle = REPORT_CATEGORIES.find((r) => r.id === reportType)?.label || 'Financial Report'

  const handleExportCsv = async () => {
    await getFinancialReport({ type: reportType, period, from, to, includeTest, auditExport: 'true' }).catch(() => {})
    downloadCSV(`wellfind-${reportType}-${period}.csv`, columns, rows)
  }

  const handleExportExcel = async () => {
    await getFinancialReport({ type: reportType, period, from, to, includeTest, auditExport: 'true' }).catch(() => {})
    downloadExcelXML(`wellfind-${reportType}-${period}.xls`, reportTitle, columns, rows)
  }

  const handleExportPdf = async () => {
    await getFinancialReport({ type: reportType, period, from, to, includeTest, auditExport: 'true' }).catch(() => {})
    const summaryEntries = Object.entries(data?.summary || {}).map(([k, v]) => [k.replace(/([A-Z])/g, ' $1'), typeof v === 'number' ? fmtInr(v) : String(v)])
    printFinancialReport(reportTitle, data?.period?.label || period, summaryEntries, columns, rows)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card>
        <div className="wf-sectionhead" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3>Wellfind Academic — Financial Reports</h3>
            <p>Generated: {data?.generatedAt ? fmtDateIst(data.generatedAt) : '—'} · Period: {data?.period?.label || period}</p>
          </div>
          <div className="wf-fin-toolbar">
            <select className={inputCls} style={{ width: 270 }} value={reportType} onChange={(e) => setReportType(e.target.value)} aria-label="Report type">
              {REPORT_CATEGORIES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
            <Button size="sm" variant="outline" onClick={handleExportCsv}><Download size={14} style={{ marginRight: 5 }} />CSV</Button>
            <Button size="sm" variant="outline" onClick={handleExportExcel}><FileSpreadsheet size={14} style={{ marginRight: 5 }} />Excel</Button>
            <Button size="sm" variant="outline" onClick={handleExportPdf}><Printer size={14} style={{ marginRight: 5 }} />PDF</Button>
          </div>
        </div>

        {loading && !data ? (
          <PageLoader label="Generating report…" />
        ) : error ? (
          <div className="wf-pad"><Notice error={error} /></div>
        ) : (
          <>
            {data?.summary && Object.keys(data.summary).length > 0 && (
              <div className="wf-fin-pos-grid">
                {Object.entries(data.summary).map(([k, v]) => (
                  <div key={k} className="wf-fin-pos-item">
                    <small>{k.replace(/([A-Z])/g, ' $1')}</small>
                    <b>{typeof v === 'number' && k !== 'count' ? fmtInr(v) : String(v)}</b>
                  </div>
                ))}
              </div>
            )}

            <div className="wf-table-wrap">
              <table className="wf-table">
                <thead>
                  <tr>{(data?.columns || []).map((c) => <th key={c.key}>{c.label}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr><td colSpan={Math.max(1, columns.length)} className="wf-state">No records in this reporting period.</td></tr>
                  ) : (
                    rows.map((r, idx) => (
                      <tr key={idx}>
                        {(data?.columns || []).map((c) => (
                          <td key={c.key}>
                            {typeof r[c.key] === 'number' && /amount|gross|net|cost/i.test(c.key)
                              ? fmtInr(r[c.key])
                              : String(r[c.key] ?? '—')}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  )
}
