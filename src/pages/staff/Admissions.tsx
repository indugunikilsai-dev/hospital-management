import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BedDouble, LogOut, Plus } from 'lucide-react'
import { admissionsApi, doctorsApi, patientsApi, roomsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { Badge, Button, Card, DataView, EmptyState, Field, Modal, PageHeader, StatusBadge, Tabs } from '../../components/ui'
import type { Admission, Room } from '../../types'
import { capitalize, formatCurrency, formatDate, patientName } from '../../utils/format'
import { toast } from '../../utils/toast'

export default function Admissions() {
  const [tab, setTab] = useState<'admitted' | 'discharged' | 'rooms'>('admitted')
  const [admitting, setAdmitting] = useState<Room | null | true>(null)
  const [discharging, setDischarging] = useState<Admission | null>(null)
  const admissions = useApi(() => admissionsApi.list({ _expand: ['patient', 'room', 'doctor'], _sort: 'admitDate', _order: 'desc' }))
  const rooms = useApi(() => roomsApi.list({ _sort: 'floor,number' }))
  const reload = () => {
    admissions.reload()
    rooms.reload()
  }
  const list = (admissions.data ?? []).filter((a) => a.status === tab)

  return (
    <div className="stack">
      <PageHeader
        title="Admissions & beds"
        subtitle={rooms.data ? `${rooms.data.filter((r) => r.status === 'available').length} of ${rooms.data.length} rooms available` : undefined}
        actions={
          <Button icon={Plus} onClick={() => setAdmitting(true)}>
            Admit patient
          </Button>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'admitted', label: 'Current in-patients', count: admissions.data?.filter((a) => a.status === 'admitted').length },
          { value: 'discharged', label: 'Discharged', count: admissions.data?.filter((a) => a.status === 'discharged').length },
          { value: 'rooms', label: 'Room board', count: rooms.data?.length },
        ]}
      />
      {tab === 'rooms' ? (
        <DataView {...rooms}>
          {(list) => (
            <div className="room-grid">
              {list.map((r) => (
                <Card key={r.id} className={`room room--${r.status}`}>
                  <div className="row-between">
                    <strong>Room {r.number}</strong>
                    <StatusBadge status={r.status} />
                  </div>
                  <span className="muted small">
                    {capitalize(r.type)} · Floor {r.floor} · {r.beds} bed{r.beds > 1 ? 's' : ''}
                  </span>
                  <span className="small">{formatCurrency(r.dailyRate)}/day</span>
                  <span className="muted small">{r.amenities.join(' · ')}</span>
                  {r.status === 'available' && (
                    <Button size="sm" variant="secondary" onClick={() => setAdmitting(r)}>
                      Admit here
                    </Button>
                  )}
                </Card>
              ))}
            </div>
          )}
        </DataView>
      ) : (
        <DataView {...admissions}>
          {() =>
            list.length ? (
              <div className="table-wrap card">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Patient</th>
                      <th>Room</th>
                      <th>Consultant</th>
                      <th>Reason</th>
                      <th>Admitted</th>
                      {tab === 'discharged' && <th>Discharged</th>}
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <Link to={`/staff/patients/${a.patientId}`}>{patientName(a.patient)}</Link>
                        </td>
                        <td>
                          {a.room?.number} <Badge tone="gray">{a.room?.type}</Badge>
                        </td>
                        <td>{a.doctor?.name}</td>
                        <td className="cell-wrap">{a.reason}</td>
                        <td>{formatDate(a.admitDate)}</td>
                        {tab === 'discharged' && <td>{formatDate(a.dischargeDate)}</td>}
                        <td className="text-right">
                          {a.status === 'admitted' && (
                            <Button size="sm" variant="secondary" icon={LogOut} onClick={() => setDischarging(a)}>
                              Discharge
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState icon={BedDouble} title={tab === 'admitted' ? 'No current in-patients' : 'No discharges yet'} />
            )
          }
        </DataView>
      )}
      {admitting && rooms.data && <AdmitModal rooms={rooms.data.filter((r) => r.status === 'available')} room={admitting === true ? null : admitting} onClose={() => setAdmitting(null)} onDone={reload} />}
      {discharging && <DischargeModal admission={discharging} onClose={() => setDischarging(null)} onDone={reload} />}
    </div>
  )
}

function AdmitModal({ rooms, room, onClose, onDone }: { rooms: Room[]; room: Room | null; onClose: () => void; onDone: () => void }) {
  const { data: patients } = useApi(() => patientsApi.list({ _sort: 'firstName' }))
  const { data: doctors } = useApi(() => doctorsApi.list({ _sort: 'name' }))
  const [form, setForm] = useState({ patientId: '', roomId: String(room?.id ?? rooms[0]?.id ?? ''), doctorId: '', reason: '' })
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try {
      await admissionsApi.admit({ patientId: Number(form.patientId), roomId: Number(form.roomId), doctorId: Number(form.doctorId), reason: form.reason })
      toast.success('Patient admitted')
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
      title="Admit patient"
      onClose={onClose}
      footer={
        <Button loading={busy} disabled={!form.patientId || !form.roomId || !form.doctorId || form.reason.trim().length < 3} onClick={submit}>
          Admit
        </Button>
      }
    >
      <div className="grid-2">
        <Field label="Patient">
          <select value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })}>
            <option value="">Select patient</option>
            {patients?.map((p) => (
              <option key={p.id} value={p.id}>
                {patientName(p)} ({p.mrn})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Consultant">
          <select value={form.doctorId} onChange={(e) => setForm({ ...form, doctorId: e.target.value })}>
            <option value="">Select doctor</option>
            {doctors?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Room" className="span-2">
          <select value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })}>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.number} — {r.type} · {formatCurrency(r.dailyRate)}/day
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Reason for admission">
        <input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
      </Field>
    </Modal>
  )
}

