# CarePlus HMS — Backend API Reference

**Base URL:** `http://localhost:4000/api`  (start with `npm run server`)
**Format:** JSON request and response bodies (`Content-Type: application/json`)
**Data file:** `server/db.json`

---

## 1. Authentication

Log in to get a **token**, then send it on every request:

```
Authorization: Bearer <token>
```

| Method | Endpoint | Body | Who |
|---|---|---|---|
| POST | `/auth/login` | `{ "email", "password" }` | anyone |
| POST | `/auth/register` | `{ "firstName", "lastName", "email", "password", "phone", "dob": "YYYY-MM-DD", "gender": "male\|female\|other", "bloodGroup"? }` | anyone (creates a patient) |
| GET | `/auth/me` | – | logged in |
| POST | `/auth/logout` | – | logged in |
| POST | `/auth/change-password` | `{ "currentPassword", "newPassword" }` | logged in |

**Login example**

```http
POST /api/auth/login
{ "email": "patient@hms.com", "password": "patient123" }
```
```json
{
  "token": "3f9c…",
  "expiresAt": "2026-12-16T06:00:00.000Z",
  "user":    { "id": 1, "name": "Rohan Patel", "role": "patient", "patientId": 1, "doctorId": null, "adminId": null },
  "profile": { "id": 1, "mrn": "MRN-100001", "firstName": "Rohan", "...": "..." }
}
```

**Demo accounts:** patients `patient123` · doctors `doctor123` · admins `admin123`
(`patient@hms.com`, `doctor@hms.com`, `admin@hms.com`, `billing@hms.com`, `reception@hms.com`, `arjun.mehta@hms.com`, …)

---

## 2. Standard REST endpoints (every collection)

