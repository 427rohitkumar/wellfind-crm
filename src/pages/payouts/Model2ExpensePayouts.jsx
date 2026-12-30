import { useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui'
import ExpensesTab from '@/pages/finance/ExpensesTab'

/** Expense Payouts (Model 2): non-teacher operational payouts synced directly with ExpensesTab. */
export default function Model2ExpensePayouts() {
  const [refreshTick, setRefreshTick] = useState(0)

  return (
    <div className="page__section" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Expense Payouts</h1>
          <p className="page__description">
            Non-teacher operational payouts — marketing, software, servers, salaries &amp; vendor expenses (synced with Business Finance → Expenses).
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/admin/payouts/teacher-payments" style={{ textDecoration: 'none' }}>
            <Button variant="outline" size="sm">← Teacher Payouts</Button>
          </Link>
          <Button variant="outline" size="sm" onClick={() => setRefreshTick((n) => n + 1)}>
            <RefreshCw size={14} style={{ marginRight: 6 }} />Refresh
          </Button>
        </div>
      </header>

      <ExpensesTab period="this_month" from="" to="" includeTest={false} refreshTick={refreshTick} />
    </div>
  )
}
