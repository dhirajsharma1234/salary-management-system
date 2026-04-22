<!-- @format -->

# API Flows — Every Endpoint Step by Step

> Base URL: `http://localhost:5000/api`
> All protected routes require: `Authorization: Bearer <accessToken>`

---

## AUTH MODULE

### POST /auth/register

**Access:** Public

**Steps:**

1. Validate: `name` (2+ chars), `email` (valid), `password` (6+ chars)
2. Check email not already registered → 400 if duplicate
3. `User.create()` — pre-save hook bcrypt-hashes password
4. Generate access token (15m) + refresh token (30d)
5. Return `{ user, tokens }`

**Response 201:**

```json
{ "success": true, "data": { "user": { "id", "name", "email", "role" }, "accessToken", "refreshToken" } }
```

---

### POST /auth/login

**Access:** Public | Rate-limited: 10/15min

**Steps:**

1. Validate: `email`, `password`
2. `User.findOne({ email }).select("+password")` — include password field
3. Check user exists + `isActive === true` → 401 if not
4. `bcrypt.compare(password, user.password)` → 401 if mismatch
5. Update `user.lastLogin = new Date()` (no validation)
6. Generate access + refresh tokens
7. Return tokens + user profile

**Response 200:**

```json
{ "success": true, "data": { "user": { "id", "name", "email", "role" }, "accessToken", "refreshToken" } }
```

---

### GET /auth/me

**Access:** `protect`

**Steps:**

1. `protect` middleware: extract Bearer token → verify JWT → cache check
2. `User.findById(req.user.id)` → 404 if not found
3. Return user (password excluded by model transform)

---

### POST /auth/refresh-token

**Access:** Public

**Steps:**

1. Validate: `refreshToken` (string, required)
2. `jwt.verify(refreshToken, refreshSecret)` → extract `id`
3. `User.findById(id)` — check `isActive`
4. Generate new access token + new refresh token
5. Return both tokens

---

### POST /auth/change-password

**Access:** `protect`

**Steps:**

1. Validate: `currentPassword`, `newPassword` (6+)
2. `User.findById(userId).select("+password")`
3. `bcrypt.compare(currentPassword, hash)` → 401 if wrong
4. `user.password = newPassword` → pre-save re-hashes
5. Set `user.passwordChangedAt = now`
6. Save — invalidates all issued tokens

---

### POST /auth/forgot-password

**Access:** Public | Rate-limited: 10/15min

**Steps:**

1. Validate: `email`
2. `User.findOne({ email })` — if not found, return generic message (enumeration safe)
3. `crypto.randomBytes(32)` → plainToken
4. `SHA256(plainToken)` → hashedToken stored in DB
5. Set `passwordResetExpires = now + 10 min`
6. Queue `emailJobs.sendPasswordReset({ name, email, resetUrl, expiresInMinutes: 10 })`
    - resetUrl = `{FRONTEND_URL}/reset-password?token={plainToken}`
7. Return generic "if email exists" message

---

### POST /auth/reset-password

**Access:** Public

**Steps:**

1. Validate: `token`, `newPassword` (6+)
2. `SHA256(token)` → hashedToken
3. `User.findOne({ passwordResetToken: hashedToken, passwordResetExpires: { $gt: now } })` → 400 if expired/invalid
4. `user.password = newPassword` → pre-save re-hashes
5. Clear `passwordResetToken`, `passwordResetExpires`
6. Set `passwordChangedAt = now`
7. Save → return success

---

## EMPLOYEES MODULE

