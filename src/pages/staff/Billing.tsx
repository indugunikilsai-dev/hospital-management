import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Ban, Banknote, Eye, Plus, Receipt, Trash2 } from 'lucide-react'
import { invoicesApi, patientsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { Button, DataView, EmptyState, Field, Modal, PageHeader, StatCard, StatusBadge, Tabs } from '../../components/ui'
import { InvoiceModal } from '../../components/InvoiceView'
import { PayModal } from '../../components/PayModal'
import type { Invoice, InvoiceCategory, InvoiceItem, InvoiceStatus } from '../../types'
import { formatCurrency, formatDate, patientName } from '../../utils/format'
import { toast } from '../../utils/toast'

type TabKey = InvoiceStatus | 'all'
const CATEGORIES: InvoiceCategory[] = ['consultation', 'lab', 'pharmacy', 'room', 'procedure', 'other']

export default function StaffBilling() {
  const [tab, setTab] = useState<TabKey>('unpaid')
  const [viewing, setViewing] = useState<Invoice | null>(null)
  const [collecting, setCollecting] = useState<Invoice | null>(null)
  const [creating, setCreating] = useState(false)
  const state = useApi(() => invoicesApi.list({ _expand: 'patient', _sort: 'date', _order: 'desc' }))
  const all = state.data ?? []
  const list = tab === 'all' ? all : all.filter((i) => i.status === tab)
  const sum = (s: InvoiceStatus) => all.filter((i) => i.status === s).reduce((t, i) => t + i.total, 0)

  const voidInvoice = async (inv: Invoice) => {
    try {
      await invoicesApi.void(inv.id, 'Waived by billing desk')
      toast.success(`${inv.invoiceNumber} voided`)
      state.reload()
    } catch (e) {
      toast.error(e)
    }
  }

  return (
    <div className="stack">
      <PageHeader
        title="Billing desk"
        actions={
          <Button icon={Plus} onClick={() => setCreating(true)}>
            New invoice
          </Button>
        }
      />
      <div className="stats-grid">
        <StatCard icon={Receipt} label="Outstanding" value={formatCurrency(sum('unpaid'))} tone="amber" />
        <StatCard icon={Banknote} label="Collected" value={formatCurrency(sum('paid'))} tone="green" />
        <StatCard icon={Receipt} label="Refunded" value={formatCurrency(sum('refunded'))} tone="violet" />
        <StatCard icon={Receipt} label="Invoices" value={all.length} />
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={(['unpaid', 'paid', 'refunded', 'cancelled', 'all'] as TabKey[]).map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1), count: t === 'all' ? all.length : all.filter((i) => i.status === t).length }))}
      />
      <DataView {...state}>
        {() =>
          list.length ? (
            <div className="table-wrap card">
              <table className="table">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Patient</th>
                    <th>Date</th>
                    <th>Items</th>
                    <th className="text-right">Total</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((inv) => (
                    <tr key={inv.id}>
                      <td className="mono">{inv.invoiceNumber}</td>
                      <td>
                        <Link to={`/staff/patients/${inv.patientId}`}>{patientName(inv.patient)}</Link>
                      </td>
                      <td>{formatDate(inv.date)}</td>
                      <td className="cell-wrap">
                        {inv.items[0]?.description}
                        {inv.items.length > 1 && <span className="muted"> +{inv.items.length - 1}</span>}
                      </td>
                      <td className="text-right">
                        <strong>{formatCurrency(inv.total)}</strong>
                      </td>
                      <td>
                        <StatusBadge status={inv.status} />
                      </td>
                      <td className="text-right nowrap">
                        <Button size="sm" variant="ghost" icon={Eye} aria-label="View invoice" onClick={() => setViewing(inv)} />
                        {inv.status === 'unpaid' && (
                          <>
                            <Button size="sm" variant="secondary" icon={Banknote} onClick={() => setCollecting(inv)}>
                              Collect
                            </Button>
                            <Button size="sm" variant="ghost" className="text-red" icon={Ban} aria-label="Void invoice" title="Void" onClick={() => voidInvoice(inv)} />
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={Receipt} title="No invoices" />
          )
        }
      </DataView>
      {viewing && <InvoiceModal invoice={viewing} onClose={() => setViewing(null)} />}
      {collecting && <PayModal invoice={collecting} allowCash onClose={() => setCollecting(null)} onPaid={state.reload} />}
      {creating && <CreateInvoiceModal onClose={() => setCreating(false)} onDone={state.reload} />}
    </div>
  )
}

const EMPTY_ITEM: InvoiceItem = { description: '', category: 'pharmacy', quantity: 1, unitPrice: 0 }

function CreateInvoiceModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { data: patients } = useApi(() => patientsApi.list({ _sort: 'firstName' }))
  const [patientId, setPatientId] = useState('')
  const [items, setItems] = useState<InvoiceItem[]>([{ ...EMPTY_ITEM }])
  const [discount, setDiscount] = useState(0)
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (i: number, patch: Partial<InvoiceItem>) => setItems((x) => x.map((it, j) => (j === i ? { ...it, ...patch } : it)))
  const subtotal = items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)

  const submit = async () => {
    setBusy(true)
    try {
      const inv = await invoicesApi.createInvoice({ patientId: Number(patientId), items: items.filter((i) => i.description.trim()), discount, notes })
      toast.success(`${inv.invoiceNumber} created for ${formatCurrency(inv.total)}`)
      onDone()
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
      size="lg"
      title="New invoice"
      onClose={onClose}
      footer={
        <>
          <span className="footer-total">
            Subtotal <strong>{formatCurrency(subtotal)}</strong> <span className="muted small">+ GST, − insurance</span>
          </span>
          <Button loading={busy} disabled={!patientId || !items.some((i) => i.description.trim())} onClick={submit}>
            Create invoice
          </Button>
        </>
      }
    >
      <Field label="Patient">
        <select value={patientId} onChange={(e) => setPatientId(e.target.value)}>
          <option value="">Select patient</option>
          {patients?.map((p) => (
            <option key={p.id} value={p.id}>
              {patientName(p)} ({p.mrn})
            </option>
          ))}
        </select>
      </Field>
      <div className="med-rows">
        {items.map((it, i) => (
          <div key={i} className="med-row med-row--invoice">
            <input placeholder="Description" value={it.description} onChange={(e) => set(i, { description: e.target.value })} />
            <select value={it.category} onChange={(e) => set(i, { category: e.target.value as InvoiceCategory })}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <input type="number" min={1} aria-label="Quantity" value={it.quantity} onChange={(e) => set(i, { quantity: Number(e.target.value) })} />
            <input type="number" min={0} aria-label="Unit price" value={it.unitPrice} onChange={(e) => set(i, { unitPrice: Number(e.target.value) })} />
            <button type="button" className="icon-btn" aria-label="Remove item" onClick={() => setItems((x) => (x.length > 1 ? x.filter((_, j) => j !== i) : [{ ...EMPTY_ITEM }]))}>
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        <Button size="sm" variant="ghost" icon={Plus} onClick={() => setItems((x) => [...x, { ...EMPTY_ITEM }])}>
          Add item
        </Button>
      </div>
      <div className="grid-2">
        <Field label="Discount (₹)">
          <input type="number" min={0} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} />
        </Field>
        <Field label="Notes">
          <input value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
