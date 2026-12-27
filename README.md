# Eventify — College Event Management System

Full-stack **React + Vite + Tailwind CSS + Node.js + Express + MongoDB + JWT** campus event & participant management platform.

---

## Features

- **JWT Authentication & Role-Based Access Control (RBAC)**
  - Secure password hashing with `bcryptjs` and stateless JWT sessions (`GET /api/auth/me`, `POST /api/auth/login`, `POST /api/auth/register`).
  - Public signup creates `student` accounts only; admin privileges are enforced on the server for admin-only routes.
- **Events Management (Admin)**
  - Create, edit, inspect, and safely delete campus events (`Open`, `Closed`, `Cancelled`, `Completed`).
  - Configure registration workflow per event (`individual`, `team`, or `both`), min/max team size, deadlines, team name requirement, multi-team allowance, and required participant fields.
- **Multi-Step Individual & Team Registration (Student)**
  - Interactive 4-step registration wizard with participant pre-fill, duplicate email/USN checks within teams, team-size validation, and live participant-based seat capacity enforcement.
  - Registration history, pass cancellation with automatic seat release, and verified digital certificates.
- **Cryptographic QR Digital Event Passes**
  - Approving a registration automatically issues an Eventify Digital Entry Pass (`PASS-YYYY-XXXX`) backed by a 256-bit random token stored as a SHA-256 hash in MongoDB (zero PII encoded inside the QR code).
  - Students view passes in **My Event Passes** (`/student/passes`) and on the Student Dashboard, including team rosters and **Print / Save as PDF** + QR PNG export.
  - Admins monitor pass state (`active`, `used`, `revoked`), revoke or reissue tokens, and verify passes at the gate (`POST /api/passes/verify`) with cross-event mismatch protection and per-member team check-in.
- **Registration Review, Attendance & Certificates (Admin)**
  - Approve, reject, mark pending, or cancel registrations with live occupancy recalculation, CSV export, participant attendance check-in (`present` / `checked-in` / `absent`), and certificate issuance.
- **Live Notifications, Email Alerts & Reminder Scheduler**
  - Sticky navbar notification bell + full paginated Notification Center (`/notifications`) with read/unread state, clickable deep links (`actionUrl`), and configurable optional notification preferences (locking essential registration, pass, cancellation, and security alerts).
  - HTML email delivery via `nodemailer` SMTP (`EMAIL_ENABLED`, `SMTP_*` env vars) with duplicate suppression and explicit delivery status tracking (`sent` / `skipped` / `failed`).
  - Timezone-aware background reminder scheduler (`REMINDER_WINDOWS_HOURS=24,1`) using MongoDB unique locks (`ReminderDispatch`) to deliver deduplicated reminders only to eligible approved participants.
- **Attendance-Verified Certificate System & Public Verification**
  - Strict eligibility checks: requires an `approved` registration and valid attendance (`present` or `checked-in`), evaluating team members individually (or explicit admin manual exception with logged reason).
  - Backend **A4 Landscape PDF** generation (`pdfkit` + embedded verification `qrcode`) with protected download validation, revoke/reissue audit history, and bulk generation on **Certificate Management** (`/admin/certificates`).
  - Students preview and download certificates grouped by event in **My Certificates** (`/student/certificates`), and anyone can verify credential authenticity at the public `/verify-certificate/:certificateCode` page without exposing private student contact data.
- **AI-Powered Personalized Event Recommendations**
  - Configurable backend LLM integration (`LLM_ENABLED`, `LLM_API_URL`, `LLM_API_KEY`, `LLM_MODEL`) with strict validation against real MongoDB events (prevents hallucinations), MongoDB response caching (`RecommendationLog`), and deterministic rule-based fallback.
  - Student **Recommended for You** dashboard section with human-readable explanations, wishlist saving, deadline & seat availability, registration CTA, and interactive **Update Interests & Skills** settings (`PATCH /api/auth/profile`).
  - Privacy-safe admin engagement analytics (`GET /api/recommendations/analytics`) summarizing category popularity, recommendation impressions, clicks, and wishlist saves.