### POST /employees

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. Validate: name, email, phone (10+), gender, dateOfBirth, departmentId, designationId, locationId, currentSalary
2. Check email not already used by another employee → 400
3. Check departmentId, designationId, locationId all exist → 400 if any missing
4. Generate unique Employee ID: `EMP` + `YY` + 6 random hex chars (retry if collision)
5. `Employee.create({ ...data, createdBy: req.user.id, status: ACTIVE })`
6. Generate temporary password: 8 random chars + `A1!` suffix
7. `User.create({ name, email, password: tempPass, role: EMPLOYEE })` — pre-save hashes
8. Link `employee.userId = user._id` → save
9. Queue `emailJobs.sendWelcomeEmail({ employeeName, employeeEmail, employeeId, temporaryPassword, loginUrl })`
10. Return populated employee (department, designation, location, manager, userId)

**Response 201:**

```json
{ "success": true, "message": "Employee created successfully", "data": { employee } }
```

---

### GET /employees

**Access:** `protect`
**Query params:** `page`, `limit`, `search`, `departmentId`, `designationId`, `locationId`, `status`, `sortBy`, `sortOrder`

**Steps:**

1. Build MongoDB filter from query params
2. `search` uses regex on `name`, `employeeId`, `email`
3. `.populate(department, designation, location, manager)`
4. `.lean()` on list query
5. `countDocuments(filter)` in parallel
6. Return paginated list + meta

---

### GET /employees/stats

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. `Employee.countDocuments()` per status using `$group` aggregation
2. `$group` by `departmentId` with employee counts
3. Calculate total + average salary
4. Return combined stats object

---

### GET /employees/upcoming-birthdays

**Access:** `protect`

**Steps:**

1. `Employee.find({ status: ACTIVE, dateOfBirth: { $exists: true } }).select(...)`
2. For each employee, calculate next birthday date from today
3. Filter to those within 30 days
4. Sort by `daysLeft` ascending
5. Return list with `daysLeft` field

---

### GET /employees/upcoming-anniversaries

**Access:** `protect`

**Steps:**

1. Same as birthdays but using `joiningDate`
2. Calculate next work anniversary date
3. Filter to within 30 days

---

### GET /employees/department/:departmentId

**Access:** `protect`

**Steps:**

1. Verify department exists → 404 if not
2. `Employee.find({ departmentId, status: ACTIVE }).populate(designation, location)`
3. Return `{ department, employees, count }`

---

### GET /employees/:id

**Access:** `protect`

**Steps:**

1. `Employee.findById(id)` with full populate (dept, desig, location, manager, userId, createdBy, updatedBy)
2. 404 if not found
3. Return populated employee

---

### PATCH /employees/:id

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. Validate optional fields
2. If email changing, check not already used by another employee
3. If departmentId/designationId/locationId in body, verify each exists
4. `Employee.findByIdAndUpdate(id, { ...updates, updatedBy: req.user.id }, { returnDocument: "after" })`
5. Return updated employee

---

### PATCH /employees/:id/status

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. Validate: `status` required
2. `Employee.findByIdAndUpdate(id, { status })`
3. If new status is `inactive` or `terminated`:
    - Find linked User → `user.isActive = false` → save
    - Invalidate Redis auth cache: `del auth:user:{userId}`
4. Return updated employee

---

## DEPARTMENTS MODULE

### POST /departments

**Steps:**

1. Check name + code unique → 400 if duplicate
2. Auto-uppercase `code`
3. `Department.create(data)`

### GET /departments

**Steps:** `Department.find({ isActive: true }).sort({ name: 1 })`

### GET /departments/:id

**Steps:** `Department.findById(id)` → 404 if not found

### PATCH /departments/:id

**Steps:**

1. Auto-uppercase `code` if present
2. Check uniqueness of new name/code
3. `findByIdAndUpdate`

### DELETE /departments/:id

**Steps:**

1. `Employee.countDocuments({ departmentId: id, status: ACTIVE })` → 400 if employees exist
2. `Department.findByIdAndUpdate(id, { isActive: false })` (soft-delete)

### GET /departments/stats

**Steps:** Aggregation joining Department + Employee — count active employees per department

---

## DESIGNATIONS MODULE

### POST /designations

**Steps:**

