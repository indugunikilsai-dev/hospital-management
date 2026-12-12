import { useState } from 'react'
import { Building2, CreditCard, Lock, Smartphone } from 'lucide-react'
import { invoicesApi } from '../api'
import type { Invoice, PaymentMethod } from '../types'
import { formatCurrency } from '../utils/format'
import { toast } from '../utils/toast'
import { Button, Field, Modal } from './ui'

const METHODS: { value: PaymentMethod; label: string; icon: typeof CreditCard }[] = [
  { value: 'upi', label: 'UPI', icon: Smartphone },
  { value: 'card', label: 'Card', icon: CreditCard },
  { value: 'netbanking', label: 'Net banking', icon: Building2 },
]
const BANKS = ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank']

/**
 * Simulated payment checkout. No real payment details are sent anywhere —
 * the API only records the chosen method.
 */
export function PayModal({ invoice, onClose, onPaid, allowCash = false }: { invoice: Invoice | null; onClose: () => void; onPaid: (inv: Invoice) => void; allowCash?: boolean }) {
  const [method, setMethod] = useState<PaymentMethod>('upi')
  const [upi, setUpi] = useState('')
  const [card, setCard] = useState({ number: '', expiry: '', cvv: '', name: '' })
  const [bank, setBank] = useState(BANKS[0])
  const [busy, setBusy] = useState(false)

  if (!invoice) return null
  const methods = allowCash ? [...METHODS, { value: 'cash' as const, label: 'Cash', icon: CreditCard }] : METHODS

  const valid =
    method === 'upi' ? /^[\w.-]+@[\w]+$/.test(upi) : method === 'card' ? card.number.replace(/\s/g, '').length >= 12 && /^\d{2}\/\d{2}$/.test(card.expiry) && card.cvv.length >= 3 : true

  const pay = async () => {
    setBusy(true)
    try {
      const res = await invoicesApi.pay(invoice.id, method)
      toast.success(`Payment of ${formatCurrency(res.invoice.total)} successful · ${res.payment.transactionId}`)
      onPaid(res.invoice)
      onClose()
    } catch (e) {
      toast.error(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      title={`Pay ${invoice.invoiceNumber}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button icon={Lock} loading={busy} disabled={!valid} onClick={pay}>
            Pay {formatCurrency(invoice.total)}
          </Button>
        </>
      }
    >
      <div className="pay-summary">
        {invoice.items.map((it, i) => (
          <div key={i} className="row-between">
            <span>
              {it.description} {it.quantity > 1 && <span className="muted">× {it.quantity}</span>}
            </span>
            <span>{formatCurrency(it.quantity * it.unitPrice)}</span>
          </div>
        ))}
        <div className="row-between muted">
          <span>Tax</span>
          <span>{formatCurrency(invoice.tax)}</span>
        </div>
        {invoice.discount > 0 && (
          <div className="row-between text-green">
            <span>Discount</span>
            <span>− {formatCurrency(invoice.discount)}</span>
          </div>
        )}
        {invoice.insuranceCoverage > 0 && (
          <div className="row-between text-green">
            <span>Insurance coverage</span>
            <span>− {formatCurrency(invoice.insuranceCoverage)}</span>
          </div>
        )}
        <div className="row-between total">
          <span>Total payable</span>
          <span>{formatCurrency(invoice.total)}</span>
        </div>
      </div>

      <div className="segmented">
        {methods.map(({ value, label, icon: Icon }) => (
          <button key={value} type="button" className={method === value ? 'active' : ''} onClick={() => setMethod(value)}>
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {method === 'upi' && (
        <Field label="UPI ID" hint="e.g. name@okbank">
          <input value={upi} onChange={(e) => setUpi(e.target.value.trim())} placeholder="yourname@upi" />
        </Field>
      )}
      {method === 'card' && (
        <div className="grid-2">
          <Field label="Card number" className="span-2">
            <input inputMode="numeric" value={card.number} maxLength={19} onChange={(e) => setCard({ ...card, number: e.target.value.replace(/[^\d ]/g, '') })} placeholder="4111 1111 1111 1111" />
          </Field>
          <Field label="Name on card" className="span-2">
            <input value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} />
          </Field>
          <Field label="Expiry (MM/YY)">
            <input value={card.expiry} maxLength={5} onChange={(e) => setCard({ ...card, expiry: e.target.value })} placeholder="08/28" />
          </Field>
          <Field label="CVV">
            <input type="password" inputMode="numeric" maxLength={4} value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, '') })} />
          </Field>
        </div>
      )}
      {method === 'netbanking' && (
        <Field label="Select your bank">
          <select value={bank} onChange={(e) => setBank(e.target.value)}>
            {BANKS.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </Field>
      )}
      <p className="small muted secure-note">
        <Lock size={12} /> Demo checkout — no real money is charged and card details are never sent to the server.
      </p>
    </Modal>
  )
}
