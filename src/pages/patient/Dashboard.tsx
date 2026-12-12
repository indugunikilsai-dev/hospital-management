import { Link } from 'react-router-dom'
import { CalendarCheck, CalendarPlus, CreditCard, FlaskConical, LifeBuoy, Pill, ShieldCheck, Video, MapPin } from 'lucide-react'
import { appointmentsApi, invoicesApi, labReportsApi, notificationsApi, prescriptionsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { useAuth } from '../../hooks/useAuth'
import { Avatar, Badge, Card, EmptyState, KeyValue, Loader, StatCard, StatusBadge } from '../../components/ui'
import { formatCurrency, formatDate, formatDay, formatTime, isUpcoming, relativeTime, todayYmd } from '../../utils/format'

export default function PatientDashboard() {
  const { patient } = useAuth()
  const today = todayYmd()

  const { data, loading } = useApi(async () => {
    const [appointments, invoices, prescriptions, labReports, notifications] = await Promise.all([
      appointmentsApi.list({ date_gte: today, status: ['pending', 'confirmed', 'checked-in'], _expand: ['doctor', 'department'], _sort: 'date,time', _order: 'asc,asc' }),
      invoicesApi.list({ status: 'unpaid' }),
      prescriptionsApi.list({ status: 'active' }),
      labReportsApi.list({ _sort: 'orderedDate', _order: 'desc', _limit: 4 }),
      notificationsApi.list({ _sort: 'createdAt', _order: 'desc', _limit: 5 }),
    ])
    return { appointments: appointments.filter((a) => isUpcoming(a.date, a.time)), invoices, prescriptions, labReports, notifications }
  }, [today])

  if (!patient) return null
  if (loading && !data) return <Loader />
  if (!data) return null

  const next = data.appointments[0]
  const due = data.invoices.reduce((s, i) => s + i.total, 0)
  const ready = data.labReports.filter((r) => r.status === 'completed').length
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="stack">
      <div className="welcome">
        <div>
          <h1>
            {greeting}, {patient.firstName} 👋
          </h1>
          <p className="muted">
            Patient ID <strong>{patient.mrn}</strong> · How are you feeling today?
          </p>
        </div>
        <div className="quick-actions">
          <Link to="/patient/doctors" className="btn btn--primary">
            <CalendarPlus size={16} /> Book appointment
          </Link>
          <Link to="/patient/lab-reports?book=1" className="btn btn--secondary">
            <FlaskConical size={16} /> Book lab test
          </Link>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard icon={CalendarCheck} label="Upcoming visits" value={data.appointments.length} hint={next ? `Next: ${formatDay(next.date)}` : 'None scheduled'} />
        <StatCard icon={Pill} label="Active prescriptions" value={data.prescriptions.length} tone="violet" />
        <StatCard icon={CreditCard} label="Amount due" value={formatCurrency(due)} hint={`${data.invoices.length} unpaid bill(s)`} tone={due ? 'amber' : 'green'} />
        <StatCard icon={FlaskConical} label="Reports ready" value={ready} hint="Recent lab reports" tone="green" />
      </div>

      <div className="grid-main">
        <div className="stack">
          <Card title="Next appointment" actions={<Link to="/patient/appointments">View all</Link>}>
            {next ? (
              <div className="next-appt">
                <Avatar name={next.doctor?.name ?? ''} size={56} />
                <div className="next-appt__info">
                  <strong>{next.doctor?.name}</strong>
                  <span className="muted">
                    {next.doctor?.specialization} · {next.department?.name}
                  </span>
                  <div className="next-appt__meta">
                    <Badge tone="blue">
                      {formatDay(next.date)} · {formatTime(next.time)}
                    </Badge>
                    <Badge tone="gray">Token #{next.tokenNumber}</Badge>
                    {next.type === 'video' ? (
                      <Badge tone="violet">
                        <Video size={12} /> Video
                      </Badge>
                    ) : (
                      <Badge tone="gray">
                        <MapPin size={12} /> Room {next.doctor?.room}
                      </Badge>
                    )}
                    <StatusBadge status={next.status} />
                  </div>
                </div>
              </div>
            ) : (
              <EmptyState icon={CalendarCheck} title="No upcoming appointments" action={<Link to="/patient/doctors" className="btn btn--primary btn--sm">Find a doctor</Link>}>
                Book a consultation with one of our specialists.
              </EmptyState>
            )}
            {data.appointments.length > 1 && (
              <ul className="list list--compact">
                {data.appointments.slice(1, 4).map((a) => (
                  <li key={a.id}>
                    <span>
                      <strong>{a.doctor?.name}</strong> <span className="muted">· {a.department?.name}</span>
                    </span>
                    <span className="muted">
                      {formatDay(a.date)}, {formatTime(a.time)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Recent lab reports" actions={<Link to="/patient/lab-reports">All reports</Link>}>
            {data.labReports.length ? (
              <ul className="list">
                {data.labReports.map((r) => (
                  <li key={r.id}>
                    <span>
                      <strong>{r.testName}</strong>
                      <span className="muted"> · ordered {formatDate(r.orderedDate)}</span>
                    </span>
                    <StatusBadge status={r.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No lab tests yet.</p>
            )}
          </Card>

          {due > 0 && (
            <div className="banner banner--amber">
              <CreditCard size={20} />
              <div>
                <strong>You have {formatCurrency(due)} pending</strong>
                <span>Pay online to confirm pending appointments instantly.</span>
              </div>
              <Link to="/patient/billing" className="btn btn--primary btn--sm">
                Pay now
              </Link>
            </div>
          )}
        </div>

        <div className="stack">
          <Card title="Health profile" actions={<Link to="/patient/profile">Edit</Link>}>
            <KeyValue
              items={[
                ['Blood group', <Badge tone="red">{patient.bloodGroup}</Badge>],
                ['Allergies', patient.allergies.join(', ') || 'None recorded'],
                ['Conditions', patient.chronicConditions.join(', ') || 'None recorded'],
                ['Emergency contact', patient.emergencyContact?.name ? `${patient.emergencyContact.name} (${patient.emergencyContact.relation})` : 'Not added'],
              ]}
            />
            {patient.insurance ? (
              <div className="insurance">
                <ShieldCheck size={18} />
                <div>
                  <strong>{patient.insurance.provider}</strong>
                  <span>
                    {patient.insurance.coveragePercent}% coverage · valid till {formatDate(patient.insurance.validTill)}
                  </span>
                </div>
              </div>
            ) : (
              <p className="muted small">No insurance on file. Add it in your profile for automatic bill deductions.</p>
            )}
          </Card>

          <Card title="Notifications" actions={<Link to="/patient/notifications">See all</Link>}>
            {data.notifications.length ? (
              <ul className="notif-list">
                {data.notifications.map((n) => (
                  <li key={n.id} className={n.read ? '' : 'unread'}>
                    <strong>{n.title}</strong>
                    <p>{n.message}</p>
                    <span className="muted small">{relativeTime(n.createdAt)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">You're all caught up.</p>
            )}
          </Card>

          <Card>
            <div className="help-card">
              <LifeBuoy size={22} />
              <div>
                <strong>Need help?</strong>
                <p className="muted small">Billing, records or technical issues — our team responds within a day.</p>
              </div>
              <Link to="/patient/support" className="btn btn--ghost btn--sm">
                Contact support
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
