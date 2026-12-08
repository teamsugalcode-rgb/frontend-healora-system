# Healora — Frontend

Web app for **Healora**, a clinic management system and patient portal (*Your care, one login away*).

- **Patient Portal:** book, reschedule and cancel appointments; view prescriptions and released lab results with trend charts; manage your profile, allergies and notification preferences; download your data.
- **Doctor and Staff Console:** daily queue and check-in, appointments, patient records, consultations with vitals, e-prescriptions, lab orders and results, schedules.
- **Admin Module:** users, clinic settings, lab test catalog, reports with CSV/PDF export, data privacy requests, audit log.

The design uses a **pink, dark pink and white** theme. It works on screens from 360 px wide and up, and shows dates in Philippine time (UTC+8).
The interface is available in **English and Filipino**; use the language switch in the top bar.

## Tech stack

| Concern        | Technology |
|----------------|------------|
| Framework      | Next.js 14 (App Router), React 18, TypeScript |
| Styling        | Tailwind CSS (custom pink brand palette) |
| Server state   | TanStack Query |
| Client state   | Zustand (auth session, language) |
| HTTP           | Axios (automatic token refresh) |
| UI             | lucide-react icons, react-hot-toast |
| PDF and QR     | jsPDF, jspdf-autotable, qrcode (prescriptions, lab results, certificates, referrals, reports) |

The API lives in a separate repo: [backend-healora-system](../backend-healora-system/README.md).

---

## Requirements

| Tool | Version | Check with | Download |
|------|---------|------------|----------|
| Node.js | **20 or newer** (LTS recommended) | `node -v` | https://nodejs.org |
| npm | 10+ (comes with Node.js) | `npm -v` | — |
| Git | Any recent version | `git --version` | https://git-scm.com |
| Backend API | Running locally or deployed | open http://localhost:4000/api/health | [backend README](../backend-healora-system/README.md) |

Free port: **3000**. Supported browsers: the latest two versions of Chrome, Edge, Firefox and Safari.

---

## Installation

### 1. Start the database and the backend first

The frontend needs the API, and the API needs the database. Only the database runs in Docker.
Follow the [backend README](../backend-healora-system/README.md). In short, in a first terminal:

```powershell
cd backend-healora-system
Copy-Item .env.example .env
npm run db:up                  # PostgreSQL in Docker on port 5433
npm install
npm run prisma:push
npm run prisma:seed
npm run start:dev              # http://localhost:4000
```

### 2. Get the frontend (in a second terminal)

```powershell
git clone https://github.com/teamsugalcode-rgb/frontend-healora-system.git
cd frontend-healora-system
```

### 3. Create your environment file

```powershell
Copy-Item .env.example .env.local     # PowerShell
# cp .env.example .env.local          # macOS / Linux / Git Bash
```

### 4. Install dependencies

```powershell
npm install
```

### 5. Run the app

```powershell
npm run dev                           # http://localhost:3000
```

Open http://localhost:3000 and sign in with one of the demo accounts below.

---

## Demo accounts

Created by the backend seed (`npm run prisma:seed`). **For local development only.**

| Role | Email | Password | What to try |
|------|-------|----------|-------------|
| Patient | patient@healora.local | `Healora@12345` | Book an appointment, view prescriptions and lab results, edit your profile |
| Receptionist | reception@healora.local | `Healora@12345` | Register walk-ins, book for patients, confirm and check in, manage schedules |
| Nurse | nurse@healora.local | `Healora@12345` | Queue, record vitals |
| Doctor | dr.santos@healora.local | `Healora@12345` | Queue, consultations, prescriptions, lab orders, review and release results |
| Lab staff | lab@healora.local | `Healora@12345` | Lab worklist, enter results, upload reports |
| Admin | admin@healora.local | `Admin@12345` | Users, settings, lab tests, reports, audit log |

Doctors and admins must enter a **6-digit code** after their password (2FA). New patient accounts must verify with a code too.
In local development these codes are **printed in the backend terminal** (lines starting with `[DEV EMAIL]` or `[DEV SMS]`).

Anyone can check a printed prescription's QR code at `/verify/<code>`. That page confirms the prescription is valid without showing medical details.

---

## Pages by role

| Role | Pages |
|------|-------|
| Patient | Dashboard, Book appointment, My appointments, Prescriptions, Lab results, Profile, Notifications |
| Receptionist | Dashboard, Appointments, Queue, Patients, Schedules |
| Nurse | Dashboard, Queue, Appointments, Patients (vitals are entered from the visit) |
| Doctor | Dashboard, Queue, Appointments, Patients, Lab results, My schedule, consultation workspace (`/visits/:id`) |
| Lab staff | Dashboard, Lab worklist, Patients |
| Admin | Dashboard, Users, Appointments, Schedules, Lab tests, Reports, Audit log, Privacy requests, Settings |

Every signed-in user also has **Account** (change password, notification settings) and **Notifications**.

---

## Environment variables

| Variable | Description | Local default |
|----------|-------------|---------------|
| `NEXT_PUBLIC_API_URL` | Base URL of the backend API | `http://localhost:4000/api` |
| `NEXT_PUBLIC_TIMEZONE` | Time zone used to display dates and times | `Asia/Manila` |

`NEXT_PUBLIC_*` values are built into the browser bundle, so **never put secrets in them**.
After you change `.env.local`, restart `npm run dev`. For a production build, run `npm run build` again.

---

## Scripts

```powershell
npm run dev         # development server with hot reload: http://localhost:3000
npm run typecheck   # TypeScript check
npm run lint        # lint
npm run build       # production build
npm run start       # serve the production build
```

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| "Cannot reach the Healora server" | The backend isn't running, or `NEXT_PUBLIC_API_URL` is wrong. Open http://localhost:4000/api/health to check. |
| CORS error in the browser console | Add your frontend origin (for example `http://localhost:3000`) to `CORS_ORIGINS` in the backend `.env`, then restart the API. |
| Where is my 2FA or verification code? | In the backend terminal, unless SMTP/SMS is set up. |
| Signed out after a while | This is the inactivity timeout: 15 minutes for staff, 30 for patients. You get a warning first. |
| `Port 3000 is in use` | Run `npm run dev -- -p 3001`, and add `http://localhost:3001` to the backend's `CORS_ORIGINS`. |
| Env changes are ignored | Restart `npm run dev`. `NEXT_PUBLIC_*` values are read at startup. |
