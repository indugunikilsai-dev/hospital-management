import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Briefcase, CalendarCheck, CheckCircle2, DoorOpen, GraduationCap, Languages, MapPin, Video } from 'lucide-react'
import { appointmentsApi, doctorsApi, reviewsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { Avatar, Badge, Button, Card, DataView, Field, KeyValue, Modal, Stars } from '../../components/ui'
import { SlotPicker } from '../../components/SlotPicker'
import { PayModal } from '../../components/PayModal'
import type { Appointment, AppointmentType, Doctor, Invoice } from '../../types'
import { formatCurrency, formatDate, formatDay, formatDays, formatTime } from '../../utils/format'
import { firstWorkingDay } from '../../utils/schedule'
import { toast } from '../../utils/toast'

export default function DoctorDetail() {
  const { id } = useParams()
  const doctor = useApi(() => doctorsApi.get(Number(id), { _expand: 'department' }), [id])
  const reviews = useApi(() => reviewsApi.list({ doctorId: id, _sort: 'createdAt', _order: 'desc' }), [id])

  return (
    <div className="stack">
      <Link to="/patient/doctors" className="back-link">
        <ArrowLeft size={16} /> All doctors
      </Link>
      <DataView {...doctor}>
        {(d) => (
          <div className="grid-main">
            <div className="stack">
              <Card>
                <div className="doctor-hero">
                  <Avatar name={d.name} size={88} />
                  <div>
                    <h1>{d.name}</h1>
                    <p className="muted">
                      {d.specialization} · {d.department?.name}
                    </p>
                    <div className="doctor-row__meta">
                      <span>
                        <Stars value={d.rating} /> {d.rating} ({d.reviewCount} reviews)
                      </span>
                      <span>
                        <Briefcase size={14} /> {d.experienceYears} years
                      </span>
                    </div>
                  </div>
                </div>
                <p>{d.bio}</p>
                <KeyValue
                  items={[
                    ['Qualification', <span className="inline-icon"><GraduationCap size={14} /> {d.qualification}</span>],
                    ['Languages', <span className="inline-icon"><Languages size={14} /> {d.languages.join(', ')}</span>],
                    ['OPD days', formatDays(d.schedule.days)],
                    ['OPD timings', `${formatTime(d.schedule.start)} – ${formatTime(d.schedule.end)} (lunch 1–2 PM)`],
                    ['Location', <span className="inline-icon"><DoorOpen size={14} /> Room {d.room}, Floor {d.department?.floor}</span>],
                    ['Consultation fee', <strong>{formatCurrency(d.fee)}</strong>],
                  ]}
                />
              </Card>

              <Card title={`Patient reviews (${reviews.data?.length ?? 0})`}>
                {reviews.data?.length ? (
                  <ul className="reviews">
                    {reviews.data.map((r) => (
                      <li key={r.id}>
                        <div className="row-between">
                          <strong>{r.patientName}</strong>
                          <span className="muted small">{formatDate(r.date)}</span>
                        </div>
                        <Stars value={r.rating} />
                        {r.comment && <p>{r.comment}</p>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">No written reviews yet.</p>
                )}
              </Card>
            </div>
            <BookingPanel doctor={d} />
          </div>
        )}
      </DataView>
    </div>
  )
}

function BookingPanel({ doctor }: { doctor: Doctor }) {
  const navigate = useNavigate()
  const [date, setDate] = useState(() => firstWorkingDay(doctor))
  const [time, setTime] = useState('')
  const [type, setType] = useState<AppointmentType>('in-person')
  const [reason, setReason] = useState('')
  const [symptoms, setSymptoms] = useState('')
  const [busy, setBusy] = useState(false)
  const [booked, setBooked] = useState<(Appointment & { invoice: Invoice }) | null>(null)
  const [paying, setPaying] = useState(false)
  const [slotKey, setSlotKey] = useState(0)

  if (!doctor.available) {
    return (
      <Card title="Book appointment">
        <p className="muted">{doctor.name} is currently not accepting appointments. Please choose another doctor from the same department.</p>
      </Card>
    )
  }

  const book = async () => {
    setBusy(true)
    try {
      const appt = await appointmentsApi.book({
        doctorId: doctor.id,
        date,
        time,
        type,
        reason,
        symptoms: symptoms
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      })
      setBooked(appt)
    } catch (e) {
      toast.error(e)
      setTime('')
      setSlotKey((k) => k + 1) // refresh slots after a conflict
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack sticky">
      <Card title="Book appointment">
        <div className="segmented">
          <button type="button" className={type === 'in-person' ? 'active' : ''} onClick={() => setType('in-person')}>
            <MapPin size={16} /> Hospital visit
          </button>
          <button type="button" className={type === 'video' ? 'active' : ''} onClick={() => setType('video')}>
            <Video size={16} /> Video consult
          </button>
        </div>
        <SlotPicker
          key={slotKey}
          doctor={doctor}
          date={date}
          time={time}
          onChange={(d, t) => {
            setDate(d)
            setTime(t)
          }}
        />
        <Field label="Reason for visit">
          <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Follow-up for blood pressure" maxLength={500} />
        </Field>
        <Field label="Symptoms (optional)" hint="Separate with commas">
          <input value={symptoms} onChange={(e) => setSymptoms(e.target.value)} placeholder="headache, dizziness" />
        </Field>
        <div className="booking-summary">
          <span>{time ? `${formatDay(date)} at ${formatTime(time)}` : 'Select a time slot'}</span>
          <strong>{formatCurrency(doctor.fee)}</strong>
        </div>
        <Button className="btn--block" icon={CalendarCheck} disabled={!time || reason.trim().length < 3} loading={busy} onClick={book}>
          Confirm booking
        </Button>
        <p className="small muted">Free cancellation up to 2 hours before your slot.</p>
      </Card>

      <Modal
        open={!!booked && !paying}
        title="Appointment booked"
        onClose={() => navigate('/patient/appointments')}
        footer={
          booked?.invoice.status === 'unpaid' ? (
            <>
              <Button variant="ghost" onClick={() => navigate('/patient/appointments')}>
                Pay later
              </Button>
              <Button onClick={() => setPaying(true)}>Pay {formatCurrency(booked.invoice.total)} now</Button>
            </>
          ) : (
            <Button onClick={() => navigate('/patient/appointments')}>View my appointments</Button>
          )
        }
      >
        {booked && (
          <div className="success">
            <CheckCircle2 size={48} className="text-green" />
            <h3>
              {formatDay(booked.date)} at {formatTime(booked.time)}
            </h3>
            <p>
              with <strong>{doctor.name}</strong> · Token <Badge tone="blue">#{booked.tokenNumber}</Badge>
            </p>
            <p className="muted small">
              {booked.status === 'pending' ? 'Your booking is pending. Paying the consultation fee confirms it instantly.' : 'Your appointment is confirmed.'}
              {booked.type === 'video' ? ' A video link will be available in My Appointments.' : ' Please arrive 15 minutes early.'}
            </p>
          </div>
        )}
      </Modal>
      {paying && booked && (
        <PayModal
          invoice={booked.invoice}
          onClose={() => navigate('/patient/appointments')}
          onPaid={() => navigate('/patient/appointments')}
        />
      )}
    </div>
  )
}
