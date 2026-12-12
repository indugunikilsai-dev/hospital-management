/**
 * Seed generator for the Hospital Management json-server database.
 *
 * Generates server/db.json with realistic data whose dates are relative to
 * "today", so the demo always has upcoming appointments, recent reports, etc.
 *
 *   npm run seed      -> regenerate server/db.json (resets all data)
 */
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DB_PATH = join(__dirname, 'db.json')

// ---------------------------------------------------------------------------
// Date helpers
// ---------------------------------------------------------------------------
const today = new Date()
today.setHours(0, 0, 0, 0)

const pad = (n) => String(n).padStart(2, '0')
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const addDays = (n) => {
  const d = new Date(today)
  d.setDate(d.getDate() + n)
  return d
}
/** Next weekday (Mon-Fri) at or after `n` days from today. */
const weekdayFrom = (n) => {
  const d = addDays(n)
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1)
  return d
}
const iso = (d, time = '09:00') => `${ymd(d)}T${time}:00.000Z`

// ---------------------------------------------------------------------------
// Departments
// ---------------------------------------------------------------------------
const departments = [
  { id: 1, name: 'Cardiology', icon: 'heart-pulse', floor: 3, phone: '+91 40 2345 1001', description: 'Diagnosis and treatment of heart and blood vessel disorders, including ECG, echo and cardiac rehabilitation.' },
  { id: 2, name: 'Neurology', icon: 'brain', floor: 4, phone: '+91 40 2345 1002', description: 'Care for disorders of the brain, spinal cord and nerves such as migraine, epilepsy and stroke.' },
  { id: 3, name: 'Orthopedics', icon: 'bone', floor: 2, phone: '+91 40 2345 1003', description: 'Bone, joint and muscle care: fractures, sports injuries, joint replacement and physiotherapy.' },
  { id: 4, name: 'Pediatrics', icon: 'baby', floor: 1, phone: '+91 40 2345 1004', description: 'Complete healthcare for infants, children and adolescents including vaccinations.' },
  { id: 5, name: 'Dermatology', icon: 'scan-face', floor: 2, phone: '+91 40 2345 1005', description: 'Skin, hair and nail conditions, allergies and cosmetic dermatology.' },
  { id: 6, name: 'General Medicine', icon: 'stethoscope', floor: 1, phone: '+91 40 2345 1006', description: 'Primary care, preventive health check-ups and management of common illnesses.' },
  { id: 7, name: 'Gynecology', icon: 'flower', floor: 3, phone: '+91 40 2345 1007', description: "Women's health, pregnancy care, fertility and gynecological procedures." },
  { id: 8, name: 'ENT', icon: 'ear', floor: 2, phone: '+91 40 2345 1008', description: 'Ear, nose and throat disorders, hearing tests and sinus treatment.' },
]

