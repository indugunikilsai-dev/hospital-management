import { CreditCard, HeartPulse, Printer } from 'lucide-react'
import type { Invoice } from '../types'
import { capitalize, formatCurrency, formatDate, formatDateTime } from '../utils/format'
import { Button, Modal, StatusBadge } from './ui'

/** Printable invoice / receipt. */
export function InvoiceModal({ invoice, onClose, onPay }: { invoice: Invoice; onClose: () => void; onPay?: () => void }) {
  return (
    <Modal
      open
      size="lg"
      title={invoice.invoiceNumber}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
            Print / Save PDF
          </Button>
          {onPay && (
            <Button icon={CreditCard} onClick={onPay}>
              Pay {formatCurrency(invoice.total)}
            </Button>
          )}
        </>
      }
    >
      <div className="invoice printable">
        <div className="invoice__head">
          <div className="brand">
            <span className="brand__logo">
              <HeartPulse size={18} />
            </span>
            <span>
              CarePlus Hospital
              <small>Banjara Hills, Hyderabad · GSTIN 36AAACC1234F1Z5</small>
            </span>
          </div>
          <div className="text-right">
            <StatusBadge status={invoice.status} />
            <div className="small muted">Issued {formatDate(invoice.date)}</div>
            {invoice.status === 'unpaid' && <div className="small muted">Due {formatDate(invoice.dueDate)}</div>}
            {invoice.paidAt && <div className="small muted">Paid {formatDateTime(invoice.paidAt)}</div>}
          </div>
        </div>
        {invoice.patient && (
          <p className="small">
            Billed to: <strong>{`${invoice.patient.firstName} ${invoice.patient.lastName}`}</strong> ({invoice.patient.mrn})
          </p>
        )}
        <table className="table">
          <thead>
            <tr>
              <th>Description</th>
              <th>Category</th>
              <th className="text-right">Qty</th>
              <th className="text-right">Rate</th>
              <th className="text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((it, i) => (
              <tr key={i}>
                <td>{it.description}</td>
                <td className="muted">{capitalize(it.category)}</td>
                <td className="text-right">{it.quantity}</td>
                <td className="text-right">{formatCurrency(it.unitPrice)}</td>
                <td className="text-right">{formatCurrency(it.quantity * it.unitPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="invoice__totals">
          <div className="row-between">
            <span>Subtotal</span>
            <span>{formatCurrency(invoice.subtotal)}</span>
          </div>
          <div className="row-between">
            <span>GST</span>
            <span>{formatCurrency(invoice.tax)}</span>
          </div>
          {invoice.discount > 0 && (
            <div className="row-between">
              <span>Discount</span>
              <span>− {formatCurrency(invoice.discount)}</span>
            </div>
          )}
          {invoice.insuranceCoverage > 0 && (
            <div className="row-between">
              <span>Insurance coverage</span>
              <span>− {formatCurrency(invoice.insuranceCoverage)}</span>
            </div>
          )}
          <div className="row-between total">
            <span>Total</span>
            <span>{formatCurrency(invoice.total)}</span>
          </div>
        </div>
        {invoice.notes && <p className="small muted">{invoice.notes}</p>}
      </div>
    </Modal>
  )
}
