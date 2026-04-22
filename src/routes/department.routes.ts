/** @format */

// src/routes/department.routes.ts
import { Router } from "express";
import { departmentController } from "../controllers/department.controller";
import { protect, restrictTo } from "../middleware/auth.middleware";
import { UserRole } from "../types";

const router = Router();

router.use(protect);

router.post(
    "/",
    restrictTo(UserRole.ADMIN),
    departmentController.createDepartment,
);
router.get("/", departmentController.getDepartments);
router.get(
    "/stats",
    restrictTo(UserRole.ADMIN),
    departmentController.getDepartmentStats,
);
router.get("/:id", departmentController.getDepartmentById);
router.patch(
    "/:id",
    restrictTo(UserRole.ADMIN),
    departmentController.updateDepartment,
);
router.delete(
    "/:id",
    restrictTo(UserRole.ADMIN),
    departmentController.deleteDepartment,
);

export default router;