1. Validate `minSalary <= maxSalary` → 400 if violated
2. Check name + code unique
3. `Designation.create(data)`

### GET /designations

**Steps:** `Designation.find({ isActive: true }).sort({ level: 1 })`

### PATCH /designations/:id

**Steps:**

1. Merge existing salary range with updates
2. Re-validate `min <= max`
3. `findByIdAndUpdate`

### DELETE /designations/:id

**Steps:**

1. Check no active employees hold this designation → 400
2. Soft-delete

---

## LOCATIONS MODULE

Same CRUD pattern as Departments — soft-delete blocked if employees assigned.

---

## SALARIES MODULE

### POST /salaries/calculate (Preview)

**Access:** `protect`

**Steps:**

1. `Employee.findById(employeeId)` → get `currentSalary`
2. Run `buildComponents(employee, requestData)`:
    - Calculate attendance (paidDays, perDaySalary)
    - Calculate earnings (basic, HRA 10%, DA 5%, TA ₹800, other)
    - Calculate deductions (PF 12% capped ₹1800, PT, Income Tax brackets)
3. Return calculated components — **no DB write**

---

### POST /salaries/generate

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. `Employee.findById(employeeId)` → 404 if not found
2. `Salary.findOne({ employeeId, month, year })`:
    - If exists AND status ≠ REJECTED → 400 "already generated"
    - If exists AND status = REJECTED → update record (re-generate)
3. `buildComponents(employee, data)`
4. `Salary.create({ ...components, status: DRAFT, generatedBy })`
    - Or `findByIdAndUpdate` if re-generating after rejection (preserves rejection history in remarks)
5. Return populated salary

---

### POST /salaries/bulk-generate

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. `Employee.find({ status: active, ...filters }).select("_id currentSalary employeeId")`
2. Single batch query: `Salary.find({ employeeId: { $in: [...ids] }, month, year })` → get existing
3. Build `existingIds` Set — O(1) lookup
4. Filter employees to those without existing salary (or with REJECTED)
5. `Salary.insertMany([...])` — single DB write for all new salaries
6. Return `{ generated, skipped, errors }`

---

### GET /salaries

**Access:** `protect`
**Query:** `page`, `limit`, `employeeId`, `status`, `month`, `year`, `sortBy`, `sortOrder`

**Steps:**

1. If `employeeId` provided → `getEmployeeSalaries(employeeId, query)`
2. Else → `getAllSalaries(query)` with filters
3. Paginated, `.lean()`

---

### GET /salaries/stats

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. Check Redis `salary:stats:{month}:{year}` → return if cached
2. Run 3 parallel aggregations:
    - `countDocuments(filter)`
    - `$group by status` → count per status
    - `$group` → totalGross, totalNet, totalDeductions, avgNet
3. Cache result for 1 hour
4. Return stats

---

### PATCH /salaries/:id/approve

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. `Salary.findById(id)` → 404 if not found
2. Check status is DRAFT or PENDING → 400 if APPROVED/PAID/REJECTED
3. `findByIdAndUpdate({ status: APPROVED, approvedBy, approvedAt: now })`
4. Invalidate Redis cache: `del salary:stats:*`
5. Populate `employeeId` with name + email
6. Queue (fire-and-forget):
    - `notificationJobs.salaryApproved({ employeeId, salaryId, month, year, netSalary })`
    - `emailJobs.sendSalarySlip({ salaryId, employeeId, employeeName, employeeEmail, month, year, netSalary })`
      → Worker: generates PDF → attaches to email → sends via SMTP → deletes PDF
7. Return approved salary

---

### PATCH /salaries/:id/pay

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. Check status is APPROVED → 400 if not
2. `findByIdAndUpdate({ status: PAID, paymentDate: now, paymentMode, transactionId })`
3. Queue `notificationJobs.salaryPaid({ employeeId, salaryId, month, year, netSalary })`
4. Return updated salary

---

