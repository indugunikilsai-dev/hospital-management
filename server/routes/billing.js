import { PAYMENT_METHODS, badRequest, forbidden, fullName, handle, nowIso, str, ymd } from '../lib/helpers.js'
import { requireRole } from '../middleware/auth.js'

const CATEGORIES = ['consultation', 'lab', 'pharmacy', 'room', 'procedure', 'other']

export default function billingRoutes(server, { repo }) {
  // --- Pay an invoice (simulated payment gateway) ------------------------------
  server.post(
    '/api/invoices/:id/pay',
    requireRole('patient', 'admin'),
    handle((req, res) => {
      const invoice = repo.getOrThrow('invoices', req.params.id, 'Invoice')
      if (req.user.role === 'patient' && invoice.patientId !== req.user.patientId) throw forbidden()
      if (invoice.status !== 'unpaid') throw badRequest(`This invoice is already ${invoice.status}`)
      const method = req.body.method
      if (!PAYMENT_METHODS.includes(method)) throw badRequest(`Payment method must be one of: ${PAYMENT_METHODS.join(', ')}`)
      if (method === 'cash' && req.user.role !== 'admin') throw badRequest('Cash payments can only be recorded at the billing counter')

      const payment = repo.insert('payments', {
        invoiceId: invoice.id,
        patientId: invoice.patientId,
        amount: invoice.total,
        method,
        transactionId: `TXN${Date.now().toString().slice(-10)}`,
        status: 'success',
        date: nowIso(),
        recordedBy: req.user.role,
      })
      const paid = repo.update('invoices', invoice.id, { status: 'paid', paidAt: nowIso() })

      // Paying the consultation fee auto-confirms a pending appointment.
      if (invoice.appointmentId) {
        const appt = repo.byId('appointments', invoice.appointmentId)
        if (appt?.status === 'pending') repo.update('appointments', appt.id, { status: 'confirmed' })
      }
      repo.notifyPatient(invoice.patientId, 'Payment successful', `₹${invoice.total} paid for ${invoice.invoiceNumber}. Transaction ID: ${payment.transactionId}.`, 'billing', '/patient/billing')
      res.json({ invoice: paid, payment })
    }),
  )

  // --- Create an invoice (billing desk) -----------------------------------------
  server.post(
    '/api/invoices',
    requireRole('admin'),
    handle((req, res) => {
      const patient = repo.getOrThrow('patients', req.body.patientId, 'Patient')
      const items = (Array.isArray(req.body.items) ? req.body.items : []).map((it, i) => {
        const description = str(it.description, `Item ${i + 1} description`, { max: 200 })
        const quantity = Number(it.quantity)
        const unitPrice = Number(it.unitPrice)
        if (!(quantity > 0) || !(unitPrice >= 0)) throw badRequest(`Item ${i + 1} must have a positive quantity and price`)
        return { description, category: CATEGORIES.includes(it.category) ? it.category : 'other', quantity, unitPrice }
      })
      if (!items.length) throw badRequest('An invoice needs at least one item')
      const discount = Math.max(0, Number(req.body.discount) || 0)
      const invoice = repo.createInvoice({ patientId: patient.id, items, discount, notes: req.body.notes || '' })
      repo.notifyPatient(patient.id, 'New invoice', `${invoice.invoiceNumber} for ₹${invoice.total} has been generated.`, 'billing', '/patient/billing')
      res.status(201).json(invoice)
    }),
  )

  // --- Cancel / waive an invoice (billing desk) -----------------------------------
  server.post(
    '/api/invoices/:id/void',
    requireRole('admin'),
    handle((req, res) => {
      const invoice = repo.getOrThrow('invoices', req.params.id, 'Invoice')
      if (invoice.status !== 'unpaid') throw badRequest('Only unpaid invoices can be voided')
      res.json(repo.update('invoices', invoice.id, { status: 'cancelled', notes: str(req.body.reason, 'Reason', { required: false }) || invoice.notes }))
    }),
  )

  // --- Admissions (IPD) ---------------------------------------------------------
  server.post(
    '/api/admissions',
    requireRole('admin'),
    handle((req, res) => {
      const patient = repo.getOrThrow('patients', req.body.patientId, 'Patient')
      const room = repo.getOrThrow('rooms', req.body.roomId, 'Room')
      const doctor = repo.getOrThrow('doctors', req.body.doctorId, 'Doctor')
      if (room.status !== 'available') throw badRequest(`Room ${room.number} is ${room.status}`)
      if (repo.find('admissions', { patientId: patient.id, status: 'admitted' })) throw badRequest(`${fullName(patient)} is already admitted`)
      const admission = repo.insert('admissions', {
        patientId: patient.id,
        roomId: room.id,
        doctorId: doctor.id,
        admitDate: ymd(),
        dischargeDate: null,
        reason: str(req.body.reason, 'Reason for admission', { max: 300 }),
        status: 'admitted',
        invoiceId: null,
        dischargeSummary: '',
      })
      repo.update('rooms', room.id, { status: 'occupied' })
      repo.notifyPatient(patient.id, 'Admission confirmed', `You have been admitted to room ${room.number} under ${doctor.name}.`, 'general', '/patient/admissions')
      res.status(201).json(admission)
    }),
  )

  server.post(
    '/api/admissions/:id/discharge',
    requireRole('admin'),
    handle((req, res) => {
      const admission = repo.getOrThrow('admissions', req.params.id, 'Admission')
      if (admission.status !== 'admitted') throw badRequest('Patient has already been discharged')
      const room = repo.byId('rooms', admission.roomId)
      const days = Math.max(1, Math.ceil((new Date(`${ymd()}T00:00:00`) - new Date(`${admission.admitDate}T00:00:00`)) / 864e5))
      const extras = (Array.isArray(req.body.items) ? req.body.items : []).filter((it) => it?.description && Number(it.unitPrice) >= 0)
      const items = [
        { description: `Room charges - ${room?.type} ${room?.number} (${days} day${days > 1 ? 's' : ''})`, category: 'room', quantity: days, unitPrice: room?.dailyRate || 0 },
        { description: 'Nursing & monitoring', category: 'other', quantity: days, unitPrice: 1200 },
        ...extras.map((it) => ({ description: it.description, category: CATEGORIES.includes(it.category) ? it.category : 'other', quantity: Number(it.quantity) || 1, unitPrice: Number(it.unitPrice) })),
      ]
      const invoice = repo.createInvoice({ patientId: admission.patientId, admissionId: admission.id, items })
      const updated = repo.update('admissions', admission.id, {
        status: 'discharged',
        dischargeDate: ymd(),
        invoiceId: invoice.id,
        dischargeSummary: str(req.body.dischargeSummary, 'Discharge summary', { max: 4000 }),
      })
      if (room) repo.update('rooms', room.id, { status: 'available' })
      repo.notifyPatient(admission.patientId, 'Discharged', `You have been discharged. Final bill ${invoice.invoiceNumber}: ₹${invoice.total}.`, 'billing', '/patient/billing')
      res.json({ admission: updated, invoice })
    }),
  )
}
