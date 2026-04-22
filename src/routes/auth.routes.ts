/** @format */

// src/routes/auth.routes.ts
import { Router } from "express";
import { authController } from "../controllers/auth.controller";
import { protect } from "../middleware/auth.middleware";
import { authValidation } from "../middleware/validation.middleware";

const router = Router();

// Public routes
router.post("/register", authValidation.register, authController.register);
router.post("/login", authValidation.login, authController.login);
router.post("/refresh-token", authValidation.refreshToken, authController.refreshToken);
router.post("/forgot-password", authValidation.forgotPassword, authController.forgotPassword);
router.post("/reset-password", authValidation.resetPassword, authController.resetPassword);

// Protected routes
router.get("/me", protect, authController.getMe);
router.post("/change-password", protect, authValidation.changePassword, authController.changePassword);

export default router;
