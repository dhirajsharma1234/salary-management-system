/** @format */

// src/routes/designation.routes.ts
import { Router } from "express";
import { designationController } from "../controllers/designation.controller";
import { protect, restrictTo } from "../middleware/auth.middleware";
import { UserRole } from "../types";

const router = Router();

router.use(protect);

router.post(
    "/",
    restrictTo(UserRole.ADMIN),
    designationController.createDesignation,
);
router.get("/", designationController.getDesignations);
router.get("/:id", designationController.getDesignationById);
router.patch(
    "/:id",
    restrictTo(UserRole.ADMIN),
    designationController.updateDesignation,
);
router.delete(
    "/:id",
    restrictTo(UserRole.ADMIN),
    designationController.deleteDesignation,
);

export default router;