### PATCH /salaries/:id/reject

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. Check status ≠ PAID → 400 if already paid
2. `findByIdAndUpdate({ status: REJECTED, remarks: reason })`
3. Return updated salary

> After rejection, salary can be regenerated via `POST /salaries/generate` — creates fresh DRAFT on same record, preserves rejection reason in remarks.

---

### GET /salaries/:id/download-pdf

**Access:** `protect` | Rate-limited: 5/1min

**Steps:**

1. `Salary.exists({ _id: id })` → 404 if not found
2. `buildSalarySlipPdf(id)`:
    - Fetch salary + employee (populate dept, desig, bank details, PAN)
    - Read logo → base64 cache
    - `ejs.renderFile("views/salary-slip.ejs", data)` → HTML string
    - `getBrowser()` → singleton Puppeteer
    - `page.setContent(html)` → `page.pdf({ format: A4, printBackground: true })`
    - Save to `temp/pdfs/salary-{empId}-{month}-{year}.pdf`
3. `res.download(filePath, "Salary-Slip-{id}.pdf")`
4. Auto-delete temp file after 30 seconds

---

### POST /salaries/:id/send-email

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. Fetch salary with populated employee
2. Determine recipient: `body.email` override OR `employee.email`
3. 400 if no email found
4. Queue `emailJobs.sendSalarySlip({ salaryId, employeeId, employeeName, employeeEmail, month, year, netSalary })`
5. Worker picks up → generates PDF → renders email template → sends with attachment

---

### POST /salaries/bulk/send-emails

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. `Salary.find({ month, year, status: { $in: [APPROVED, PAID] } }).populate(employeeId: name email)`
2. For each salary, call `sendSalarySlipEmail(salary._id)` — queues individual job per employee
3. Return `{ total, sent, errors[] }`

---

### GET /salaries/export/csv

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. Filter by `month`, `year`, `status`
2. `Salary.find(filter).populate(employeeId: name employeeId email).lean()`
3. Map to flat CSV row objects
4. `json2csv Parser.parse(rows)` → CSV string
5. Write to `temp/exports/{filename}.csv`
6. `res.download(filePath)` → auto-delete after 60s

---

## LOANS MODULE

### POST /loans

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. Validate: employeeId, loanAmount (min 100), interestRate, tenureMonths, startDate, loanType
2. `Employee.findById(employeeId)` → get `currentSalary`
3. Business rule checks:
    - `loanAmount <= employee.currentSalary * 12 * 0.5` (max 50% annual) → 400
    - Count active/pending loans → `> 3` → 400
4. Calculate EMI: compound interest formula
5. `Loan.create({ ...data, emiAmount, totalPayable, endDate, status: PENDING })`
6. Return created loan

### PATCH /loans/:id/status

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. `Loan.findByIdAndUpdate(id, { status, approvedBy, approvedDate: now })`
2. Queue notification based on status:
    - APPROVED → `notificationJobs.loanApproved()`
    - REJECTED → `notificationJobs.loanRejected()`
3. Return updated loan

### POST /loans/:id/pay-emi

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. `Loan.findById(id)` → check status = ACTIVE
2. `loan.paidEmis++`
3. `loan.remainingAmount -= loan.emiAmount`
4. If `paidEmis >= totalEmis` → `status = COMPLETED`
5. Save + return

---

## INCREMENTS MODULE

### POST /increments

**Access:** `protect` + `restrictTo(ADMIN)`

**Steps:**

1. `Employee.findById(employeeId)` → get current `currentSalary` (ignore client-submitted oldSalary)
2. `newSalary > oldSalary` → 400 if not
3. `Increment.create({ employeeId, incrementType, oldSalary, newSalary, effectiveDate, reason, approvedBy: req.user.id })`
    - Pre-save hook: `incrementAmount = newSalary - oldSalary`, `incrementPercentage = (amount/old)*100`