function DischargeModal({ admission, onClose, onDone }: { admission: Admission; onClose: () => void; onDone: () => void }) {
  const [summary, setSummary] = useState('')
  const [pharmacy, setPharmacy] = useState(0)
  const [procedure, setProcedure] = useState(0)
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    const items = [
      ...(pharmacy > 0 ? [{ description: 'Pharmacy & consumables', category: 'pharmacy' as const, quantity: 1, unitPrice: pharmacy }] : []),
      ...(procedure > 0 ? [{ description: 'Procedure charges', category: 'procedure' as const, quantity: 1, unitPrice: procedure }] : []),
    ]
    try {
      const res = await admissionsApi.discharge(admission.id, summary, items)
      toast.success(`Discharged · final bill ${res.invoice.invoiceNumber} (${formatCurrency(res.invoice.total)})`)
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
      title={`Discharge ${patientName(admission.patient)}`}
      onClose={onClose}
      footer={
        <Button loading={busy} disabled={summary.trim().length < 5} onClick={submit}>
          Discharge & generate bill
        </Button>
      }
    >
      <p className="small muted">
        Admitted {formatDate(admission.admitDate)} · Room {admission.room?.number} ({formatCurrency(admission.room?.dailyRate ?? 0)}/day). Room and nursing charges are calculated automatically.
      </p>
      <div className="grid-2">
        <Field label="Pharmacy & consumables (₹)">
          <input type="number" min={0} value={pharmacy} onChange={(e) => setPharmacy(Number(e.target.value))} />
        </Field>
        <Field label="Procedure charges (₹)">
          <input type="number" min={0} value={procedure} onChange={(e) => setProcedure(Number(e.target.value))} />
        </Field>
      </div>
      <Field label="Discharge summary">
        <textarea rows={4} value={summary} onChange={(e) => setSummary(e.target.value)} />
      </Field>
    </Modal>
  )
}
