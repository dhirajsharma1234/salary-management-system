<!-- @format -->

# Implementation Tasks & Steps

## Phase 0 — Environment Setup

```bash
# 1. Install dependencies
npm install

# 2. Copy and fill env
cp .env.example .env

# 3. Start MongoDB (local)
mongod --dbpath ./data/db

# 4. Start Redis (local)
redis-server

# 5. Run in dev mode
npm run dev
```

**Required env vars before first run:**

```bash
MONGODB_URI=mongodb://localhost:27017/ems
JWT_SECRET=<min-16-chars>
JWT_REFRESH_SECRET=<min-16-chars>
MAIL_USER=your@gmail.com
MAIL_PASS=your-app-password
MAIL_FROM="DDPCS HR <hr@ddpcs.in>"
REDIS_HOST=localhost
REDIS_PORT=6379
FRONTEND_URL=http://localhost:3000
```

---

## Phase 1 — Auth Module ✅

- [x] User model with roles (admin, manager, employee)
- [x] Register / login endpoints
- [x] JWT access token (15 min) + refresh token (30 days)
- [x] Password reset via email token (10-min TTL, SHA256-hashed in DB)
- [x] `protect` middleware with Redis user cache (5-min TTL)
- [x] `restrictTo` middleware (role-based access control)
- [x] Rate limiting: `authLimiter` — 10 req / 15 min on login + forgot-password
- [x] Input validation (Zod) on all auth endpoints
- [x] Email enumeration prevention (forgot-password always returns same message)
- [ ] Token blocklist on logout (Redis SET with access token TTL)

---

## Phase 2 — Employee Module ✅

- [x] Employee CRUD (create, read, update, status change)
- [x] Auto-generate Employee ID (`EMP{YY}{6-char-hex}`)
- [x] Create linked User account on employee creation
- [x] Status transitions: active → inactive → terminated
- [x] Upcoming birthdays (next 30 days)
- [x] Upcoming work anniversaries (next 30 days)
- [x] Employee stats (total, active, inactive, by department)
- [x] Filter by department, status, search by name/email
- [x] Pagination on list endpoint
- [x] Profile image upload via Cloudinary (create, update, dedicated endpoint)
- [ ] Bulk import employees via CSV
- [ ] Bank details encryption at rest

---

## Phase 3 — Department / Designation / Location Modules ✅

- [x] CRUD for departments (soft delete with `isActive: false`)
- [x] CRUD for designations (soft delete, salary range, level, responsibilities)
- [x] CRUD for locations (soft delete, full address)
- [x] Stats endpoint for departments (employee count per department)

---

## Phase 4 — Salary Module ✅

- [x] Salary calculation (basic + HRA 10% + DA 5% + TA 3% + allowances + bonus)
- [x] Deductions (PF min(basic×12%, 1800) + professional tax + income tax + loans)
- [x] Preview endpoint (`/calculate`) — no DB write, returns breakdown
- [x] Status machine: DRAFT → PENDING → APPROVED → PAID; REJECTED → re-generate
- [x] Re-generation after rejection (updates existing record, preserves rejection reason)
- [x] Salary approval workflow with BullMQ (async, fire-and-forget)
- [x] Salary rejection with reason
- [x] Mark as paid with payment mode + transaction ID
- [x] Bulk salary generation (2-query N+1 fix: batch find + insertMany)
- [x] Bulk generate with per-employee attendance override (`attendanceMap`)
- [x] PDF salary slip (Puppeteer + EJS, A4, company branding)
- [x] Download PDF endpoint (synchronous, auto-delete temp file after 30s)
- [x] Email salary slip as PDF attachment (background queue)
- [x] Salary slip PDF + logo as CID inline attachment in email
- [x] CSV export with filters (month, year, status)
- [x] Salary stats with Redis cache (1-hr TTL, invalidated on status change)
- [x] Salary slip data endpoint (`/slip/:id`) for frontend rendering
- [ ] Bulk email send endpoint (`/bulk/send-emails`) for all paid salaries in a month

### Salary Calculation Formula

