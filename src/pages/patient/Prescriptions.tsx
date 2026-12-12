import { useState } from 'react'
import { Pill, Printer, RefreshCw } from 'lucide-react'
import { prescriptionsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { Avatar, Badge, Button, Card, DataView, EmptyState, Field, Modal, PageHeader, StatusBadge, Tabs } from '../../components/ui'
import type { Prescription } from '../../types'
import { formatDate } from '../../utils/format'
import { toast } from '../../utils/toast'

export default function Prescriptions() {
  const [tab, setTab] = useState<'active' | 'completed'>('active')
  const [refill, setRefill] = useState<Prescription | null>(null)
  const state = useApi(() => prescriptionsApi.list({ _expand: 'doctor', _sort: 'date', _order: 'desc' }))
  const list = (state.data ?? []).filter((p) => p.status === tab)

  return (
    <div className="stack">
      <PageHeader title="Prescriptions" subtitle="Your medicines, dosage instructions and refill requests." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'active', label: 'Active', count: state.data?.filter((p) => p.status === 'active').length },
          { value: 'completed', label: 'Past', count: state.data?.filter((p) => p.status === 'completed').length },
        ]}
      />
      <DataView {...state}>
        {() =>
          list.length ? (
            <div className="stack">
              {list.map((p) => (
                <Card key={p.id} className="rx">
                  <div className="rx__head">
                    <div className="record-doctor">
                      <Avatar name={p.doctor?.name ?? ''} size={40} />
                      <div>
                        <strong>{p.doctor?.name}</strong>
                        <span className="muted small">
                          {p.doctor?.specialization} · {formatDate(p.date)}
                        </span>
                      </div>
                    </div>
                    <div className="rx__badges">
                      <span className="muted small">Rx #{p.id}</span>
                      <StatusBadge status={p.status} />
                      {p.refillStatus !== 'none' && <Badge tone={p.refillStatus === 'approved' ? 'green' : p.refillStatus === 'rejected' ? 'red' : 'amber'}>Refill {p.refillStatus}</Badge>}
                    </div>
                  </div>
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Medicine</th>
                          <th>Dosage</th>
                          <th>Frequency</th>
                          <th>Duration</th>
                          <th>Instructions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {p.medications.map((m, i) => (
                          <tr key={i}>
                            <td>
                              <strong className="inline-icon">
                                <Pill size={14} /> {m.name}
                              </strong>
                            </td>
                            <td>{m.dosage}</td>
                            <td>{m.frequency}</td>
                            <td>{m.duration}</td>
                            <td className="muted">{m.instructions || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {p.notes && <p className="small muted">{p.notes}</p>}
                  {p.refillDecisionNote && <p className="small">Doctor's note: {p.refillDecisionNote}</p>}
                  <div className="row-actions">
                    <Button size="sm" variant="ghost" icon={Printer} onClick={() => window.print()}>
                      Print
                    </Button>
                    <Button size="sm" variant="secondary" icon={RefreshCw} disabled={p.refillStatus === 'requested'} onClick={() => setRefill(p)}>
                      {p.refillStatus === 'requested' ? 'Refill requested' : 'Request refill'}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState icon={Pill} title={tab === 'active' ? 'No active prescriptions' : 'No past prescriptions'} />
          )
        }
      </DataView>
      {refill && <RefillModal prescription={refill} onClose={() => setRefill(null)} onDone={state.reload} />}
    </div>
  )
}

function RefillModal({ prescription, onClose, onDone }: { prescription: Prescription; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try {
      await prescriptionsApi.requestRefill(prescription.id, note)
      toast.success('Refill request sent to your doctor')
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
      size="sm"
      title="Request a refill"
      onClose={onClose}
      footer={
        <Button loading={busy} onClick={submit}>
          Send request
        </Button>
      }
    >
      <p>
        {prescription.medications.map((m) => m.name).join(', ')} — prescribed by {prescription.doctor?.name}.
      </p>
      <Field label="Note for the doctor (optional)">
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="e.g. Running out in 3 days, no side effects" />
      </Field>
    </Modal>
  )
}
