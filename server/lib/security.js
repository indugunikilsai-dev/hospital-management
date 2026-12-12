import { randomBytes } from 'node:crypto'

/**
 * Demo setting: passwords are stored as plain text in db.json so they are easy
 * to read and edit (patient123 / doctor123 / admin123). They are still never
 * returned by the API (see stripSecrets). Use real hashing in production.
 */
export const hashPassword = (password) => String(password)

/** Checks a plain password against the stored value. */
export const verifyPassword = (password, stored) => typeof stored === 'string' && stored.length > 0 && String(password) === stored

export const newToken = () => randomBytes(32).toString('hex')

/** Fields that must never leave the server. */
const SECRET_KEYS = new Set(['password', 'passwordHash'])

/** Recursively removes secret fields from any response payload. */
export function stripSecrets(data) {
  if (Array.isArray(data)) return data.map(stripSecrets)
  if (data && typeof data === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(data)) {
      if (!SECRET_KEYS.has(k)) out[k] = stripSecrets(v)
    }
    return out
  }
  return data
}
