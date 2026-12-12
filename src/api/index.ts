import type {
  Admin,
  Admission,
  Profile,
  Appointment,
  AppNotification,
  AuthResponse,
  BookAppointmentPayload,
  CompleteConsultationPayload,
  CreateInvoicePayload,
  DashboardStats,
  Department,
  Doctor,
  HospitalInfo,
  ID,
  Invoice,
  LabReport,
  LabResult,
  LabTest,
  LoginPayload,
  MedicalRecord,
  Patient,
  PatientUpdate,
  Payment,
  PaymentMethod,
  Prescription,
  Query,
  RegisterPayload,
  Review,
  Room,
  SlotsResponse,
  SupportTicket,
  TicketCategory,
  TicketPriority,
  TicketStatus,
  User,
  InvoiceItem,
} from '../types'
import { request, requestPaged } from './client'

/** Generic CRUD helpers for a json-server collection. */
function resource<T, TCreate = Partial<T>>(name: string) {
  return {
    list: (query?: Query) => request<T[]>(`/${name}`, { query }),
    page: (query?: Query) => requestPaged<T>(`/${name}`, query),
    get: (id: ID, query?: Query) => request<T>(`/${name}/${id}`, { query }),
    create: (body: TCreate) => request<T>(`/${name}`, { method: 'POST', body }),
    update: (id: ID, body: Partial<T>) => request<T>(`/${name}/${id}`, { method: 'PATCH', body }),
    remove: (id: ID) => request<void>(`/${name}/${id}`, { method: 'DELETE' }),
  }
}

export const authApi = {
  login: (body: LoginPayload) => request<AuthResponse>('/auth/login', { method: 'POST', body }),
  register: (body: RegisterPayload) => request<AuthResponse>('/auth/register', { method: 'POST', body }),
  me: () => request<{ user: User; profile: Profile | null }>('/auth/me'),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  changePassword: (currentPassword: string, newPassword: string) => request<{ message: string }>('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } }),
}

export const hospitalApi = {
  get: () => request<HospitalInfo>('/hospital'),
}

export const departmentsApi = resource<Department>('departments')

export const doctorsApi = {
  ...resource<Doctor>('doctors'),
  slots: (id: ID, date: string) => request<SlotsResponse>(`/doctors/${id}/slots`, { query: { date } }),
}

export const reviewsApi = {
  ...resource<Review>('reviews'),
  submit: (appointmentId: ID, rating: number, comment: string) => request<Review>('/reviews', { method: 'POST', body: { appointmentId, rating, comment } }),
}

export const patientsApi = {
  ...resource<Patient>('patients'),
  updateProfile: (id: ID, body: PatientUpdate) => request<Patient>(`/patients/${id}`, { method: 'PATCH', body }),
  intake: (body: Partial<Patient> & { createAccount?: boolean; password?: string }) => request<Patient>('/patients', { method: 'POST', body }),
}

export const appointmentsApi = {
  ...resource<Appointment>('appointments'),
  book: (body: BookAppointmentPayload) => request<Appointment & { invoice: Invoice }>('/appointments', { method: 'POST', body }),
  cancel: (id: ID, reason: string) => request<Appointment>(`/appointments/${id}/cancel`, { method: 'POST', body: { reason } }),
  reschedule: (id: ID, date: string, time: string) => request<Appointment>(`/appointments/${id}/reschedule`, { method: 'POST', body: { date, time } }),
  setStatus: (id: ID, status: 'confirmed' | 'checked-in' | 'no-show') => request<Appointment>(`/appointments/${id}/status`, { method: 'POST', body: { status } }),
  complete: (id: ID, body: CompleteConsultationPayload) =>
    request<{ appointment: Appointment; record: MedicalRecord; prescription: Prescription | null; labReports: LabReport[] }>(`/appointments/${id}/complete`, { method: 'POST', body }),
}

export const recordsApi = resource<MedicalRecord>('medicalRecords')

export const prescriptionsApi = {
  ...resource<Prescription>('prescriptions'),
  requestRefill: (id: ID, note = '') => request<Prescription>(`/prescriptions/${id}/refill`, { method: 'POST', body: { note } }),
  decideRefill: (id: ID, approved: boolean, note = '') => request<Prescription>(`/prescriptions/${id}/refill-decision`, { method: 'POST', body: { approved, note } }),
}

export const labTestsApi = resource<LabTest>('labTests')

export const labReportsApi = {
  ...resource<LabReport>('labReports'),
  book: (labTestIds: ID[], collectionDate: string, homeCollection: boolean, patientId?: ID) =>
    request<{ reports: LabReport[]; invoice: Invoice }>('/labReports/book', { method: 'POST', body: { labTestIds, collectionDate, homeCollection, patientId } }),
  collect: (id: ID) => request<LabReport>(`/labReports/${id}/collect`, { method: 'POST' }),
  publish: (id: ID, results: LabResult[], remarks: string) => request<LabReport>(`/labReports/${id}/results`, { method: 'POST', body: { results, remarks } }),
}

export const invoicesApi = {
  ...resource<Invoice>('invoices'),
  pay: (id: ID, method: PaymentMethod) => request<{ invoice: Invoice; payment: Payment }>(`/invoices/${id}/pay`, { method: 'POST', body: { method } }),
  createInvoice: (body: CreateInvoicePayload) => request<Invoice>('/invoices', { method: 'POST', body }),
  void: (id: ID, reason: string) => request<Invoice>(`/invoices/${id}/void`, { method: 'POST', body: { reason } }),
}

export const paymentsApi = resource<Payment>('payments')

export const roomsApi = resource<Room>('rooms')

export const admissionsApi = {
  ...resource<Admission>('admissions'),
  admit: (body: { patientId: ID; roomId: ID; doctorId: ID; reason: string }) => request<Admission>('/admissions', { method: 'POST', body }),
  discharge: (id: ID, dischargeSummary: string, items: InvoiceItem[] = []) =>
    request<{ admission: Admission; invoice: Invoice }>(`/admissions/${id}/discharge`, { method: 'POST', body: { dischargeSummary, items } }),
}

export const notificationsApi = {
  ...resource<AppNotification>('notifications'),
  markRead: (id: ID) => request<AppNotification>(`/notifications/${id}`, { method: 'PATCH', body: { read: true } }),
  markAllRead: () => request<{ updated: number }>('/notifications/mark-all-read', { method: 'POST' }),
}

export const supportApi = {
  ...resource<SupportTicket>('supportTickets'),
  open: (body: { subject: string; category: TicketCategory; priority: TicketPriority; message: string }) => request<SupportTicket>('/supportTickets', { method: 'POST', body }),
  reply: (id: ID, text: string) => request<SupportTicket>(`/supportTickets/${id}/messages`, { method: 'POST', body: { text } }),
  setStatus: (id: ID, status: TicketStatus) => request<SupportTicket>(`/supportTickets/${id}/status`, { method: 'POST', body: { status } }),
}

export const usersApi = resource<User>('users')

export const adminsApi = resource<Admin>('admins')

export const statsApi = {
  get: () => request<DashboardStats>('/stats'),
}