// ---------------------------------------------------------------------------
// Doctors
// ---------------------------------------------------------------------------
const weekdays = [1, 2, 3, 4, 5]
const doctors = [
  { id: 1, name: 'Dr. Arjun Mehta', gender: 'male', departmentId: 1, specialization: 'Interventional Cardiologist', qualification: 'MBBS, MD, DM (Cardiology)', experienceYears: 15, fee: 800, languages: ['English', 'Hindi'], room: '301', schedule: { days: weekdays, start: '09:00', end: '17:00', slotMinutes: 30 } },
  { id: 2, name: 'Dr. Priya Sharma', gender: 'female', departmentId: 1, specialization: 'Cardiac Electrophysiologist', qualification: 'MBBS, MD, DNB (Cardiology)', experienceYears: 11, fee: 750, languages: ['English', 'Hindi', 'Punjabi'], room: '302', schedule: { days: [1, 3, 5, 6], start: '10:00', end: '16:00', slotMinutes: 30 } },
  { id: 3, name: 'Dr. Rahul Verma', gender: 'male', departmentId: 2, specialization: 'Neurologist', qualification: 'MBBS, MD, DM (Neurology)', experienceYears: 12, fee: 900, languages: ['English', 'Hindi'], room: '401', schedule: { days: weekdays, start: '09:00', end: '15:00', slotMinutes: 30 } },
  { id: 4, name: 'Dr. Kavya Reddy', gender: 'female', departmentId: 2, specialization: 'Pediatric Neurologist', qualification: 'MBBS, MD (Pediatrics), DM', experienceYears: 9, fee: 850, languages: ['English', 'Telugu', 'Hindi'], room: '402', schedule: { days: [2, 4, 6], start: '10:00', end: '17:00', slotMinutes: 30 } },
  { id: 5, name: 'Dr. Vikram Singh', gender: 'male', departmentId: 3, specialization: 'Joint Replacement Surgeon', qualification: 'MBBS, MS (Ortho)', experienceYears: 18, fee: 700, languages: ['English', 'Hindi'], room: '201', schedule: { days: weekdays, start: '09:00', end: '17:00', slotMinutes: 20 } },
  { id: 6, name: 'Dr. Ananya Iyer', gender: 'female', departmentId: 3, specialization: 'Sports Medicine Specialist', qualification: 'MBBS, MS (Ortho), Fellowship Sports Med', experienceYears: 8, fee: 650, languages: ['English', 'Tamil'], room: '202', schedule: { days: [1, 2, 3, 4, 5, 6], start: '11:00', end: '18:00', slotMinutes: 30 } },
  { id: 7, name: 'Dr. Sneha Kapoor', gender: 'female', departmentId: 4, specialization: 'Pediatrician', qualification: 'MBBS, MD (Pediatrics)', experienceYears: 10, fee: 600, languages: ['English', 'Hindi'], room: '101', schedule: { days: [1, 2, 3, 4, 5, 6], start: '09:00', end: '14:00', slotMinutes: 15 } },
  { id: 8, name: 'Dr. Karthik Rao', gender: 'male', departmentId: 5, specialization: 'Dermatologist & Cosmetologist', qualification: 'MBBS, MD (Dermatology)', experienceYears: 7, fee: 600, languages: ['English', 'Telugu', 'Kannada'], room: '205', schedule: { days: weekdays, start: '10:00', end: '18:00', slotMinutes: 20 } },
  { id: 9, name: 'Dr. Meera Nair', gender: 'female', departmentId: 6, specialization: 'Internal Medicine', qualification: 'MBBS, MD (General Medicine)', experienceYears: 14, fee: 500, languages: ['English', 'Malayalam', 'Hindi'], room: '105', schedule: { days: [1, 2, 3, 4, 5, 6], start: '08:00', end: '16:00', slotMinutes: 15 } },
  { id: 10, name: 'Dr. Sanjay Gupta', gender: 'male', departmentId: 6, specialization: 'Family Physician', qualification: 'MBBS, DNB (Family Medicine)', experienceYears: 20, fee: 450, languages: ['English', 'Hindi', 'Bengali'], room: '106', schedule: { days: weekdays, start: '12:00', end: '20:00', slotMinutes: 15 } },
  { id: 11, name: 'Dr. Lakshmi Menon', gender: 'female', departmentId: 7, specialization: 'Obstetrician & Gynecologist', qualification: 'MBBS, MS (OBG)', experienceYears: 16, fee: 750, languages: ['English', 'Malayalam', 'Tamil'], room: '305', schedule: { days: weekdays, start: '09:00', end: '15:00', slotMinutes: 20 } },
  { id: 12, name: 'Dr. Imran Khan', gender: 'male', departmentId: 8, specialization: 'ENT Surgeon', qualification: 'MBBS, MS (ENT)', experienceYears: 13, fee: 600, languages: ['English', 'Hindi', 'Urdu'], room: '210', schedule: { days: [1, 3, 4, 5, 6], start: '10:00', end: '17:00', slotMinutes: 20 } },
].map((d) => ({
  ...d,
  userId: null,
  rating: 0,
  reviewCount: 0,
  available: true,
  bio: `${d.name} is a ${d.specialization.toLowerCase()} with ${d.experienceYears} years of clinical experience, known for a patient-first approach and evidence-based care.`,
}))

