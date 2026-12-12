import { Link } from 'react-router-dom'
import { BedDouble, CalendarCheck, Clock, FlaskConical, IndianRupee, LifeBuoy, Pill, Users } from 'lucide-react'
import { appointmentsApi, statsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { useAuth } from '../../hooks/useAuth'
import { Avatar, Card, DataView, EmptyState, PageHeader, StatCard, StatusBadge } from '../../components/ui'
import { ColumnChart, HBarChart } from '../../components/BarChart'
import { formatCurrency, formatDate, formatTime, patientName, todayYmd } from '../../utils/format'

export default function StaffDashboard() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const today = todayYmd()
  const stats = useApi(() => statsApi.get())
  const todays = useApi(
    () =>
      appointmentsApi.list({
        date: today,
        doctorId: user?.role === 'doctor' ? user.doctorId : undefined,
        status_ne: 'cancelled',
        _expand: ['patient', 'doctor'],
        _sort: 'time',
      }),
    [today, user?.doctorId],
  )

  return (
    <div className="stack">
      <PageHeader title={isAdmin ? 'Hospital overview' : `Welcome, ${user?.name}`} subtitle={formatDate(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} />
      <DataView {...stats}>
        {(s) => (
          <>
            <div className="stats-grid">
              <StatCard icon={CalendarCheck} label="Today's appointments" value={s.appointments.today} hint={`${s.appointments.pending} awaiting confirmation`} />
              {isAdmin ? (
                <>
                  <StatCard icon={IndianRupee} label="Revenue this month" value={formatCurrency(s.billing.revenueThisMonth)} hint={`${formatCurrency(s.billing.outstanding)} outstanding`} tone="green" />
                  <StatCard icon={BedDouble} label="Bed occupancy" value={`${s.beds.occupied}/${s.beds.total}`} hint={`${s.beds.available} available · ${s.beds.maintenance} maintenance`} tone="violet" />
                  <StatCard icon={Users} label="Registered patients" value={s.totals.patients} hint={`${s.totals.activeDoctors}/${s.totals.doctors} doctors available`} tone="amber" />
                </>
              ) : (
                <>
                  <StatCard icon={Clock} label="Upcoming" value={s.appointments.upcoming} tone="violet" />
                  <StatCard icon={FlaskConical} label="Pending lab results" value={s.lab.pending} tone="amber" />
                  <StatCard icon={Pill} label="Refill requests" value={s.refillRequests} tone="green" />
                </>
              )}
            </div>

            {isAdmin && (
              <div className="alerts-row">
                <Link to="/staff/appointments?status=pending" className="mini-alert">
                  <Clock size={16} /> {s.appointments.pending} pending appointments
                </Link>
                <Link to="/staff/lab" className="mini-alert">
                  <FlaskConical size={16} /> {s.lab.pending} lab tests in progress
                </Link>
                <Link to="/staff/prescriptions" className="mini-alert">
                  <Pill size={16} /> {s.refillRequests} refill requests
                </Link>
                <Link to="/staff/support" className="mini-alert">
                  <LifeBuoy size={16} /> {s.support.open} open tickets
                </Link>
              </div>
            )}

            <div className="grid-main">
              <Card title="Today's schedule" actions={<Link to="/staff/appointments">Manage</Link>} padded={false}>
                <DataView {...todays}>
                  {(list) =>
                    list.length ? (
                      <div className="table-wrap">
                        <table className="table">
                          <thead>
                            <tr>
                              <th>Time</th>
                              <th>Patient</th>
                              {isAdmin && <th>Doctor</th>}
                              <th>Reason</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {list.map((a) => (
                              <tr key={a.id}>
                                <td className="nowrap">
                                  <strong>{formatTime(a.time)}</strong>
                                  <div className="muted small">#{a.tokenNumber}</div>
                                </td>
                                <td>
                                  <Link to={`/staff/patients/${a.patientId}`} className="person">
                                    <Avatar name={patientName(a.patient)} size={28} />
                                    {patientName(a.patient)}
                                  </Link>
                                </td>
                                {isAdmin && <td>{a.doctor?.name}</td>}
                                <td className="cell-wrap">{a.reason}</td>
                                <td>
                                  <StatusBadge status={a.status} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <EmptyState icon={CalendarCheck} title="No appointments today" />
                    )
                  }
                </DataView>
              </Card>

              <div className="stack">
                {isAdmin && (
                  <Card title="Collections · last 7 days">
                    <ColumnChart
                      label="Payments collected per day, last 7 days"
                      format={formatCurrency}
                      data={s.billing.revenueLast7Days.map((d) => ({ label: formatDate(d.date, { weekday: 'short' }), value: d.amount }))}
                    />
                  </Card>
                )}
                <Card title="Appointments by department">
                  <HBarChart label="Appointments by department" data={s.appointments.byDepartment.filter((d) => d.count).sort((a, b) => b.count - a.count).map((d) => ({ label: d.department, value: d.count }))} />
                </Card>
              </div>
            </div>
          </>
        )}
      </DataView>
    </div>
  )
}
