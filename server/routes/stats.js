import { addDaysYmd, handle, ymd } from '../lib/helpers.js'
import { requireRole } from '../middleware/auth.js'

export default function statsRoutes(server, { repo }) {
  /** Dashboard metrics for staff. Doctors get numbers scoped to their own practice. */
  server.get(
    '/api/stats',
    requireRole('admin', 'doctor'),
    handle((req, res) => {
      const today = ymd()
      const monthPrefix = today.slice(0, 7)
      const doctorId = req.user.role === 'doctor' ? req.user.doctorId : null
      const appts = repo.all('appointments').filter((a) => !doctorId || a.doctorId === doctorId)
      const invoices = repo.all('invoices')
      const rooms = repo.all('rooms')
      const departments = repo.all('departments')
      const doctors = repo.all('doctors')

      const last7 = Array.from({ length: 7 }, (_, i) => addDaysYmd(today, i - 6))
      const paidOn = (d) => invoices.filter((i) => i.status === 'paid' && (i.paidAt || '').slice(0, 10) === d).reduce((s, i) => s + i.total, 0)

      res.json({
        today,
        totals: {
          patients: repo.all('patients').length,
          doctors: doctors.length,
          activeDoctors: doctors.filter((d) => d.available).length,
          departments: departments.length,
        },
        appointments: {
          today: appts.filter((a) => a.date === today && a.status !== 'cancelled').length,
          pending: appts.filter((a) => a.status === 'pending').length,
          upcoming: appts.filter((a) => a.date >= today && ['pending', 'confirmed', 'checked-in'].includes(a.status)).length,
          completedThisMonth: appts.filter((a) => a.status === 'completed' && a.date.startsWith(monthPrefix)).length,
          byStatus: ['pending', 'confirmed', 'checked-in', 'completed', 'cancelled', 'no-show'].map((status) => ({ status, count: appts.filter((a) => a.status === status).length })),
          byDepartment: departments.map((d) => ({ department: d.name, count: appts.filter((a) => a.departmentId === d.id).length })),
        },
        billing: {
          revenueThisMonth: invoices.filter((i) => i.status === 'paid' && (i.paidAt || '').startsWith(monthPrefix)).reduce((s, i) => s + i.total, 0),
          outstanding: invoices.filter((i) => i.status === 'unpaid').reduce((s, i) => s + i.total, 0),
          unpaidCount: invoices.filter((i) => i.status === 'unpaid').length,
          revenueLast7Days: last7.map((date) => ({ date, amount: paidOn(date) })),
        },
        beds: {
          total: rooms.length,
          occupied: rooms.filter((r) => r.status === 'occupied').length,
          available: rooms.filter((r) => r.status === 'available').length,
          maintenance: rooms.filter((r) => r.status === 'maintenance').length,
        },
        lab: {
          pending: repo.all('labReports').filter((r) => r.status !== 'completed' && (!doctorId || r.doctorId === doctorId)).length,
        },
        support: { open: repo.all('supportTickets').filter((t) => t.status === 'open' || t.status === 'in-progress').length },
        refillRequests: repo.all('prescriptions').filter((p) => p.refillStatus === 'requested' && (!doctorId || p.doctorId === doctorId)).length,
      })
    }),
  )
}