// ---------------------------------------------------------------------------
// Patients
// ---------------------------------------------------------------------------
const patients = [
  { id: 1, firstName: 'Rohan', lastName: 'Patel', email: 'patient@hms.com', phone: '+91 98765 43210', dob: '1990-05-14', gender: 'male', bloodGroup: 'B+', address: { line1: '12, Banjara Hills Road No. 3', city: 'Hyderabad', state: 'Telangana', zip: '500034' }, allergies: ['Penicillin'], chronicConditions: ['Hypertension'], emergencyContact: { name: 'Neha Patel', relation: 'Spouse', phone: '+91 98765 43211' }, insurance: { provider: 'Star Health', policyNumber: 'SH-2290-7781', validTill: ymd(addDays(300)), coveragePercent: 30 } },
  { id: 2, firstName: 'Aisha', lastName: 'Khan', email: 'aisha.khan@example.com', phone: '+91 91234 56780', dob: '1985-11-02', gender: 'female', bloodGroup: 'O+', address: { line1: '45, Jubilee Hills', city: 'Hyderabad', state: 'Telangana', zip: '500033' }, allergies: [], chronicConditions: ['Type 2 Diabetes'], emergencyContact: { name: 'Salim Khan', relation: 'Brother', phone: '+91 91234 56781' }, insurance: { provider: 'HDFC ERGO', policyNumber: 'HE-5512-0093', validTill: ymd(addDays(120)), coveragePercent: 40 } },
  { id: 3, firstName: 'Suresh', lastName: 'Kumar', email: 'suresh.kumar@example.com', phone: '+91 99887 76655', dob: '1958-02-20', gender: 'male', bloodGroup: 'A+', address: { line1: '8, Gandhi Nagar', city: 'Secunderabad', state: 'Telangana', zip: '500003' }, allergies: ['Sulfa drugs', 'Peanuts'], chronicConditions: ['Coronary Artery Disease', 'Hypertension'], emergencyContact: { name: 'Ramesh Kumar', relation: 'Son', phone: '+91 99887 76656' }, insurance: null },
  { id: 4, firstName: 'Divya', lastName: 'Menon', email: 'divya.menon@example.com', phone: '+91 90000 11122', dob: '1996-08-09', gender: 'female', bloodGroup: 'AB+', address: { line1: '22, Madhapur', city: 'Hyderabad', state: 'Telangana', zip: '500081' }, allergies: [], chronicConditions: [], emergencyContact: { name: 'Anil Menon', relation: 'Father', phone: '+91 90000 11123' }, insurance: { provider: 'ICICI Lombard', policyNumber: 'IL-7781-2231', validTill: ymd(addDays(500)), coveragePercent: 50 } },
  { id: 5, firstName: 'Aarav', lastName: 'Joshi', email: 'aarav.joshi@example.com', phone: '+91 95555 44433', dob: '2018-03-25', gender: 'male', bloodGroup: 'O-', address: { line1: '3, Kondapur', city: 'Hyderabad', state: 'Telangana', zip: '500084' }, allergies: ['Dust mites'], chronicConditions: ['Asthma'], emergencyContact: { name: 'Pooja Joshi', relation: 'Mother', phone: '+91 95555 44434' }, insurance: null },
  { id: 6, firstName: 'Fatima', lastName: 'Shaikh', email: 'fatima.shaikh@example.com', phone: '+91 93333 22211', dob: '1972-12-12', gender: 'female', bloodGroup: 'B-', address: { line1: '67, Tolichowki', city: 'Hyderabad', state: 'Telangana', zip: '500008' }, allergies: ['Latex'], chronicConditions: ['Osteoarthritis'], emergencyContact: { name: 'Yusuf Shaikh', relation: 'Husband', phone: '+91 93333 22212' }, insurance: { provider: 'Star Health', policyNumber: 'SH-1102-4456', validTill: ymd(addDays(60)), coveragePercent: 30 } },
].map((p, i) => ({
  ...p,
  mrn: `MRN-${100001 + i}`,
  userId: i + 1,
  createdAt: iso(addDays(-200 + i * 15)),
}))

// ---------------------------------------------------------------------------
// Admins (hospital staff with admin rights)
// ---------------------------------------------------------------------------
const admins = [
  { id: 1, name: 'Hospital Admin', email: 'admin@hms.com', phone: '+91 40 2345 1000', designation: 'Hospital Administrator', department: 'Administration', permissions: ['all'] },
  { id: 2, name: 'Ravi Teja', email: 'billing@hms.com', phone: '+91 40 2345 1010', designation: 'Billing Manager', department: 'Accounts & Billing', permissions: ['billing', 'patients'] },
  { id: 3, name: 'Sunita Rao', email: 'reception@hms.com', phone: '+91 40 2345 1020', designation: 'Front Desk Executive', department: 'Reception', permissions: ['appointments', 'patients', 'admissions'] },
].map((a, i) => ({ ...a, userId: 201 + i, active: true, createdAt: iso(addDays(-400 + i * 20)) }))

// Doctor login emails: doctor@hms.com for Dr. Meera Nair, firstname.lastname@hms.com for the rest
const doctorEmail = (d) => (d.id === 9 ? 'doctor@hms.com' : `${d.name.replace('Dr. ', '').toLowerCase().replace(/\s+/g, '.')}@hms.com`)
doctors.forEach((d) => {
  d.userId = 101 + d.id
  d.email = doctorEmail(d)
  d.phone = `+91 40 2345 ${String(1100 + d.id * 7)}`
})

// ---------------------------------------------------------------------------
// Users (login accounts for every patient, doctor and admin).
// Simple demo passwords, stored as plain text in this mock database
// (they are never returned by the API):
//   patients -> patient123 · doctors -> doctor123 · admins -> admin123
// ---------------------------------------------------------------------------
const users = [
  ...patients.map((p) => ({
    id: p.userId,
    name: `${p.firstName} ${p.lastName}`,
    email: p.email,
    password: 'patient123',
    role: 'patient',
    patientId: p.id,
    doctorId: null,
    adminId: null,
    phone: p.phone,
    active: true,
    createdAt: p.createdAt,
  })),
  ...doctors.map((d) => ({
    id: d.userId,
    name: d.name,
    email: d.email,
    password: 'doctor123',
    role: 'doctor',
    patientId: null,
    doctorId: d.id,
    adminId: null,
    phone: d.phone,
    active: true,
    createdAt: iso(addDays(-380)),
  })),
  ...admins.map((a) => ({
    id: a.userId,
    name: a.name,
    email: a.email,
    password: 'admin123',
    role: 'admin',
    patientId: null,
    doctorId: null,
    adminId: a.id,
    phone: a.phone,
    active: true,
    createdAt: a.createdAt,
  })),
]