- **AI-Assisted Team Matching, Invitations & Team Formation**
  - Opt-in student **Team-Matching Profile** (`TeamProfile`) keeping emails, phone numbers, and USNs private from other students while matching complementary skills, shared interests/topics, distinct preferred roles, availability, and department/academic year.
  - Explicit in-app team invitations (`TeamInvitation` — accept/reject consent required; duplicate and conflicting team memberships blocked) and forming teams (`TeamFormation`) with leader finalization directly into official `Registration` records enforcing `minTeamSize`/`maxTeamSize`.
  - Admin **Teams Monitor** inside Registration Management displaying registered teams, forming/incomplete teams, leader/member details, and team-size rule compliance.
- **Safe `localStorage` Migration**
  - Automatically detects legacy `eventify_events` and `eventify_registrations` data in browser `localStorage` and lets Admins import it idempotently into MongoDB without deleting or overwriting existing records.

---

## Project Structure

```text
eventttt/
├── .env.example
├── package.json
├── scripts/
│   └── dev.mjs                   # Full-stack launcher (Express API + Vite)
├── vite.config.js                # Proxies /api -> http://localhost:5001
├── src/
│   ├── components/
│   │   ├── AttendanceCertificatesModal.jsx
│   │   ├── CertificatePreviewModal.jsx
│   │   ├── DeleteEventModal.jsx
│   │   ├── DigitalEventPassCard.jsx
│   │   ├── EventCard.jsx
│   │   ├── EventDetailsModal.jsx
│   │   ├── EventFormModal.jsx
│   │   ├── EventPassModal.jsx
│   │   ├── Layout.jsx
│   │   ├── Navbar.jsx            # Notifications dropdown + profile & logout
│   │   ├── ParticipantFieldsGroup.jsx
│   │   ├── PassVerificationModal.jsx
│   │   ├── ProtectedRoute.jsx
│   │   ├── QrCodeDisplay.jsx
│   │   ├── RegistrationDetailsModal.jsx
│   │   ├── RegistrationModal.jsx
│   │   ├── Sidebar.jsx
│   │   ├── StatsCard.jsx
│   │   ├── StudentInterestsModal.jsx
│   │   └── Toast.jsx
│   ├── context/
│   │   └── AuthContext.jsx       # JWT session restore, login, register, logout
│   ├── data/
│   │   └── initialData.js
│   ├── pages/
│   │   ├── AdminAttendancePage.jsx
│   │   ├── AdminCertificatesPage.jsx
│   │   ├── AdminDashboard.jsx    # MongoDB analytics + localStorage import banner
│   │   ├── AttendanceScannerPage.jsx
│   │   ├── EventDetails.jsx      # Event details + Team Matching Board
│   │   ├── EventsPage.jsx
│   │   ├── FindMyTeamPage.jsx
│   │   ├── LoginPage.jsx         # Sign In + Student Sign Up + Demo fill
│   │   ├── ManageEvents.jsx
│   │   ├── ManageRegistrations.jsx
│   │   ├── MyCertificatesPage.jsx
│   │   ├── MyEventPassesPage.jsx
│   │   ├── MyRegistrationsPage.jsx
│   │   ├── NotificationsPage.jsx
│   │   ├── StudentDashboard.jsx
│   │   ├── UnauthorizedPage.jsx
│   │   └── VerifyCertificatePage.jsx
│   └── services/
│       ├── api.js                # Axios client + Bearer token & 502 error handling
│       ├── eventService.js       # Async API wrappers + seat/participant helpers
│       └── storage.js            # Session & non-destructive legacy migration helpers
└── server/
    ├── .env.example
    ├── package.json
    ├── tests/                    # Node built-in test runner suites (8 files, 24 tests)
    │   ├── api.test.js
    │   ├── attendance.test.js
    │   ├── audit.test.js
    │   ├── certificates.test.js
    │   ├── notifications.test.js
    │   ├── passes.test.js
    │   ├── recommendations.test.js
    │   └── teamMatching.test.js
    └── src/
        ├── app.js
        ├── server.js
        ├── config/
        │   ├── db.js
        │   └── env.js
        ├── controllers/
        ├── middleware/
        │   ├── authMiddleware.js
        │   ├── errorMiddleware.js
        │   ├── roleMiddleware.js
        │   └── securityMiddleware.js
        ├── models/
        │   ├── Attendance.js
        │   ├── Certificate.js
        │   ├── Event.js
        │   ├── EventPass.js
        │   ├── Notification.js
        │   ├── RecommendationLog.js
        │   ├── RecommendationMetric.js
        │   ├── Registration.js
        │   ├── ReminderDispatch.js
        │   ├── TeamFormation.js
        │   ├── TeamInvitation.js
        │   ├── TeamProfile.js
        │   ├── TeamRequest.js
        │   └── User.js
        ├── routes/
        ├── services/
        └── utils/
            ├── apiResponse.js
            ├── seed.js
            └── validators.js
```

