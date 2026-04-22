/** @format */

// src/routes/location.routes.ts
import { Router } from "express";
import { locationController } from "../controllers/location.controller";
import { protect, restrictTo } from "../middleware/auth.middleware";
import { UserRole } from "../types";

const router = Router();

router.use(protect);

router.post("/", restrictTo(UserRole.ADMIN), locationController.createLocation);
router.get("/", locationController.getLocations);
router.get("/:id", locationController.getLocationById);
router.patch(
    "/:id",
    restrictTo(UserRole.ADMIN),
    locationController.updateLocation,
);
router.delete(
    "/:id",
    restrictTo(UserRole.ADMIN),
    locationController.deleteLocation,
);

export default router;