// ---------------------------------------------------------------------------
// Lab test catalogue
// ---------------------------------------------------------------------------
const labTests = [
  { id: 1, code: 'CBC', name: 'Complete Blood Count', category: 'Hematology', price: 350, turnaroundHours: 6, sampleType: 'Blood', preparation: 'No fasting required.' },
  { id: 2, code: 'LFT', name: 'Liver Function Test', category: 'Biochemistry', price: 650, turnaroundHours: 12, sampleType: 'Blood', preparation: '8-10 hours fasting recommended.' },
  { id: 3, code: 'KFT', name: 'Kidney Function Test', category: 'Biochemistry', price: 600, turnaroundHours: 12, sampleType: 'Blood', preparation: 'No fasting required.' },
  { id: 4, code: 'LIPID', name: 'Lipid Profile', category: 'Biochemistry', price: 550, turnaroundHours: 12, sampleType: 'Blood', preparation: '10-12 hours fasting required.' },
  { id: 5, code: 'HBA1C', name: 'HbA1c (Glycated Hemoglobin)', category: 'Diabetes', price: 450, turnaroundHours: 8, sampleType: 'Blood', preparation: 'No fasting required.' },
  { id: 6, code: 'FBS', name: 'Fasting Blood Sugar', category: 'Diabetes', price: 150, turnaroundHours: 4, sampleType: 'Blood', preparation: '8 hours fasting required.' },
  { id: 7, code: 'TFT', name: 'Thyroid Profile (T3, T4, TSH)', category: 'Endocrinology', price: 700, turnaroundHours: 24, sampleType: 'Blood', preparation: 'Early morning sample preferred.' },
  { id: 8, code: 'ECG', name: 'Electrocardiogram', category: 'Cardiology', price: 300, turnaroundHours: 1, sampleType: 'N/A', preparation: 'Avoid heavy exercise before the test.' },
  { id: 9, code: 'XRAY-CH', name: 'X-Ray Chest PA View', category: 'Radiology', price: 500, turnaroundHours: 4, sampleType: 'N/A', preparation: 'Remove metal objects.' },
  { id: 10, code: 'URINE', name: 'Urine Routine & Microscopy', category: 'Pathology', price: 200, turnaroundHours: 6, sampleType: 'Urine', preparation: 'First morning midstream sample.' },
  { id: 11, code: 'VITD', name: 'Vitamin D (25-OH)', category: 'Biochemistry', price: 1200, turnaroundHours: 24, sampleType: 'Blood', preparation: 'No fasting required.' },
  { id: 12, code: 'MRI-BR', name: 'MRI Brain', category: 'Radiology', price: 6500, turnaroundHours: 24, sampleType: 'N/A', preparation: 'Inform staff about any implants.' },
]

// Result templates for completed reports
const resultTemplates = {
  CBC: [
    { parameter: 'Hemoglobin', value: '13.8', unit: 'g/dL', range: '13.0 - 17.0', flag: 'normal' },
    { parameter: 'WBC Count', value: '11.6', unit: 'x10³/µL', range: '4.0 - 11.0', flag: 'high' },
    { parameter: 'Platelet Count', value: '245', unit: 'x10³/µL', range: '150 - 410', flag: 'normal' },
    { parameter: 'RBC Count', value: '4.9', unit: 'x10⁶/µL', range: '4.5 - 5.5', flag: 'normal' },
  ],
  LIPID: [
    { parameter: 'Total Cholesterol', value: '232', unit: 'mg/dL', range: '< 200', flag: 'high' },
    { parameter: 'HDL Cholesterol', value: '42', unit: 'mg/dL', range: '> 40', flag: 'normal' },
    { parameter: 'LDL Cholesterol', value: '158', unit: 'mg/dL', range: '< 100', flag: 'high' },
    { parameter: 'Triglycerides', value: '160', unit: 'mg/dL', range: '< 150', flag: 'high' },
  ],
  HBA1C: [
    { parameter: 'HbA1c', value: '7.4', unit: '%', range: '4.0 - 5.6', flag: 'high' },
    { parameter: 'Estimated Avg Glucose', value: '166', unit: 'mg/dL', range: '68 - 114', flag: 'high' },
  ],
  ECG: [
    { parameter: 'Heart Rate', value: '78', unit: 'bpm', range: '60 - 100', flag: 'normal' },
    { parameter: 'Rhythm', value: 'Sinus rhythm', unit: '', range: 'Sinus rhythm', flag: 'normal' },
  ],
  TFT: [
    { parameter: 'T3', value: '1.2', unit: 'ng/mL', range: '0.8 - 2.0', flag: 'normal' },
    { parameter: 'T4', value: '8.1', unit: 'µg/dL', range: '5.1 - 14.1', flag: 'normal' },
    { parameter: 'TSH', value: '5.9', unit: 'µIU/mL', range: '0.27 - 4.2', flag: 'high' },
  ],
}

