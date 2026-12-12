import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { HeartPulse, UserPlus } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { Button, Field } from '../../components/ui'
import { errorMessage } from '../../api/client'
import type { BloodGroup, Gender, RegisterPayload } from '../../types'
import { todayYmd } from '../../utils/format'
import { homeFor } from '../../routes/paths'

const BLOOD_GROUPS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown']

export default function Register() {
  const { register, user } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState<RegisterPayload & { confirm: string }>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    dob: '',
    gender: 'female',
    bloodGroup: 'Unknown',
    password: '',
    confirm: '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={homeFor(user.role)} replace />

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (form.password !== form.confirm) return setError('Passwords do not match')
    if (form.password.length < 6) return setError('Password must be at least 6 characters')
    setBusy(true)
    try {
      const { confirm: _confirm, ...payload } = form
      void _confirm
      await register(payload)
      navigate('/patient', { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth__panel auth__panel--wide">
        <Link to="/" className="brand">
          <span className="brand__logo">
            <HeartPulse size={20} />
          </span>
          <span>CarePlus</span>
        </Link>
        <h1>Create your patient account</h1>
        <p className="muted">Register once to book appointments and access your health records online.</p>
        <form onSubmit={submit} className="form">
          <div className="grid-2">
            <Field label="First name">
              <input value={form.firstName} onChange={(e) => set('firstName', e.target.value)} required autoComplete="given-name" />
            </Field>
            <Field label="Last name">
              <input value={form.lastName} onChange={(e) => set('lastName', e.target.value)} required autoComplete="family-name" />
            </Field>
            <Field label="Email">
              <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} required autoComplete="email" />
            </Field>
            <Field label="Mobile number">
              <input type="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} required placeholder="+91 98765 43210" autoComplete="tel" />
            </Field>
            <Field label="Date of birth">
              <input type="date" value={form.dob} max={todayYmd()} onChange={(e) => set('dob', e.target.value)} required />
            </Field>
            <div className="grid-2 grid-2--tight">
              <Field label="Gender">
                <select value={form.gender} onChange={(e) => set('gender', e.target.value as Gender)}>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                </select>
              </Field>
              <Field label="Blood group">
                <select value={form.bloodGroup} onChange={(e) => set('bloodGroup', e.target.value as BloodGroup)}>
                  {BLOOD_GROUPS.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Password" hint="At least 6 characters">
              <input type="password" value={form.password} onChange={(e) => set('password', e.target.value)} required autoComplete="new-password" />
            </Field>
            <Field label="Confirm password">
              <input type="password" value={form.confirm} onChange={(e) => set('confirm', e.target.value)} required autoComplete="new-password" />
            </Field>
          </div>
          {error && <div className="alert alert--error">{error}</div>}
          <Button type="submit" loading={busy} icon={UserPlus} className="btn--block">
            Create account
          </Button>
        </form>
        <p className="auth__switch">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  )
}
