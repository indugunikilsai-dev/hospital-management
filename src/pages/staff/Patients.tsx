import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, UserPlus, Users } from 'lucide-react'
import { patientsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { useAuth } from '../../hooks/useAuth'
import { Avatar, Badge, Button, DataView, EmptyState, Field, Modal, PageHeader } from '../../components/ui'
import type { BloodGroup, Gender } from '../../types'
import { ageFrom, formatDate, patientName, todayYmd } from '../../utils/format'
import { toast } from '../../utils/toast'

const PAGE_SIZE = 10

export default function Patients() {
  const { user } = useAuth()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [adding, setAdding] = useState(false)
  const state = useApi(() => patientsApi.page({ q: q.trim() || undefined, _sort: 'createdAt', _order: 'desc', _page: page, _limit: PAGE_SIZE }), [q, page])
  const pages = Math.max(1, Math.ceil((state.data?.total ?? 0) / PAGE_SIZE))

  return (
    <div className="stack">
      <PageHeader
        title="Patients"
        subtitle={`${state.data?.total ?? '…'} registered patients`}
        actions={
          user?.role === 'admin' && (
            <Button icon={UserPlus} onClick={() => setAdding(true)}>
              Register patient
            </Button>
          )
        }
      />
      <div className="toolbar">
        <div className="search">
          <Search size={16} />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setPage(1)
            }}
            placeholder="Search by name, MRN, phone, email…"
          />
        </div>
      </div>
      <DataView {...state}>
        {({ items }) =>
          items.length ? (
            <div className="table-wrap card">
              <table className="table">
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>MRN</th>
                    <th>Age / Gender</th>
                    <th>Blood</th>
                    <th>Phone</th>
                    <th>Conditions</th>
                    <th>Registered</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <Link to={`/staff/patients/${p.id}`} className="person">
                          <Avatar name={patientName(p)} size={32} />
                          <span>
                            <strong>{patientName(p)}</strong>
                            <span className="muted small block">{p.email}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="mono">{p.mrn}</td>
                      <td>
                        {ageFrom(p.dob)} · {p.gender}
                      </td>
                      <td>
                        <Badge tone="red">{p.bloodGroup}</Badge>
                      </td>
                      <td className="nowrap">{p.phone}</td>
                      <td className="cell-wrap">{p.chronicConditions.join(', ') || <span className="muted">—</span>}</td>
                      <td>{formatDate(p.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={Users} title="No patients found" />
          )
        }
      </DataView>
      {pages > 1 && (
        <div className="pager">
          <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span>
            Page {page} of {pages}
          </span>
          <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}
      {adding && <IntakeModal onClose={() => setAdding(false)} onDone={state.reload} />}
    </div>
  )
}

function IntakeModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', dob: '', gender: 'female' as Gender, bloodGroup: 'Unknown' as BloodGroup, createAccount: true, password: '' })
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try {
      const p = await patientsApi.intake(form)
      toast.success(`Registered ${patientName(p)} · ${p.mrn}`)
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
      title="Register walk-in patient"
      onClose={onClose}
      footer={
        <Button loading={busy} onClick={submit}>
          Register
        </Button>
      }
    >
      <div className="grid-2">
        <Field label="First name">
          <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
        </Field>
        <Field label="Last name">
          <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
        </Field>
        <Field label="Email">
          <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Phone">
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </Field>
        <Field label="Date of birth">
          <input type="date" max={todayYmd()} value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
        </Field>
        <Field label="Gender">
          <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}>
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="other">Other</option>
          </select>
        </Field>
      </div>
      <label className="check-card">
        <input type="checkbox" checked={form.createAccount} onChange={(e) => setForm({ ...form, createAccount: e.target.checked })} />
        <div>
          <strong>Create patient portal login</strong>
          <span className="muted small">The patient can sign in with this email to book and pay online.</span>
        </div>
      </label>
      {form.createAccount && (
        <Field label="Temporary password" hint="At least 6 characters — share it with the patient securely">
          <input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
      )}
    </Modal>
  )
}
