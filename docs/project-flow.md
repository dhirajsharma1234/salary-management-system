# Project Flow — Employee Management System

## 1. Authentication Flow

### Register
```
POST /api/auth/register
  { name, email, password, role }
        │
        ▼
  authLimiter (10 req / 15 min)
        │
        ▼
  validate(registerSchema)
        │
        ▼
  auth.service.register()
        ├── User.findOne({ email })          → 409 if duplicate
        ├── bcrypt.hash(password, rounds)
        ├── User.create({ name, email, passwordHash, role })
        └── generateTokens(userId, role)
                │
                ▼
  HTTP 201 { user: { id, name, email, role }, tokens: { accessToken, refreshToken } }
```

### Login
```
POST /api/auth/login
  { email, password }
        │
        ▼
  authLimiter
        │
        ▼
  auth.service.login()
        ├── User.findOne({ email }).select('+password')  → 401 if not found
        ├── bcrypt.compare(password, hash)               → 401 if mismatch
        ├── User.updateOne({ lastLogin: new Date() })
        └── generateTokens(userId, role)
                │
                ▼
  HTTP 200 { accessToken (15m), refreshToken (30d) }
```

### Protected Request Lifecycle
```
Authorization: Bearer <accessToken>
        │
        ▼
  protect() middleware
        ├── jwt.verify(token, JWT_SECRET)           → 401 if expired/invalid
        ├── Check Redis: GET auth:user:{userId}
        │       HIT  → parse cached { isActive, passwordChangedAt }
        │       MISS → User.findById().select('isActive passwordChangedAt')
        │              SET auth:user:{userId} EX 300
        ├── Guard: isActive === false                → 401
        ├── Guard: token issued before passwordChangedAt → 401
        └── req.user = { id, role }  → next()

  restrictTo('admin','manager') middleware
        └── req.user.role not in allowed roles → 403
```

### Password Reset Flow
```
POST /api/auth/forgot-password  { email }
        │
        ▼
  Always returns same 200 message (prevents email enumeration)
        │
        ▼
  If user exists:
    ├── crypto.randomBytes(32) → rawToken
    ├── sha256(rawToken) → stored as passwordResetToken in DB
    ├── passwordResetExpires = now + 10 min
    └── emailJobs.sendPasswordReset({ resetUrl: FRONTEND_URL/reset?token=rawToken })
              │
              ▼
        email-queue → emailWorker → password-reset.ejs → Nodemailer

POST /api/auth/reset-password  { token, newPassword }
        │
        ▼
  sha256(token) → lookup User where passwordResetToken = hash AND expiry > now
        ├── bcrypt.hash(newPassword)
        ├── User.updateOne({ password, passwordChangedAt: now })
        ├── Clear passwordResetToken + passwordResetExpires
        └── Redis DEL auth:user:{userId}  (invalidate cache)
```

---

## 2. Employee Lifecycle Flow

### Create Employee (Admin)
```
POST /api/employees
        │
        ▼
  employee.service.createEmployee()
        ├── Validate: departmentId, designationId, locationId exist
        ├── Check: email not already in use
        ├── Generate employeeId: "EMP" + YY + 6-char-hex (e.g. EMP26A1B2C3)
        ├── Employee.create({ ...fields, status: 'active' })
        ├── Generate temporaryPassword (random 8 chars)
        ├── User.create({ email, password: hash, role: 'employee', linkedEmployee })
        └── emailJobs.sendWelcomeEmail({ employeeName, employeeId, temporaryPassword })
                │
                ▼
          email-queue → emailWorker → welcome.ejs → Nodemailer

HTTP 201 { employee: { _id, employeeId, name, ... } }
```

### Employee Status Change
```
PATCH /api/employees/:id/status  { status: 'inactive' | 'terminated' | 'active' }
        │
        ▼
  Employee.findByIdAndUpdate({ status })
        ├── 'terminated': also deactivate linked User account
        └── Redis DEL auth:user:{userId}  (force re-check on next request)
```

---

## 3. Salary Lifecycle (State Machine)