4. `Employee.findByIdAndUpdate(employeeId, { currentSalary: newSalary })` — immediate effect
5. Queue `notificationJobs.incrementApplied({ employeeId, incrementId, oldSalary, newSalary, effectiveDate })`
6. Return populated increment

### GET /increments/employee/:employeeId/history

**Access:** `protect`

**Steps:**

1. `Increment.find({ employeeId }).sort({ createdAt: -1 })`
2. Calculate: `totalIncrementAmount`, `averageIncrementPercentage`, salary progression array
3. Return history with analytics

---

## JOB QUEUE DETAILS

### email-queue jobs

| Job name               | Triggered by                                   | Worker action                                                                   |
| ---------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------- |
| `send-welcome-email`   | POST /employees                                | Render `welcome.ejs` → send via SMTP                                            |
| `send-password-reset`  | POST /auth/forgot-password                     | Render `password-reset.ejs` → send                                              |
| `send-salary-slip`     | Salary approve / POST /salaries/:id/send-email | Generate PDF → render `salary-slip.ejs` → send with PDF attachment → delete PDF |
| `send-monthly-summary` | Manual trigger                                 | Render `monthly-summary.ejs` → send to admin                                    |

### salary-queue jobs

| Job name                 | Triggered by                                  | Worker action                          |
| ------------------------ | --------------------------------------------- | -------------------------------------- |
| `approve-salary`         | PATCH /salaries/:id/approve (via worker path) | DB update + trigger email/notification |
| `reject-salary`          | PATCH /salaries/:id/reject                    | DB update                              |
| `bulk-generate-salaries` | POST /salaries/bulk-generate                  | Batch insert salaries                  |
| `mark-salary-paid`       | PATCH /salaries/:id/pay                       | DB update + notification               |

### pdf-queue jobs

| Job name                  | Triggered by   | Worker action                                       |
| ------------------------- | -------------- | --------------------------------------------------- |
| `generate-salary-slip`    | Manual enqueue | `buildSalarySlipPdf(salaryId)` → save to temp/pdfs/ |
| `generate-payroll-report` | Manual enqueue | HTML string → Puppeteer → PDF                       |

### notification-queue jobs

| Job name                   | Triggered by           |
| -------------------------- | ---------------------- |
| `notify-salary-approved`   | Salary approved        |
| `notify-salary-paid`       | Salary marked paid     |
| `notify-loan-approved`     | Loan status → APPROVED |
| `notify-loan-rejected`     | Loan status → REJECTED |
| `notify-increment-applied` | Increment created      |
| `notify-birthday`          | Scheduled trigger      |
| `notify-work-anniversary`  | Scheduled trigger      |

---

## ERROR RESPONSES

| Status | Condition                                                    |
| ------ | ------------------------------------------------------------ |
| 400    | Validation failure, business rule violation, duplicate       |
| 401    | Missing/expired/invalid token, wrong password, inactive user |
| 403    | Insufficient role                                            |
| 404    | Resource not found                                           |
| 429    | Rate limit exceeded                                          |
| 500    | Unhandled server error                                       |

```json
{
    "success": false,
    "message": "Human readable error",
    "code": "OPTIONAL_CODE"
}
```

---

## SALARY STATUS STATE MACHINE

```
GENERATE
   │
   ▼
 DRAFT ──────────────────────────────────────────┐
   │                                             │
   │ approve                                     │ reject
   ▼                                             ▼
PENDING                                       REJECTED
   │                                             │
   │ approve                                     │ re-generate (admin)
   ▼                                             │
APPROVED ◄───────────────────────────────────────┘
   │
   │ mark-paid
   ▼
  PAID (terminal)
```

## LOAN STATUS STATE MACHINE

```
PENDING ──► APPROVED ──► ACTIVE ──► COMPLETED (all EMIs paid)
   │                        │
   │ reject                 │ default / cancel
   ▼                        ▼
REJECTED                DEFAULTED / CANCELLED
```