// ---------------------------------------------------------------------------
// Appointments, records, prescriptions, lab reports, invoices, payments
// ---------------------------------------------------------------------------
const appointments = []
const medicalRecords = []
const prescriptions = []
const labReports = []
const invoices = []
const payments = []
const reviews = []
const notifications = []

let invoiceSeq = 1
const TAX_RATE = 0.05

/** Builds an invoice with totals computed from items and patient insurance. */
function makeInvoice({ patientId, appointmentId = null, admissionId = null, date, items, status = 'unpaid', paidAt = null }) {
  const patient = patients.find((p) => p.id === patientId)
  const subtotal = items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)
  const tax = Math.round(subtotal * TAX_RATE)
  const coverage = patient?.insurance ? Math.round(((subtotal + tax) * patient.insurance.coveragePercent) / 100) : 0
  const inv = {
    id: invoiceSeq,
    invoiceNumber: `INV-${new Date(date).getFullYear()}-${String(invoiceSeq).padStart(5, '0')}`,
    patientId,
    appointmentId,
    admissionId,
    date,
    dueDate: ymd(new Date(new Date(date).getTime() + 14 * 864e5)),
    items,
    subtotal,
    tax,
    discount: 0,
    insuranceCoverage: coverage,
    total: subtotal + tax - coverage,
    status,
    paidAt,
    createdAt: iso(new Date(date)),
  }
  invoiceSeq++
  invoices.push(inv)
  return inv
}

const appointmentPlan = [
  // [patientId, doctorId, dayOffset, time, type, status, reason]
  [1, 1, -60, '10:00', 'in-person', 'completed', 'Chest discomfort during exercise'],
  [1, 9, -25, '09:30', 'in-person', 'completed', 'Fever and body ache for 3 days'],
  [1, 8, -10, '11:00', 'video', 'completed', 'Skin rash on forearm'],
  [1, 1, 3, '10:30', 'in-person', 'confirmed', 'Follow-up: blood pressure review'],
  [1, 3, 8, '11:00', 'video', 'pending', 'Recurring headaches'],
  [1, 5, -40, '15:00', 'in-person', 'cancelled', 'Knee pain while climbing stairs'],
  [2, 9, -30, '10:00', 'in-person', 'completed', 'Diabetes routine check-up'],
  [2, 11, 2, '09:20', 'in-person', 'confirmed', 'Annual gynecology check-up'],
  [3, 1, -15, '11:30', 'in-person', 'completed', 'Breathlessness on exertion'],
  [3, 1, 0, '12:00', 'in-person', 'confirmed', 'Post-angioplasty review'],
  [4, 8, 1, '14:00', 'video', 'confirmed', 'Acne treatment consultation'],
  [4, 9, 0, '10:15', 'in-person', 'confirmed', 'General health check-up'],
  [5, 7, -5, '09:45', 'in-person', 'completed', 'Wheezing and cough at night'],
  [5, 7, 10, '10:00', 'in-person', 'pending', 'Asthma follow-up'],
  [6, 5, -20, '09:40', 'in-person', 'completed', 'Knee joint pain'],
  [6, 9, 0, '11:00', 'in-person', 'pending', 'Fatigue and weakness'],
  [2, 9, 0, '14:30', 'video', 'confirmed', 'Review sugar levels'],
]

const diagnoses = {
  'Chest discomfort during exercise': { diagnosis: 'Stable angina', symptoms: ['Chest tightness', 'Shortness of breath on exertion'], meds: [{ name: 'Aspirin', dosage: '75 mg', frequency: 'Once daily (after lunch)', duration: '90 days', instructions: 'Take after food' }, { name: 'Atorvastatin', dosage: '20 mg', frequency: 'Once daily (bedtime)', duration: '90 days', instructions: '' }], tests: ['ECG', 'LIPID'] },
  'Fever and body ache for 3 days': { diagnosis: 'Acute viral fever', symptoms: ['Fever 101°F', 'Myalgia', 'Fatigue'], meds: [{ name: 'Paracetamol', dosage: '650 mg', frequency: 'Three times a day', duration: '5 days', instructions: 'Only if temperature above 100°F' }, { name: 'ORS', dosage: '1 sachet', frequency: 'Twice daily', duration: '3 days', instructions: 'Dissolve in 1L water' }], tests: ['CBC'] },
  'Skin rash on forearm': { diagnosis: 'Contact dermatitis', symptoms: ['Itchy red rash', 'Mild swelling'], meds: [{ name: 'Mometasone cream', dosage: '0.1%', frequency: 'Twice daily', duration: '10 days', instructions: 'Apply thin layer on affected area' }, { name: 'Cetirizine', dosage: '10 mg', frequency: 'Once daily (night)', duration: '7 days', instructions: 'May cause drowsiness' }], tests: [] },
  'Diabetes routine check-up': { diagnosis: 'Type 2 diabetes mellitus - suboptimal control', symptoms: ['Increased thirst', 'Fatigue'], meds: [{ name: 'Metformin', dosage: '500 mg', frequency: 'Twice daily', duration: '90 days', instructions: 'Take with meals' }, { name: 'Glimepiride', dosage: '1 mg', frequency: 'Once daily (before breakfast)', duration: '90 days', instructions: '' }], tests: ['HBA1C'] },
  'Breathlessness on exertion': { diagnosis: 'Coronary artery disease - post PTCA follow-up', symptoms: ['Dyspnea on exertion'], meds: [{ name: 'Clopidogrel', dosage: '75 mg', frequency: 'Once daily', duration: '180 days', instructions: 'Do not stop without consulting doctor' }, { name: 'Metoprolol', dosage: '25 mg', frequency: 'Twice daily', duration: '90 days', instructions: '' }], tests: ['ECG'] },
  'Wheezing and cough at night': { diagnosis: 'Mild persistent asthma', symptoms: ['Nocturnal cough', 'Wheezing'], meds: [{ name: 'Budesonide inhaler', dosage: '100 mcg', frequency: 'Twice daily', duration: '30 days', instructions: 'Rinse mouth after use' }, { name: 'Salbutamol inhaler', dosage: '100 mcg', frequency: 'As needed', duration: '30 days', instructions: 'Use during breathlessness' }], tests: [] },
  'Knee joint pain': { diagnosis: 'Osteoarthritis of right knee (Grade II)', symptoms: ['Knee pain', 'Morning stiffness'], meds: [{ name: 'Aceclofenac', dosage: '100 mg', frequency: 'Twice daily', duration: '10 days', instructions: 'Take after food' }, { name: 'Calcium + Vitamin D3', dosage: '500 mg', frequency: 'Once daily', duration: '60 days', instructions: '' }], tests: ['VITD'] },
}

