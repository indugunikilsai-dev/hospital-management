import { createContext } from 'react'
import type { Admin, Doctor, LoginPayload, Patient, Profile, RegisterPayload, User } from '../types'

export interface AuthContextValue {
  user: User | null
  /** Patient, Doctor or Admin record depending on the role. */
  profile: Profile | null
  patient: Patient | null
  doctor: Doctor | null
  admin: Admin | null
  status: 'loading' | 'ready'
  login: (payload: LoginPayload) => Promise<User>
  register: (payload: RegisterPayload) => Promise<User>
  logout: () => Promise<void>
  refreshProfile: () => Promise<void>
  setPatient: (patient: Patient) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
