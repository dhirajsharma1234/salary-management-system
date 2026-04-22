# Architecture — Employee Management System (Backend)

## Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js + TypeScript |
| Framework | Express 5 |
| Database | MongoDB (Mongoose ODM) |
| Cache / Queue Broker | Redis 5+ (IORedis + BullMQ) |
| Auth | JWT — access 15 min / refresh 30 days |
| Email | Nodemailer (SMTP) + EJS templates |
| PDF | Puppeteer (headless Chrome) + EJS |
| Env validation | Zod |
| Security | Helmet, CORS whitelist, express-mongo-sanitize, express-rate-limit |

---

## Directory Structure

```
backend/
├── src/
│   ├── config/           env.ts, database.ts, redis.ts, logger.ts, index.ts
│   ├── controllers/      HTTP handlers — thin, delegate to services
│   ├── middleware/       auth, validation, error, rateLimit
│   ├── models/           Mongoose schemas (User, Employee, Salary, Loan, Increment, Department, Designation, Location)
│   ├── routes/           Express routers (one per module)
│   ├── services/         Business logic — all DB queries live here
│   ├── workers/          BullMQ job processors (email, salary, pdf, notification)
│   ├── queues/           BullMQ Queue instances + shared Redis connection
│   ├── jobs/             Job enqueue helpers + TypeScript job data types
│   ├── types/            Shared enums and interfaces
│   └── utils/            email.ts, pdf.util.ts, browser.util.ts, AppError.ts
│
├── views/
│   ├── salary-slip.ejs             PDF salary slip (A4 — rendered by Puppeteer)
│   └── emails/
│       ├── base-header.ejs         Company branded header (shared)
│       ├── base-footer.ejs         Address + contact footer (shared)
│       ├── salary-slip.ejs         Salary credited email + PDF attachment
│       ├── welcome.ejs             New employee onboarding email
│       ├── password-reset.ejs      Password reset link email
│       └── monthly-summary.ejs     Admin payroll summary email
│
├── docs/
│   ├── architecture.md   ← this file
│   ├── api-flows.md      Every endpoint with full step-by-step flow
│   ├── curls.md          curl examples for every endpoint
│   └── project-flow.md   Business process flows (salary lifecycle, etc.)
│
├── temp/
│   ├── pdfs/             Generated salary slip PDFs (auto-deleted after 30s)
│   └── exports/          Generated CSV exports (auto-deleted after 60s)
│
└── company-logo-img.png  Company logo (base64 cached in memory)
```

---

## Request Lifecycle

```
Client HTTP Request
  │
  ▼
app.ts (middleware stack — runs top to bottom)
  ├── helmet()                     15+ security headers
  ├── cors({ origin: whitelist })  Blocks unknown origins
  ├── express.json({ limit:10kb }) Body parsing + size limit
  ├── mongoSanitize()              Strips $ and . (NoSQL injection prevention)
  ├── morgan()                     HTTP request logging
  ├── globalLimiter                100 req / 15 min per IP
  │
  └── /api router
        ├── authLimiter            10 req / 15 min  (login, forgot-password only)
        ├── pdfLimiter             5 req / 1 min    (download-pdf only)
        │
        ├── protect()              Extract Bearer token → verify JWT →
        │                          check Redis cache (5m TTL) → DB fallback →
        │                          set req.user
        │
        ├── restrictTo(...roles)   Role-based guard (ADMIN / MANAGER / EMPLOYEE)
        ├── validate(schema)       Input validation (body + query + params)
        │
        └── controller.method()
              └── service.method()
                    ├── MongoDB query (.lean() on lists)
                    ├── Redis cache  (read → miss → query → write)
                    └── BullMQ enqueue (fire-and-forget for emails/notifications)
  │
  ▼
errorHandler()   Centralized error response formatting
```

---

## Queue Architecture

```
Service / Controller
  │ enqueue(jobData)
  ▼
BullMQ Queue  (backed by Redis)
  │
  ├── email-queue ──────────► EmailWorker      concurrency: 5
  │     attempts: 3              renders EJS template
  │     backoff: exponential     generates PDF attachment (salary slip)
  │     delay: 2s                sends via Nodemailer SMTP
  │
  ├── salary-queue ─────────► SalaryWorker     concurrency: 5
  │     attempts: 3              approve / reject / mark-paid / bulk-generate
  │     backoff: exponential     triggers email + notification jobs
  │     delay: 2s
  │
  ├── pdf-queue ────────────► PdfWorker        concurrency: 2
  │     attempts: 2              renders EJS salary-slip.ejs
  │     backoff: fixed 3s        converts to PDF via Puppeteer (browser singleton)
  │                              saves to temp/pdfs/
  │
  └── notification-queue ───► NotificationWorker  concurrency: 20
        attempts: 2              in-app notifications (salary approved/paid,
        backoff: fixed 1s        loan approved/rejected, increment applied)
```