```
                    ┌─────────────────────────────────────┐
                    │           SALARY STATES              │
                    │                                      │
                    │   DRAFT ──► PENDING ──► APPROVED     │
                    │     ▲                     │          │
                    │     │     REJECTED ◄──────┤          │
                    │     └─────────────────────┘          │
                    │                           │          │
                    │                           ▼          │
                    │                         PAID         │
                    └─────────────────────────────────────┘

  Re-generate after rejection:
    - Status REJECTED → allowed to generate again
    - Updates existing record (preserves audit trail)
    - New remarks: "Re-generated after rejection. Previous reason: <old remarks>"
```

### Generate Salary
```
POST /api/salaries/generate
  { employeeId, month, year, totalWorkingDays, presentDays, halfDays, bonusAmount? }
        │
        ▼
  salary.service.generateSalary()
        ├── Check: salary for this employee+month+year exists?
        │       DRAFT/PENDING/APPROVED/PAID → 409 "Already generated"
        │       REJECTED → update existing record (re-generation)
        │
        ├── Employee.findById().populate('designationId')
        │
        ├── CALCULATION:
        │     paidDays      = presentDays + halfDays×0.5
        │     absentDays    = totalWorkingDays - paidDays
        │     perDaySalary  = currentSalary / totalWorkingDays
        │     basicSalary   = perDaySalary × paidDays
        │     hra           = basicSalary × 0.10
        │     da            = basicSalary × 0.05
        │     ta            = basicSalary × 0.03
        │     totalEarnings = basic + hra + da + ta + bonus + overtime
        │     pfDeduction   = min(basicSalary × 0.12, 1800)
        │     profTax       = basicSalary > 25000 ? 200 : 0
        │     loanDeduction = sum of active loan EMIs
        │     totalDeductions = pf + profTax + incomeTax + loanDeduction + others
        │     netSalary     = totalEarnings - totalDeductions
        │
        └── Salary.create/update({ status: 'draft', ... })

HTTP 201 { salary }
```

### Preview (no DB write)
```
POST /api/salaries/calculate
        │
        └── Same calculation logic, returns result without saving
```

### Bulk Generate (Background Queue)
```
POST /api/salaries/bulk-generate
  { month, year, attendanceMap?: { [employeeId]: { totalWorkingDays, presentDays, halfDays } } }
        │
        ▼
  salaryJobs.bulkGenerate() → salary-queue
        │
        ▼
  salaryWorker.handleBulkGenerate()
        ├── Employee.find({ status: 'active' })              (1 query)
        ├── Salary.find({ employeeId: { $in: [...ids] },     (1 query — batch check)
        │                 month, year,
        │                 status: { $ne: 'rejected' } })
        ├── Filter: skip employees that already have a non-rejected salary
        └── Salary.insertMany([...salaries])                 (1 query)
```

### Approve Salary
```
PATCH /api/salaries/:id/approve  { remarks? }
        │
        ▼
  salary.service.approveSalary()
        ├── Check: status must be DRAFT or PENDING
        ├── salaryJobs.approve({ salaryId, approvedBy, remarks }) → salary-queue
        │
        ▼
  salaryWorker.handleApprove()
        ├── Salary.findByIdAndUpdate({ status: 'approved', approvedBy, approvedAt })
        ├── Redis DEL salary:stats:*  (invalidate cached stats)
        ├── emailJobs.sendSalarySlip() → email-queue
        │       │
        │       ▼
        │   emailWorker.handleSalarySlip()
        │       ├── buildSalarySlipPdf(salaryId)      → temp/pdfs/
        │       ├── renderEmailTemplate('salary-slip', data)
        │       ├── emailService.sendEmail({ attachments: [pdf], inlineImages: [logo] })
        │       └── fs.unlinkSync(pdfPath)
        │
        └── notificationJobs.salaryApproved() → notification-queue

HTTP 200 { message: "Approval queued" }
```

### Mark as Paid
```
PATCH /api/salaries/:id/pay  { paymentMode, transactionId? }
        │
        ▼
  Check: status must be APPROVED
        │
        ▼
  Salary.findByIdAndUpdate({ status: 'paid', paymentDate, paymentMode, transactionId })
        └── notificationJobs.salaryPaid() → notification-queue
```