---

## Quick Setup (Beginner-Friendly)

### 1. Prerequisites
- **Node.js** 18+ (or 20+)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas URI

### 2. Configure Environment Variables
Copy the example environment files and customize secrets:

```bash
cp .env.example .env
cp server/.env.example server/.env
```

Update `server/.env` with your MongoDB connection string and a strong `JWT_SECRET`.

### 3. Install Dependencies

```bash
npm install
npm --prefix server install
```

### 4. Run Backend & Frontend

Single-command startup (launches the Express API on port `5001` automatically if not already running, then Vite on port `5173`):
```bash
npm run dev
```

Or run them in two separate terminals:
```bash
npm run dev:server   # Backend API on port 5001
npm run dev:client   # React + Vite on port 5173
```

Open `http://localhost:5173` in your browser. When `SEED_DEMO_DATA=true` and the database is empty, sample events and demo accounts are created automatically:
- **Student:** `student@eventify.com` / `student123`
- **Admin:** `admin@eventify.com` / `admin123`

---

## Running Tests & Quality Checks

```bash
# Backend integration & security tests (8 suites / 24 tests)
npm run test:server

# Frontend lint & production build
npm run lint
npm run build
```

---

## API Endpoints Reference

| Group | Method & Path | Access | Description |
| :--- | :--- | :--- | :--- |
| Health | `GET /api/health` | Public | API health status |
| Auth | `POST /api/auth/register` | Public | Register a new `student` account & issue JWT |
| Auth | `POST /api/auth/login` | Public | Authenticate user & issue JWT |
| Auth | `GET /api/auth/me` | Authenticated | Fetch current user profile from JWT |
| Auth | `PATCH /api/auth/profile` | Authenticated | Update student interests, skills, department, academic year |
| Recommendations | `GET /api/recommendations` | Student | Get cached or fresh AI/rule-based recommendations with explanations |
| Recommendations | `POST /api/recommendations/wishlist/:eventId` | Student | Save/unsave event in wishlist |
| Recommendations | `POST /api/recommendations/explore` | Student | Record explored category signal |
| Recommendations | `POST /api/recommendations/click/:eventId` | Student | Track recommendation click engagement |
| Recommendations | `GET /api/recommendations/analytics` | Admin | Aggregate category popularity & recommendation engagement (no PII) |
| Events | `GET /api/events` | Public | List campus events (supports filters) |
| Events | `GET /api/events/:id` | Public | Get event by ID or legacy ID |
| Events | `POST /api/events` | Admin | Create new event with team/field rules |
| Events | `PUT /api/events/:id` | Admin | Update event configuration |
| Events | `DELETE /api/events/:id` | Admin | Delete event (blocked if active registrations exist unless `?force=true`) |
| Registrations | `GET /api/registrations/my` | Student | List student's own registrations |
| Registrations | `GET /api/registrations/admin` | Admin | List all registrations with filters |
| Registrations | `POST /api/registrations/event/:eventId` | Student | Submit individual or team registration (server sets `pending`) |
| Registrations | `GET /api/registrations/:id` | Owner / Admin | Fetch full registration details |
| Registrations | `PATCH /api/registrations/:id/status` | Admin | Approve, reject, cancel, or mark pending |
| Registrations | `PATCH /api/registrations/:id/cancel` | Student Owner | Cancel own active registration & free seats |
| Analytics | `GET /api/analytics/admin` | Admin | Real-time dashboard KPIs & charts |
| Migration | `POST /api/migrate/local-storage` | Admin | Safe idempotent import from browser `localStorage` |
| Notifications | `GET /api/notifications` | Authenticated | Paginated user notifications (`page`, `limit`, `unreadOnly`, `category`) & unread count |
| Notifications | `GET /api/notifications/preferences` | Authenticated | Read optional user preferences & locked critical alert rules |
| Notifications | `PATCH /api/notifications/preferences` | Authenticated | Update optional notification preferences |
| Notifications | `PATCH /api/notifications/:id/read` | Owner | Mark notification as read |
| Notifications | `PATCH /api/notifications/read-all` | Authenticated | Mark all user notifications as read |
| Notifications | `POST /api/notifications/reminders/run` | Admin | Manually trigger background reminder dispatch cycle |
| Event Passes | `GET /api/passes/my` | Student | List student's digital passes for approved registrations |
| Event Passes | `GET /api/passes/registration/:registrationId` | Owner / Admin | Get pass details or QR payload for an approved registration |
| Event Passes | `POST /api/passes/registration/:registrationId/revoke` | Admin | Revoke an event pass immediately |
| Event Passes | `POST /api/passes/registration/:registrationId/reissue` | Admin | Rotate QR token hash & reissue pass |
| Event Passes | `POST /api/passes/verify` | Admin / Organizer | Server-verify QR token for target event & check in individual/team members |
| Attendance | `GET /api/attendance/dashboard` | Admin / Organizer | Filtered attendance metrics & participant roster |
| Attendance | `GET /api/attendance/export` | Admin / Organizer | Export filtered attendance records as CSV |
| Attendance | `GET /api/attendance/event/:eventId` | Admin / Organizer | Fetch event roster & attendance statuses |
| Attendance | `POST /api/attendance/event/:eventId` | Admin / Organizer | Manually record attendance with required audit reason |
| Certificates | `GET /api/certificates/verify/:certificateCode` | Public | Verify credential validity & status (minimum public fields only) |
| Certificates | `GET /api/certificates/my` | Student | List student's certificates |
| Certificates | `GET /api/certificates/:certificateId/pdf` | Owner / Admin | Download server-generated A4 PDF certificate |
| Certificates | `GET /api/certificates/event/:eventId` | Admin | List certificates issued for an event |
| Certificates | `GET /api/certificates/event/:eventId/overview` | Admin | View eligibility matrix, attendance status & audit history |
| Certificates | `POST /api/certificates/event/:eventId` | Admin | Issue individual certificate (attendance or logged exception) |
| Certificates | `POST /api/certificates/event/:eventId/bulk` | Admin | Bulk generate certificates for eligible attended participants |
| Certificates | `POST /api/certificates/:certificateId/revoke` | Admin | Revoke a certificate with mandatory reason |
| Certificates | `POST /api/certificates/:certificateId/reissue` | Admin | Rotate certificate ID & reissue active certificate |
| Team Finder | `GET /api/team-requests/event/:eventId` | Authenticated | List open team matching posts for an event |
| Team Finder | `POST /api/team-requests/event/:eventId` | Student | Create a team/teammate request post |
| Team Finder | `PATCH /api/team-requests/:id/status` | Owner / Admin | Update request status (`open`, `matched`, `closed`) |
| Team Finder | `DELETE /api/team-requests/:id` | Owner / Admin | Delete a team matching post |
| Team Matching | `GET / PUT / DELETE /api/team-matching/profile` | Student | Manage opt-in teammate discovery profile (privacy-safe) |
| Team Matching | `GET /api/team-matching/suggestions/:eventId` | Student | Get AI/rule-ranked compatible teammates for a team event |
| Team Matching | `GET /api/team-matching/my-teams` | Student | List student's forming/registered teams and sent/received invitations |
| Team Matching | `POST /api/team-matching/teams` | Student | Create a forming team for a team-enabled event |
| Team Matching | `POST /api/team-matching/invitations` | Team Leader | Send an in-app invitation to an opted-in student |
| Team Matching | `PATCH /api/team-matching/invitations/:invitationId/respond` | Recipient | Accept or reject a pending team invitation |
| Team Matching | `POST /api/team-matching/teams/:teamId/leave` | Member | Leave a forming team before registration finalization |
| Team Matching | `POST /api/team-matching/teams/:teamId/finalize` | Team Leader | Finalize forming team into an official event registration |
| Team Matching | `GET /api/team-matching/admin/teams` | Admin | Monitor registered teams, incomplete teams & team-size compliance |

