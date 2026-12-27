# Eventify Browser & Mobile (`375px`) QA Checklist

Run every check on both **Desktop (`1280×800`)** and **Mobile (`375×812` DevTools responsive viewport)** against a running local/staging backend before going live. Verify **zero horizontal scrollbar** (`document.documentElement.scrollWidth <= window.innerWidth`) on every route.

---

### 1. Login & Registration (`/login`)
- [ ] Sign In & Student Sign Up tabs switch cleanly without clipping on `375px`.
- [ ] Production build (`npm run build` / `npm run preview`) hides Quick Fill Demo Account buttons.
- [ ] Invalid password returns readable inline error banner; valid login redirects cleanly by role (`/student`, `/admin`, or `/admin/scanner`).

### 2. Student Dashboard (`/student`)
- [ ] KPI cards stack cleanly in `1` column on `375px` and `3` columns on desktop.
- [ ] Quick navigation cards (Leaderboard, Badges, Volunteering), Eventify Assistant CTA, Recommended Events, and My Event Passes render with zero overlap.
- [ ] Navbar notification bell dropdown fits comfortably within `375px` width (`inset-x-3`) and closes on outside click.

### 3. Event Browsing & Individual Registration (`/events`, `/events/:eventId`)
- [ ] Search input, category chips, sort dropdown, and event cards wrap neatly on `375px`.
- [ ] Event Details hero banner, seat counts, registration rules, and Register button stay readable without horizontal overflow.
- [ ] Individual multi-step registration modal scrolls vertically inside mobile viewport (`375px`) and confirms registration.

### 4. Team Registration & AI Team Matching (`/events/:eventId`, `/student/find-team`)
- [ ] Team registration validates min/max team size, duplicate email/USN, and dynamically adds/removes member forms cleanly on mobile.
- [ ] Find My Team opt-in profile form, compatible teammate cards (showing zero personal email/phone), team creation, and invite acceptance/rejection render cleanly on `375px`.

### 5. Wishlist & Personal Calendar (`/student/wishlist`, `/student/calendar`)
- [ ] Saving/removing wishlist items and toggling deadline reminder hours persists across refresh.
- [ ] Calendar **Month** view scrolls horizontally inside its contained `overflow-x-auto` wrapper (`min-w-[640px]`) without breaking `375px` page width; **Week** and **Agenda** stack cleanly; `.ics` download produces a valid calendar file.

### 6. Digital QR Pass (`/student/passes`)
- [ ] QR pass ticket renders crisply on `375px` without clipping pass code, team member roster, or QR canvas.
- [ ] Print / Save PDF ticket view formats cleanly.

### 7. Attendance Scanner (`/admin/scanner`) — **Includes Manual Real-Device Camera Test**
- [ ] Permitted event selector, camera preview box, scan outcome banner, and manual QR token fallback fit cleanly on `375px`.
- [ ] **Mandatory Manual Hardware Test (Real Phone / Laptop Camera)**:
  - [ ] Open `/admin/scanner` on a real smartphone over **HTTPS** (`https://...`) and grant camera permission.
  - [ ] Point camera at an approved student QR Pass (`PASS-...`) on another screen -> confirm immediate `Valid Pass — Attendance Recorded` result and check-in count increment.
  - [ ] Re-scan the same pass -> confirm `Already Checked In` warning without duplicate MongoDB record.
  - [ ] For a team pass, verify individual team member selection checks in only the scanned student.

### 8. Volunteer Management (`/student/volunteers`, `/admin/volunteers`)
- [ ] Student applies with skills, accepts/declines assigned shift, and sees verified hours & certificate link.
- [ ] Admin roster table scrolls inside `overflow-x-auto`; check-in, check-out, verify completion, audit correction, CSV export, and volunteer PDF issuance work cleanly.

### 9. Leaderboard & Achievement Badges (`/student/leaderboard`, `/student/badges`, `/admin/leaderboard`, `/admin/badges`)
- [ ] View switchers (Overall, Department, Year, Monthly, Semester) and privacy toggles (`Name Visible`, `Dept Visible`) work cleanly on `375px`.
- [ ] Earned & locked badges display clear criteria progress; Admin custom badge creation, toggle active/inactive, and manual award modals fit `375px`.

### 10. AI Screens (`/assistant`, `/admin/ai-feedback`, `/admin/ai-popularity`, `/admin/ai-schedule`)
- [ ] Eventify Assistant starter prompt chips wrap cleanly on `375px`; chat input + Send button stay aligned; links navigate correctly.
- [ ] AI Feedback Insights Recharts chart, filters, themes & comparisons render cleanly on desktop and mobile.
- [ ] Popularity Predictions selector, confidence badges, and predicted-vs-actual table scroll cleanly without overflow.
- [ ] Schedule Optimizer constraints form, Suggestion-Only badges, and explicit confirmation modal prevent accidental booking overwrites.

### 11. Advanced Analytics (`/admin/analytics`)
- [ ] Admin section navigation bar wraps cleanly; 8 Recharts panels resize cleanly (`ResponsiveContainer` width `100%`) across desktop and `375px`.

### 12. Bulk Operations (`/admin/bulk`)
- [ ] Multi-select table checkboxes, selected counter pill, action selector, confirmation modal, per-record result list, Retry Failed button, and selected CSV export work cleanly.

### 13. Activity Logs (`/admin/logs`)
- [ ] Search, action/role/outcome/date filters, pagination, and Before/After inspect modal render cleanly without horizontal page overflow.

### 14. Department Reports (`/admin/reports/departments`)
- [ ] Department & academic-year filters, small-sample (`<3`) warning pill, comparison charts, CSV export, and Print Report button render cleanly.
