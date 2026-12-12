import { forbidden, unauthorized } from '../lib/helpers.js'

/** Resolves `Authorization: Bearer <token>` to req.user (if the session is valid). */
export const authenticate = (repo) => (req, _res, next) => {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null
  if (token) {
    const session = repo.find('sessions', { token })
    if (session && new Date(session.expiresAt) > new Date()) {
      const user = repo.byId('users', session.userId)
      if (user?.active) {
        req.user = user
        req.token = token
      }
    }
  }
  next()
}

/** Route guard: requires a logged-in user, optionally with one of the given roles. */
export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user) return next(unauthorized())
    if (roles.length && !roles.includes(req.user.role)) return next(forbidden())
    next()
  }

export const isStaff = (user) => user && (user.role === 'admin' || user.role === 'doctor')
