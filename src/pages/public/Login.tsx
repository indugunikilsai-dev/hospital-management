import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { HeartPulse, LogIn } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { Button, Field } from '../../components/ui'
import { errorMessage } from '../../api/client'
import { homeFor } from '../../routes/paths'

const DEMO = [
  { role: 'Patient', email: 'patient@hms.com', password: 'patient123' },
  { role: 'Doctor', email: 'doctor@hms.com', password: 'doctor123' },
  { role: 'Admin', email: 'admin@hms.com', password: 'admin123' },
]

export default function Login() {
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={homeFor(user.role)} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const u = await login({ email, password })
      const next = params.get('next')
      navigate(next && next.startsWith(homeFor(u.role)) ? next : homeFor(u.role), { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth__panel">
        <Link to="/" className="brand">
          <span className="brand__logo">
            <HeartPulse size={20} />
          </span>
          <span>CarePlus</span>
        </Link>
        <h1>Welcome back</h1>
        <p className="muted">Sign in to manage your appointments, reports and bills.</p>
        <form onSubmit={submit} className="form">
          <Field label="Email">
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="you@example.com" />
          </Field>
          <Field label="Password">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" placeholder="••••••••" />
          </Field>
          {error && <div className="alert alert--error">{error}</div>}
          <Button type="submit" loading={busy} icon={LogIn} className="btn--block">
            Sign in
          </Button>
        </form>
        <p className="auth__switch">
          New patient? <Link to="/register">Create an account</Link>
        </p>
        <div className="demo">
          <span className="muted">Demo accounts (click to fill)</span>
          <div className="demo__list">
            {DEMO.map((d) => (
              <button
                key={d.role}
                type="button"
                className="demo__item"
                onClick={() => {
                  setEmail(d.email)
                  setPassword(d.password)
                }}
              >
                <strong>{d.role}</strong>
                <span>{d.email}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="auth__art">
        <h2>Your health, organised.</h2>
        <p>Appointments, prescriptions, lab results and payments — securely in one place.</p>
      </div>
    </div>
  )
}
