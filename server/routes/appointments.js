import {
  ACTIVE_APPOINTMENT_STATUSES,
  addDaysYmd,
  badRequest,
  conflict,
  dateTime,
  forbidden,
  fullName,
  handle,
  isValidDate,
  isValidTime,
  nowIso,
  str,
  ymd,
} from '../lib/helpers.js'
import { requireRole } from '../middleware/auth.js'

const MAX_ADVANCE_DAYS = 60
const CANCEL_CUTOFF_HOURS = 2
const TYPES = ['in-person', 'video']

export default function appointmentRoutes(server, { repo }) {
  /** Ensures the current user may act on the appointment. */
  const assertAccess = (user, appt) => {
    if (user.role === 'patient' && appt.patientId !== user.patientId) throw forbidden()
    if (user.role === 'doctor' && appt.doctorId !== user.doctorId) throw forbidden()
  }

  /** Validates that a doctor/date/time slot can be booked. */
  const assertSlot = (doctor, date, time, { patientId, ignoreAppointmentId = null }) => {
    if (!isValidDate(date)) throw badRequest('Date must be in YYYY-MM-DD format')
    if (!isValidTime(time)) throw badRequest('Time must be in HH:mm format')
    if (date < ymd()) throw badRequest('Cannot book an appointment in the past')
    if (date > addDaysYmd(ymd(), MAX_ADVANCE_DAYS)) throw badRequest(`Appointments can be booked at most ${MAX_ADVANCE_DAYS} days in advance`)
    if (!doctor.available) throw badRequest(`${doctor.name} is not accepting appointments right now`)
    const slot = repo.slotsFor(doctor, date, { ignoreAppointmentId }).find((s) => s.time === time)
    if (!slot) throw badRequest(`${doctor.name} does not consult at ${time} on ${date}`)
    if (!slot.available) throw conflict('This slot has just been booked or has passed. Please choose another time.')
    const clash = repo.find(
      'appointments',
      (a) => a.patientId === patientId && a.date === date && a.time === time && a.id !== ignoreAppointmentId && ACTIVE_APPOINTMENT_STATUSES.includes(a.status),
    )
    if (clash) throw conflict('You already have another appointment at this time')
  }

  // --- Available slots (public) -------------------------------------------
  server.get(
    '/api/doctors/:id/slots',
    handle((req, res) => {
      const doctor = repo.getOrThrow('doctors', req.params.id, 'Doctor')
      const date = req.query.date || ymd()
      if (!isValidDate(date)) throw badRequest('date must be YYYY-MM-DD')
      res.json({ doctorId: doctor.id, date, slots: repo.slotsFor(doctor, date) })
    }),
  )

  // --- Book -----------------------------------------------------------------
  server.post(
    '/api/appointments',
    requireRole('patient', 'admin'),
    handle((req, res) => {
      const { user } = req
      const patientId = user.role === 'patient' ? user.patientId : Number(req.body.patientId)
      const patient = repo.getOrThrow('patients', patientId, 'Patient')
      const doctor = repo.getOrThrow('doctors', req.body.doctorId, 'Doctor')
      const date = str(req.body.date, 'Date')
      const time = str(req.body.time, 'Time')
      const type = TYPES.includes(req.body.type) ? req.body.type : 'in-person'
      const reason = str(req.body.reason, 'Reason for visit', { min: 3, max: 500 })
      assertSlot(doctor, date, time, { patientId })

      const tokenNumber = repo.filter('appointments', (a) => a.doctorId === doctor.id && a.date === date).length + 1
      const appt = repo.insert('appointments', {
        patientId,
        doctorId: doctor.id,
        departmentId: doctor.departmentId,
        date,
        time,
        type,
        reason,
        symptoms: Array.isArray(req.body.symptoms) ? req.body.symptoms : [],
        status: user.role === 'admin' ? 'confirmed' : 'pending',
        invoiceId: null,
        cancelReason: null,
        tokenNumber,
        bookedBy: user.role,
      })
      const invoice = repo.createInvoice({
        patientId,
        appointmentId: appt.id,
        date,
        items: [{ description: `Consultation - ${doctor.name}${type === 'video' ? ' (Video)' : ''}`, category: 'consultation', quantity: 1, unitPrice: doctor.fee }],
      })
      const saved = repo.update('appointments', appt.id, { invoiceId: invoice.id })

      repo.notifyPatient(
        patientId,
        appt.status === 'confirmed' ? 'Appointment confirmed' : 'Appointment requested',
        `${doctor.name} on ${date} at ${time} (token #${tokenNumber}). ${appt.status === 'pending' ? 'Pay the consultation fee to confirm instantly.' : ''}`.trim(),
        'appointment',
        '/patient/appointments',
      )
      repo.notifyDoctor(doctor.id, 'New appointment', `${fullName(patient)} booked ${date} at ${time}.`, 'appointment', '/staff/appointments')
      res.status(201).json({ ...saved, invoice })
    }),
  )

  // --- Cancel ---------------------------------------------------------------
  server.post(
    '/api/appointments/:id/cancel',
    requireRole(),
    handle((req, res) => {
      const appt = repo.getOrThrow('appointments', req.params.id, 'Appointment')
      assertAccess(req.user, appt)
      if (!ACTIVE_APPOINTMENT_STATUSES.includes(appt.status)) throw badRequest(`A ${appt.status} appointment cannot be cancelled`)
      if (req.user.role === 'patient') {
        const hoursLeft = (dateTime(appt.date, appt.time) - new Date()) / 36e5
        if (hoursLeft < CANCEL_CUTOFF_HOURS) throw badRequest(`Appointments can only be cancelled up to ${CANCEL_CUTOFF_HOURS} hours before the slot. Please call the hospital.`)
      }
      const reason = str(req.body.reason, 'Cancellation reason', { required: false, max: 300 }) || 'No reason given'

      let refund = null
      const invoice = appt.invoiceId ? repo.byId('invoices', appt.invoiceId) : null
      if (invoice?.status === 'unpaid') repo.update('invoices', invoice.id, { status: 'cancelled' })
      if (invoice?.status === 'paid') {
        repo.update('invoices', invoice.id, { status: 'refunded' })
        refund = repo.insert('payments', {
          invoiceId: invoice.id,
          patientId: appt.patientId,
          amount: -invoice.total,
          method: 'refund',
          transactionId: `RFD${Date.now()}`,
          status: 'refunded',
          date: nowIso(),
        })
      }
      const updated = repo.update('appointments', appt.id, { status: 'cancelled', cancelReason: reason, cancelledBy: req.user.role })
      const doctor = repo.byId('doctors', appt.doctorId)
      repo.notifyPatient(
        appt.patientId,
        'Appointment cancelled',
        `Your appointment with ${doctor?.name} on ${appt.date} at ${appt.time} was cancelled.${refund ? ` A refund of ₹${invoice.total} has been initiated.` : ''}`,
        'appointment',
        '/patient/appointments',
      )
      repo.notifyDoctor(appt.doctorId, 'Appointment cancelled', `${appt.date} ${appt.time} slot is now free.`, 'appointment', '/staff/appointments')
      res.json({ ...updated, refund })
    }),
  )

  // --- Reschedule ------------------------------------------------------------
  server.post(
    '/api/appointments/:id/reschedule',
    requireRole('patient', 'admin'),
    handle((req, res) => {
      const appt = repo.getOrThrow('appointments', req.params.id, 'Appointment')
      assertAccess(req.user, appt)
      if (!ACTIVE_APPOINTMENT_STATUSES.includes(appt.status)) throw badRequest(`A ${appt.status} appointment cannot be rescheduled`)
      const doctor = repo.getOrThrow('doctors', appt.doctorId, 'Doctor')
      const date = str(req.body.date, 'Date')
      const time = str(req.body.time, 'Time')
      if (date === appt.date && time === appt.time) throw badRequest('Please choose a different date or time')
      assertSlot(doctor, date, time, { patientId: appt.patientId, ignoreAppointmentId: appt.id })
      const history = [...(appt.rescheduleHistory || []), { from: `${appt.date} ${appt.time}`, to: `${date} ${time}`, at: nowIso(), by: req.user.role }]
      const updated = repo.update('appointments', appt.id, { date, time, rescheduleHistory: history })
      repo.notifyPatient(appt.patientId, 'Appointment rescheduled', `Your appointment with ${doctor.name} is now on ${date} at ${time}.`, 'appointment', '/patient/appointments')
      repo.notifyDoctor(doctor.id, 'Appointment rescheduled', `${appt.date} ${appt.time} moved to ${date} ${time}.`, 'appointment', '/staff/appointments')
      res.json(updated)
    }),
  )

  // --- Staff status changes (confirm / no-show / check-in) --------------------
  server.post(
    '/api/appointments/:id/status',
    requireRole('admin', 'doctor'),
    handle((req, res) => {
      const appt = repo.getOrThrow('appointments', req.params.id, 'Appointment')
      assertAccess(req.user, appt)
      const allowed = { pending: ['confirmed'], confirmed: ['no-show', 'checked-in'], 'checked-in': ['no-show'] }
      const status = req.body.status
      if (!allowed[appt.status]?.includes(status)) throw badRequest(`Cannot change status from ${appt.status} to ${status}`)
      const updated = repo.update('appointments', appt.id, { status })
      if (status === 'confirmed') {
        const doctor = repo.byId('doctors', appt.doctorId)
        repo.notifyPatient(appt.patientId, 'Appointment confirmed', `Your appointment with ${doctor?.name} on ${appt.date} at ${appt.time} is confirmed.`, 'appointment', '/patient/appointments')
      }
      res.json(updated)
    }),
  )

  // --- Complete consultation (doctor/admin) -----------------------------------
  server.post(
    '/api/appointments/:id/complete',
    requireRole('admin', 'doctor'),
    handle((req, res) => {
      const appt = repo.getOrThrow('appointments', req.params.id, 'Appointment')
      assertAccess(req.user, appt)
      if (!['confirmed', 'checked-in', 'pending'].includes(appt.status)) throw badRequest(`A ${appt.status} appointment cannot be completed`)
      const doctor = repo.getOrThrow('doctors', appt.doctorId, 'Doctor')
      const body = req.body
      const diagnosis = str(body.diagnosis, 'Diagnosis', { max: 300 })

      const record = repo.insert('medicalRecords', {
        patientId: appt.patientId,
        doctorId: appt.doctorId,
        appointmentId: appt.id,
        date: ymd(),
        diagnosis,
        symptoms: Array.isArray(body.symptoms) ? body.symptoms.filter(Boolean) : [],
        notes: str(body.notes, 'Notes', { required: false, max: 4000 }),
        vitals: body.vitals || {},
        followUpDate: isValidDate(body.followUpDate) ? body.followUpDate : null,
      })

      const medications = (Array.isArray(body.medications) ? body.medications : []).filter((m) => m?.name?.trim())
      const prescription = medications.length
        ? repo.insert('prescriptions', {
            patientId: appt.patientId,
            doctorId: appt.doctorId,
            appointmentId: appt.id,
            recordId: record.id,
            date: ymd(),
            medications: medications.map((m) => ({ name: m.name.trim(), dosage: m.dosage || '', frequency: m.frequency || '', duration: m.duration || '', instructions: m.instructions || '' })),
            status: 'active',
            refillStatus: 'none',
            notes: str(body.prescriptionNotes, 'Prescription notes', { required: false }),
          })
        : null

      const tests = (Array.isArray(body.labTestIds) ? body.labTestIds : []).map((id) => repo.getOrThrow('labTests', id, 'Lab test'))
      const labReports = tests.map((t) =>
        repo.insert('labReports', {
          patientId: appt.patientId,
          doctorId: appt.doctorId,
          appointmentId: appt.id,
          labTestId: t.id,
          testName: t.name,
          testCode: t.code,
          orderedDate: ymd(),
          status: 'ordered',
          resultDate: null,
          results: [],
          remarks: '',
        }),
      )

      // Bill ordered lab tests: append to the unpaid consultation invoice or raise a new one.
      if (tests.length) {
        const items = tests.map((t) => ({ description: `Lab Test - ${t.name}`, category: 'lab', quantity: 1, unitPrice: t.price }))
        const invoice = appt.invoiceId ? repo.byId('invoices', appt.invoiceId) : null
        if (invoice && invoice.status === 'unpaid') {
          const all = [...invoice.items, ...items]
          repo.update('invoices', invoice.id, { items: all, ...repo.computeTotals(invoice.patientId, all, invoice.discount) })
        } else {
          repo.createInvoice({ patientId: appt.patientId, appointmentId: appt.id, items })
        }
      }

      const updated = repo.update('appointments', appt.id, { status: 'completed', completedAt: nowIso() })
      repo.notifyPatient(
        appt.patientId,
        'Consultation summary available',
        `${doctor.name} has updated your medical record${prescription ? ', issued a prescription' : ''}${labReports.length ? ` and ordered ${labReports.length} lab test(s)` : ''}.`,
        'prescription',
        '/patient/records',
      )
      res.json({ appointment: updated, record, prescription, labReports })
    }),
  )
}