---

## Database Setup Instructions (MongoDB)

1. **Start MongoDB**:
   - **Local (Homebrew on macOS):** `brew services start mongodb-community` (default URI: `mongodb://127.0.0.1:27017/eventify`).
   - **MongoDB Atlas:** Create a free M0 cluster, whitelist your IP, create a database user, and paste the `mongodb+srv://...` connection string into `server/.env` as `MONGODB_URI`.
2. **Schema Indexes & Seeding**:
   - Mongoose automatically creates compound and single-field indexes (`events`, `registrations`, `attendances`, `eventpasses`, `certificates`, `notifications`, `teamprofiles`, `teamformations`, `teaminvitations`) on connection via `connectDatabase()`.
   - When `SEED_DEMO_DATA=true` and the `users` / `events` collections are empty, `seedDatabaseIfEmpty()` populates demo users (`student@eventify.com`, `admin@eventify.com`) and sample campus events on server boot.

---

## Security Controls Summary

- **Authentication & RBAC:** `bcryptjs` password hashing, signed JWT (`Authorization: Bearer <token>`) with `401` on invalid/expired tokens, and strict `authorizeRoles(...)` middleware preventing students from calling admin/organizer endpoints (`403`) and scoping organizers strictly to `managedEventIds`.
- **Input & Injection Defense:** Global `sanitizeInputs` strips `$`-prefixed and dotted NoSQL operator keys from `req.body`, `req.query`, and `req.params`; server-side validation enforces capacity limits, deadlines, and non-forgeable initial registration status (`pending`).
- **Atomic Concurrency:** Conditional MongoDB `$expr` capacity reservation in `registrationService` and `teamMatchingService`, plus atomic conditional check-in updates in `passService` and `attendanceService` to eliminate race-condition overbooking and duplicate check-ins.
- **Cryptographic QR Passes & Public Verification:** 256-bit random pass tokens stored strictly as SHA-256 hashes (`tokenHash`); raw PII is omitted from QR payloads and public `/api/certificates/verify/:code` responses.
- **Rate Limiting & HTTP Headers:** Security response headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`) and sliding-window rate limiters on `/api/auth/*`, `/api/passes/verify`, `/api/certificates/verify`, and `/api/recommendations`.

---

## Manual QA Test Checklist

1. **Auth & Security:** Register a new student account, sign in, verify wrong password returns `401`, and verify accessing `/admin` or `/admin/scanner` as a student redirects to `/unauthorized`.
2. **Recommendations & Interests:** Open `/student`, update interests/skills via **Update Interests**, confirm **Recommended for You** updates with human-readable reasons, and verify events can be saved to Wishlist.
3. **Individual & Team Registration:** Submit an individual registration and a multi-step team registration; verify duplicate USN/email within a team, invalid capacity, or expired deadlines are rejected.
4. **Find My Team:** Opt in on `/student/find-team` with two student accounts, view explainable match scores, create a team, send/accept an invitation, and finalize team registration before deadline.
5. **Approval & QR Pass:** Log in as Admin, approve the registration on `/admin/registrations`, verify pass status switches to `active`, and confirm the student sees the QR ticket and printable view on `/student/passes`.
6. **Notifications & Email:** Confirm unread badge increments in the navbar bell for registration submission, approval, pass issuance, and certificate issuance; verify read/mark-all-read persistence on `/notifications`.
7. **Organizer QR Scan & Team Attendance:** Sign in as Admin/Organizer on `/admin/scanner`, scan or paste the QR pass token for a single team member, verify only that member becomes `checked-in`, and test re-scanning (duplicate warning) or scanning under the wrong event (mismatch error).
8. **Certificates & Verification:** Generate individual/bulk certificates on `/admin/certificates` for attended participants, confirm absent members are blocked unless an audited manual exception reason is entered, download A4 PDF on `/student/certificates`, revoke a certificate, and verify `/verify-certificate/:code` reflects `valid` then `revoked`.

---

## Incomplete or Optional Features

- **Outbound Email Delivery (SMTP):** Disabled by default (`EMAIL_ENABLED=false`) so local setups work without third-party SMTP secrets; set real `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_ENABLED=true` in `server/.env` to deliver live emails.
- **LLM AI Enhancement:** Disabled by default (`LLM_ENABLED=false`) and safely falls back to the explainable rule-based scoring engine for event recommendations and teammate matching unless `LLM_ENABLED=true` and `LLM_API_KEY` are supplied.
- **Cloud File Upload for Event Banners:** Event creation accepts external or bundled image URLs rather than hosting binary image uploads via S3/Cloudinary.
- **Admin UI to Promote Organizers:** Scoped `organizer` accounts (`role: 'organizer'`, `managedEventIds`) are supported end-to-end in the API and UI, and are currently provisioned via database/seed configuration rather than a dedicated Admin user-management screen.