```
paidDays      = presentDays + halfDays × 0.5
absentDays    = totalWorkingDays - paidDays
perDaySalary  = currentSalary / totalWorkingDays
basicSalary   = perDaySalary × paidDays
hra           = basicSalary × 0.10
da            = basicSalary × 0.05
ta            = basicSalary × 0.03
totalEarnings = basic + HRA + DA + TA + bonus + overtime + otherAllowances

pfDeduction   = min(basicSalary × 0.12, 1800)
professionalTax = basicSalary > 25000 ? 200 : 0
loanDeduction = sum of active loan EMIs for this employee
totalDeductions = PF + profTax + incomeTax + loanDeduction + otherDeductions
netSalary     = totalEarnings - totalDeductions
```

---

## Phase 5 — Loan Module ✅

- [x] Loan creation with EMI calculation (compound interest)
- [x] Business rule: loanAmount ≤ 50% annual salary
- [x] Business rule: active loans ≤ 3 per employee
- [x] Business rule: EMI ≤ 40% monthly salary
- [x] Loan approval / rejection by admin
- [x] EMI payment recording
- [x] Auto-close loan on final EMI payment (`status: 'completed'`)
- [x] Employee loan summary endpoint
- [ ] Auto-deduct EMI from salary during bulk generation

### EMI Formula

```
r   = annualInterestRate / 100 / 12
EMI = (principal × r × (1 + r)^tenure) / ((1 + r)^tenure - 1)
totalPayable = EMI × tenure
```

---

## Phase 6 — Increment Module ✅

- [x] Create increment (validates newSalary > oldSalary)
- [x] Auto-calculate incrementAmount + incrementPercentage
- [x] Employee.currentSalary updated immediately on increment creation
- [x] Employee increment history endpoint
- [x] Increment stats by year (admin)
- [x] In-app notification on increment applied

---

## Phase 7 — Queue / Worker Module ✅

- [x] Separate queue instances per domain (`src/queues/`)
- [x] Type-safe job payload interfaces (`src/jobs/types/`)
- [x] Type-safe job-enqueue helpers (`src/jobs/`)
- [x] email-queue → emailWorker (concurrency 5, attempts 3, exponential backoff)
- [x] salary-queue → salaryWorker (concurrency 5, attempts 3, exponential backoff)
- [x] pdf-queue → pdfWorker (concurrency 2, attempts 2, fixed 3s backoff)
- [x] notification-queue → notificationWorker (concurrency 20, log + ready for WS/FCM)
- [x] Graceful shutdown (SIGTERM/SIGINT closes all workers cleanly)
- [x] Worker event logging (`completed`, `failed`)
- [ ] Bull Board UI (`@bull-board/express`) for queue monitoring
- [ ] Move workers to separate Node processes in production

### Add Bull Board (queue monitoring UI)

```bash
npm install @bull-board/express @bull-board/api
```

```typescript
// src/app.ts
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import { emailQueue, salaryQueue, pdfQueue, notificationQueue } from "./queues";

const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath("/admin/queues");
createBullBoard({
    queues: [emailQueue, salaryQueue, pdfQueue, notificationQueue].map(
        (q) => new BullMQAdapter(q),
    ),
    serverAdapter,
});
app.use("/admin/queues", serverAdapter.getRouter());
```

---

## Phase 8 — File Uploads (Cloudinary) ✅

- [x] `multer` with `memoryStorage()` — file held in buffer, no temp disk writes
- [x] File validation: JPEG / PNG / WebP only, max 5 MB
- [x] `src/utils/cloudinary.ts` — `uploadImage(buffer, folder, publicId)` using upload_stream
- [x] Auto-crop + face-detect transformation (400×400 square)
- [x] `overwrite: true` — re-uploading same employee replaces the old image automatically
- [x] `POST /employees` — optional `profileImage` field (multipart or JSON both work)
- [x] `PATCH /employees/:id` — optional `profileImage` field (multipart or JSON both work)
- [x] `PATCH /employees/:id/profile-image` — dedicated route; admin OR own employee
- [x] Cloudinary env vars optional — app starts fine without them; upload returns a clear error if unconfigured

### Required env vars

```bash
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
```

### Public ID convention

