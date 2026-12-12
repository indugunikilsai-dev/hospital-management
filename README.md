# CarePlus — Hospital Management System

A patient-centred hospital management system built with **React 19 + TypeScript + Vite** on the front end and a **json-server** REST API with custom business logic on the back end.

- **Patient portal**: find doctors, book appointments in live slots, pay bills, view records, prescriptions and lab reports, get support.
- **Staff console** (doctor / admin): run the OPD, complete consultations, lab workflow, billing desk, admissions and beds, refills, support desk.

---

## Quick start

```bash
npm install
npm run dev        # API on http://localhost:4000/api  +  web app on http://localhost:5173
```

Open http://localhost:5173 and sign in with a demo account (also one click on the login page):

| Role    | Email             | Password     |
|---------|-------------------|--------------|
| Patient | patient@hms.com   | patient123   |
| Doctor  | doctor@hms.com    | doctor123    |
| Admin   | admin@hms.com     | admin123     |

Every account has a simple password by role, stored as plain text in `server/db.json` so it's easy to read and edit. The API never returns it.

| Role | Accounts in `db.json` | Password |
|---|---|---|
| Patients (6) | `patients` + `users` — e.g. `aisha.khan@example.com`, `suresh.kumar@example.com` | `patient123` |
| Doctors (12) | `doctors` + `users` — `doctor@hms.com` (Dr. Meera Nair), others `firstname.lastname@hms.com` e.g. `arjun.mehta@hms.com` | `doctor123` |
| Admins (3) | `admins` + `users` — `admin@hms.com`, `billing@hms.com`, `reception@hms.com` | `admin123` |

`users` holds the login (email, password, role) and links to the profile through `patientId` / `doctorId` / `adminId`.

### Scripts

| Script            | What it does |
|-------------------|--------------|
| `npm run dev`     | Runs API and Vite dev server together (`concurrently`) |
| `npm run server`  | API only (`PORT=4000` by default; `API_DELAY=500` simulates latency) |
| `npm run client`  | Vite only (proxies `/api` → `localhost:4000`) |
| `npm run seed`    | Resets `server/db.json` with fresh demo data. **Stop the API first**, because the running server keeps the database in memory and will overwrite the file. |
| `npm run build`   | Type-checks and builds the SPA into `dist/` |
| `npm start`       | Builds, then serves API **and** the built app from one server on port 4000 |
| `npm run lint`    | ESLint |

Seed dates are relative to the day you run the seed, so there are always upcoming appointments, recent reports and so on. If `server/db.json` is missing, the server generates it on start.

---

## Project structure

```
server/
  server.js              json-server bootstrap: middleware order, router, SPA fallback, error handler
  seed.js                demo data generator  ->  server/db.json
  lib/helpers.js         repo (lowdb access), slot engine, invoice maths, HTTP errors, validation
  lib/security.js        password check, tokens, secret stripping
  middleware/auth.js     Bearer token -> req.user, role guards
  middleware/access.js   role-based access control for the generic REST routes
  routes/                auth, appointments, billing (+admissions), clinical (refills, lab, reviews),
                         support (+notifications, patient intake), stats
src/
  types/index.ts         TypeScript types for every entity
  api/client.ts          fetch wrapper (token, errors, paging via X-Total-Count)
  api/index.ts           typed service layer per resource
  context/, hooks/       AuthProvider, useAuth, useApi
  components/            layout, UI kit, SlotPicker, PayModal, InvoiceView, clinical views, charts
  pages/public/          Landing, Login, Register
  pages/patient/         Dashboard, FindDoctors, DoctorDetail, Appointments, MedicalRecords,
                         Prescriptions, LabReports, Billing, Support, Profile
  pages/staff/           Dashboard, Appointments, Patients, PatientDetail, Doctors, LabQueue,
                         Refills, Billing, Admissions, SupportDesk, Settings
  pages/shared/          Notifications
```

---

## The json-server backend

### Collections (`server/db.json`)

`hospital` (singular), `users`, `admins`, `sessions`, `patients`, `departments`, `doctors`, `appointments`, `medicalRecords`, `prescriptions`, `labTests`, `labReports`, `invoices`, `payments`, `rooms`, `admissions`, `reviews`, `notifications`, `supportTickets`.

All standard json-server features work under `/api`: filtering (`?status=paid`), operators (`_gte`, `_lte`, `_ne`, `_like`), full-text `q`, `_sort`/`_order` (multi-field), `_page`/`_limit` with `X-Total-Count`, and `_expand` for relations.

### Custom endpoints

| Method & path | Who | Purpose |
|---|---|---|
| `POST /api/auth/register` | public | Create patient record + login, returns token |
| `POST /api/auth/login` · `GET /api/auth/me` · `POST /api/auth/logout` | – | Session management (7-day Bearer tokens) |
| `POST /api/auth/change-password` | any | Change password, signs out other sessions |
| `GET /api/doctors/:id/slots?date=` | public | Live availability (schedule, lunch break, booked slots, past times) |
| `POST /api/appointments` | patient, admin | Book: validates the slot, blocks double-booking (409), issues a token number and an invoice |
| `POST /api/appointments/:id/cancel` | owner, staff | Cancel (2-hour cutoff for patients); voids the invoice or refunds the payment |
| `POST /api/appointments/:id/reschedule` | owner, admin | Move to another free slot, keeps a history |
| `POST /api/appointments/:id/status` | staff | Confirm / check-in / no-show |
| `POST /api/appointments/:id/complete` | staff | Consultation: creates the medical record, prescription and lab orders, and bills the lab tests |
| `POST /api/invoices/:id/pay` | owner, admin | Simulated payment; auto-confirms a pending appointment |
| `POST /api/invoices` · `/:id/void` | admin | Billing desk (GST + insurance coverage computed server-side) |
| `POST /api/labReports/book` | patient, admin | Self-booked lab tests (optional home collection) |
| `POST /api/labReports/:id/collect` · `/:id/results` | staff | Lab workflow; publishing results notifies the patient |
| `POST /api/prescriptions/:id/refill` · `/:id/refill-decision` | patient · staff | Refill requests |
| `POST /api/reviews` | patient | Rate a completed consultation (one per visit); updates the doctor's rating |
| `POST /api/supportTickets` · `/:id/messages` · `/:id/status` | patient / staff | Support conversations |
| `POST /api/notifications/mark-all-read` | any | – |
| `POST /api/admissions` · `/:id/discharge` | admin | Admit to a free room; discharge generates the final bill |
| `POST /api/patients` | admin | Walk-in registration (optional portal login) |
| `GET /api/stats` | staff | Dashboard metrics (scoped to the doctor for doctors) |

### Security model

- Passwords are plain demo passwords in `db.json` (by request, for simplicity) and are stripped from every API response.
- **Patients** only ever see their own data. List queries are force-filtered by `patientId`, single records are ownership-checked, and `_embed`, `_expand=patient` and nested routes are blocked so other patients' data can't leak through relations.
- **Doctors** can read clinical data and edit only their own records and profile. **Admins** have full access.
- Hard `DELETE` is disabled except for notifications and reviews, because json-server cascades deletes to dependent records. Doctors, patients and so on are deactivated instead.

> This is a demo backend. Payments are simulated and no card data is sent to the server. For production, replace json-server with a real database and payment gateway.
