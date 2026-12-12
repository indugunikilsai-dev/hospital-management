/**
 * Domain types for the CarePlus Hospital Management System.
 * These mirror the collections served by the json-server backend (server/db.json).
 */

export type ID = number
/** ISO date `YYYY-MM-DD` */
export type DateString = string
/** ISO timestamp */
export type Timestamp = string

// ---------------------------------------------------------------------------
// Users & auth
// ---------------------------------------------------------------------------
export type Role = 'patient' | 'doctor' | 'admin'

export interface User {
  id: ID
  name: string
  email: string
  role: Role
  patientId: ID | null
  doctorId: ID | null
  adminId: ID | null
  phone: string
  active: boolean
  lastLoginAt?: Timestamp
  createdAt: Timestamp
}

/** Hospital administrator profile (role: admin). */
export interface Admin {
  id: ID
  userId: ID
  name: string
  email: string
  phone: string
  designation: string
  department: string
  permissions: string[]
  active: boolean
  createdAt: Timestamp
}

export type Profile = Patient | Doctor | Admin

export interface AuthResponse {
  token: string
  expiresAt: Timestamp
  user: User
  profile: Profile | null
}

export interface LoginPayload {
  email: string
  password: string
}

export interface RegisterPayload {
  firstName: string
  lastName: string
  email: string
  password: string
  phone: string
  dob: DateString
  gender: Gender
  bloodGroup?: BloodGroup
}

// ---------------------------------------------------------------------------
// Patients
// ---------------------------------------------------------------------------
export type Gender = 'male' | 'female' | 'other'
export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown'

export interface Address {
  line1: string
  city: string
  state: string
  zip: string
}

export interface EmergencyContact {
  name: string
  relation: string
  phone: string
}

export interface Insurance {
  provider: string
  policyNumber: string
  validTill: DateString
  coveragePercent: number
}

export interface Patient {
  id: ID
  mrn: string
  userId: ID | null
  firstName: string
  lastName: string
  email: string
  phone: string
  dob: DateString
  gender: Gender
  bloodGroup: BloodGroup
  address: Address
  allergies: string[]
  chronicConditions: string[]
  emergencyContact: EmergencyContact
  insurance: Insurance | null
  createdAt: Timestamp
  updatedAt?: Timestamp
}

export type PatientUpdate = Partial<Omit<Patient, 'id' | 'mrn' | 'userId' | 'email' | 'createdAt' | 'updatedAt'>>

// ---------------------------------------------------------------------------
// Departments & doctors
// ---------------------------------------------------------------------------
export interface Department {
  id: ID
  name: string
  description: string
  icon: string
  floor: number
  phone: string
}

export interface DoctorSchedule {
  /** 0 = Sunday ... 6 = Saturday */
  days: number[]
  start: string
  end: string
  slotMinutes: number
}

export interface Doctor {
  id: ID
  userId: ID | null
  name: string
  email?: string
  phone?: string
  gender: Gender
  departmentId: ID
  specialization: string
  qualification: string
  experienceYears: number
  fee: number
  rating: number
  reviewCount: number
  languages: string[]
  bio: string
  room: string
  available: boolean
  schedule: DoctorSchedule
  department?: Department
}

export interface Slot {
  time: string
  available: boolean
}

export interface SlotsResponse {
  doctorId: ID
  date: DateString
  slots: Slot[]
}

export interface Review {
  id: ID
  patientId: ID
  doctorId: ID
  appointmentId: ID
  patientName: string
  rating: number
  comment: string
  date: DateString
  createdAt: Timestamp
}

// ---------------------------------------------------------------------------
// Appointments
// ---------------------------------------------------------------------------
export type AppointmentStatus = 'pending' | 'confirmed' | 'checked-in' | 'completed' | 'cancelled' | 'no-show'
export type AppointmentType = 'in-person' | 'video'

export interface RescheduleEntry {
  from: string
  to: string
  at: Timestamp
  by: Role
}

export interface Appointment {
  id: ID
  patientId: ID
  doctorId: ID
  departmentId: ID
  date: DateString
  time: string
  type: AppointmentType
  reason: string
  symptoms?: string[]
  status: AppointmentStatus
  invoiceId: ID | null
  cancelReason: string | null
  cancelledBy?: Role
  tokenNumber: number
  rescheduleHistory?: RescheduleEntry[]
  completedAt?: Timestamp
  createdAt: Timestamp
  updatedAt?: Timestamp
  doctor?: Doctor
  patient?: Patient
  department?: Department
}

export interface BookAppointmentPayload {
  doctorId: ID
  date: DateString
  time: string
  type: AppointmentType
  reason: string
  symptoms?: string[]
  /** Admin only: book on behalf of a patient */
  patientId?: ID
}

export interface Vitals {
  bloodPressure?: string
  pulse?: number
  temperature?: number
  weight?: number
  height?: number
  spo2?: number
}

export interface Medication {
  name: string
  dosage: string
  frequency: string
  duration: string
  instructions: string
}

export interface CompleteConsultationPayload {
  diagnosis: string
  symptoms: string[]
  notes: string
  vitals: Vitals
  followUpDate?: DateString
  medications: Medication[]
  prescriptionNotes?: string
  labTestIds: ID[]
}

// ---------------------------------------------------------------------------
// Clinical
// ---------------------------------------------------------------------------
export interface MedicalRecord {
  id: ID
  patientId: ID
  doctorId: ID
  appointmentId: ID | null
  date: DateString
  diagnosis: string
  symptoms: string[]
  notes: string
  vitals: Vitals
  followUpDate: DateString | null
  createdAt: Timestamp
  doctor?: Doctor
}

export type PrescriptionStatus = 'active' | 'completed'
export type RefillStatus = 'none' | 'requested' | 'approved' | 'rejected'