Images are stored at `employee-profiles/{employeeId}` (e.g. `employee-profiles/EMP26A1B2C3`).
Using the employeeId as the publicId means re-uploading automatically overwrites the old image — no manual deletion needed.

---

## Phase 9 — Security ✅

- [x] `helmet()` — 15+ security headers (CSP, X-Frame-Options, HSTS, etc.)
- [x] CORS whitelist (FRONTEND_URL + localhost:3000/5173 in dev only)
- [x] `express-mongo-sanitize` — strips `$` and `.` from all inputs (NoSQL injection)
- [x] `express.json({ limit: "10kb" })` — oversized payload protection
- [x] `globalLimiter` — 100 req / 15 min per IP on all `/api` routes
- [x] `authLimiter` — 10 req / 15 min on login + forgot-password
- [x] `pdfLimiter` — 5 req / 1 min on download-pdf
- [x] bcrypt rounds configurable via `BCRYPT_ROUNDS` env (default 12)
- [x] Short-lived access tokens (15 min) with refresh rotation (30 days)
- [x] SHA256-hashed password reset tokens (raw token never stored in DB)
- [x] Redis user cache invalidated on password change / deactivation
- [ ] API key middleware for inter-service calls
- [ ] Request ID per request (UUID in response header)

---

## Phase 9 — Performance ✅

- [x] Puppeteer browser singleton (avoid ~500ms launch cost per PDF)
- [x] Company logo base64 cached in-memory (avoid disk read per PDF)
- [x] Redis user cache in `protect()` (avoid DB hit per authenticated request)
- [x] Redis salary stats cache with 1-hr TTL
- [x] Bulk salary: 2-query implementation (no N+1 for 1000+ employees)
- [x] `.lean()` on all list queries (plain JS objects, no Mongoose overhead)
- [x] Mongoose indexes: employeeId+month+year (unique on Salary), email (User/Employee)
- [ ] Connection pooling config for MongoDB (maxPoolSize)
- [ ] Redis pipeline for multi-key operations

---

## Phase 10 — Email Templates ✅

All templates are in `views/emails/`. Shared partials:

- `base-header.ejs` — company logo (CID inline), name, tagline
- `base-footer.ejs` — address, contact, copyright

Individual templates:

- `welcome.ejs` — new employee onboarding (employeeId + temp password in styled box)
- `password-reset.ejs` — reset button + expiry warning
- `salary-slip.ejs` — net salary box + summary table + PDF attachment notice
- `monthly-summary.ejs` — admin payroll summary table

Logo delivery: CID inline attachment (`cid:company-logo@ddpcs`) — renders in all major
email clients (Gmail, Outlook, Apple Mail). Base64 data-URIs are blocked by most clients.

---

## Phase 11 — Pending / Future

### Attendance Module

- [ ] Daily attendance marking (present / half-day / absent / WFH / leave)
- [ ] Monthly attendance summary per employee
- [ ] Auto-populate absentDays in salary calculation from attendance records
- [ ] Leave balance tracking

### Dashboard Module

- [ ] Admin dashboard: total employees, monthly payroll, pending approvals, active loans
- [ ] Employee self-service: my salary history, my loans, my increments
- [ ] Charts data endpoints (payroll trend, headcount by department)

### Report Module

- [ ] Monthly payroll report PDF (BullMQ pdf-queue, `generate-payroll-report` job)
- [ ] Employee-wise salary history export (Excel)
- [ ] Loan outstanding summary report
- [ ] Department-wise cost analysis

### Notification Module

- [ ] Real-time notifications via WebSocket (socket.io)
- [ ] Push notifications via FCM (Firebase Cloud Messaging)
- [ ] In-app notification inbox (GET /api/notifications)

### Health Check

```typescript
// GET /health
app.get("/health", async (_req, res) => {
    const [dbState, redisState] = await Promise.allSettled([
        mongoose.connection.db?.admin().ping(),
        redisConnection.ping(),
    ]);
    res.json({
        status: "ok",
        db: dbState.status === "fulfilled" ? "connected" : "error",
        redis: redisState.status === "fulfilled" ? "connected" : "error",
        uptime: process.uptime(),
        memory: process.memoryUsage(),
    });
});
```
