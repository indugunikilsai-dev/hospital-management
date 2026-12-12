import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarClock, CalendarPlus, CalendarX2, CreditCard, FileText, MapPin, Star, Video, XCircle } from 'lucide-react'
import { appointmentsApi, invoicesApi, reviewsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { useAuth } from '../../hooks/useAuth'
import { Avatar, Badge, Button, DataView, EmptyState, Field, Modal, PageHeader, StatusBadge, Tabs } from '../../components/ui'
import { SlotPicker } from '../../components/SlotPicker'
import { PayModal } from '../../components/PayModal'
import type { Appointment, Invoice } from '../../types'
import { formatDate, formatDay, formatTime, isUpcoming } from '../../utils/format'
import { downloadIcs } from '../../utils/calendar'
import { toast } from '../../utils/toast'

type TabKey = 'upcoming' | 'past' | 'cancelled'
const ACTIVE = ['pending', 'confirmed', 'checked-in']

export default function MyAppointments() {
  const { patient } = useAuth()
  const [tab, setTab] = useState<TabKey>('upcoming')
  const [cancelling, setCancelling] = useState<Appointment | null>(null)
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null)
  const [reviewing, setReviewing] = useState<Appointment | null>(null)
  const [paying, setPaying] = useState<Invoice | null>(null)

  const state = useApi(async () => {
    const [appointments, invoices, reviews] = await Promise.all([
      appointmentsApi.list({ _expand: ['doctor', 'department'], _sort: 'date,time', _order: 'desc,desc' }),
      invoicesApi.list(),
      reviewsApi.list({ patientId: patient?.id }),
    ])
    return { appointments, invoices, reviewed: new Set(reviews.map((r) => r.appointmentId)) }
  }, [patient?.id])

  const groups = useMemo(() => {
    const all = state.data?.appointments ?? []
    const upcoming = all.filter((a) => ACTIVE.includes(a.status) && isUpcoming(a.date, a.time)).reverse()
    const past = all.filter((a) => a.status === 'completed' || a.status === 'no-show' || (ACTIVE.includes(a.status) && !isUpcoming(a.date, a.time)))
    const cancelled = all.filter((a) => a.status === 'cancelled')
    return { upcoming, past, cancelled }
  }, [state.data])

  const invoiceFor = (a: Appointment) => state.data?.invoices.find((i) => i.id === a.invoiceId)

  return (
    <div className="stack">
      <PageHeader
        title="My appointments"
        subtitle="Manage upcoming visits, reschedule, cancel or review past consultations."
        actions={
          <Link to="/patient/doctors" className="btn btn--primary">
            <CalendarPlus size={16} /> New appointment
          </Link>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'upcoming', label: 'Upcoming', count: groups.upcoming.length },
          { value: 'past', label: 'Past', count: groups.past.length },
          { value: 'cancelled', label: 'Cancelled', count: groups.cancelled.length },
        ]}
      />
      <DataView {...state}>
        {() =>
          groups[tab].length ? (
            <div className="appt-list">
              {groups[tab].map((a) => {
                const invoice = invoiceFor(a)
                return (
                  <article key={a.id} className="appt-card">
                    <div className="appt-card__date">
                      <span>{new Date(`${a.date}T00:00:00`).toLocaleDateString('en-IN', { month: 'short' })}</span>
                      <strong>{new Date(`${a.date}T00:00:00`).getDate()}</strong>
                      <span>{formatTime(a.time)}</span>
                    </div>
                    <div className="appt-card__body">
                      <div className="appt-card__head">
                        <Avatar name={a.doctor?.name ?? ''} size={40} />
                        <div>
                          <strong>{a.doctor?.name}</strong>
                          <span className="muted small">
                            {a.doctor?.specialization} · {a.department?.name}
                          </span>
                        </div>
                        <StatusBadge status={a.status} />
                      </div>
                      <p className="appt-card__reason">{a.reason}</p>
                      <div className="appt-card__meta">
                        {a.type === 'video' ? (
                          <Badge tone="violet">
                            <Video size={12} /> Video consult
                          </Badge>
                        ) : (
                          <Badge tone="gray">
                            <MapPin size={12} /> Room {a.doctor?.room}
                          </Badge>
                        )}
                        <Badge tone="gray">Token #{a.tokenNumber}</Badge>
                        {invoice && <StatusBadge status={invoice.status} />}
                        {a.cancelReason && <span className="small muted">Reason: {a.cancelReason}</span>}
                        {!!a.rescheduleHistory?.length && <span className="small muted">Rescheduled {a.rescheduleHistory.length}×</span>}
                      </div>
                      <div className="appt-card__actions">
                        {tab === 'upcoming' && (
                          <>
                            {invoice?.status === 'unpaid' && (
                              <Button size="sm" icon={CreditCard} onClick={() => setPaying(invoice)}>
                                Pay & confirm
                              </Button>
                            )}
                            {a.type === 'video' && a.status === 'confirmed' && (
                              <Button size="sm" variant="success" icon={Video} onClick={() => toast.info('The video room opens 10 minutes before your slot. Please keep this page open.')}>
                                Join video
                              </Button>
                            )}
                            <Button size="sm" variant="secondary" icon={CalendarClock} onClick={() => setRescheduling(a)}>
                              Reschedule
                            </Button>
                            <Button size="sm" variant="ghost" icon={CalendarPlus} onClick={() => downloadIcs(a)}>
                              Add to calendar
                            </Button>
                            <Button size="sm" variant="ghost" className="text-red" icon={XCircle} onClick={() => setCancelling(a)}>
                              Cancel
                            </Button>
                          </>
                        )}
                        {tab === 'past' && a.status === 'completed' && (
                          <>
                            <Link to="/patient/records" className="btn btn--secondary btn--sm">
                              <FileText size={14} /> Visit summary
                            </Link>
                            {!state.data?.reviewed.has(a.id) && (
                              <Button size="sm" variant="ghost" icon={Star} onClick={() => setReviewing(a)}>
                                Rate {a.doctor?.name}
                              </Button>
                            )}
                            <Link to={`/patient/doctors/${a.doctorId}`} className="btn btn--ghost btn--sm">
                              Book follow-up
                            </Link>
                          </>
                        )}
                        {tab === 'past' && invoice?.status === 'unpaid' && (
                          <Button size="sm" icon={CreditCard} onClick={() => setPaying(invoice)}>
                            Pay bill
                          </Button>
                        )}
                        {tab === 'cancelled' && (
                          <Link to={`/patient/doctors/${a.doctorId}`} className="btn btn--secondary btn--sm">
                            Book again
                          </Link>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <EmptyState icon={CalendarX2} title={`No ${tab} appointments`} action={tab === 'upcoming' ? <Link to="/patient/doctors" className="btn btn--primary btn--sm">Book an appointment</Link> : undefined} />
          )
        }
      </DataView>

      {cancelling && <CancelModal appointment={cancelling} onClose={() => setCancelling(null)} onDone={state.reload} />}
      {rescheduling && <RescheduleModal appointment={rescheduling} onClose={() => setRescheduling(null)} onDone={state.reload} />}
      {reviewing && <ReviewModal appointment={reviewing} onClose={() => setReviewing(null)} onDone={state.reload} />}
      {paying && <PayModal invoice={paying} onClose={() => setPaying(null)} onPaid={state.reload} />}
    </div>
  )
}

function CancelModal({ appointment, onClose, onDone }: { appointment: Appointment; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try {
      await appointmentsApi.cancel(appointment.id, reason)
      toast.success('Appointment cancelled')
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
      title="Cancel appointment?"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Keep appointment
          </Button>
          <Button variant="danger" loading={busy} onClick={submit}>
            Cancel appointment
          </Button>
        </>
      }
    >
      <p>
        {appointment.doctor?.name} · {formatDay(appointment.date)} at {formatTime(appointment.time)}
      </p>
      <Field label="Reason (optional)">
        <select value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="">Select a reason</option>
          <option>Feeling better</option>
          <option>Schedule conflict</option>
          <option>Booked by mistake</option>
          <option>Consulting another doctor</option>
          <option>Personal emergency</option>
        </select>
      </Field>
      <p className="small muted">If you have already paid, the consultation fee will be refunded to the original payment method in 5–7 working days.</p>
    </Modal>
  )
}

function RescheduleModal({ appointment, onClose, onDone }: { appointment: Appointment; onClose: () => void; onDone: () => void }) {
  const [date, setDate] = useState(appointment.date)
  const [time, setTime] = useState('')
  const [busy, setBusy] = useState(false)
  if (!appointment.doctor) return null
  const submit = async () => {
    setBusy(true)
    try {
      await appointmentsApi.reschedule(appointment.id, date, time)
      toast.success(`Rescheduled to ${formatDay(date)} at ${formatTime(time)}`)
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
      title={`Reschedule with ${appointment.doctor.name}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button disabled={!time} loading={busy} onClick={submit}>
            Confirm new time
          </Button>
        </>
      }
    >
      <p className="small muted">
        Current: {formatDate(appointment.date)} at {formatTime(appointment.time)}
      </p>
      <SlotPicker
        doctor={appointment.doctor}
        date={date}
        time={time}
        onChange={(d, t) => {
          setDate(d)
          setTime(t)
        }}
      />
    </Modal>
  )
}

function ReviewModal({ appointment, onClose, onDone }: { appointment: Appointment; onClose: () => void; onDone: () => void }) {
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try {
      await reviewsApi.submit(appointment.id, rating, comment)
      toast.success('Thank you for your feedback!')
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
      title={`Rate ${appointment.doctor?.name}`}
      onClose={onClose}
      footer={
        <Button loading={busy} onClick={submit}>
          Submit review
        </Button>
      }
    >
      <div className="star-input" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" aria-checked={rating === i} role="radio" onClick={() => setRating(i)}>
            <Star size={30} className={i <= rating ? 'star--on' : 'star--off'} />
          </button>
        ))}
      </div>
      <Field label="Your experience (optional)">
        <textarea rows={4} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} placeholder="How was the consultation?" />
      </Field>
    </Modal>
  )
}
