#!/bin/bash

echo "🚀 Creating Production Grade Express TS Structure..."

# Root src
mkdir -p src

# Config
mkdir -p src/config
touch src/config/{index.ts,database.ts,redis.ts,logger.ts}

# Models
mkdir -p src/models
touch src/models/index.ts
touch src/models/{User.model.ts,Employee.model.ts,BankDetails.model.ts,Attendance.model.ts,Salary.model.ts,Payment.model.ts,Notification.model.ts}

# Services
mkdir -p src/services
touch src/services/{auth.service.ts,employee.service.ts,attendance.service.ts,salary.service.ts,payment.service.ts,bankDetails.service.ts,report.service.ts,email.service.ts}

# Controllers
mkdir -p src/controllers
touch src/controllers/{auth.controller.ts,employee.controller.ts,attendance.controller.ts,salary.controller.ts,payment.controller.ts,bankDetails.controller.ts,report.controller.ts,dashboard.controller.ts}

# Routes
mkdir -p src/routes
touch src/routes/index.ts
touch src/routes/{auth.routes.ts,employee.routes.ts,attendance.routes.ts,salary.routes.ts,payment.routes.ts,bankDetails.routes.ts,report.routes.ts,dashboard.routes.ts}

# Middleware
mkdir -p src/middleware
touch src/middleware/{auth.middleware.ts,validation.middleware.ts,error.middleware.ts,rateLimit.middleware.ts,upload.middleware.ts}

# Validators
mkdir -p src/validators
touch src/validators/{auth.validator.ts,employee.validator.ts,attendance.validator.ts,salary.validator.ts,payment.validator.ts,bankDetails.validator.ts}

# Jobs
mkdir -p src/jobs
touch src/jobs/{queues.ts,workers.ts,flows.ts,cronJobs.ts}

# Utils
mkdir -p src/utils
touch src/utils/{AppError.ts,helpers.ts,encryption.ts,csvExport.ts,pdfGenerator.ts,validators.ts}

# Types
mkdir -p src/types
touch src/types/index.ts

# Templates
mkdir -p src/templates/email
touch src/templates/email/{welcome.hbs,password-reset.hbs,salary-approved.hbs,salary-rejected.hbs,payment-completed.hbs,monthly-summary.hbs}

# Entry file
touch src/server.ts

echo "✅ Structure Created Successfully!"