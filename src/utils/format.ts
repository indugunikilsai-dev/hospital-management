import type { Patient } from '../types'

const pad = (n: number) => String(n).padStart(2, '0')

/** Local date as YYYY-MM-DD */
export const toYmd = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const todayYmd = () => toYmd()
export const addDays = (ymd: string, days: number) => {
  const d = new Date(`${ymd}T00:00:00`)
  d.setDate(d.getDate() + days)
  return toYmd(d)
}

const parse = (value: string) => (value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value))

export const formatDate = (value?: string | null, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  value ? parse(value).toLocaleDateString('en-IN', opts) : '—'

export const formatDay = (value: string) => formatDate(value, { weekday: 'short', day: 'numeric', month: 'short' })

export const formatDateTime = (value?: string | null) =>
  value ? new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—'

/** "14:30" -> "2:30 PM" */
export const formatTime = (time?: string | null) => {
  if (!time) return '—'
  const [h, m] = time.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  return `${((h + 11) % 12) + 1}:${pad(m)} ${suffix}`
}

export const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount || 0)

export const relativeTime = (value: string) => {
  const diff = (Date.now() - new Date(value).getTime()) / 1000
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} d ago`
  return formatDate(value)
}

export const ageFrom = (dob: string) => {
  const b = new Date(`${dob}T00:00:00`)
  const now = new Date()
  let age = now.getFullYear() - b.getFullYear()
  if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) age--
  return age
}

export const patientName = (p?: Pick<Patient, 'firstName' | 'lastName'> | null) => (p ? `${p.firstName} ${p.lastName}` : 'Unknown patient')

export const initials = (name: string) =>
  name
    .replace(/^Dr\.?\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('')

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, ' ')

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const formatDays = (days: number[]) => days.map((d) => WEEKDAYS[d]).join(', ')

/** Is the appointment date/time in the future? */
export const isUpcoming = (date: string, time: string) => new Date(`${date}T${time}:00`) > new Date()