export interface Prescription {
  id: ID
  patientId: ID
  doctorId: ID
  appointmentId: ID | null
  recordId: ID | null
  date: DateString
  medications: Medication[]
  status: PrescriptionStatus
  refillStatus: RefillStatus
  refillRequestedAt?: Timestamp
  refillNote?: string
  refillDecisionNote?: string
  notes: string
  createdAt: Timestamp
  doctor?: Doctor
  patient?: Patient
}

export interface LabTest {
  id: ID
  code: string
  name: string
  category: string
  price: number
  turnaroundHours: number
  sampleType: string
  preparation: string
}

export type LabReportStatus = 'ordered' | 'sample-collected' | 'completed'
export type ResultFlag = 'normal' | 'high' | 'low' | 'critical'

export interface LabResult {
  parameter: string
  value: string
  unit: string
  range: string
  flag: ResultFlag
}

export interface LabReport {
  id: ID
  patientId: ID
  doctorId: ID | null
  appointmentId: ID | null
  labTestId: ID
  testName: string
  testCode: string
  orderedDate: DateString
  status: LabReportStatus
  homeCollection?: boolean
  collectedAt?: Timestamp
  resultDate: DateString | null
  results: LabResult[]
  remarks: string
  createdAt: Timestamp
  doctor?: Doctor
  patient?: Patient
}

// ---------------------------------------------------------------------------
// Billing
// ---------------------------------------------------------------------------
export type InvoiceStatus = 'unpaid' | 'paid' | 'cancelled' | 'refunded'
export type InvoiceCategory = 'consultation' | 'lab' | 'pharmacy' | 'room' | 'procedure' | 'other'
export type PaymentMethod = 'card' | 'upi' | 'netbanking' | 'cash' | 'insurance'

export interface InvoiceItem {
  description: string
  category: InvoiceCategory
  quantity: number
  unitPrice: number
}

export interface Invoice {
  id: ID
  invoiceNumber: string
  patientId: ID
  appointmentId: ID | null
  admissionId: ID | null
  date: DateString
  dueDate: DateString
  items: InvoiceItem[]
  subtotal: number
  tax: number
  discount: number
  insuranceCoverage: number
  total: number
  status: InvoiceStatus
  paidAt: Timestamp | null
  notes?: string
  createdAt: Timestamp
  patient?: Patient
}

export interface Payment {
  id: ID
  invoiceId: ID
  patientId: ID
  amount: number
  method: PaymentMethod | 'refund'
  transactionId: string
  status: 'success' | 'failed' | 'refunded'
  date: Timestamp
  createdAt: Timestamp
}

export interface CreateInvoicePayload {
  patientId: ID
  items: InvoiceItem[]
  discount?: number
  notes?: string
}

// ---------------------------------------------------------------------------
// In-patient (rooms & admissions)
// ---------------------------------------------------------------------------
export type RoomType = 'general' | 'semi-private' | 'private' | 'icu'
export type RoomStatus = 'available' | 'occupied' | 'maintenance'

export interface Room {
  id: ID
  number: string
  floor: number
  type: RoomType
  dailyRate: number
  beds: number
  amenities: string[]
  status: RoomStatus
}

export interface Admission {
  id: ID
  patientId: ID
  roomId: ID
  doctorId: ID
  admitDate: DateString
  dischargeDate: DateString | null
  reason: string
  status: 'admitted' | 'discharged'
  invoiceId: ID | null
  dischargeSummary: string
  createdAt: Timestamp
  room?: Room
  doctor?: Doctor
  patient?: Patient
}

// ---------------------------------------------------------------------------
// Engagement
// ---------------------------------------------------------------------------
export type NotificationType = 'appointment' | 'billing' | 'lab' | 'prescription' | 'general'

export interface AppNotification {
  id: ID
  userId: ID
  title: string
  message: string
  type: NotificationType
  read: boolean
  link: string | null
  createdAt: Timestamp
}

export type TicketStatus = 'open' | 'in-progress' | 'resolved' | 'closed'
export type TicketCategory = 'appointment' | 'billing' | 'medical-records' | 'technical' | 'feedback' | 'other'
export type TicketPriority = 'low' | 'medium' | 'high'

export interface TicketMessage {
  from: 'patient' | 'staff'
  authorName: string
  text: string
  date: Timestamp
}

export interface SupportTicket {
  id: ID
  patientId: ID
  subject: string
  category: TicketCategory
  priority: TicketPriority
  status: TicketStatus
  messages: TicketMessage[]
  createdAt: Timestamp
  updatedAt: Timestamp
  patient?: Patient
}

// ---------------------------------------------------------------------------
// Hospital & stats
// ---------------------------------------------------------------------------
export interface HospitalInfo {
  name: string
  tagline: string
  address: string
  phone: string
  emergencyPhone: string
  email: string
  openingHours: string
  taxRate: number
  currency: string
  cancellationPolicy: string
}

export interface DashboardStats {
  today: DateString
  totals: { patients: number; doctors: number; activeDoctors: number; departments: number }
  appointments: {
    today: number
    pending: number
    upcoming: number
    completedThisMonth: number
    byStatus: { status: AppointmentStatus; count: number }[]
    byDepartment: { department: string; count: number }[]
  }
  billing: {
    revenueThisMonth: number
    outstanding: number
    unpaidCount: number
    revenueLast7Days: { date: DateString; amount: number }[]
  }
  beds: { total: number; occupied: number; available: number; maintenance: number }
  lab: { pending: number }
  support: { open: number }
  refillRequests: number
}

/** Query params understood by json-server (filters, sort, paging, relations). */
export type Query = Record<string, string | number | boolean | undefined | null | (string | number)[]>

export interface Paged<T> {
  items: T[]
  total: number
}
