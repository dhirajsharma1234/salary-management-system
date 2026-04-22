# API Reference — cURL Examples

> **Base URL:** `http://localhost:5000/api`
>
> Set these variables before running curls:
> ```bash
> BASE=http://localhost:5000/api
> TOKEN=<your-access-token>
> ```

---

## AUTH

```bash
# Register
curl -X POST $BASE/auth/register \
  -H "Content-Type: application/json" \
  -d '{ "name": "Admin User", "email": "admin@ddpcs.in", "password": "Admin@123", "role": "admin" }'

# Login
curl -X POST $BASE/auth/login \
  -H "Content-Type: application/json" \
  -d '{ "email": "admin@ddpcs.in", "password": "Admin@123" }'

# Get current user
curl -X GET $BASE/auth/me \
  -H "Authorization: Bearer $TOKEN"

# Refresh tokens
curl -X POST $BASE/auth/refresh-token \
  -H "Content-Type: application/json" \
  -d '{ "refreshToken": "<your-refresh-token>" }'

# Change password
curl -X POST $BASE/auth/change-password \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "currentPassword": "Admin@123", "newPassword": "NewPass@456" }'

# Forgot password
curl -X POST $BASE/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{ "email": "employee@ddpcs.in" }'

# Reset password
curl -X POST $BASE/auth/reset-password \
  -H "Content-Type: application/json" \
  -d '{ "token": "<reset-token-from-email>", "newPassword": "Reset@123" }'
```

---

## EMPLOYEES

```bash
# Create employee (JSON — no photo)
curl -X POST $BASE/employees \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Rajesh Kumar",
    "email": "rajesh@ddpcs.in",
    "phone": "9876543210",
    "gender": "male",
    "dateOfBirth": "1995-03-15",
    "departmentId": "<dept-id>",
    "designationId": "<desig-id>",
    "locationId": "<location-id>",
    "currentSalary": 65000,
    "joiningDate": "2024-01-15"
  }'

# Create employee with profile photo (multipart/form-data)
curl -X POST $BASE/employees \
  -H "Authorization: Bearer $TOKEN" \
  -F "name=Rajesh Kumar" \
  -F "email=rajesh@ddpcs.in" \
  -F "phone=9876543210" \
  -F "gender=male" \
  -F "dateOfBirth=1995-03-15" \
  -F "departmentId=<dept-id>" \
  -F "designationId=<desig-id>" \
  -F "locationId=<location-id>" \
  -F "currentSalary=65000" \
  -F "joiningDate=2024-01-15" \
  -F "profileImage=@/path/to/photo.jpg"

# List employees (paginated)
curl -X GET "$BASE/employees?page=1&limit=10" \
  -H "Authorization: Bearer $TOKEN"

# Search employees
curl -X GET "$BASE/employees?search=Rajesh&departmentId=<dept-id>&status=active" \
  -H "Authorization: Bearer $TOKEN"

# Get employee by ID
curl -X GET $BASE/employees/<employee-id> \
  -H "Authorization: Bearer $TOKEN"

# Update employee (JSON)
curl -X PATCH $BASE/employees/<employee-id> \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "currentSalary": 72000, "phone": "9876543211" }'

# Update employee with new profile photo (multipart)
curl -X PATCH $BASE/employees/<employee-id> \
  -H "Authorization: Bearer $TOKEN" \
  -F "currentSalary=72000" \
  -F "profileImage=@/path/to/new-photo.jpg"

# Update profile image only (admin or own employee)
curl -X PATCH $BASE/employees/<employee-id>/profile-image \
  -H "Authorization: Bearer $TOKEN" \
  -F "profileImage=@/path/to/photo.jpg"

# Change employee status
curl -X PATCH $BASE/employees/<employee-id>/status \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "status": "inactive" }'

# Get employees by department
curl -X GET $BASE/employees/department/<dept-id> \
  -H "Authorization: Bearer $TOKEN"

# Employee stats (admin)
curl -X GET $BASE/employees/stats \
  -H "Authorization: Bearer $TOKEN"

# Upcoming birthdays
curl -X GET $BASE/employees/upcoming-birthdays \
  -H "Authorization: Bearer $TOKEN"

# Upcoming work anniversaries
curl -X GET $BASE/employees/upcoming-anniversaries \
  -H "Authorization: Bearer $TOKEN"

# Export all employees to CSV (admin)
curl -X GET "$BASE/employees/export/csv" \
  -H "Authorization: Bearer $TOKEN" \
  --output employees.csv

# Export with filters
curl -X GET "$BASE/employees/export/csv?status=active&departmentId=<dept-id>" \
  -H "Authorization: Bearer $TOKEN" \
  --output employees-active-engineering.csv

# Export with search
curl -X GET "$BASE/employees/export/csv?search=Rajesh&locationId=<location-id>" \
  -H "Authorization: Bearer $TOKEN" \
  --output employees-search.csv
```

