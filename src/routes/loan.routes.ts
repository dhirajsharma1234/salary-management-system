/** @format */

// src/routes/loan.routes.ts
import { Router } from "express";
import { loanController } from "../controllers/loan.controller";
import { protect, restrictTo } from "../middleware/auth.middleware";
import { UserRole } from "../types";

const router = Router();

router.use(protect);

router.post("/", restrictTo(UserRole.ADMIN), loanController.createLoan);
router.get("/", loanController.getLoans);
router.get(
    "/employee/:employeeId/summary",
    loanController.getEmployeeLoanSummary,
);
router.get("/:id", loanController.getLoanById);
router.patch(
    "/:id/status",
    restrictTo(UserRole.ADMIN),
    loanController.updateLoanStatus,
);
router.post(
    "/:id/pay-emi",
    restrictTo(UserRole.ADMIN),
    loanController.recordEmiPayment,
);

export default router;
