import { useState } from 'react'
import { Pencil, Plus, Stethoscope } from 'lucide-react'
import { departmentsApi, doctorsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { useAuth } from '../../hooks/useAuth'
import { Avatar, Button, Card, DataView, DeptIcon, EmptyState, Field, Modal, PageHeader, Stars, Tabs } from '../../components/ui'
import type { Department, Doctor, Gender } from '../../types'
import { formatCurrency, formatDays } from '../../utils/format'
import { toast } from '../../utils/toast'

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function Doctors() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const [tab, setTab] = useState<'doctors' | 'departments'>('doctors')
  const [editing, setEditing] = useState<Partial<Doctor> | null>(null)
  const [editingDept, setEditingDept] = useState<Partial<Department> | null>(null)
  const doctors = useApi(() => doctorsApi.list({ _expand: 'department', _sort: 'departmentId,name' }))
  const departments = useApi(() => departmentsApi.list())

  const toggle = async (d: Doctor) => {
    try {
      await doctorsApi.update(d.id, { available: !d.available })
      toast.success(`${d.name} is now ${d.available ? 'unavailable' : 'available'} for booking`)
      doctors.reload()
    } catch (e) {
      toast.error(e)
    }
  }
  const canEdit = (d: Doctor) => isAdmin || d.id === user?.doctorId

  return (
    <div className="stack">
      <PageHeader
        title="Doctors & departments"
        actions={
          isAdmin &&
          (tab === 'doctors' ? (
            <Button icon={Plus} onClick={() => setEditing({ available: true, languages: ['English'], schedule: { days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00', slotMinutes: 30 } })}>
              Add doctor
            </Button>
          ) : (
            <Button icon={Plus} onClick={() => setEditingDept({ icon: 'stethoscope', floor: 1 })}>
              Add department
            </Button>
          ))
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'doctors', label: 'Doctors', count: doctors.data?.length },
          { value: 'departments', label: 'Departments', count: departments.data?.length },
        ]}
      />
      {tab === 'doctors' && (
        <DataView {...doctors}>
          {(list) =>
            list.length ? (
              <div className="table-wrap card">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Doctor</th>
                      <th>Department</th>
                      <th>OPD</th>
                      <th>Fee</th>
                      <th>Rating</th>
                      <th>Booking</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((d) => (
                      <tr key={d.id}>
                        <td>
                          <span className="person">
                            <Avatar name={d.name} size={32} />
                            <span>
                              <strong>{d.name}</strong>
                              <span className="muted small block">{d.specialization}</span>
                            </span>
                          </span>
                        </td>
                        <td>{d.department?.name}</td>
                        <td className="small">
                          {formatDays(d.schedule.days)}
                          <div className="muted">
                            {d.schedule.start}–{d.schedule.end} · {d.schedule.slotMinutes} min
                          </div>
                        </td>
                        <td>{formatCurrency(d.fee)}</td>
                        <td className="nowrap">
                          <Stars value={d.rating} /> {d.rating}
                        </td>
                        <td>
                          <label className="switch">
                            <input type="checkbox" checked={d.available} disabled={!canEdit(d)} onChange={() => toggle(d)} />
                            <span>{d.available ? 'Open' : 'Closed'}</span>
                          </label>
                        </td>
                        <td className="text-right">
                          {canEdit(d) && <Button size="sm" variant="ghost" icon={Pencil} aria-label="Edit doctor" onClick={() => setEditing(d)} />}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState icon={Stethoscope} title="No doctors yet" />
            )
          }
        </DataView>
      )}
      {tab === 'departments' && (
        <DataView {...departments}>
          {(list) => (
            <div className="dept-grid">
              {list.map((d) => (
                <Card key={d.id}>
                  <div className="row-between">
                    <span className="dept-card__icon">
                      <DeptIcon name={d.icon} />
                    </span>
                    {isAdmin && <Button size="sm" variant="ghost" icon={Pencil} aria-label="Edit department" onClick={() => setEditingDept(d)} />}
                  </div>
                  <h3>{d.name}</h3>
                  <p className="muted small">{d.description}</p>
                  <p className="small">
                    Floor {d.floor} · {d.phone} · {doctors.data?.filter((x) => x.departmentId === d.id).length ?? 0} doctors
                  </p>
                </Card>
              ))}
            </div>
          )}
        </DataView>
      )}
      {editing && departments.data && <DoctorModal doctor={editing} departments={departments.data} isAdmin={isAdmin} onClose={() => setEditing(null)} onDone={doctors.reload} />}
      {editingDept && <DepartmentModal dept={editingDept} onClose={() => setEditingDept(null)} onDone={departments.reload} />}
    </div>
  )
}

function DoctorModal({ doctor, departments, isAdmin, onClose, onDone }: { doctor: Partial<Doctor>; departments: Department[]; isAdmin: boolean; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({
    name: doctor.name ?? 'Dr. ',
    gender: doctor.gender ?? ('female' as Gender),
    departmentId: doctor.departmentId ?? departments[0]?.id,
    specialization: doctor.specialization ?? '',
    qualification: doctor.qualification ?? '',
    experienceYears: doctor.experienceYears ?? 1,
    fee: doctor.fee ?? 500,
    room: doctor.room ?? '',
    languages: (doctor.languages ?? []).join(', '),
    bio: doctor.bio ?? '',
    schedule: doctor.schedule ?? { days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00', slotMinutes: 30 },
  })
  const [busy, setBusy] = useState(false)
  const toggleDay = (d: number) => setForm((f) => ({ ...f, schedule: { ...f.schedule, days: f.schedule.days.includes(d) ? f.schedule.days.filter((x) => x !== d) : [...f.schedule.days, d].sort() } }))

  const submit = async () => {
    setBusy(true)
    const body: Partial<Doctor> = {
      ...form,
      departmentId: Number(form.departmentId),
      experienceYears: Number(form.experienceYears),
      fee: Number(form.fee),
      languages: form.languages
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      schedule: { ...form.schedule, slotMinutes: Number(form.schedule.slotMinutes) },
    }
    try {
      if (doctor.id) await doctorsApi.update(doctor.id, body)
      else await doctorsApi.create({ ...body, rating: 0, reviewCount: 0, available: true, userId: null })
      toast.success('Doctor saved')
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
      title={doctor.id ? `Edit ${doctor.name}` : 'Add doctor'}
      onClose={onClose}
      footer={
        <Button loading={busy} disabled={form.name.trim().length < 5} onClick={submit}>
          Save
        </Button>
      }
    >
      <div className="grid-3">
        <Field label="Full name">
          <input value={form.name} disabled={!isAdmin} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Department">
          <select value={form.departmentId} disabled={!isAdmin} onChange={(e) => setForm({ ...form, departmentId: Number(e.target.value) })}>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Gender">
          <select value={form.gender} disabled={!isAdmin} onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}>
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="other">Other</option>
          </select>
        </Field>
        <Field label="Specialization">
          <input value={form.specialization} disabled={!isAdmin} onChange={(e) => setForm({ ...form, specialization: e.target.value })} />
        </Field>
        <Field label="Qualification">
          <input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} />
        </Field>
        <Field label="Experience (years)">
          <input type="number" min={0} value={form.experienceYears} disabled={!isAdmin} onChange={(e) => setForm({ ...form, experienceYears: Number(e.target.value) })} />
        </Field>
        <Field label="Consultation fee (₹)">
          <input type="number" min={0} value={form.fee} disabled={!isAdmin} onChange={(e) => setForm({ ...form, fee: Number(e.target.value) })} />
        </Field>
        <Field label="Room">
          <input value={form.room} disabled={!isAdmin} onChange={(e) => setForm({ ...form, room: e.target.value })} />
        </Field>
        <Field label="Languages" hint="Comma separated">
          <input value={form.languages} onChange={(e) => setForm({ ...form, languages: e.target.value })} />
        </Field>
      </div>
      <h4>OPD schedule</h4>
      <div className="chips">
        {WEEK.map((w, i) => (
          <button key={w} type="button" className={`chip ${form.schedule.days.includes(i) ? 'chip--active' : ''}`} onClick={() => toggleDay(i)}>
            {w}
          </button>
        ))}
      </div>
      <div className="grid-3">
        <Field label="Start">
          <input type="time" value={form.schedule.start} onChange={(e) => setForm({ ...form, schedule: { ...form.schedule, start: e.target.value } })} />
        </Field>
        <Field label="End">
          <input type="time" value={form.schedule.end} onChange={(e) => setForm({ ...form, schedule: { ...form.schedule, end: e.target.value } })} />
        </Field>
        <Field label="Slot length">
          <select value={form.schedule.slotMinutes} onChange={(e) => setForm({ ...form, schedule: { ...form.schedule, slotMinutes: Number(e.target.value) } })}>
            {[10, 15, 20, 30, 45, 60].map((m) => (
              <option key={m} value={m}>
                {m} minutes
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Bio">
        <textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
      </Field>
    </Modal>
  )
}

function DepartmentModal({ dept, onClose, onDone }: { dept: Partial<Department>; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({ name: dept.name ?? '', description: dept.description ?? '', icon: dept.icon ?? 'stethoscope', floor: dept.floor ?? 1, phone: dept.phone ?? '' })
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try {
      if (dept.id) await departmentsApi.update(dept.id, form)
      else await departmentsApi.create(form)
      toast.success('Department saved')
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
      title={dept.id ? `Edit ${dept.name}` : 'Add department'}
      onClose={onClose}
      footer={
        <Button loading={busy} disabled={form.name.trim().length < 2} onClick={submit}>
          Save
        </Button>
      }
    >
      <div className="grid-2">
        <Field label="Name">
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Icon">
          <select value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })}>
            {['heart-pulse', 'brain', 'bone', 'baby', 'scan-face', 'stethoscope', 'flower', 'ear', 'ribbon'].map((i) => (
              <option key={i}>{i}</option>
            ))}
          </select>
        </Field>
        <Field label="Floor">
          <input type="number" value={form.floor} onChange={(e) => setForm({ ...form, floor: Number(e.target.value) })} />
        </Field>
        <Field label="Phone">
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </Field>
      </div>
      <Field label="Description">
        <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </Field>
    </Modal>
  )
}
