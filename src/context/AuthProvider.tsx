import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { authApi } from '../api'
import { onUnauthorized, tokenStore } from '../api/client'
import type { Admin, AuthResponse, Doctor, Patient, Profile, User } from '../types'
import { AuthContext, type AuthContextValue } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready'>(() => (tokenStore.get() ? 'loading' : 'ready'))

  const clear = useCallback(() => {
    tokenStore.clear()
    setUser(null)
    setProfile(null)
  }, [])

  // Restore the session on page load.
  useEffect(() => {
    if (!tokenStore.get()) return
    authApi
      .me()
      .then(({ user, profile }) => {
        setUser(user)
        setProfile(profile)
      })
      .catch(clear)
      .finally(() => setStatus('ready'))
  }, [clear])

  // Session expired elsewhere -> sign out locally.
  useEffect(() => onUnauthorized(clear), [clear])

  const accept = useCallback((res: AuthResponse) => {
    tokenStore.set(res.token)
    setUser(res.user)
    setProfile(res.profile)
    return res.user
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      patient: user?.role === 'patient' ? (profile as Patient | null) : null,
      doctor: user?.role === 'doctor' ? (profile as Doctor | null) : null,
      admin: user?.role === 'admin' ? (profile as Admin | null) : null,
      status,
      login: async (payload) => accept(await authApi.login(payload)),
      register: async (payload) => accept(await authApi.register(payload)),
      logout: async () => {
        try {
          await authApi.logout()
        } finally {
          clear()
        }
      },
      refreshProfile: async () => {
        const res = await authApi.me()
        setUser(res.user)
        setProfile(res.profile)
      },
      setPatient: (p) => setProfile(p),
    }),
    [user, profile, status, accept, clear],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