const vitalsFor = (i) => ({
  bloodPressure: ['128/84', '136/88', '118/76', '142/90', '110/70'][i % 5],
  pulse: [76, 82, 72, 88, 96][i % 5],
  temperature: [98.4, 101.2, 98.6, 98.2, 99.1][i % 5],
  weight: [74, 68, 81, 58, 22][i % 5],
  height: [176, 162, 170, 158, 118][i % 5],
  spo2: [98, 97, 96, 99, 97][i % 5],
})

appointmentPlan.forEach(([patientId, doctorId, offset, time, type, status, reason], idx) => {
  const doctor = doctors.find((d) => d.id === doctorId)
  const date = offset === 0 ? today : offset > 0 ? weekdayFrom(offset) : addDays(offset)
  const id = idx + 1
  const appt = {
    id,
    patientId,
    doctorId,
    departmentId: doctor.departmentId,
    date: ymd(date),
    time,
    type,
    reason,
    status,
    invoiceId: null,
    cancelReason: status === 'cancelled' ? 'Personal emergency, will reschedule' : null,
    tokenNumber: (idx % 20) + 1,
    createdAt: iso(addDays(Math.min(offset, 0) - 3)),
    updatedAt: iso(addDays(Math.min(offset, 0))),
  }

  const isPast = offset < 0
  const items = [{ description: `Consultation - ${doctor.name}`, category: 'consultation', quantity: 1, unitPrice: doctor.fee }]

  if (status === 'completed') {
    const plan = diagnoses[reason]
    const recordId = medicalRecords.length + 1
    medicalRecords.push({
      id: recordId,
      patientId,
      doctorId,
      appointmentId: id,
      date: ymd(date),
      diagnosis: plan.diagnosis,
      symptoms: plan.symptoms,
      notes: 'Patient counselled about condition, diet and lifestyle modifications. Advised to follow up if symptoms worsen.',
      vitals: vitalsFor(idx),
      followUpDate: ymd(new Date(date.getTime() + 30 * 864e5)),
      createdAt: iso(date, time),
    })
    if (plan.meds.length) {
      prescriptions.push({
        id: prescriptions.length + 1,
        patientId,
        doctorId,
        appointmentId: id,
        recordId,
        date: ymd(date),
        medications: plan.meds,
        status: offset > -30 ? 'active' : 'completed',
        refillStatus: 'none',
        notes: 'Continue medicines as advised. Do not self-medicate.',
        createdAt: iso(date, time),
      })
    }
    plan.tests.forEach((code) => {
      const test = labTests.find((t) => t.code === code)
      const done = offset < -7
      labReports.push({
        id: labReports.length + 1,
        patientId,
        doctorId,
        appointmentId: id,
        labTestId: test.id,
        testName: test.name,
        testCode: test.code,
        orderedDate: ymd(date),
        status: done ? 'completed' : 'sample-collected',
        resultDate: done ? ymd(new Date(date.getTime() + 864e5)) : null,
        results: done ? resultTemplates[code] || [] : [],
        remarks: done ? 'Please correlate clinically. Review with consulting doctor.' : '',
        createdAt: iso(date, time),
      })
      items.push({ description: `Lab Test - ${test.name}`, category: 'lab', quantity: 1, unitPrice: test.price })
    })
    reviews.length < 6 &&
      reviews.push({
        id: reviews.length + 1,
        patientId,
        doctorId,
        appointmentId: id,
        patientName: `${patients.find((p) => p.id === patientId).firstName} ${patients.find((p) => p.id === patientId).lastName[0]}.`,
        rating: [5, 4, 5, 4, 5, 5][reviews.length],
        comment: [
          'Very thorough examination and explained everything clearly. Highly recommended!',
          'Good doctor, slight waiting time but worth it.',
          'Extremely patient and caring. The treatment worked well.',
          'Professional and knowledgeable. Clinic was clean and organised.',
          'Great with kids! My son was comfortable throughout.',
          'Helped me manage my knee pain without surgery. Thank you!',
        ][reviews.length],
        date: ymd(addDays(offset + 1)),
        createdAt: iso(addDays(offset + 1)),
      })
  }

  if (status !== 'cancelled') {
    const paid = isPast && !(patientId === 1 && idx === 2) // leave one past invoice unpaid for patient 1
    const inv = makeInvoice({
      patientId,
      appointmentId: id,
      date: ymd(date),
      items,
      status: paid ? 'paid' : 'unpaid',
      paidAt: paid ? iso(date, '18:00') : null,
    })
    appt.invoiceId = inv.id
    if (paid) {
      payments.push({
        id: payments.length + 1,
        invoiceId: inv.id,
        patientId,
        amount: inv.total,
        method: ['upi', 'card', 'netbanking', 'cash'][payments.length % 4],
        transactionId: `TXN${(98765400 + payments.length * 137).toString()}`,
        status: 'success',
        date: iso(date, '18:00'),
        createdAt: iso(date, '18:00'),
      })
    }
  }
  appointments.push(appt)
})

