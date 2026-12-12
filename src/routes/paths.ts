import type { Role } from '../types'

/** Landing route for each role after signing in. */
export const homeFor = (role: Role) => (role === 'patient' ? '/patient' : '/staff')