---

## PDF Generation Flow

```
Request for PDF
  │
  ├── Download endpoint  (synchronous — user waits for file)
  │     buildSalarySlipPdf(salaryId)
  │       └── pdf.util.ts
  │             ├── fetch salary + employee (populate dept/desig)
  │             ├── read logo → base64 cache
  │             ├── ejs.renderFile(views/salary-slip.ejs, data)
  │             ├── getBrowser() → singleton Puppeteer instance
  │             ├── page.setContent(html) → page.pdf(A4)
  │             └── return filePath
  │     res.download(filePath) → auto-delete after 30s
  │
  └── Email attachment  (background — BullMQ worker)
        handleSalarySlip(data)
          ├── buildSalarySlipPdf(salaryId)  (same util)
          ├── renderEmailTemplate("salary-slip", data)
          ├── emailService.sendEmail({ attachments: [pdf] })
          └── fs.unlinkSync(pdfPath)  cleanup after send
```

---

## Caching Strategy

| Key pattern | TTL | Store | Invalidated when |
|---|---|---|---|
| `auth:user:{userId}` | 5 min | Redis | User deactivated / password changed |
| `salary:stats:{month}:{year}` | 1 hour | Redis | Salary approved / paid / rejected |
| Logo base64 string | Process lifetime | In-memory module var | Server restart |
| Puppeteer Browser | Process lifetime | In-memory singleton | Browser crash (auto-reconnect) |

---

## Security Layers

| Threat | Mitigation |
|---|---|
| XSS via headers | `helmet()` sets CSP, X-Frame-Options, etc. |
| Cross-origin requests | CORS origin whitelist (FRONTEND_URL + localhost in dev) |
| NoSQL injection (`$where`, `$gt`) | `express-mongo-sanitize` strips `$` and `.` from all inputs |
| Oversized payloads | `express.json({ limit: "10kb" })` |
| Brute force login | `authLimiter` — 10 attempts / 15 min |
| Excessive PDF generation | `pdfLimiter` — 5 requests / 1 min |
| DDoS / scraping | `globalLimiter` — 100 requests / 15 min |
| Weak passwords | bcrypt rounds 10–14 (configurable, default 12) |
| Token leakage | Short-lived access token (15 min) + refresh rotation |
| Password reset abuse | SHA256-hashed token in DB, 10-min TTL |
| Email enumeration | Forgot-password always returns same message |
| Sensitive data in logs | Passwords never logged; bank details masked in API |

---

## Data Models

```
User
  _id, name, email, password (bcrypt), role, isActive
  passwordChangedAt, passwordResetToken, passwordResetExpires
  lastLogin, timestamps

Employee
  _id, employeeId (EMP{YY}{hex}), name, email, phone
  gender, dateOfBirth, joiningDate, currentSalary, status
  departmentId → Department
  designationId → Designation
  locationId → Location
  managerId → Employee (self-ref)
  userId → User
  bankDetails { bankName, accountNumber, ifscCode, upiId }
  panNumber, uanNumber, pfAccountNumber, esiNumber
  address, emergencyContact, profileImage
  createdBy, updatedBy → User

Salary
  _id, employeeId → Employee
  month (1-12), year
  [unique index: employeeId + month + year]
  attendance: totalWorkingDays, presentDays, halfDays, absentDays, paidDays, perDaySalary
  earnings:   basicSalary, hra, da, ta, otherAllowances, bonusAmount, overtimeAmount, totalEarnings
  deductions: pfDeduction, professionalTax, incomeTax, loanDeduction, otherDeductions, totalDeductions
  netSalary
  status: DRAFT | PENDING | APPROVED | PAID | REJECTED
  generatedBy, approvedBy → User
  approvedAt, paymentDate, paymentMode, transactionId, remarks

Loan
  _id, employeeId → Employee
  loanType, loanAmount, interestRate, tenureMonths
  emiAmount, totalPayable, remainingAmount
  startDate, endDate, purpose, status
  approvedBy → User, approvedDate
  paidEmis, totalEmis, monthlyDeduction, remarks

Increment
  _id, employeeId → Employee
  incrementType, oldSalary, newSalary
  incrementAmount (calculated), incrementPercentage (calculated)
  effectiveDate, reason, remarks
  approvedBy → User
```

---

## Environment Variables

```bash
# Required
MONGODB_URI=
JWT_SECRET=              # min 16 chars
JWT_REFRESH_SECRET=      # min 16 chars
MAIL_USER=
MAIL_PASS=
MAIL_FROM=

# Optional (defaults shown)
PORT=5000
NODE_ENV=development
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=30d
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0
REDIS_URL=               # overrides host/port if set
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
FRONTEND_URL=http://localhost:3000
BCRYPT_ROUNDS=12
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100

# Cloudinary (optional — required only for profile image uploads)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```
