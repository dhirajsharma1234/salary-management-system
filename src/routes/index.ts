/** @format */

// src/routes/auth.routes.ts
import { Router } from "express";
import authRoute from "./auth.routes";
import employeeRoute from "./employee.routes";
import departmentRoutes from "./department.routes";
import designationRoutes from "./designation.routes";
import locationRoutes from "./location.routes";
import loanRoutes from "./loan.routes";
import incrementRoutes from "./increment.routes";
import salaryRoutes from "./salary.routes";
const router = Router();

// Public routes
router.use("/auth", authRoute);
router.use("/employees", employeeRoute);

// Add after employee routes
router.use("/departments", departmentRoutes);
router.use("/designations", designationRoutes);
router.use("/locations", locationRoutes);
router.use("/loans", loanRoutes);
router.use("/increments", incrementRoutes);
router.use("/salaries", salaryRoutes);

export default router;