### Download Salary Slip PDF (Synchronous)
```
GET /api/salaries/:id/download-pdf
        │
        ▼
  pdfLimiter (5 req / 1 min)
        │
        ▼
  salary.service.downloadSalarySlip(id)
        │
        ▼
  pdf.util.buildSalarySlipPdf(salaryId)
        ├── Salary.findById().populate('employeeId.departmentId designationId locationId')
        ├── Read company-logo-img.png → base64 (cached in-memory)
        ├── ejs.renderFile('views/salary-slip.ejs', data)
        ├── getBrowser() → Puppeteer singleton
        ├── page.setContent(html) → page.pdf({ format: 'A4' })
        └── return filePath (temp/pdfs/{employeeId}-{month}-{year}.pdf)
                │
                ▼
  res.download(filePath)
        └── setTimeout(() => fs.unlinkSync(filePath), 30_000)  — auto cleanup
```

---

## 4. Loan Lifecycle Flow

### Create Loan
```
POST /api/loans
  { employeeId, loanType, loanAmount, interestRate, tenureMonths, startDate, purpose }
        │
        ▼
  loan.service.createLoan()
        ├── Employee.findById()
        ├── Validate: loanAmount ≤ employee.currentSalary × 6  (50% annual)
        ├── Validate: active loans < 3
        ├── EMI = principal × r × (1+r)^n / ((1+r)^n - 1)
        │     where r = interestRate/100/12, n = tenureMonths
        ├── Validate: EMI ≤ employee.currentSalary × 0.40
        ├── totalPayable = EMI × tenureMonths
        ├── endDate = startDate + tenureMonths months
        └── Loan.create({ status: 'pending', emiAmount, totalPayable, ... })

HTTP 201 { loan }
```

### Approve / Reject Loan
```
PATCH /api/loans/:id/status  { status: 'active'|'rejected', remarks? }
        │
        ▼
  loan.service.updateLoanStatus()
        ├── Loan.findByIdAndUpdate({ status, approvedBy, approvedDate })
        └── notificationJobs.loanStatusChanged() → notification-queue
```

### Record EMI Payment
```
POST /api/loans/:id/pay-emi  { paymentDate, transactionId? }
        │
        ▼
  loan.service.payEmi()
        ├── Validate: loan status === 'active'
        ├── Validate: paidEmis < totalEmis
        ├── Loan.findByIdAndUpdate({
        │       $inc: { paidEmis: 1 },
        │       $set: { remainingAmount: remainingAmount - emiAmount }
        │   })
        └── If paidEmis + 1 === totalEmis: status = 'completed'
```

---

## 5. Increment Flow

```
POST /api/increments
  { employeeId, newSalary, incrementType, effectiveDate, reason }
        │
        ▼
  increment.service.createIncrement()
        ├── Employee.findById()                          → get oldSalary
        ├── Validate: newSalary > oldSalary
        ├── incrementAmount     = newSalary - oldSalary
        ├── incrementPercentage = (incrementAmount / oldSalary) × 100
        ├── Increment.create({ oldSalary, newSalary, incrementAmount, incrementPercentage, ... })
        ├── Employee.findByIdAndUpdate({ currentSalary: newSalary })
        └── notificationJobs.incrementApplied() → notification-queue

HTTP 201 { increment }
```

---

## 6. PDF Generation Flow (Two Paths)

```
Path A — Synchronous (Download endpoint — user waits)
  ─────────────────────────────────────────────────
  Request → salary.service.downloadSalarySlip()
                │
                ▼
          pdf.util.buildSalarySlipPdf(salaryId)
                ├── DB query (salary + populated refs)
                ├── Logo → base64 (in-memory cache)
                ├── ejs.renderFile('views/salary-slip.ejs', data)
                ├── getBrowser() [singleton — ~0ms if warm]
                ├── page.setContent(html) → page.pdf(A4)
                └── temp/pdfs/{id}.pdf
                        │
                        ▼
                res.download(filePath)
                setTimeout(() => fs.unlinkSync, 30s)

Path B — Background (Email attachment — fire & forget)
  ─────────────────────────────────────────────────────
  approve/pay-emi → emailJobs.sendSalarySlip() → email-queue
                │
                ▼
          emailWorker.handleSalarySlip()
                ├── buildSalarySlipPdf(salaryId)   [same util]
                ├── renderEmailTemplate('salary-slip', data)
                ├── emailService.sendEmail({
                │       attachments: [{ filename, path: pdfPath }],
                │       inlineImages: [{ cid: 'company-logo@ddpcs', path: logoPath }]
                │   })
                └── fs.unlinkSync(pdfPath)          [cleanup after send]
```

