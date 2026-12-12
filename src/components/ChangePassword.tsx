import { useState, type FormEvent } from 'react'
import { KeyRound } from 'lucide-react'
import { authApi } from '../api'
import { toast } from '../utils/toast'
import { Button, Card, Field } from './ui'

export function ChangePassword() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (next !== confirm) return toast.error('New passwords do not match')
    setBusy(true)
    try {
      await authApi.changePassword(current, next)
      toast.success('Password changed. Other devices have been signed out.')
      setCurrent('')
      setNext('')
      setConfirm('')
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card title="Security">
      <form className="grid-4 align-end" onSubmit={submit}>
        <Field label="Current password">
          <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" />
        </Field>
        <Field label="New password">
          <input type="password" minLength={6} value={next} onChange={(e) => setNext(e.target.value)} required autoComplete="new-password" />
        </Field>
        <Field label="Confirm new password">
          <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" />
        </Field>
        <Button type="submit" variant="secondary" icon={KeyRound} loading={busy}>
          Update password
        </Button>
      </form>
    </Card>
  )
}
