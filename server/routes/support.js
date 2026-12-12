import { badRequest, forbidden, fullName, handle, nowIso, str } from '../lib/helpers.js'
import { createPatient } from './auth.js'
import { requireRole } from '../middleware/auth.js'

const CATEGORIES = ['appointment', 'billing', 'medical-records', 'technical', 'feedback', 'other']
const PRIORITIES = ['low', 'medium', 'high']
const STATUSES = ['open', 'in-progress', 'resolved', 'closed']

export default function supportRoutes(server, { repo }) {
  // --- Support tickets ---------------------------------------------------------
  server.post(
    '/api/supportTickets',
    requireRole('patient'),
    handle((req, res) => {
      const patient = repo.getOrThrow('patients', req.user.patientId, 'Patient')
      const ticket = repo.insert('supportTickets', {
        patientId: patient.id,
        subject: str(req.body.subject, 'Subject', { min: 4, max: 150 }),
        category: CATEGORIES.includes(req.body.category) ? req.body.category : 'other',
        priority: PRIORITIES.includes(req.body.priority) ? req.body.priority : 'medium',
        status: 'open',
        messages: [{ from: 'patient', authorName: fullName(patient), text: str(req.body.message, 'Message', { min: 5, max: 3000 }), date: nowIso() }],
        updatedAt: nowIso(),
      })
      repo.notifyAdmins('New support ticket', `${fullName(patient)}: "${ticket.subject}"`, 'general', '/staff/support')
      res.status(201).json(ticket)
    }),
  )

  server.post(
    '/api/supportTickets/:id/messages',
    requireRole(),
    handle((req, res) => {
      const ticket = repo.getOrThrow('supportTickets', req.params.id, 'Ticket')
      const isPatient = req.user.role === 'patient'
      if (isPatient && ticket.patientId !== req.user.patientId) throw forbidden()
      if (ticket.status === 'closed') throw badRequest('This ticket is closed. Please open a new one.')
      const message = { from: isPatient ? 'patient' : 'staff', authorName: req.user.name, text: str(req.body.text, 'Message', { max: 3000 }), date: nowIso() }
      const status = isPatient ? (ticket.status === 'resolved' ? 'open' : ticket.status) : ticket.status === 'open' ? 'in-progress' : ticket.status
      const updated = repo.update('supportTickets', ticket.id, { messages: [...ticket.messages, message], status })
      if (isPatient) repo.notifyAdmins('Ticket reply', `New reply on "${ticket.subject}"`, 'general', '/staff/support')
      else repo.notifyPatient(ticket.patientId, 'Support replied', `New reply on "${ticket.subject}"`, 'general', '/patient/support')
      res.json(updated)
    }),
  )

  server.post(
    '/api/supportTickets/:id/status',
    requireRole(),
    handle((req, res) => {
      const ticket = repo.getOrThrow('supportTickets', req.params.id, 'Ticket')
      const status = req.body.status
      if (!STATUSES.includes(status)) throw badRequest(`Status must be one of: ${STATUSES.join(', ')}`)
      if (req.user.role === 'patient') {
        if (ticket.patientId !== req.user.patientId) throw forbidden()
        if (status !== 'closed') throw forbidden('Patients can only close their tickets')
      }
      const updated = repo.update('supportTickets', ticket.id, { status })
      if (req.user.role !== 'patient') repo.notifyPatient(ticket.patientId, `Ticket ${status}`, `Your ticket "${ticket.subject}" is now ${status}.`, 'general', '/patient/support')
      res.json(updated)
    }),
  )

  // --- Notifications -------------------------------------------------------------
  server.post(
    '/api/notifications/mark-all-read',
    requireRole(),
    handle((req, res) => {
      const mine = repo.filter('notifications', { userId: req.user.id, read: false })
      mine.forEach((n) => repo.update('notifications', n.id, { read: true }))
      res.json({ updated: mine.length })
    }),
  )

  // --- Patient intake by front desk (creates record, optional portal login) -------
  server.post(
    '/api/patients',
    requireRole('admin'),
    handle((req, res) => {
      const password = req.body.createAccount ? String(req.body.password || '') : null
      const { patient } = createPatient(repo, req.body, { password })
      res.status(201).json(patient)
    }),
  )
}
