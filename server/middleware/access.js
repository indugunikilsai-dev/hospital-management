import { forbidden, notFound, unauthorized } from '../lib/helpers.js'
import { isStaff } from './auth.js'

/**
 * Role-based access control for json-server's generic REST routes
 * (GET/POST/PUT/PATCH/DELETE /api/:collection[/:id]).
 *
 * Custom business endpoints (booking, payments, ...) are registered before
 * this middleware and enforce their own rules.
 */

/** Anyone (even signed-out visitors) may read these. */
const PUBLIC_READ = new Set(['hospital', 'departments', 'doctors', 'reviews', 'labTests'])

/** Collections whose records belong to one patient via `patientId`. */
const PATIENT_OWNED = new Set(['appointments', 'medicalRecords', 'prescriptions', 'labReports', 'invoices', 'payments', 'admissions', 'supportTickets'])

/** Never reachable through the generic API. */
const HIDDEN = new Set(['sessions'])

/**
 * json-server 0.17 cascades DELETEs to dependent records (e.g. deleting a
 * doctor would delete their appointments), so hard deletes are only allowed
 * for these collections. Everything else is deactivated via PATCH.
 */
const DELETABLE = new Set(['notifications', 'reviews'])

/** Fields a patient may change on their own patient profile. */
const PATIENT_EDITABLE = ['firstName', 'lastName', 'phone', 'dob', 'gender', 'bloodGroup', 'address', 'allergies', 'chronicConditions', 'emergencyContact', 'insurance']

/** Fields a doctor may change on their own doctor profile. */
const DOCTOR_EDITABLE = ['bio', 'languages', 'available', 'schedule', 'qualification']

const pick = (obj, keys) => Object.fromEntries(Object.entries(obj || {}).filter(([k]) => keys.includes(k)))

export const accessControl = (repo) => (req, _res, next) => {
  try {
    const [collection, id, ...rest] = req.path.split('/').filter(Boolean)
    const { user, method } = req
    const isRead = method === 'GET' || method === 'HEAD'

    // /api root lists the whole database — admins only.
    if (!collection) {
      if (user?.role === 'admin') return next()
      throw forbidden()
    }
    if (HIDDEN.has(collection)) throw notFound()
    if (repo.all(collection) === undefined) return next() // unknown -> json-server 404

    // Relationship helpers can leak other patients' data; only staff may use them.
    if (!isStaff(user)) {
      delete req.query._embed
      if (req.query._expand) {
        const exp = [].concat(req.query._expand).filter((e) => e !== 'patient' && e !== 'user')
        req.query._expand = exp
      }
    }
    // Nested routes (/doctors/1/appointments) bypass ownership filters.
    if (rest.length && user?.role !== 'admin') throw forbidden()
    if (rest.length) return next()

    if (isRead && PUBLIC_READ.has(collection)) return next()
    if (!user) throw unauthorized()

    if (method === 'DELETE' && !DELETABLE.has(collection)) {
      throw forbidden(`Records in "${collection}" cannot be deleted. Update their status instead.`)
    }

    if (user.role === 'admin') return next()

    // Notifications are personal for every role.
    if (collection === 'notifications') {
      if (method === 'POST' || method === 'PUT') throw forbidden()
      if (!id) {
        if (!isRead) throw forbidden()
        req.query.userId = String(user.id)
        return next()
      }
      const n = repo.byId('notifications', id)
      if (!n) throw notFound('Notification')
      if (n.userId !== user.id) throw forbidden()
      if (method === 'PATCH') req.body = pick(req.body, ['read'])
      return next()
    }

    if (collection === 'users') throw forbidden()

    if (user.role === 'patient') {
      const own = user.patientId
      if (collection === 'patients') {
        if (!id) {
          if (!isRead) throw forbidden()
          req.query.id = String(own)
          return next()
        }
        if (Number(id) !== own) throw forbidden()
        if (isRead) return next()
        if (method !== 'PATCH') throw forbidden()
        req.body = pick(req.body, PATIENT_EDITABLE)
        return next()
      }
      if (PATIENT_OWNED.has(collection)) {
        if (!isRead) throw forbidden('Use the dedicated action for this change')
        if (!id) {
          req.query.patientId = String(own)
          return next()
        }
        const item = repo.byId(collection, id)
        if (!item) throw notFound()
        if (item.patientId !== own) throw forbidden()
        return next()
      }
      if (collection === 'rooms' && isRead) return next()
      throw forbidden()
    }

    if (user.role === 'doctor') {
      if (isRead) return next()
      if (collection === 'doctors' && method === 'PATCH' && Number(id) === user.doctorId) {
        req.body = pick(req.body, DOCTOR_EDITABLE)
        return next()
      }
      if (['medicalRecords', 'prescriptions'].includes(collection) && method === 'PATCH' && id) {
        const item = repo.byId(collection, id)
        if (!item) throw notFound()
        if (item.doctorId !== user.doctorId) throw forbidden()
        delete req.body.patientId
        delete req.body.doctorId
        return next()
      }
      throw forbidden()
    }

    throw forbidden()
  } catch (err) {
    next(err)
  }
}

/** Adds createdAt/updatedAt timestamps to writes going through the generic router. */
export const timestamps = (req, _res, next) => {
  const now = new Date().toISOString()
  if (req.method === 'POST' && req.body && typeof req.body === 'object') {
    req.body.createdAt = now
    delete req.body.id
  }
  if ((req.method === 'PUT' || req.method === 'PATCH') && req.body && typeof req.body === 'object') {
    req.body.updatedAt = now
    delete req.body.id
    delete req.body.createdAt
  }
  next()
}
