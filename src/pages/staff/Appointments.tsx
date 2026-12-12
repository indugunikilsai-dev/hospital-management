import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AlertTriangle, CalendarPlus, Check, ClipboardCheck, LogIn, Plus, Stethoscope, Trash2, UserX, XCircle } from 'lucide-react'
import { appointmentsApi, doctorsApi, labTestsApi, patientsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { useAuth } from '../../hooks/useAuth'
import { Avatar, Badge, Button, DataView, EmptyState, Field, Modal, PageHeader, StatusBadge } from '../../components/ui'
import { SlotPicker } from '../../components/SlotPicker'
import type { Appointment, AppointmentStatus, AppointmentType, Doctor, Medication, Vitals } from '../../types'
import { addDays, formatDate, formatTime, patientName, todayYmd } from '../../utils/format'
import { firstWorkingDay } from '../../utils/schedule'
import { toast } from '../../utils/toast'

const STATUSES: AppointmentStatus[] = ['pending', 'confirmed', 'checked-in', 'completed', 'cancelled', 'no-show']

export default function StaffAppointments() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const [params, setParams] = useSearchParams()
  const date = params.get('date') ?? todayYmd()
  const status = params.get('status') ?? ''
  const doctorId = isAdmin ? (params.get('doctor') ?? '') : String(user?.doctorId ?? '')
  const [consulting, setConsulting] = useState<Appointment | null>(null)
  const [booking, setBooking] = useState(false)

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const { data: doctors } = useApi(() => doctorsApi.list({ _sort: 'name' }))
  const state = useApi(
    () =>
      appointmentsApi.list({
        date: date === 'all' ? undefined : date,
        status: status || undefined,
        doctorId: doctorId || undefined,
        _expand: ['patient', 'doctor'],
        _sort: 'date,time',
        _order: date === 'all' ? 'desc,asc' : 'asc,asc',
      }),
    [date, status, doctorId],
  )

  const act = async (fn: () => Promise<unknown>, msg: string) => {
    try {
      await fn()
      toast.success(msg)
      state.reload()
    } catch (e) {
      toast.error(e)
    }
  }

  return (
    <div className="stack">
      <PageHeader
        title={isAdmin ? 'Appointments' : 'My schedule'}
        subtitle="Confirm, check in and complete consultations."
        actions={
          isAdmin && (
            <Button icon={CalendarPlus} onClick={() => setBooking(true)}>
              Book for patient
            </Button>
          )
        }
      />
      <div className="toolbar">
        <div className="date-nav">
          <Button size="sm" variant="ghost" onClick={() => setParam('date', addDays(date === 'all' ? todayYmd() : date, -1))}>
            ‹
          </Button>
          <input type="date" value={date === 'all' ? '' : date} onChange={(e) => setParam('date', e.target.value || 'all')} aria-label="Date" />
          <Button size="sm" variant="ghost" onClick={() => setParam('date', addDays(date === 'all' ? todayYmd() : date, 1))}>
            ›
          </Button>
          <Button size="sm" variant={date === todayYmd() ? 'secondary' : 'ghost'} onClick={() => setParam('date', '')}>
            Today
          </Button>
          <Button size="sm" variant={date === 'all' ? 'secondary' : 'ghost'} onClick={() => setParam('date', 'all')}>
            All dates
          </Button>
        </div>
        <select value={status} onChange={(e) => setParam('status', e.target.value)} aria-label="Status">
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        {isAdmin && (
          <select value={doctorId} onChange={(e) => setParam('doctor', e.target.value)} aria-label="Doctor">
            <option value="">All doctors</option>
            {doctors?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <DataView {...state}>
        {(list) =>
          list.length ? (
            <div className="table-wrap card">
              <table className="table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Patient</th>
                    {isAdmin && <th>Doctor</th>}
                    <th>Type</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((a) => (
                    <tr key={a.id}>
                      <td className="nowrap">
                        <strong>{formatTime(a.time)}</strong>
                        <div className="muted small">
                          {formatDate(a.date)} · #{a.tokenNumber}
                        </div>
                      </td>
                      <td>
                        <Link to={`/staff/patients/${a.patientId}`} className="person">
                          <Avatar name={patientName(a.patient)} size={28} />
                          <span>
                            {patientName(a.patient)}
                            <span className="muted small block">{a.patient?.mrn}</span>
                          </span>
                        </Link>
                      </td>
                      {isAdmin && <td>{a.doctor?.name}</td>}
                      <td>
                        <Badge tone={a.type === 'video' ? 'violet' : 'gray'}>{a.type}</Badge>
                      </td>
                      <td className="cell-wrap">{a.reason}</td>
                      <td>
                        <StatusBadge status={a.status} />
                      </td>
                      <td className="text-right nowrap">
                        {a.status === 'pending' && (
                          <Button size="sm" variant="secondary" icon={Check} onClick={() => act(() => appointmentsApi.setStatus(a.id, 'confirmed'), 'Appointment confirmed')}>
                            Confirm
                          </Button>
                        )}
                        {a.status === 'confirmed' && (
                          <Button size="sm" variant="secondary" icon={LogIn} onClick={() => act(() => appointmentsApi.setStatus(a.id, 'checked-in'), 'Patient checked in')}>
                            Check in
                          </Button>
                        )}
                        {['pending', 'confirmed', 'checked-in'].includes(a.status) && (
                          <>
                            <Button size="sm" icon={Stethoscope} onClick={() => setConsulting(a)}>
                              Consult
                            </Button>
                            {a.status !== 'pending' && (
                              <Button size="sm" variant="ghost" title="Mark no-show" aria-label="Mark no-show" icon={UserX} onClick={() => act(() => appointmentsApi.setStatus(a.id, 'no-show'), 'Marked as no-show')} />
                            )}
                            <Button size="sm" variant="ghost" className="text-red" title="Cancel" aria-label="Cancel appointment" icon={XCircle} onClick={() => act(() => appointmentsApi.cancel(a.id, 'Cancelled by hospital'), 'Appointment cancelled')} />
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={ClipboardCheck} title="No appointments for this filter" />
          )
        }
      </DataView>

      {consulting && <ConsultModal appointment={consulting} onClose={() => setConsulting(null)} onDone={state.reload} />}
      {booking && doctors && <BookForPatientModal doctors={doctors} onClose={() => setBooking(false)} onDone={state.reload} />}
    </div>
  )
}

const EMPTY_MED: Medication = { name: '', dosage: '', frequency: '', duration: '', instructions: '' }

function ConsultModal({ appointment, onClose, onDone }: { appointment: Appointment; onClose: () => void; onDone: () => void }) {
  const p = appointment.patient
  const { data: labTests } = useApi(() => labTestsApi.list({ _sort: 'name' }))
  const [diagnosis, setDiagnosis] = useState('')
  const [symptoms, setSymptoms] = useState((appointment.symptoms ?? []).join(', '))
  const [notes, setNotes] = useState('')
  const [vitals, setVitals] = useState<Vitals>({})
  const [followUp, setFollowUp] = useState('')
  const [meds, setMeds] = useState<Medication[]>([{ ...EMPTY_MED }])
  const [tests, setTests] = useState<number[]>([])
  const [busy, setBusy] = useState(false)

  const num = (v: string) => (v === '' ? undefined : Number(v))
  const setMed = (i: number, patch: Partial<Medication>) => setMeds((m) => m.map((x, j) => (j === i ? { ...x, ...patch } : x)))

  const submit = async () => {
    setBusy(true)
    try {
      await appointmentsApi.complete(appointment.id, {
        diagnosis,
        symptoms: symptoms
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        notes,
        vitals,
        followUpDate: followUp || undefined,
        medications: meds.filter((m) => m.name.trim()),
        labTestIds: tests,
      })
      toast.success('Consultation completed and records updated')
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
      title={`Consultation · ${patientName(p)}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button icon={ClipboardCheck} loading={busy} disabled={diagnosis.trim().length < 2} onClick={submit}>
            Complete consultation
          </Button>
        </>
      }
    >
      {p && (
        <div className="patient-strip">
          <span>
            <strong>{p.mrn}</strong> · {p.gender} · Blood {p.bloodGroup}
          </span>
          <span>Reason: {appointment.reason}</span>
          {!!p.allergies.length && (
            <Badge tone="red">
              <AlertTriangle size={12} /> Allergies: {p.allergies.join(', ')}
            </Badge>
          )}
          {!!p.chronicConditions.length && <Badge tone="amber">{p.chronicConditions.join(', ')}</Badge>}
        </div>
      )}
      <h4>Vitals</h4>
      <div className="grid-6">
        <Field label="BP (mmHg)">
          <input value={vitals.bloodPressure ?? ''} placeholder="120/80" onChange={(e) => setVitals({ ...vitals, bloodPressure: e.target.value || undefined })} />
        </Field>
        <Field label="Pulse">
          <input type="number" value={vitals.pulse ?? ''} onChange={(e) => setVitals({ ...vitals, pulse: num(e.target.value) })} />
        </Field>
        <Field label="Temp (°F)">
          <input type="number" step="0.1" value={vitals.temperature ?? ''} onChange={(e) => setVitals({ ...vitals, temperature: num(e.target.value) })} />
        </Field>
        <Field label="SpO₂ %">
          <input type="number" value={vitals.spo2 ?? ''} onChange={(e) => setVitals({ ...vitals, spo2: num(e.target.value) })} />
        </Field>
        <Field label="Weight (kg)">
          <input type="number" value={vitals.weight ?? ''} onChange={(e) => setVitals({ ...vitals, weight: num(e.target.value) })} />
        </Field>
        <Field label="Height (cm)">
          <input type="number" value={vitals.height ?? ''} onChange={(e) => setVitals({ ...vitals, height: num(e.target.value) })} />
        </Field>
      </div>
      <div className="grid-2">
        <Field label="Diagnosis *">
          <input value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} />
        </Field>
        <Field label="Symptoms" hint="Comma separated">
          <input value={symptoms} onChange={(e) => setSymptoms(e.target.value)} />
        </Field>
      </div>
      <Field label="Clinical notes & advice">
        <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>

      <h4>Prescription</h4>
      <div className="med-rows">
        {meds.map((m, i) => (
          <div key={i} className="med-row">
            <input placeholder="Medicine" value={m.name} onChange={(e) => setMed(i, { name: e.target.value })} />
            <input placeholder="Dosage" value={m.dosage} onChange={(e) => setMed(i, { dosage: e.target.value })} />
            <input placeholder="Frequency" value={m.frequency} onChange={(e) => setMed(i, { frequency: e.target.value })} />
            <input placeholder="Duration" value={m.duration} onChange={(e) => setMed(i, { duration: e.target.value })} />
            <input placeholder="Instructions" value={m.instructions} onChange={(e) => setMed(i, { instructions: e.target.value })} />
            <button type="button" className="icon-btn" aria-label="Remove medicine" onClick={() => setMeds((x) => (x.length > 1 ? x.filter((_, j) => j !== i) : [{ ...EMPTY_MED }]))}>
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        <Button size="sm" variant="ghost" icon={Plus} onClick={() => setMeds((x) => [...x, { ...EMPTY_MED }])}>
          Add medicine
        </Button>
      </div>

      <h4>Order lab tests</h4>
      <div className="chips">
        {labTests?.map((t) => (
          <button key={t.id} type="button" className={`chip ${tests.includes(t.id) ? 'chip--active' : ''}`} onClick={() => setTests((x) => (x.includes(t.id) ? x.filter((y) => y !== t.id) : [...x, t.id]))}>
            {t.code}
          </button>
        ))}
      </div>
      <Field label="Follow-up date (optional)">
        <input type="date" min={todayYmd()} value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
      </Field>
    </Modal>
  )
}

function BookForPatientModal({ doctors, onClose, onDone }: { doctors: Doctor[]; onClose: () => void; onDone: () => void }) {
  const { data: patients } = useApi(() => patientsApi.list({ _sort: 'firstName' }))
  const available = doctors.filter((d) => d.available)
  const [patientId, setPatientId] = useState('')
  const [doctor, setDoctor] = useState<Doctor | null>(available[0] ?? null)
  const [date, setDate] = useState(() => (available[0] ? firstWorkingDay(available[0]) : todayYmd()))
  const [time, setTime] = useState('')
  const [type, setType] = useState<AppointmentType>('in-person')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!doctor) return
    setBusy(true)
    try {
      await appointmentsApi.book({ patientId: Number(patientId), doctorId: doctor.id, date, time, type, reason })
      toast.success('Appointment booked and confirmed')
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
      title="Book appointment for a patient"
      onClose={onClose}
      footer={
        <Button loading={busy} disabled={!patientId || !time || reason.trim().length < 3} onClick={submit}>
          Book appointment
        </Button>
      }
    >
      <div className="grid-3">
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
        <Field label="Doctor">
          <select
            value={doctor?.id ?? ''}
            onChange={(e) => {
              const d = available.find((x) => x.id === Number(e.target.value)) ?? null
              setDoctor(d)
              setTime('')
              if (d) setDate(firstWorkingDay(d))
            }}
          >
            {available.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} — {d.specialization}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Visit type">
          <select value={type} onChange={(e) => setType(e.target.value as AppointmentType)}>
            <option value="in-person">In-person</option>
            <option value="video">Video</option>
          </select>
        </Field>
      </div>
      {doctor && (
        <SlotPicker
          key={doctor.id}
          doctor={doctor}
          date={date}
          time={time}
          onChange={(d, t) => {
            setDate(d)
            setTime(t)
          }}
        />
      )}
      <Field label="Reason for visit">
        <input value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
    </Modal>
  )
}
