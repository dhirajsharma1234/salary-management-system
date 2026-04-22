/** @format */

// src/routes/employee.routes.ts
import { Router } from "express";
import { employeeController } from "../controllers/employee.controller";
import { protect, restrictTo } from "../middleware/auth.middleware";
import { employeeValidation } from "../middleware/validation.middleware";
import { uploadProfileImage } from "../middleware/upload.middleware";
import { UserRole } from "../types";

const router = Router();

router.use(protect);

// CREATE - Admin only (accepts multipart/form-data OR application/json)
router.post("/", restrictTo(UserRole.ADMIN), uploadProfileImage, employeeValidation.create, employeeController.createEmployee);

// STATIC ROUTES FIRST
router.get(
    "/stats",
    restrictTo(UserRole.ADMIN),
    employeeController.getEmployeeStats,
);

router.get("/upcoming-birthdays", employeeController.getUpcomingBirthdays);
router.get(
    "/upcoming-anniversaries",
    employeeController.getUpcomingAnniversaries,
);

router.get(
    "/department/:departmentId",
    employeeController.getEmployeesByDepartment,
);

// GENERIC LIST
router.get("/", employeeValidation.query, employeeController.getEmployees);

// CSV EXPORT - Admin only
router.get("/export/csv", restrictTo(UserRole.ADMIN), employeeController.exportEmployees);

// DYNAMIC ROUTES LAST
router.get("/:id", employeeController.getEmployeeById);

// UPDATE - Admin only (accepts multipart/form-data OR application/json)
router.patch(
    "/:id",
    restrictTo(UserRole.ADMIN),
    uploadProfileImage,
    employeeValidation.update,
    employeeController.updateEmployee,
);

// UPDATE PROFILE IMAGE - Admin or own employee
router.patch(
    "/:id/profile-image",
    uploadProfileImage,
    employeeController.updateProfileImage,
);

// CHANGE STATUS - Admin only
router.patch(
    "/:id/status",
    restrictTo(UserRole.ADMIN),
    employeeValidation.changeStatus,
    employeeController.changeStatus,
);

export default router;