---

## DEPARTMENTS

```bash
# Create department
curl -X POST $BASE/departments \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "name": "Engineering", "code": "ENG", "description": "Software development team" }'

# List departments
curl -X GET $BASE/departments \
  -H "Authorization: Bearer $TOKEN"

# Get department by ID
curl -X GET $BASE/departments/<dept-id> \
  -H "Authorization: Bearer $TOKEN"

# Update department
curl -X PATCH $BASE/departments/<dept-id> \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "name": "Software Engineering", "description": "Updated description" }'

# Delete department (soft)
curl -X DELETE $BASE/departments/<dept-id> \
  -H "Authorization: Bearer $TOKEN"

# Department stats
curl -X GET $BASE/departments/stats \
  -H "Authorization: Bearer $TOKEN"
```

---

## DESIGNATIONS

```bash
# Create designation
curl -X POST $BASE/designations \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Software Engineer",
    "code": "SWE",
    "level": 3,
    "minSalary": 40000,
    "maxSalary": 120000,
    "responsibilities": ["Code review", "Feature development"]
  }'

# List designations
curl -X GET $BASE/designations \
  -H "Authorization: Bearer $TOKEN"

# Get by ID
curl -X GET $BASE/designations/<desig-id> \
  -H "Authorization: Bearer $TOKEN"

# Update designation
curl -X PATCH $BASE/designations/<desig-id> \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "maxSalary": 150000 }'

# Delete designation (soft)
curl -X DELETE $BASE/designations/<desig-id> \
  -H "Authorization: Bearer $TOKEN"
```

---

## LOCATIONS

```bash
# Create location
curl -X POST $BASE/locations \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Ludhiana HQ",
    "code": "LDH",
    "address": "Plot No R7, Focal Point, Phase 5",
    "city": "Ludhiana",
    "state": "Punjab",
    "pincode": "141010"
  }'

# List locations
curl -X GET $BASE/locations \
  -H "Authorization: Bearer $TOKEN"

# Get by ID
curl -X GET $BASE/locations/<location-id> \
  -H "Authorization: Bearer $TOKEN"

# Update location
curl -X PATCH $BASE/locations/<location-id> \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "address": "Updated address" }'

# Delete location (soft)
curl -X DELETE $BASE/locations/<location-id> \
  -H "Authorization: Bearer $TOKEN"
```

---

## SALARIES