// Doctor ratings from reviews
doctors.forEach((d) => {
  const rs = reviews.filter((r) => r.doctorId === d.id)
  const base = 4 + ((d.id * 7) % 9) / 10 // 4.0 - 4.8 baseline for doctors without reviews
  d.reviewCount = rs.length + 20 + d.experienceYears * 3
  const sum = rs.reduce((s, r) => s + r.rating, 0) + base * (d.reviewCount - rs.length)
  d.rating = Math.round((sum / d.reviewCount) * 10) / 10
})

// ---------------------------------------------------------------------------
// Rooms & admissions
// ---------------------------------------------------------------------------
const roomTypes = [
  { type: 'general', dailyRate: 1500, beds: 4 },
  { type: 'semi-private', dailyRate: 3000, beds: 2 },
  { type: 'private', dailyRate: 5500, beds: 1 },
  { type: 'icu', dailyRate: 12000, beds: 1 },
]
const rooms = []
;[1, 2, 3].forEach((floor) => {
  roomTypes.forEach((rt, i) => {
    rooms.push({
      id: rooms.length + 1,
      number: `${floor}${String(i + 1).padStart(2, '0')}${rt.type === 'icu' ? '-ICU' : ''}`,
      floor,
      type: rt.type,
      dailyRate: rt.dailyRate,
      beds: rt.beds,
      amenities: rt.type === 'private' ? ['AC', 'TV', 'Attendant bed', 'Attached bath'] : rt.type === 'icu' ? ['Ventilator', 'Cardiac monitor', '24x7 nursing'] : rt.type === 'semi-private' ? ['AC', 'Shared bath'] : ['Fan', 'Common bath'],
      status: 'available',
    })
  })
})
rooms[6].status = 'maintenance'

const admissions = [
  { id: 1, patientId: 3, roomId: 3, doctorId: 1, admitDate: ymd(addDays(-95)), dischargeDate: ymd(addDays(-90)), reason: 'Elective coronary angioplasty (PTCA)', status: 'discharged', invoiceId: null, dischargeSummary: 'PTCA with stent to LAD done uneventfully. Discharged in stable condition on dual antiplatelet therapy.', createdAt: iso(addDays(-95)) },
  { id: 2, patientId: 6, roomId: 2, doctorId: 5, admitDate: ymd(addDays(-2)), dischargeDate: null, reason: 'Knee arthroscopy and post-operative care', status: 'admitted', invoiceId: null, dischargeSummary: '', createdAt: iso(addDays(-2)) },
]
rooms[2].status = 'available'
rooms[1].status = 'occupied'
{
  const inv = makeInvoice({
    patientId: 3,
    admissionId: 1,
    date: ymd(addDays(-90)),
    items: [
      { description: 'Room charges - Private (5 days)', category: 'room', quantity: 5, unitPrice: 5500 },
      { description: 'Coronary angioplasty procedure', category: 'procedure', quantity: 1, unitPrice: 145000 },
      { description: 'Drug-eluting stent', category: 'pharmacy', quantity: 1, unitPrice: 30000 },
      { description: 'Nursing & monitoring', category: 'other', quantity: 5, unitPrice: 1200 },
    ],
    status: 'paid',
    paidAt: iso(addDays(-90), '16:00'),
  })
  admissions[0].invoiceId = inv.id
  payments.push({ id: payments.length + 1, invoiceId: inv.id, patientId: 3, amount: inv.total, method: 'card', transactionId: 'TXN55500231', status: 'success', date: iso(addDays(-90), '16:00'), createdAt: iso(addDays(-90), '16:00') })
}

