import { useState, type FormEvent } from 'react'
import { Save } from 'lucide-react'
import { patientsApi } from '../../api'
import { useAuth } from '../../hooks/useAuth'
import { Avatar, Badge, Button, Card, Field, PageHeader } from '../../components/ui'
import { ChangePassword } from '../../components/ChangePassword'
import type { BloodGroup, Gender, Insurance, Patient } from '../../types'
import { ageFrom, formatDate, todayYmd } from '../../utils/format'
import { toast } from '../../utils/toast'

const BLOOD_GROUPS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown']
const toList = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)

export default function Profile() {
  const { patient } = useAuth()
  if (!patient) return null
  // Re-mount the form when the saved profile changes so fields reset to server values.
  return <ProfileForm key={patient.updatedAt ?? patient.id} patient={patient} />
}

function ProfileForm({ patient }: { patient: Patient }) {
  const { setPatient, user } = useAuth()
  const [form, setForm] = useState(() => ({
    firstName: patient.firstName,
    lastName: patient.lastName,
    phone: patient.phone,
    dob: patient.dob,
    gender: patient.gender,
    bloodGroup: patient.bloodGroup,
    address: { ...patient.address },
    allergies: patient.allergies.join(', '),
    chronicConditions: patient.chronicConditions.join(', '),
    emergencyContact: { ...patient.emergencyContact },
    hasInsurance: !!patient.insurance,
    insurance: patient.insurance ?? ({ provider: '', policyNumber: '', validTill: '', coveragePercent: 0 } as Insurance),
  }))
  const [busy, setBusy] = useState(false)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const updated = await patientsApi.updateProfile(patient.id, {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim(),
        dob: form.dob,
        gender: form.gender,
        bloodGroup: form.bloodGroup,
        address: form.address,
        allergies: toList(form.allergies),
        chronicConditions: toList(form.chronicConditions),
        emergencyContact: form.emergencyContact,
        insurance: form.hasInsurance ? { ...form.insurance, coveragePercent: Number(form.insurance.coveragePercent) } : null,
      })
      setPatient(updated)
      toast.success('Profile updated')
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      <PageHeader title="My profile" subtitle="Keep your details up to date for safe and faster care." />
      <Card>
        <div className="profile-hero">
          <Avatar name={`${patient.firstName} ${patient.lastName}`} size={72} />
          <div>
            <h2>
              {patient.firstName} {patient.lastName}
            </h2>
            <p className="muted">
              {patient.mrn} · {ageFrom(patient.dob)} yrs · {patient.gender} · {user?.email}
            </p>
            <div className="tags">
              <Badge tone="red">Blood {patient.bloodGroup}</Badge>
              <Badge tone="gray">Member since {formatDate(patient.createdAt)}</Badge>
            </div>
          </div>
        </div>
      </Card>

      <form onSubmit={save} className="stack">
        <Card title="Personal information">
          <div className="grid-3">
            <Field label="First name">
              <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required />
            </Field>
            <Field label="Last name">
              <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required />
            </Field>
            <Field label="Mobile">
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
            </Field>
            <Field label="Date of birth">
              <input type="date" max={todayYmd()} value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} required />
            </Field>
            <Field label="Gender">
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field label="Blood group">
              <select value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value as BloodGroup })}>
                {BLOOD_GROUPS.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </Field>
            <Field label="Address" className="span-3">
              <input value={form.address.line1} onChange={(e) => setForm({ ...form, address: { ...form.address, line1: e.target.value } })} />
            </Field>
            <Field label="City">
              <input value={form.address.city} onChange={(e) => setForm({ ...form, address: { ...form.address, city: e.target.value } })} />
            </Field>
            <Field label="State">
              <input value={form.address.state} onChange={(e) => setForm({ ...form, address: { ...form.address, state: e.target.value } })} />
            </Field>
            <Field label="PIN code">
              <input value={form.address.zip} onChange={(e) => setForm({ ...form, address: { ...form.address, zip: e.target.value } })} />
            </Field>
          </div>
        </Card>

        <div className="grid-2">
          <Card title="Medical information">
            <Field label="Allergies" hint="Comma separated, e.g. Penicillin, Peanuts">
              <input value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} />
            </Field>
            <Field label="Chronic conditions" hint="Comma separated, e.g. Diabetes, Asthma">
              <input value={form.chronicConditions} onChange={(e) => setForm({ ...form, chronicConditions: e.target.value })} />
            </Field>
          </Card>
          <Card title="Emergency contact">
            <Field label="Name">
              <input value={form.emergencyContact.name} onChange={(e) => setForm({ ...form, emergencyContact: { ...form.emergencyContact, name: e.target.value } })} />
            </Field>
            <div className="grid-2">
              <Field label="Relation">
                <input value={form.emergencyContact.relation} onChange={(e) => setForm({ ...form, emergencyContact: { ...form.emergencyContact, relation: e.target.value } })} />
              </Field>
              <Field label="Phone">
                <input value={form.emergencyContact.phone} onChange={(e) => setForm({ ...form, emergencyContact: { ...form.emergencyContact, phone: e.target.value } })} />
              </Field>
            </div>
          </Card>
        </div>

        <Card
          title="Health insurance"
          actions={
            <label className="switch">
              <input type="checkbox" checked={form.hasInsurance} onChange={(e) => setForm({ ...form, hasInsurance: e.target.checked })} />
              <span>{form.hasInsurance ? 'Insured' : 'No insurance'}</span>
            </label>
          }
        >
          {form.hasInsurance ? (
            <div className="grid-4">
              <Field label="Provider">
                <input value={form.insurance.provider} onChange={(e) => setForm({ ...form, insurance: { ...form.insurance, provider: e.target.value } })} required />
              </Field>
              <Field label="Policy number">
                <input value={form.insurance.policyNumber} onChange={(e) => setForm({ ...form, insurance: { ...form.insurance, policyNumber: e.target.value } })} required />
              </Field>
              <Field label="Valid till">
                <input type="date" value={form.insurance.validTill} onChange={(e) => setForm({ ...form, insurance: { ...form.insurance, validTill: e.target.value } })} required />
              </Field>
              <Field label="Coverage %">
                <input type="number" min={0} max={100} value={form.insurance.coveragePercent} onChange={(e) => setForm({ ...form, insurance: { ...form.insurance, coveragePercent: Number(e.target.value) } })} required />
              </Field>
            </div>
          ) : (
            <p className="muted">Add your policy to get coverage deducted automatically on bills.</p>
          )}
        </Card>

        <div className="row-actions row-actions--end">
          <Button type="submit" icon={Save} loading={busy}>
            Save changes
          </Button>
        </div>
      </form>

      <ChangePassword />
    </div>
  )
}