```bash
# Preview salary calculation (no DB write)
curl -X POST $BASE/salaries/calculate \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "employeeId": "<employee-id>",
    "month": 4,
    "year": 2026,
    "totalWorkingDays": 26,
    "presentDays": 24,
    "halfDays": 1
  }'

# Generate salary for one employee
curl -X POST $BASE/salaries/generate \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "employeeId": "<employee-id>",
    "month": 4,
    "year": 2026,
    "totalWorkingDays": 26,
    "presentDays": 24,
    "halfDays": 1,
    "bonusAmount": 5000
  }'

# Bulk generate (all active employees)
curl -X POST $BASE/salaries/bulk-generate \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "month": 4, "year": 2026 }'

# Bulk generate (specific employees with custom attendance)
curl -X POST $BASE/salaries/bulk-generate \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "month": 4,
    "year": 2026,
    "attendanceMap": {
      "<employee-id-1>": { "totalWorkingDays": 26, "presentDays": 26, "halfDays": 0 },
      "<employee-id-2>": { "totalWorkingDays": 26, "presentDays": 22, "halfDays": 2 }
    }
  }'

# List all salaries
curl -X GET "$BASE/salaries?page=1&limit=10&month=4&year=2026" \
  -H "Authorization: Bearer $TOKEN"

# List salaries for one employee
curl -X GET "$BASE/salaries?employeeId=<employee-id>&year=2026" \
  -H "Authorization: Bearer $TOKEN"

# Get salary by ID
curl -X GET $BASE/salaries/<salary-id> \
  -H "Authorization: Bearer $TOKEN"

# Get salary slip data (structured for rendering)
curl -X GET $BASE/salaries/slip/<salary-id> \
  -H "Authorization: Bearer $TOKEN"

# Salary stats (cached 1hr)
curl -X GET "$BASE/salaries/stats?month=4&year=2026" \
  -H "Authorization: Bearer $TOKEN"

# Approve salary
curl -X PATCH $BASE/salaries/<salary-id>/approve \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "remarks": "Approved for April 2026" }'

# Reject salary
curl -X PATCH $BASE/salaries/<salary-id>/reject \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "reason": "Incorrect attendance data" }'

# Mark as paid
curl -X PATCH $BASE/salaries/<salary-id>/pay \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "paymentMode": "bank_transfer", "transactionId": "TXN20260418001" }'

# Download salary slip PDF (streams file)
curl -X GET $BASE/salaries/<salary-id>/download-pdf \
  -H "Authorization: Bearer $TOKEN" \
  --output salary-slip.pdf

# Send salary slip email manually
curl -X POST $BASE/salaries/<salary-id>/send-email \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "email": "rajesh@ddpcs.in" }'

# Send bulk salary slip emails
curl -X POST $BASE/salaries/bulk/send-emails \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "month": 4, "year": 2026 }'

# Export salaries to CSV
curl -X GET "$BASE/salaries/export/csv?month=4&year=2026&status=approved" \
  -H "Authorization: Bearer $TOKEN" \
  --output salaries-april-2026.csv
```

---

## LOANS

```bash
# Create loan application
curl -X POST $BASE/loans \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "employeeId": "<employee-id>",
    "loanType": "personal",
    "loanAmount": 100000,
    "interestRate": 12,
    "tenureMonths": 12,
    "startDate": "2026-05-01",
    "purpose": "Medical emergency"
  }'

# List all loans
curl -X GET "$BASE/loans?page=1&limit=10&status=active" \
  -H "Authorization: Bearer $TOKEN"

# Get loan by ID
curl -X GET $BASE/loans/<loan-id> \
  -H "Authorization: Bearer $TOKEN"

# Employee loan summary
curl -X GET $BASE/loans/employee/<employee-id>/summary \
  -H "Authorization: Bearer $TOKEN"

# Approve loan
curl -X PATCH $BASE/loans/<loan-id>/status \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "status": "active", "remarks": "Approved by HR" }'

# Reject loan
curl -X PATCH $BASE/loans/<loan-id>/status \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "status": "rejected", "remarks": "Exceeds loan limit" }'

# Record EMI payment
curl -X POST $BASE/loans/<loan-id>/pay-emi \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "paymentDate": "2026-05-01", "transactionId": "EMI001" }'
```

---

## INCREMENTS

```bash
# Create increment
curl -X POST $BASE/increments \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "employeeId": "<employee-id>",
    "newSalary": 75000,
    "incrementType": "annual",
    "effectiveDate": "2026-04-01",
    "reason": "Annual performance review — exceeds expectations"
  }'

# List all increments
curl -X GET "$BASE/increments?page=1&limit=10" \
  -H "Authorization: Bearer $TOKEN"

# Filter by employee
curl -X GET "$BASE/increments?employeeId=<employee-id>" \
  -H "Authorization: Bearer $TOKEN"

# Get increment by ID
curl -X GET $BASE/increments/<increment-id> \
  -H "Authorization: Bearer $TOKEN"

# Employee increment history
curl -X GET $BASE/increments/employee/<employee-id>/history \
  -H "Authorization: Bearer $TOKEN"

# Increment stats (admin)
curl -X GET "$BASE/increments/stats?year=2026" \
  -H "Authorization: Bearer $TOKEN"
```
