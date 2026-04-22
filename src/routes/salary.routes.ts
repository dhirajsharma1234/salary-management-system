/** @format */

// src/routes/salary.routes.ts
import { Router } from "express";
import { salaryController } from "../controllers/salary.controller";
import { protect, restrictTo } from "../middleware/auth.middleware";
import { UserRole } from "../types";

const router = Router();

// All routes require authentication
router.use(protect);

// Calculation and generation (Admin only for generation)
router.post("/calculate", salaryController.calculateSalary);
router.post(
    "/generate",
    restrictTo(UserRole.ADMIN),
    salaryController.generateSalary,
);
router.post(
    "/bulk-generate",
    restrictTo(UserRole.ADMIN),
    salaryController.generateBulkSalaries,
);

// Get salaries (accessible to all authenticated users)
router.get("/", salaryController.getSalaries);
router.get(
    "/stats",
    restrictTo(UserRole.ADMIN),
    salaryController.getSalaryStats,
);
router.get("/slip/:id", salaryController.getSalarySlip);
router.get("/:id", salaryController.getSalaryById);

// Approval and payment (Admin only)
router.patch(
    "/:id/approve",
    restrictTo(UserRole.ADMIN),
    salaryController.approveSalary,
);
router.patch(
    "/:id/pay",
    restrictTo(UserRole.ADMIN),
    salaryController.markAsPaid,
);
router.patch(
    "/:id/reject",
    restrictTo(UserRole.ADMIN),
    salaryController.rejectSalary,
);

// NEW ROUTES for PDF, CSV, Email
router.get("/:id/download-pdf", salaryController.downloadSalarySlip);
router.get(
    "/export/csv",
    restrictTo(UserRole.ADMIN),
    salaryController.exportSalariesToCSV,
);
router.post(
    "/:id/send-email",
    restrictTo(UserRole.ADMIN),
    salaryController.sendSalarySlipEmail,
);
router.post(
    "/bulk/send-emails",
    restrictTo(UserRole.ADMIN),
    salaryController.sendBulkSalarySlips,
);

export default router;