Each collection in `db.json` gets these routes automatically (json-server):

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/{collection}` | list |
| GET | `/{collection}/{id}` | one record |
| POST | `/{collection}` | create |
| PATCH | `/{collection}/{id}` | update some fields |
| PUT | `/{collection}/{id}` | replace |
| DELETE | `/{collection}/{id}` | delete (only `notifications`, `reviews`) |

### Collections

| Collection | What it stores | Read access | Write access (generic routes) |
|---|---|---|---|
| `hospital` | hospital info (single object) | public | admin |
| `users` | logins: email, password, role, patientId/doctorId/adminId | admin | admin |
| `admins` | admin profiles | admin, doctor | admin |
| `patients` | patient profiles, allergies, insurance | patient (own), staff | patient (own, PATCH), admin |
| `doctors` | doctor profiles, fee, schedule, rating | public | doctor (own, PATCH), admin |
| `departments` | departments | public | admin |
| `appointments` | bookings | patient (own), staff | use actions in §4 |
| `medicalRecords` | diagnoses, vitals, notes | patient (own), staff | doctor (own, PATCH), admin |
| `prescriptions` | medicines, refill status | patient (own), staff | doctor (own, PATCH), admin |
| `labTests` | lab test catalogue & prices | public | admin |
| `labReports` | ordered tests & results | patient (own), staff | use actions in §4 |
| `invoices` | bills | patient (own), staff | use actions in §4 |
| `payments` | payment transactions | patient (own), staff | admin |
| `rooms` | beds / rooms | logged in | admin |
| `admissions` | in-patient stays | patient (own), staff | use actions in §4 |
| `reviews` | doctor reviews | public | use action in §4 |
| `notifications` | in-app notifications | own only | own (PATCH `read`, DELETE) |
| `supportTickets` | help-desk tickets & messages | patient (own), staff | use actions in §4 |

> Patients automatically only receive **their own** records — e.g. `GET /appointments` as a patient returns only that patient's appointments.

---

## 3. Query options (filter, search, sort, page, join)

| Feature | Example |
|---|---|
| Filter by field | `/doctors?departmentId=1` |
| Multiple values (OR) | `/appointments?status=pending&status=confirmed` |
| Greater / less than | `/appointments?date_gte=2026-12-01&date_lte=2026-12-31` |
| Not equal | `/appointments?status_ne=cancelled` |
| Contains (regex) | `/patients?firstName_like=ro` |
| Full-text search | `/doctors?q=cardio` |
| Sort | `/doctors?_sort=rating&_order=desc` |
| Sort by two fields | `/appointments?_sort=date,time&_order=asc,asc` |
| Paginate | `/patients?_page=1&_limit=10`  (total in `X-Total-Count` header) |
| Limit | `/doctors?_limit=4` |
| Include parent record | `/appointments?_expand=doctor&_expand=department` |

---

## 4. Business actions (custom endpoints)

### Doctors & appointments
| Method | Endpoint | Body | Who | What it does |
|---|---|---|---|---|
| GET | `/doctors/{id}/slots?date=YYYY-MM-DD` | – | public | Available time slots for that day |
| POST | `/appointments` | `{ "doctorId", "date", "time", "type": "in-person\|video", "reason", "symptoms"?: [], "patientId"? (admin) }` | patient, admin | Books the slot, gives a token number, creates an invoice. `409` if the slot is taken |
| POST | `/appointments/{id}/cancel` | `{ "reason"? }` | owner, staff | Cancels; unpaid invoice → cancelled, paid → refunded. Patients: ≥ 2 h before |
| POST | `/appointments/{id}/reschedule` | `{ "date", "time" }` | owner, admin | Moves to a new free slot |
| POST | `/appointments/{id}/status` | `{ "status": "confirmed\|checked-in\|no-show" }` | doctor, admin | Front-desk status change |
| POST | `/appointments/{id}/complete` | `{ "diagnosis", "symptoms": [], "notes", "vitals": {}, "followUpDate"?, "medications": [ {name,dosage,frequency,duration,instructions} ], "labTestIds": [] }` | doctor, admin | Finishes the consultation: creates the medical record, prescription and lab orders |

### Billing
| Method | Endpoint | Body | Who | What it does |
|---|---|---|---|---|
| POST | `/invoices/{id}/pay` | `{ "method": "upi\|card\|netbanking\|insurance\|cash" }` | owner, admin | Simulated payment; confirms a pending appointment (`cash` admin only) |
| POST | `/invoices` | `{ "patientId", "items": [ {description, category, quantity, unitPrice} ], "discount"?, "notes"? }` | admin | New invoice (GST + insurance calculated) |
| POST | `/invoices/{id}/void` | `{ "reason"? }` | admin | Cancel an unpaid invoice |

### Lab
| Method | Endpoint | Body | Who |
|---|---|---|---|
| POST | `/labReports/book` | `{ "labTestIds": [], "collectionDate"?, "homeCollection"?: bool, "patientId"? (admin) }` | patient, admin |
| POST | `/labReports/{id}/collect` | – | doctor, admin |
| POST | `/labReports/{id}/results` | `{ "results": [ {parameter, value, unit, range, flag: "normal\|high\|low\|critical"} ], "remarks"? }` | doctor, admin |

### Prescriptions & reviews
| Method | Endpoint | Body | Who |
|---|---|---|---|
| POST | `/prescriptions/{id}/refill` | `{ "note"? }` | patient (own) |
| POST | `/prescriptions/{id}/refill-decision` | `{ "approved": true\|false, "note"? }` | doctor, admin |
| POST | `/reviews` | `{ "appointmentId", "rating": 1-5, "comment"? }` | patient (completed visit, once) |

### Admissions (in-patient)
| Method | Endpoint | Body | Who |
|---|---|---|---|
| POST | `/admissions` | `{ "patientId", "roomId", "doctorId", "reason" }` | admin |
| POST | `/admissions/{id}/discharge` | `{ "dischargeSummary", "items"?: [ … ] }` | admin — generates the final bill |

### Support & notifications
| Method | Endpoint | Body | Who |
|---|---|---|---|
| POST | `/supportTickets` | `{ "subject", "category", "priority": "low\|medium\|high", "message" }` | patient |
| POST | `/supportTickets/{id}/messages` | `{ "text" }` | owner, staff |
| POST | `/supportTickets/{id}/status` | `{ "status": "open\|in-progress\|resolved\|closed" }` | staff (patient: close only) |
| POST | `/notifications/mark-all-read` | – | logged in |

### Patients & dashboard
| Method | Endpoint | Body | Who |
|---|---|---|---|
| POST | `/patients` | same as register + `"createAccount": bool, "password"?` | admin (walk-in registration) |
| GET | `/stats` | – | doctor, admin — dashboard numbers |
| GET | `/health` | – | public — server check |

---

## 5. Errors

All errors return JSON `{ "message": "…" }`:

| Status | Meaning |
|---|---|
| 400 | Invalid input (message says which field) |
| 401 | Not logged in / wrong password / session expired |
| 403 | Logged in, but not allowed |
| 404 | Not found |
| 409 | Conflict — slot already booked, email exists, already reviewed |

---

## 6. Quick test with curl

```bash
# 1. login
curl -X POST http://localhost:4000/api/auth/login -H "Content-Type: application/json" -d "{\"email\":\"patient@hms.com\",\"password\":\"patient123\"}"

# 2. use the token
curl http://localhost:4000/api/appointments?_expand=doctor -H "Authorization: Bearer PASTE_TOKEN"

# public data, no token needed
curl http://localhost:4000/api/doctors
curl "http://localhost:4000/api/doctors/9/slots?date=2026-12-10"
```

Or import **`docs/CarePlus-HMS.postman_collection.json`** into Postman — the *Login* requests save the token automatically.
