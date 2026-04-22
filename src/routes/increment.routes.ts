/** @format */

// src/routes/increment.routes.ts
import { Router } from "express";
import { incrementController } from "../controllers/increment.controller";
import { protect, restrictTo } from "../middleware/auth.middleware";
import { UserRole } from "../types";

const router = Router();

router.use(protect);

router.post(
    "/",
    restrictTo(UserRole.ADMIN),
    incrementController.createIncrement,
);
router.get("/", incrementController.getIncrements);
router.get(
    "/stats",
    restrictTo(UserRole.ADMIN),
    incrementController.getIncrementStats,
);
router.get(
    "/employee/:employeeId/history",
    incrementController.getEmployeeIncrementHistory,
);
router.get("/:id", incrementController.getIncrementById);

export default router;