---

## 7. Queue Architecture & Job Lifecycle

```
Server Boot
  server.ts
        ├── connectDB()
        ├── connectRedis()
        ├── startWorkers()
        │       ├── emailWorker      (concurrency: 5,  attempts: 3, backoff: exponential)
        │       ├── salaryWorker     (concurrency: 5,  attempts: 3, backoff: exponential)
        │       ├── pdfWorker        (concurrency: 2,  attempts: 2, backoff: fixed 3s)
        │       └── notificationWorker (concurrency: 20, attempts: 2, backoff: fixed 1s)
        └── app.listen(PORT)

Job Lifecycle
        enqueue(jobData)
              │
              ▼  (stored in Redis)
        BullMQ Queue
              │
              ▼  (worker picks up)
        processor(job)
              ├── success  → job.completed event → logger.info
              └── failure  → retry with backoff → after max attempts → job.failed event

Graceful Shutdown (SIGTERM / SIGINT)
        server.close()
              ├── emailWorker.close()
              ├── salaryWorker.close()
              ├── pdfWorker.close()
              ├── notificationWorker.close()
              ├── redisConnection.quit()
              └── mongoose.disconnect()
```

---

## 8. Error Handling Flow

```
Any throw inside controller / service / worker
        │
        ▼
  throw new AppError("message", statusCode)   ← operational errors
  throw new Error("unexpected")               ← programmer errors

HTTP request path:
        │
        ▼
  errorHandler middleware (src/middleware/error.middleware.ts)
        ├── AppError                → { success:false, message, statusCode }
        ├── Mongoose ValidationError → 400 with per-field details
        ├── Mongoose CastError       → 400 "Invalid ID format"
        ├── MongoDB 11000 (duplicate)→ 409 "Already exists"
        ├── JWT JsonWebTokenError    → 401 "Invalid token"
        ├── JWT TokenExpiredError    → 401 "Token expired"
        └── Unknown                 → 500 "Internal server error" (message hidden in prod)

BullMQ worker path:
        │
        ▼
  job retries (up to maxAttempts with backoff)
        │
        ▼  (if all retries exhausted)
  worker.on('failed') → logger.error (job sits in failed set in Redis)
```

---

## 9. Caching Strategy

```
Redis key: auth:user:{userId}
  Written: on first DB lookup in protect() middleware
  TTL:     300s (5 min)
  Deleted: on password change, deactivation, status update

Redis key: salary:stats:{month}:{year}
  Written: on first call to getSalaryStats()
  TTL:     3600s (1 hr)
  Deleted: on any salary approve / reject / pay event

In-memory: Puppeteer browser singleton
  Written: on first PDF request (browser.util.ts getBrowser())
  TTL:     process lifetime (auto-reconnect on crash)

In-memory: Company logo base64 (pdf.util.ts)
  Written: on first PDF render
  TTL:     process lifetime
```

---

## 10. Data Flow Summary

```
Browser / Mobile Client
        │  HTTP REST (JSON)
        ▼
Express Router (src/routes/)
        │
        ▼
Middleware Stack
  helmet → cors → body-parser → mongoSanitize → morgan
  → globalLimiter → authLimiter / pdfLimiter
  → protect() → restrictTo() → validate()
        │
        ▼
Controller (src/controllers/)  — thin, delegates immediately
        │
        ▼
Service (src/services/)       — all business logic + DB queries
        ├── Sync path  → MongoDB query → return result → HTTP response
        └── Async path → enqueue job to BullMQ → HTTP 200 "queued"
                                │
                                ▼
                        Redis Queue (BullMQ)
                                │
                                ▼
                        Worker (src/workers/)
                                ├── DB mutations
                                ├── Email (Nodemailer + EJS)
                                ├── PDF (Puppeteer + EJS)
                                └── Notifications (log / WebSocket / FCM)
```