// ---------------------------------------------------------------------------
// Notifications & support tickets
// ---------------------------------------------------------------------------
const notify = (userId, title, message, type, daysAgo, read = false, link = null) =>
  notifications.push({ id: notifications.length + 1, userId, title, message, type, read, link, createdAt: iso(addDays(-daysAgo), '10:00') })

notify(1, 'Appointment confirmed', `Your appointment with Dr. Arjun Mehta on ${appointments[3].date} at 10:30 is confirmed.`, 'appointment', 1, false, '/patient/appointments')
notify(1, 'Lab report ready', 'Your Complete Blood Count report is now available.', 'lab', 20, true, '/patient/lab-reports')
notify(1, 'Payment due', 'Invoice for your consultation with Dr. Karthik Rao is pending payment.', 'billing', 9, false, '/patient/billing')
notify(1, 'Prescription issued', 'Dr. Karthik Rao has issued a new prescription.', 'prescription', 10, true, '/patient/prescriptions')
notify(1, 'Health tip', 'Regular 30-minute walks help control blood pressure. Stay active!', 'general', 2, false, null)
notify(2, 'Appointment confirmed', 'Your appointment with Dr. Lakshmi Menon is confirmed.', 'appointment', 1, false, '/patient/appointments')
notify(201, 'New support ticket', 'Rohan Patel raised a ticket: "Insurance claim status".', 'general', 3, false, '/staff/support')

const supportTickets = [
  {
    id: 1,
    patientId: 1,
    subject: 'Insurance claim status',
    category: 'billing',
    priority: 'medium',
    status: 'in-progress',
    messages: [
      { from: 'patient', authorName: 'Rohan Patel', text: 'I submitted my insurance documents for the cardiology visit. Could you share the claim status?', date: iso(addDays(-3), '11:00') },
      { from: 'staff', authorName: 'Billing Desk', text: 'Hi Rohan, your claim has been forwarded to Star Health. We expect approval within 3-5 working days.', date: iso(addDays(-2), '15:30') },
    ],
    createdAt: iso(addDays(-3), '11:00'),
    updatedAt: iso(addDays(-2), '15:30'),
  },
  {
    id: 2,
    patientId: 1,
    subject: 'Request for medical certificate',
    category: 'medical-records',
    priority: 'low',
    status: 'resolved',
    messages: [
      { from: 'patient', authorName: 'Rohan Patel', text: 'I need a fitness certificate for my office after my viral fever.', date: iso(addDays(-22), '09:00') },
      { from: 'staff', authorName: 'Front Office', text: 'Your certificate is ready. You can collect it from the reception or we can email it.', date: iso(addDays(-21), '12:00') },
    ],
    createdAt: iso(addDays(-22), '09:00'),
    updatedAt: iso(addDays(-21), '12:00'),
  },
  {
    id: 3,
    patientId: 2,
    subject: 'Unable to download lab report',
    category: 'technical',
    priority: 'high',
    status: 'open',
    messages: [{ from: 'patient', authorName: 'Aisha Khan', text: 'The download button for my HbA1c report is not working.', date: iso(addDays(-1), '18:20') }],
    createdAt: iso(addDays(-1), '18:20'),
    updatedAt: iso(addDays(-1), '18:20'),
  },
]

// ---------------------------------------------------------------------------
// Hospital info / settings (singular resource)
// ---------------------------------------------------------------------------
const hospital = {
  name: 'CarePlus Multispeciality Hospital',
  tagline: 'Compassionate care, advanced medicine',
  address: 'Road No. 12, Banjara Hills, Hyderabad, Telangana 500034',
  phone: '+91 40 2345 1000',
  emergencyPhone: '108 / +91 40 2345 9999',
  email: 'care@careplus.example',
  openingHours: 'OPD: Mon-Sat 8:00 AM - 8:00 PM · Emergency: 24x7',
  taxRate: TAX_RATE,
  currency: 'INR',
  cancellationPolicy: 'Appointments can be cancelled or rescheduled up to 2 hours before the slot. Paid consultation fees for cancelled appointments are refunded within 5-7 working days.',
}

const db = {
  hospital,
  users,
  admins,
  sessions: [],
  patients,
  departments,
  doctors,
  appointments,
  medicalRecords,
  prescriptions,
  labTests,
  labReports,
  invoices,
  payments,
  rooms,
  admissions,
  reviews,
  notifications,
  supportTickets,
}

writeFileSync(DB_PATH, JSON.stringify(db, null, 2))
console.log(`✔ Seeded ${DB_PATH}`)
console.log(
  Object.entries(db)
    .filter(([, v]) => Array.isArray(v))
    .map(([k, v]) => `  ${k.padEnd(16)} ${v.length}`)
    .join('\n'),
)
