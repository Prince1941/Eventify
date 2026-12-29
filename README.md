<div align="center">

# 🎟️ Eventify — College Event Operating System

**Turn messy Google Forms, lost QR screenshots, and Excel attendance sheets into one sleek full-stack campus platform.**

[![React + Vite](https://img.shields.io/badge/Frontend-React_%2B_Vite_%2B_Tailwind-4f46e5?style=flat-square)](https://react.dev)
[![Node + Express](https://img.shields.io/badge/Backend-Node.js_%2B_Express_5-10b981?style=flat-square)](https://expressjs.com)
[![MongoDB](https://img.shields.io/badge/Database-MongoDB_%2B_Mongoose-059669?style=flat-square)](https://www.mongodb.com)
[![Tests](https://img.shields.io/badge/Backend_Suite-52%2F52_Passing_(16_Suites)-22c55e?style=flat-square)](#-testing--quality-checks)

</div>

---

## ✨ Why Eventify?

Every college fest starts with ambition and ends up buried in fragmented spreadsheets: broken registration links, fake phone numbers (`1234567890`), unverified college names (`"ABC Colg"` vs `"A.B.C. College"`), proxy attendance at the auditorium gate, and manual certificate typing at 2 AM.

**Eventify fixes the entire lifecycle end-to-end.** From the moment a student signs up with their verified Indian college and strong password, to scanning cryptographic QR tickets at the venue door, to downloading an A4 verification-ready PDF certificate — everything talks to MongoDB in real time.

```mermaid
flowchart LR
    A["🎓 Student Sign Up<br/>(AISHE Directory + Live Password Meter)"] --> B["🔍 Discover Events & Waitlist<br/>(AI Picks + Personal Calendar)"]
    B --> C["👥 Solo / Team Registration<br/>(+ Team Finder Invites)"]
    C --> D["✅ Admin Approval<br/>(Atomic Capacity + Notifications)"]
    D --> E["🎟️ SHA-256 QR Digital Pass<br/>(Print / PDF + Per-Member IDs)"]
    E --> F["📷 Live Gate QR Scan<br/>(No Duplicate Scans!)"]
    F --> G["🏆 Leaderboard, Badges & 📄 Verified A4 PDF Certificate"]
```

---

## 🚀 What's Inside?

### 🏫 1. Smart Indian College Directory (71,615 Official AISHE Institutions)
- **All 36 States & Union Territories**: Searchable State/UT selector → State-filtered City/District selector → debounced (`>= 2` char) partial & case-insensitive autocomplete (even handles AISHE dots like `R.V.` matching `rv`).
- **Real Open Data, Zero Made-Up Records**: Powered by [server/data/aishe-colleges.ndjson.gz](server/data/aishe-colleges.ndjson.gz), extracted from official Ministry of Education AISHE data (`dashboard.aishe.gov.in` via `arpitagarwala/indian-institutions-data`) with `colleges:import` idempotent CLI updates.
- **Unlisted College Safety Net**: Students can click **"My college is not listed – Add manually"** (`custom_pending`) without blocking signup; duplicate city suggestions help avoid clutter, and identical pending names automatically merge onto one queue entry.
- **Instant Admin Alerts**: Brand-new custom submissions immediately fire a deduplicated **`New College Submitted`** (`COLLEGE_SUBMISSION`) notification in MongoDB + the Admin Dashboard with direct **`Review College`** deep links to Approve, Reject (with mandatory reason), or Merge into an existing verified college.

### 🔐 2. Real Input Validation & Account Security
- **Strict Indian Mobile Validation**: Rejects `<10` / `>10` digits, numbers starting with `0–5`, letters, spaces, and symbols (`/^[6-9]\d{9}$/`) on both React forms and Express APIs (signup, profile editing, event & team registrations).
- **Live Password Strength Meter**: Tracks 5 rules in real time (`A–Z`, `a–z`, `0–9`, special character, `8+` chars) with color-coded `Weak` / `Medium` / `Strong` bars, checklist ticks, show/hide toggles, authenticated Change Password, and tokenized Forgot/Reset Password — while keeping existing legacy login accounts working smoothly.
- **Zero-Trust RBAC & Production Hardening**: `bcryptjs` hashing, JWT auth, server-assigned statuses, NoSQL `$`-key sanitization, sliding-window rate limiters, audit trails (`AuditLog` & `CollegeAuditLog`), and production startup guards (blocking weak `JWT_SECRET` and demo logins when `NODE_ENV=production`).

### 🎟️ 3. Events, Passes, Attendance & Certificates
- **Flexible Registration Engine**: Individual, team, or hybrid events with custom min/max team sizes, deadlines, custom fields, and atomic MongoDB seat locking.
- **Cryptographic QR Passes**: Admin approval issues a `PASS-YYYY-XXXX` ticket backed by a 256-bit random token stored strictly as a SHA-256 hash in MongoDB (zero personal data inside QR codes).
- **Live Camera QR Attendance Scanner**: Mobile-friendly scanner with duplicate-scan protection, cross-event mismatch blocking, per-member team check-in, and auditable manual overrides.
- **Tamper-Proof A4 PDF Certificates**: Server-generated via `pdfkit` + verification `qrcode`, strictly gated by verified attendance (or logged admin exceptions), with public `/verify-certificate/:code` verification.

### 🌟 4. Campus Engagement, AI Assistants & Enterprise Admin
- **Campus Life Suite**: Venue Booking & conflict-free buffers, Smart Waitlists (never splits teams), Personal `.ics` Calendar with conflict alerts, Targeted Announcements, Wishlist reminders, and verified-attendee Ratings & Feedback.
- **Gamification & Volunteering**: Attendance-verified Leaderboards (overall, department, year, monthly, semester + privacy controls), auto-unlocked Achievement Badges, and Volunteer shift rosters with verified service hours & certificates.
- **AI Suite (With Deterministic Fallbacks)**: Conversational Eventify AI Assistant (`/assistant`), Feedback Sentiment Analyzer, Historical Popularity Predictor, Schedule Conflict Optimizer, Personalized Recommendations, and Privacy-Safe AI Team Matching (`/student/find-team`).
- **Enterprise Admin Command Center**: 8-chart Advanced Analytics, idempotent Bulk Operations with retry/CSV export, immutable Activity Logs, and Department-wise Reports.

### ✨ 5. Interactive 3D & Motion UI Experience (Accessibility-First)
- **3D Landing Hero & Scroll Parallax (`LandingPage`, `HeroEventScene`)**: Lazy-loaded React Three Fiber + Drei 3D showcase (`three`) with floating ticket/calendar/star geometry, mouse parallax, scroll-linked depth layers, Light/Dark mode support, and automatic static fallback when WebGL is disabled, `prefers-reduced-motion` is active, or on small mobile screens.
- **3D Event Discovery & Spotlight Carousel (`EventCard`, `FeaturedEventsCarousel`)**: Pointer-tracking 3D tilt and soft radial glare on event cards plus an interactive perspective **Featured Campus Spotlight** carousel with keyboard arrow and touch swipe support.
- **3D Flip Digital QR Tickets & Registration Confirmation (`DigitalEventPassCard`, `RegistrationModal`)**: Front face displays event, venue, student/team details, and approval status; flipping reveals the flat high-contrast scannable `EVTIFY-PASS:` QR code, ticket reference, and check-in instructions—paired with a **Flat View** toggle and Motion 3D registration success reveal.
- **Dashboards & AI Visuals (`AnimatedBadgeEmblem`, `AdminCapacityScene`, `AiOrbScene`)**: Tactile floating 3D achievement badges, animated KPI counters, live 3D seat-utilization ring on the Admin Dashboard, and stateful `idle` / `processing` / `responding` AI Assistant orb.

---

## 🛠️ Quick Start (Up & Running in 5 Minutes)

### Prerequisites
- **Node.js** `18+` (or `20+`)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a **MongoDB Atlas** URI

### 1️⃣ Clone, Configure & Install
```bash
cp .env.example .env
cp server/.env.example server/.env

npm install
npm --prefix server install
```

### 2️⃣ Seed the Official AISHE College Directory (`71,615` Institutions)
```bash
npm --prefix server run colleges:import
```
*(Idempotent! Safe to re-run anytime, or pass `--file <path.csv>` / `--url <csv-url>` to refresh from newer AISHE exports. Note: AISHE `districtName` values are mapped as `city` across all 36 States & Union Territories.)*

### 3️⃣ Launch Full Stack (Backend `:5001` + Frontend `:5173`)
```bash
npm run dev
```
> Prefer two terminals? Run `npm run dev:server` and `npm run dev:client` separately.

Open **`http://localhost:5173`**! When `SEED_DEMO_DATA=true` in development and MongoDB has no users yet, Eventify seeds demo accounts:
- **Student:** `student@eventify.com` / `student123`
- **Admin:** `admin@eventify.com` / `admin123`

---

## 🧪 Testing & Quality Checks

```bash
# Run all 16 backend integration & security test suites (52 tests)
npm run test:server

# Lint & verify zero errors + optimized Vite production bundle
npm run lint
npm run build
```

---

## 📂 Repository Tour

```text
eventttt/
├── Dockerfile & .dockerignore       # Multi-stage Node 22 Alpine container + /api/health check
├── deploy/nginx.conf.example        # Production HTTPS TLS reverse-proxy config
├── BROWSER_QA_CHECKLIST.md          # Desktop & 375px mobile + real-device QR scanner QA guide
├── src/
│   ├── App.jsx                      # React.lazy route-level code splitting across all portals
│   ├── utils/validation.js          # Strict Indian phone regex + 5-rule password strength evaluator
│   ├── components/                  # EventCard, FeaturedEventsCarousel, DigitalEventPassCard, SmartCollegeSelector, three/*
│   ├── pages/                       # Landing, Student, Organizer, Admin, AI, Venue, College & Public pages
│   └── services/                    # Axios API client, college lookup client & storage helpers
└── server/
    ├── data/aishe-colleges.ndjson.gz # 71,615 deduplicated AISHE institutions (36 States & UTs)
    ├── scripts/                     # admin:create, email:test, db:backup, db:restore, colleges:import
    ├── tests/                       # 16 automated node:test integration & security suites (52 tests)
    └── src/
        ├── app.js & server.js       # Express 5 API + SPA dist/ serving + scheduler + env checks
        ├── models/                  # User, Event, Registration, College, CollegeSubmission, Attendance, Passes, Certificates, AI...
        ├── routes/ & controllers/   # Clean modular REST APIs under /api/*
        └── services/                # Business logic, QR hashing, PDF gen, SMTP, AI & analytics
```

---

<details>
<summary>📡 <strong>Full REST API Endpoints Reference (Click to expand)</strong></summary>

| Group | Method & Path | Access | Description |
| :--- | :--- | :--- | :--- |
| Health | `GET /api/health` | Public | API health status |
| Auth | `POST /api/auth/register`, `/login` | Public | Register `student` (Indian phone + strong password + college selection) & issue JWT |
| Auth Security | `POST /api/auth/forgot-password`, `/reset-password` | Public | Single-use hashed reset token + strong password reset |
| Profile & Security | `GET /api/auth/me`, `PATCH /profile`, `POST /change-password` | Authenticated | Profile updates (validated phone & college) + password rotation |
| College Directory | `GET /api/colleges/states`, `/cities`, `/search`, `/similar` | Public | 36 States/UTs, state cities, debounced autocomplete & duplicate check |
| College Admin | `GET/POST/PATCH /api/colleges/admin/colleges`, `GET /admin/submissions`, `POST .../approve\|reject\|merge`, `GET /admin/analytics` | Admin | Manage directory, verify/reject/merge submissions & view college-wise stats |
| Events | `GET /api/events`, `GET/POST/PUT/DELETE /api/events/:id` | Public / Admin | Campus events & team/field configuration |
| Registrations | `GET /api/registrations/my`, `/admin`, `POST /event/:eventId`, `PATCH /:id/status\|cancel` | Student / Admin | Solo & team registration, capacity locking & approval workflow |
| Passes & Scanner | `GET /api/passes/my`, `POST /verify`, `POST .../revoke\|reissue` | Student / Org / Admin | SHA-256 QR passes & atomic per-member check-ins |
| Attendance | `GET /api/attendance/dashboard\|export\|event/:eventId`, `POST /event/:eventId` | Admin / Organizer | Live check-in stats, CSV export & audited manual overrides |
| Certificates | `GET /api/certificates/verify/:code`, `/my`, `/:id/pdf`, `POST /event/:id\|bulk` | Public / Auth / Admin | A4 PDF certificates, public QR verification & revoke/reissue history |
| Notifications | `GET /api/notifications`, `PATCH /read\|read-all\|preferences`, `POST /reminders/run` | Auth / Admin | Real-time bell, college alerts, SMTP delivery & background reminders |
| Campus Modules | `/api/venues/*`, `/api/waitlist/*`, `/api/calendar/*`, `/api/announcements/*`, `/api/wishlist/*`, `/api/feedback/*` | Auth / Admin | Venues, smart waitlist, `.ics` calendar, announcements, wishlist & ratings |
| Engagement | `/api/gamification/*`, `/api/volunteers/*` | Auth / Admin | Attendance points leaderboard, badges & volunteer shift/certificate suite |
| AI & Team Finder | `/api/recommendations/*`, `/api/team-matching/*`, `/api/team-requests/*`, `/api/ai/*` | Auth / Admin | Personalized recommendations, opt-in team matcher & AI Assistant/Insights |
| Enterprise Admin | `/api/analytics/admin`, `/api/admin/analytics/advanced`, `/api/admin/bulk/*`, `/api/admin/audit-logs`, `/api/admin/reports/departments` | Admin | KPIs, bulk actions, immutable audit logs & department reports |

</details>

---

## ⚙️ Production Deployment & Operations Guide

### 1. Deployment Configuration (Unified Docker + Nginx TLS)
- **Containerized Build ([Dockerfile](Dockerfile))**: Multi-stage Node 22 Alpine image that compiles the Vite frontend (`dist/`) and runs Express (`server/src/server.js`) on port `5001` with a built-in `/api/health` Docker `HEALTHCHECK` and non-root execution.
- **Unified vs. Split Hosting**:
  - **Unified container**: `SERVE_CLIENT_DIST=true` (auto in production) serves `dist/` static assets + SPA fallback while routing `/api/*` to Express (`VITE_API_URL=/api`).
  - **Separate frontend host**: Build frontend with `VITE_API_URL=https://api.yourdomain.com/api` and set strict comma-separated `CLIENT_ORIGIN=https://app.yourdomain.com`.
- **Reverse Proxy & Network Isolation ([deploy/nginx.conf.example](deploy/nginx.conf.example))**: Terminate HTTPS/TLS at Nginx/Caddy/Cloudflare and proxy to `127.0.0.1:5001`. Never expose MongoDB (`27017`) publicly.
- **Production Secrets ([server/.env.production.example](server/.env.production.example))**: Startup strictly fails if `JWT_SECRET < 32` chars, `SEED_DEMO_DATA=true`, or `CLIENT_ORIGIN=*` in `NODE_ENV=production`; demo credentials return `403`.
- **Single-Instance Scaling Note**: `createRateLimiter` and `bookingLocks` use in-memory `Map` state — deploy as a single Node.js instance unless backed by Redis for multi-replica clusters.

### 2. Non-Demo Production Admin & Initial Data
```bash
ADMIN_NAME="Campus Admin" ADMIN_EMAIL="coordinator@college.edu" ADMIN_PASSWORD="<strong-password-min-10-chars>" npm --prefix server run admin:create
npm --prefix server run colleges:import
```

### 3. Email (SMTP) & Database Backup / Recovery
- **Verify SMTP**: Set `EMAIL_ENABLED=true` and `SMTP_*` variables, then run:
  ```bash
  npm --prefix server run email:test -- coordinator@college.edu
  ```
- **Automated Backups & Guarded Restores**:
  ```bash
  npm --prefix server run db:backup
  npm --prefix server run db:restore -- --file server/backups/<archive>.gz --uri mongodb://127.0.0.1:27017/eventify_staging --confirm-restore=YES
  ```
  `db:restore` refuses to overwrite without explicit confirmation flags (`--confirm-restore=YES`, plus `--target-production=CONFIRM` for production URIs).

### 4. Pre-Launch Manual QA Checklist
Run through [BROWSER_QA_CHECKLIST.md](BROWSER_QA_CHECKLIST.md) across Desktop & `375px` mobile viewports, including the live smartphone HTTPS camera scan test on `/admin/scanner`.

---

## ⚠️ Known Limitations & Optional Add-ons
- **Outbound Email (`EMAIL_ENABLED=false`) & LLM (`LLM_ENABLED=false`)**: Disabled by default so local setups run zero-config without third-party API keys; deterministic fallbacks handle recommendations and AI tools automatically.
- **Event Banner Uploads**: Event banners accept external URLs or bundled images rather than direct S3/Cloudinary binary uploads.
- **AISHE City Granularity**: Official AISHE CSV records expose `districtName` rather than small town/village names; admins can edit institution city labels anytime inside **College Management**.
