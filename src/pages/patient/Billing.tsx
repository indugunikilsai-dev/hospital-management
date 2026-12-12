import { useState } from 'react'
import { CreditCard, Eye, IndianRupee, Receipt, ShieldCheck, Wallet } from 'lucide-react'
import { invoicesApi, paymentsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { Button, Card, DataView, EmptyState, PageHeader, StatCard, StatusBadge, Tabs } from '../../components/ui'
import { PayModal } from '../../components/PayModal'
import { InvoiceModal } from '../../components/InvoiceView'
import type { Invoice } from '../../types'
import { capitalize, formatCurrency, formatDate, formatDateTime } from '../../utils/format'

type TabKey = 'unpaid' | 'paid' | 'all'

export default function Billing() {
  const [tab, setTab] = useState<TabKey>('unpaid')
  const [paying, setPaying] = useState<Invoice | null>(null)
  const [viewing, setViewing] = useState<Invoice | null>(null)
  const state = useApi(async () => {
    const [invoices, payments] = await Promise.all([invoicesApi.list({ _sort: 'date', _order: 'desc' }), paymentsApi.list({ _sort: 'date', _order: 'desc' })])
    return { invoices, payments }
  })

  const invoices = state.data?.invoices ?? []
  const unpaid = invoices.filter((i) => i.status === 'unpaid')
  const paid = invoices.filter((i) => i.status === 'paid')
  const shown = tab === 'all' ? invoices : tab === 'unpaid' ? unpaid : paid
  const due = unpaid.reduce((s, i) => s + i.total, 0)
  const thisYear = String(new Date().getFullYear())
  const paidThisYear = paid.filter((i) => i.paidAt?.startsWith(thisYear)).reduce((s, i) => s + i.total, 0)
  const insuranceSaved = paid.reduce((s, i) => s + i.insuranceCoverage, 0)

  return (
    <div className="stack">
      <PageHeader title="Bills & payments" subtitle="View invoices, pay online and download receipts." />
      <div className="stats-grid">
        <StatCard icon={Wallet} label="Outstanding" value={formatCurrency(due)} hint={`${unpaid.length} unpaid invoice(s)`} tone={due ? 'amber' : 'green'} />
        <StatCard icon={IndianRupee} label={`Paid in ${thisYear}`} value={formatCurrency(paidThisYear)} tone="primary" />
        <StatCard icon={ShieldCheck} label="Insurance savings" value={formatCurrency(insuranceSaved)} tone="green" />
        <StatCard icon={Receipt} label="Total invoices" value={invoices.length} tone="violet" />
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'unpaid', label: 'Unpaid', count: unpaid.length },
          { value: 'paid', label: 'Paid', count: paid.length },
          { value: 'all', label: 'All invoices', count: invoices.length },
        ]}
      />
      <DataView {...state}>
        {() =>
          shown.length ? (
            <div className="table-wrap card">
              <table className="table">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Date</th>
                    <th>Description</th>
                    <th className="text-right">Amount</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {shown.map((inv) => (
                    <tr key={inv.id}>
                      <td>
                        <strong>{inv.invoiceNumber}</strong>
                      </td>
                      <td>
                        {formatDate(inv.date)}
                        {inv.status === 'unpaid' && <div className="muted small">Due {formatDate(inv.dueDate)}</div>}
                      </td>
                      <td className="cell-wrap">
                        {inv.items[0]?.description}
                        {inv.items.length > 1 && <span className="muted"> +{inv.items.length - 1} more</span>}
                      </td>
                      <td className="text-right">
                        <strong>{formatCurrency(inv.total)}</strong>
                      </td>
                      <td>
                        <StatusBadge status={inv.status} />
                      </td>
                      <td className="text-right nowrap">
                        <Button size="sm" variant="ghost" icon={Eye} onClick={() => setViewing(inv)}>
                          View
                        </Button>
                        {inv.status === 'unpaid' && (
                          <Button size="sm" icon={CreditCard} onClick={() => setPaying(inv)}>
                            Pay
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={Receipt} title={tab === 'unpaid' ? 'No pending bills 🎉' : 'No invoices'} />
          )
        }
      </DataView>

      <Card title="Payment history" padded={false}>
        {state.data?.payments.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Transaction ID</th>
                  <th>Method</th>
                  <th className="text-right">Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {state.data.payments.map((p) => (
                  <tr key={p.id}>
                    <td>{formatDateTime(p.date)}</td>
                    <td className="mono">{p.transactionId}</td>
                    <td>{p.method === 'upi' ? 'UPI' : capitalize(p.method)}</td>
                    <td className={`text-right ${p.amount < 0 ? 'text-green' : ''}`}>{p.amount < 0 ? `+ ${formatCurrency(-p.amount)} refund` : formatCurrency(p.amount)}</td>
                    <td>
                      <StatusBadge status={p.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted card__body">No payments yet.</p>
        )}
      </Card>

      {paying && <PayModal invoice={paying} onClose={() => setPaying(null)} onPaid={state.reload} />}
      {viewing && (
        <InvoiceModal
          invoice={viewing}
          onClose={() => setViewing(null)}
          onPay={
            viewing.status === 'unpaid'
              ? () => {
                  setPaying(viewing)
                  setViewing(null)
                }
              : undefined
          }
        />
      )}
    </div>
  )
}
