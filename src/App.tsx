import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import {
  BedDouble,
  Bell,
  CalendarCheck,
  CreditCard,
  FileText,
  FlaskConical,
  LayoutDashboard,
  LifeBuoy,
  Pill,
  Receipt,
  Settings,
  Stethoscope,
  UserRound,
  Users,
} from 'lucide-react'
import { AuthProvider } from './context/AuthProvider'
import { useAuth } from './hooks/useAuth'
import { AppLayout, type NavItem } from './components/AppLayout'
import { Loader, Toaster } from './components/ui'
import { homeFor } from './routes/paths'
import type { Role } from './types'

// Public
const Landing = lazy(() => import('./pages/public/Landing'))
const Login = lazy(() => import('./pages/public/Login'))
const Register = lazy(() => import('./pages/public/Register'))
// Patient portal
const PatientDashboard = lazy(() => import('./pages/patient/Dashboard'))
const FindDoctors = lazy(() => import('./pages/patient/FindDoctors'))
const DoctorDetail = lazy(() => import('./pages/patient/DoctorDetail'))
const MyAppointments = lazy(() => import('./pages/patient/Appointments'))
const MedicalRecords = lazy(() => import('./pages/patient/MedicalRecords'))
const Prescriptions = lazy(() => import('./pages/patient/Prescriptions'))
const LabReports = lazy(() => import('./pages/patient/LabReports'))
const Billing = lazy(() => import('./pages/patient/Billing'))
const Support = lazy(() => import('./pages/patient/Support'))
const Profile = lazy(() => import('./pages/patient/Profile'))
const Notifications = lazy(() => import('./pages/shared/Notifications'))
// Staff portal
const StaffDashboard = lazy(() => import('./pages/staff/Dashboard'))
const StaffAppointments = lazy(() => import('./pages/staff/Appointments'))
const Patients = lazy(() => import('./pages/staff/Patients'))
const PatientDetail = lazy(() => import('./pages/staff/PatientDetail'))
const Doctors = lazy(() => import('./pages/staff/Doctors'))
const LabQueue = lazy(() => import('./pages/staff/LabQueue'))
const Refills = lazy(() => import('./pages/staff/Refills'))
const StaffBilling = lazy(() => import('./pages/staff/Billing'))
const Admissions = lazy(() => import('./pages/staff/Admissions'))
const SupportDesk = lazy(() => import('./pages/staff/SupportDesk'))
const StaffSettings = lazy(() => import('./pages/staff/Settings'))

const PATIENT_NAV: NavItem[] = [
  { to: '/patient', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/patient/doctors', label: 'Find a doctor', icon: Stethoscope },
  { to: '/patient/appointments', label: 'Appointments', icon: CalendarCheck },
  { to: '/patient/records', label: 'Medical records', icon: FileText },
  { to: '/patient/prescriptions', label: 'Prescriptions', icon: Pill },
  { to: '/patient/lab-reports', label: 'Lab reports', icon: FlaskConical },
  { to: '/patient/billing', label: 'Bills & payments', icon: CreditCard },
  { to: '/patient/notifications', label: 'Notifications', icon: Bell },
  { to: '/patient/support', label: 'Help & support', icon: LifeBuoy },
  { to: '/patient/profile', label: 'My profile', icon: UserRound },
]

const STAFF_NAV: NavItem[] = [
  { to: '/staff', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/staff/appointments', label: 'Appointments', icon: CalendarCheck },
  { to: '/staff/patients', label: 'Patients', icon: Users },
  { to: '/staff/doctors', label: 'Doctors', icon: Stethoscope },
  { to: '/staff/lab', label: 'Laboratory', icon: FlaskConical },
  { to: '/staff/prescriptions', label: 'Refill requests', icon: Pill },
  { to: '/staff/billing', label: 'Billing', icon: Receipt, roles: ['admin'] },
  { to: '/staff/admissions', label: 'Admissions', icon: BedDouble, roles: ['admin'] },
  { to: '/staff/support', label: 'Support desk', icon: LifeBuoy, roles: ['admin'] },
  { to: '/staff/notifications', label: 'Notifications', icon: Bell },
  { to: '/staff/settings', label: 'Settings', icon: Settings },
]

/** Route guard: requires a session and (optionally) one of the given roles. */
function RequireAuth({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user, status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <Loader label="Restoring your session…" />
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />
  return <>{children}</>
}

function NotFound() {
  return (
    <div className="state">
      <h1>404</h1>
      <p>This page does not exist.</p>
      <a href="/" className="btn btn--primary">
        Go home
      </a>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<Loader />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            <Route
              path="/patient"
              element={
                <RequireAuth roles={['patient']}>
                  <AppLayout nav={PATIENT_NAV} portal="Patient portal" notificationsPath="/patient/notifications" />
                </RequireAuth>
              }
            >
              <Route index element={<PatientDashboard />} />
              <Route path="doctors" element={<FindDoctors />} />
              <Route path="doctors/:id" element={<DoctorDetail />} />
              <Route path="appointments" element={<MyAppointments />} />
              <Route path="records" element={<MedicalRecords />} />
              <Route path="admissions" element={<Navigate to="/patient/records" replace />} />
              <Route path="prescriptions" element={<Prescriptions />} />
              <Route path="lab-reports" element={<LabReports />} />
              <Route path="billing" element={<Billing />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="support" element={<Support />} />
              <Route path="profile" element={<Profile />} />
            </Route>

            <Route
              path="/staff"
              element={
                <RequireAuth roles={['admin', 'doctor']}>
                  <AppLayout nav={STAFF_NAV} portal="Staff console" notificationsPath="/staff/notifications" />
                </RequireAuth>
              }
            >
              <Route index element={<StaffDashboard />} />
              <Route path="appointments" element={<StaffAppointments />} />
              <Route path="patients" element={<Patients />} />
              <Route path="patients/:id" element={<PatientDetail />} />
              <Route path="doctors" element={<Doctors />} />
              <Route path="lab" element={<LabQueue />} />
              <Route path="prescriptions" element={<Refills />} />
              <Route path="billing" element={<RequireAuth roles={['admin']}><StaffBilling /></RequireAuth>} />
              <Route path="admissions" element={<RequireAuth roles={['admin']}><Admissions /></RequireAuth>} />
              <Route path="support" element={<RequireAuth roles={['admin']}><SupportDesk /></RequireAuth>} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="settings" element={<StaffSettings />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
        <Toaster />
      </BrowserRouter>
    </AuthProvider>
  )
}
