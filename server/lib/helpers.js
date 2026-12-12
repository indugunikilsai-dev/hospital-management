/**
 * Shared helpers for custom json-server routes: data access on top of the
 * router's lowdb instance, HTTP errors, dates, slots and invoice maths.
 */

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message)
    this.status = status
    this.details = details
  }
}
export const badRequest = (msg, details) => new HttpError(400, msg, details)
export const unauthorized = (msg = 'Authentication required') => new HttpError(401, msg)
export const forbidden = (msg = 'You do not have permission to perform this action') => new HttpError(403, msg)
export const notFound = (what = 'Resource') => new HttpError(404, `${what} not found`)
export const conflict = (msg) => new HttpError(409, msg)

/** Wraps an async/sync route handler so thrown HttpErrors become JSON responses. */
export const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next)
  } catch (err) {
    next(err)
  }
}

export const nowIso = () => new Date().toISOString()
const pad = (n) => String(n).padStart(2, '0')
export const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const addDaysYmd = (dateStr, days) => {
  const d = new Date(`${dateStr}T00:00:00`)
  d.setDate(d.getDate() + days)
  return ymd(d)
}
export const isValidDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(`${s}T00:00:00`).getTime())
export const isValidTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
export const toMinutes = (t) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
const fromMinutes = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
export const dateTime = (date, time) => new Date(`${date}T${time}:00`)
export const daysBetween = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 864e5)

export const LUNCH_BREAK = { start: '13:00', end: '14:00' }
export const ACTIVE_APPOINTMENT_STATUSES = ['pending', 'confirmed', 'checked-in']
export const PAYMENT_METHODS = ['card', 'upi', 'netbanking', 'cash', 'insurance']

export function createRepo(db) {
  const coll = (name) => db.get(name)
  const toId = (id) => Number(id)

  const repo = {
    all: (name) => coll(name).value(),
    filter: (name, pred) => coll(name).filter(pred).value(),
    find: (name, pred) => coll(name).find(pred).value(),
    byId: (name, id) => coll(name).find({ id: toId(id) }).value(),
    getOrThrow(name, id, label) {
      const item = repo.byId(name, id)
      if (!item) throw notFound(label || name)
      return item
    },
    nextId(name) {
      const max = coll(name).maxBy('id').value()
      return (max?.id || 0) + 1
    },
    insert(name, data) {
      const record = { id: repo.nextId(name), ...data, createdAt: nowIso() }
      coll(name).push(record).write()
      return record
    },
    update(name, id, patch) {
      return coll(name)
        .find({ id: toId(id) })
        .assign({ ...patch, updatedAt: nowIso() })
        .write()
    },
    remove(name, pred) {
      coll(name).remove(pred).write()
    },
    hospital: () => db.get('hospital').value(),

    notify(userId, title, message, type = 'general', link = null) {
      if (!userId) return null
      return repo.insert('notifications', { userId, title, message, type, read: false, link })
    },
    /** Notifies the login account linked to a patient, if any. */
    notifyPatient(patientId, title, message, type, link) {
      const patient = repo.byId('patients', patientId)
      return patient ? repo.notify(patient.userId, title, message, type, link) : null
    },
    notifyAdmins(title, message, type, link) {
      repo.filter('users', { role: 'admin' }).forEach((u) => repo.notify(u.id, title, message, type, link))
    },
    notifyDoctor(doctorId, title, message, type, link) {
      const doctor = repo.byId('doctors', doctorId)
      if (doctor?.userId) repo.notify(doctor.userId, title, message, type, link)
    },

    /** All bookable slots of a doctor for a date, flagged with availability. */
    slotsFor(doctor, date, { ignoreAppointmentId = null } = {}) {
      const day = new Date(`${date}T00:00:00`).getDay()
      const { schedule } = doctor
      if (!doctor.available || !schedule?.days?.includes(day)) return []
      const booked = new Set(
        coll('appointments')
          .filter((a) => a.doctorId === doctor.id && a.date === date && ACTIVE_APPOINTMENT_STATUSES.includes(a.status) && a.id !== ignoreAppointmentId)
          .map('time')
          .value(),
      )
      const now = new Date()
      const slots = []
      const step = schedule.slotMinutes || 30
      for (let m = toMinutes(schedule.start); m + step <= toMinutes(schedule.end); m += step) {
        const time = fromMinutes(m)
        if (m >= toMinutes(LUNCH_BREAK.start) && m < toMinutes(LUNCH_BREAK.end)) continue
        const past = dateTime(date, time) <= now
        slots.push({ time, available: !booked.has(time) && !past })
      }
      return slots
    },

    /** Recomputes subtotal/tax/insurance/total for an invoice's items. */
    computeTotals(patientId, items, discount = 0) {
      const { taxRate = 0.05 } = repo.hospital() || {}
      const patient = repo.byId('patients', patientId)
      const subtotal = items.reduce((s, it) => s + Number(it.quantity) * Number(it.unitPrice), 0)
      const tax = Math.round(subtotal * taxRate)
      const insuranceActive = patient?.insurance && (!patient.insurance.validTill || patient.insurance.validTill >= ymd())
      const coverage = insuranceActive ? Math.round(((subtotal + tax - discount) * patient.insurance.coveragePercent) / 100) : 0
      return { subtotal, tax, discount, insuranceCoverage: coverage, total: Math.max(0, subtotal + tax - discount - coverage) }
    },

    createInvoice({ patientId, appointmentId = null, admissionId = null, items, discount = 0, date = ymd(), notes = '' }) {
      const id = repo.nextId('invoices')
      return repo.insert('invoices', {
        invoiceNumber: `INV-${new Date().getFullYear()}-${String(id).padStart(5, '0')}`,
        patientId,
        appointmentId,
        admissionId,
        date,
        dueDate: addDaysYmd(date, 14),
        items,
        ...repo.computeTotals(patientId, items, discount),
        status: 'unpaid',
        paidAt: null,
        notes,
      })
    },
  }
  return repo
}

export const fullName = (p) => (p ? `${p.firstName} ${p.lastName}` : 'Unknown')

/** Returns a trimmed string or throws a 400 when required and missing. */
export function str(value, field, { required = true, min = 1, max = 2000 } = {}) {
  const v = typeof value === 'string' ? value.trim() : ''
  if (!v) {
    if (required) throw badRequest(`${field} is required`)
    return ''
  }
  if (v.length < min) throw badRequest(`${field} must be at least ${min} characters`)
  if (v.length > max) throw badRequest(`${field} must be at most ${max} characters`)
  return v
}
