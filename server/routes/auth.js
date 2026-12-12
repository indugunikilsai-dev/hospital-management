import { badRequest, conflict, handle, str, unauthorized, ymd, isValidDate } from '../lib/helpers.js'
import { hashPassword, newToken, stripSecrets, verifyPassword } from '../lib/security.js'
import { requireRole } from '../middleware/auth.js'

const SESSION_DAYS = 7
const GENDERS = ['male', 'female', 'other']
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Creates a patient record (and optionally a login account). Shared by register and staff intake. */
export function createPatient(repo, body, { password = null } = {}) {
  const firstName = str(body.firstName, 'First name', { max: 50 })
  const lastName = str(body.lastName, 'Last name', { max: 50 })
  const email = str(body.email, 'Email').toLowerCase()
  if (!EMAIL_RE.test(email)) throw badRequest('Email is not valid')
  const phone = str(body.phone, 'Phone', { min: 8, max: 20 })
  const dob = str(body.dob, 'Date of birth')
  if (!isValidDate(dob) || dob > ymd()) throw badRequest('Date of birth is not valid')
  const gender = GENDERS.includes(body.gender) ? body.gender : null
  if (!gender) throw badRequest('Gender must be one of: male, female, other')
  const bloodGroup = BLOOD_GROUPS.includes(body.bloodGroup) ? body.bloodGroup : 'Unknown'

  if (repo.find('users', (u) => u.email.toLowerCase() === email) || repo.find('patients', (p) => p.email.toLowerCase() === email)) {
    throw conflict('An account with this email already exists')
  }

  const patientId = repo.nextId('patients')
  let user = null
  if (password !== null) {
    if (String(password).length < 6) throw badRequest('Password must be at least 6 characters')
    user = repo.insert('users', {
      name: `${firstName} ${lastName}`,
      email,
      password: hashPassword(password),
      role: 'patient',
      patientId,
      doctorId: null,
      adminId: null,
      phone,
      active: true,
    })
  }
  const patient = repo.insert('patients', {
    id: patientId,
    mrn: `MRN-${100000 + patientId}`,
    userId: user?.id ?? null,
    firstName,
    lastName,
    email,
    phone,
    dob,
    gender,
    bloodGroup,
    address: { line1: body.address?.line1 || '', city: body.address?.city || '', state: body.address?.state || '', zip: body.address?.zip || '' },
    allergies: Array.isArray(body.allergies) ? body.allergies : [],
    chronicConditions: Array.isArray(body.chronicConditions) ? body.chronicConditions : [],
    emergencyContact: body.emergencyContact || { name: '', relation: '', phone: '' },
    insurance: body.insurance || null,
  })
  return { patient, user }
}

function startSession(repo, user) {
  const token = newToken()
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString()
  repo.insert('sessions', { token, userId: user.id, expiresAt })
  // housekeeping: drop expired sessions
  repo.remove('sessions', (s) => new Date(s.expiresAt) < new Date())
  return { token, expiresAt }
}

function profileFor(repo, user) {
  if (user.role === 'patient') return repo.byId('patients', user.patientId) || null
  if (user.role === 'doctor') return repo.byId('doctors', user.doctorId) || null
  if (user.role === 'admin') return repo.byId('admins', user.adminId) || null
  return null
}

export default function authRoutes(server, { repo }) {
  server.post(
    '/api/auth/login',
    handle((req, res) => {
      const email = str(req.body.email, 'Email').toLowerCase()
      const password = str(req.body.password, 'Password')
      const user = repo.find('users', (u) => u.email.toLowerCase() === email)
      if (!user || !verifyPassword(password, user.password)) throw unauthorized('Invalid email or password')
      if (!user.active) throw unauthorized('This account has been deactivated. Please contact the hospital.')
      const session = startSession(repo, user)
      repo.update('users', user.id, { lastLoginAt: new Date().toISOString() })
      res.json({ ...session, user: stripSecrets(user), profile: profileFor(repo, user) })
    }),
  )

  server.post(
    '/api/auth/register',
    handle((req, res) => {
      const { patient, user } = createPatient(repo, req.body, { password: req.body.password ?? '' })
      const session = startSession(repo, user)
      repo.notify(user.id, 'Welcome to CarePlus!', `Your patient ID is ${patient.mrn}. You can now book appointments, view reports and pay bills online.`, 'general', '/patient')
      repo.notifyAdmins('New patient registered', `${patient.firstName} ${patient.lastName} (${patient.mrn}) registered online.`, 'general', `/staff/patients/${patient.id}`)
      res.status(201).json({ ...session, user: stripSecrets(user), profile: patient })
    }),
  )

  server.get(
    '/api/auth/me',
    requireRole(),
    handle((req, res) => {
      res.json({ user: stripSecrets(req.user), profile: profileFor(repo, req.user) })
    }),
  )

  server.post(
    '/api/auth/logout',
    requireRole(),
    handle((req, res) => {
      repo.remove('sessions', { token: req.token })
      res.status(204).end()
    }),
  )

  server.post(
    '/api/auth/change-password',
    requireRole(),
    handle((req, res) => {
      const current = str(req.body.currentPassword, 'Current password')
      const next = str(req.body.newPassword, 'New password', { min: 6 })
      if (!verifyPassword(current, req.user.password)) throw badRequest('Current password is incorrect')
      repo.update('users', req.user.id, { password: hashPassword(next) })
      // sign out other sessions
      repo.remove('sessions', (s) => s.userId === req.user.id && s.token !== req.token)
      res.json({ message: 'Password updated successfully' })
    }),
  )
}
