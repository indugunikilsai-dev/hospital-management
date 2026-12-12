import { badRequest, conflict, forbidden, fullName, handle, str, ymd } from '../lib/helpers.js'
import { requireRole } from '../middleware/auth.js'

const FLAGS = ['normal', 'high', 'low', 'critical']

export default function clinicalRoutes(server, { repo }) {
  // --- Prescription refills -----------------------------------------------------
  server.post(
    '/api/prescriptions/:id/refill',
    requireRole('patient'),
    handle((req, res) => {
      const rx = repo.getOrThrow('prescriptions', req.params.id, 'Prescription')
      if (rx.patientId !== req.user.patientId) throw forbidden()
      if (rx.refillStatus === 'requested') throw conflict('A refill request is already pending')
      const updated = repo.update('prescriptions', rx.id, { refillStatus: 'requested', refillRequestedAt: new Date().toISOString(), refillNote: str(req.body.note, 'Note', { required: false, max: 300 }) })
      const patient = repo.byId('patients', rx.patientId)
      repo.notifyDoctor(rx.doctorId, 'Refill request', `${fullName(patient)} requested a refill of prescription #${rx.id}.`, 'prescription', '/staff/prescriptions')
      repo.notifyAdmins('Refill request', `${fullName(patient)} requested a refill of prescription #${rx.id}.`, 'prescription', '/staff/prescriptions')
      res.json(updated)
    }),
  )

  server.post(
    '/api/prescriptions/:id/refill-decision',
    requireRole('admin', 'doctor'),
    handle((req, res) => {
      const rx = repo.getOrThrow('prescriptions', req.params.id, 'Prescription')
      if (req.user.role === 'doctor' && rx.doctorId !== req.user.doctorId) throw forbidden()
      if (rx.refillStatus !== 'requested') throw badRequest('No refill request is pending for this prescription')
      const approved = Boolean(req.body.approved)
      const updated = repo.update('prescriptions', rx.id, { refillStatus: approved ? 'approved' : 'rejected', status: approved ? 'active' : rx.status, refillDecisionNote: req.body.note || '' })
      repo.notifyPatient(
        rx.patientId,
        approved ? 'Refill approved' : 'Refill declined',
        approved ? `Your refill for prescription #${rx.id} is approved. Collect it from the hospital pharmacy.` : `Your refill for prescription #${rx.id} was declined. ${req.body.note || 'Please book a follow-up consultation.'}`,
        'prescription',
        '/patient/prescriptions',
      )
      res.json(updated)
    }),
  )

  // --- Self-booked lab tests (patient) ----------------------------------------------
  server.post(
    '/api/labReports/book',
    requireRole('patient', 'admin'),
    handle((req, res) => {
      const patientId = req.user.role === 'patient' ? req.user.patientId : Number(req.body.patientId)
      repo.getOrThrow('patients', patientId, 'Patient')
      const ids = Array.isArray(req.body.labTestIds) ? [...new Set(req.body.labTestIds.map(Number))] : []
      if (!ids.length) throw badRequest('Select at least one lab test')
      const tests = ids.map((id) => repo.getOrThrow('labTests', id, 'Lab test'))
      const collectionDate = req.body.collectionDate && req.body.collectionDate >= ymd() ? req.body.collectionDate : ymd()
      const homeCollection = Boolean(req.body.homeCollection)
      const reports = tests.map((t) =>
        repo.insert('labReports', {
          patientId,
          doctorId: null,
          appointmentId: null,
          labTestId: t.id,
          testName: t.name,
          testCode: t.code,
          orderedDate: collectionDate,
          status: 'ordered',
          homeCollection,
          resultDate: null,
          results: [],
          remarks: '',
        }),
      )
      const items = tests.map((t) => ({ description: `Lab Test - ${t.name}`, category: 'lab', quantity: 1, unitPrice: t.price }))
      if (homeCollection) items.push({ description: 'Home sample collection', category: 'other', quantity: 1, unitPrice: 150 })
      const invoice = repo.createInvoice({ patientId, items })
      repo.notifyPatient(patientId, 'Lab tests booked', `${tests.length} test(s) booked for ${collectionDate}${homeCollection ? ' with home collection' : ''}.`, 'lab', '/patient/lab-reports')
      res.status(201).json({ reports, invoice })
    }),
  )

  // --- Lab workflow (staff) ----------------------------------------------------------
  server.post(
    '/api/labReports/:id/collect',
    requireRole('admin', 'doctor'),
    handle((req, res) => {
      const report = repo.getOrThrow('labReports', req.params.id, 'Lab report')
      if (report.status !== 'ordered') throw badRequest('Sample has already been collected')
      res.json(repo.update('labReports', report.id, { status: 'sample-collected', collectedAt: new Date().toISOString() }))
    }),
  )

  server.post(
    '/api/labReports/:id/results',
    requireRole('admin', 'doctor'),
    handle((req, res) => {
      const report = repo.getOrThrow('labReports', req.params.id, 'Lab report')
      if (report.status === 'completed') throw badRequest('Results have already been published')
      const results = (Array.isArray(req.body.results) ? req.body.results : [])
        .filter((r) => r?.parameter?.trim())
        .map((r) => ({ parameter: r.parameter.trim(), value: String(r.value ?? ''), unit: r.unit || '', range: r.range || '', flag: FLAGS.includes(r.flag) ? r.flag : 'normal' }))
      if (!results.length) throw badRequest('Enter at least one result parameter')
      const updated = repo.update('labReports', report.id, { status: 'completed', results, remarks: req.body.remarks || '', resultDate: ymd() })
      const abnormal = results.some((r) => r.flag !== 'normal')
      repo.notifyPatient(report.patientId, 'Lab report ready', `Your ${report.testName} report is ready.${abnormal ? ' Some values are outside the normal range — please consult your doctor.' : ''}`, 'lab', '/patient/lab-reports')
      if (report.doctorId) repo.notifyDoctor(report.doctorId, 'Lab result published', `${report.testName} result for patient #${report.patientId} is available.`, 'lab', `/staff/patients/${report.patientId}`)
      res.json(updated)
    }),
  )

  // --- Reviews ----------------------------------------------------------------------
  server.post(
    '/api/reviews',
    requireRole('patient'),
    handle((req, res) => {
      const appt = repo.getOrThrow('appointments', req.body.appointmentId, 'Appointment')
      if (appt.patientId !== req.user.patientId) throw forbidden()
      if (appt.status !== 'completed') throw badRequest('You can only review completed consultations')
      if (repo.find('reviews', { appointmentId: appt.id })) throw conflict('You have already reviewed this consultation')
      const rating = Number(req.body.rating)
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw badRequest('Rating must be between 1 and 5')
      const patient = repo.byId('patients', appt.patientId)
      const review = repo.insert('reviews', {
        patientId: appt.patientId,
        doctorId: appt.doctorId,
        appointmentId: appt.id,
        patientName: `${patient.firstName} ${patient.lastName[0]}.`,
        rating,
        comment: str(req.body.comment, 'Comment', { required: false, max: 1000 }),
        date: ymd(),
      })
      const doctor = repo.byId('doctors', appt.doctorId)
      const count = (doctor.reviewCount || 0) + 1
      const avg = Math.round((((doctor.rating || 0) * (count - 1) + rating) / count) * 10) / 10
      repo.update('doctors', doctor.id, { rating: avg, reviewCount: count })
      res.status(201).json(review)
    }),
  )
}
