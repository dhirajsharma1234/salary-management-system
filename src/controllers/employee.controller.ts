/** @format */

// src/controllers/employee.controller.ts
import { Request, Response, NextFunction } from "express";
import fs from "fs";
import { employeeService } from "../services/employee.service";
import { uploadImage } from "../utils/cloudinary";
import { AppError } from "../utils/AppError";
import { AuthRequest } from "../types";
import { UserRole } from "../types";

export const employeeController = {
    // Get upcoming birthdays (only returns name, employeeId, dateOfBirth)
    async getUpcomingBirthdays(
        req: Request,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const upcomingBirthdays =
                await employeeService.getUpcomingBirthdays();

            res.status(200).json({
                success: true,
                data: upcomingBirthdays,
            });
        } catch (error) {
            next(error);
        }
    },

    // Get upcoming work anniversaries (only returns name, employeeId, joiningDate)
    async getUpcomingAnniversaries(
        req: Request,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const upcomingAnniversaries =
                await employeeService.getUpcomingAnniversaries();
            res.status(200).json({
                success: true,
                data: upcomingAnniversaries,
            });
        } catch (error) {
            next(error);
        }
    },

    async createEmployee(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            let employee: any = await employeeService.createEmployee(
                req.body,
                req.user!.id,
            );

            // Upload profile image after creation so we have the employeeId for the public_id
            if ((req as any).file) {
                const url = await uploadImage(
                    (req as any).file.buffer,
                    "employee-profiles",
                    employee.employeeId,
                );
                employee = await employeeService.updateEmployee(
                    (employee._id as any).toString(),
                    { profileImage: url },
                    req.user!.id,
                );
            }

            res.status(201).json({
                success: true,
                message: "Employee created successfully",
                data: employee,
            });
        } catch (error) {
            next(error);
        }
    },

    async getEmployees(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await employeeService.getEmployees(req.query);
            res.status(200).json({
                success: true,
                data: result.employees,
                meta: result.meta,
            });
        } catch (error) {
            next(error);
        }
    },

    async getEmployeeById(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const employee = await employeeService.getEmployeeById(
                req.params.id,
            );
            res.status(200).json({
                success: true,
                data: employee,
            });
        } catch (error) {
            next(error);
        }
    },

    async updateEmployee(
        req: AuthRequest | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            let body = { ...req.body };

            if (req.file) {
                // Need employeeId for the Cloudinary public_id — fetch it first
                const existing: any = await employeeService.getEmployeeById(req.params.id);
                body.profileImage = await uploadImage(
                    req.file.buffer,
                    "employee-profiles",
                    existing.employeeId,
                );
            }

            const employee = await employeeService.updateEmployee(
                req.params.id,
                body,
                req.user!.id,
            );
            res.status(200).json({
                success: true,
                message: "Employee updated successfully",
                data: employee,
            });
        } catch (error) {
            next(error);
        }
    },

    async changeStatus(
        req: AuthRequest | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const employee = await employeeService.changeStatus(
                req.params.id,
                req.body.status,
                req.user!.id,
            );
            res.status(200).json({
                success: true,
                message: `Employee status changed to ${req.body.status}`,
                data: employee,
            });
        } catch (error) {
            next(error);
        }
    },

    async updateProfileImage(req: AuthRequest | any, res: Response, next: NextFunction) {
        try {
            if (!req.file) throw new AppError("No image file provided", 400);

            const employee: any = await employeeService.getEmployeeById(req.params.id);

            // Employees can only update their own picture; admins can update any
            if (
                req.user!.role !== UserRole.ADMIN &&
                employee.userId?.toString() !== req.user!.id
            ) {
                throw new AppError("Not authorized to update this employee's profile image", 403);
            }

            const url = await uploadImage(
                req.file.buffer,
                "employee-profiles",
                employee.employeeId,
            );

            const updated = await employeeService.updateEmployee(
                req.params.id,
                { profileImage: url },
                req.user!.id,
            );

            res.status(200).json({
                success: true,
                message: "Profile image updated successfully",
                data: { profileImage: (updated as any).profileImage },
            });
        } catch (error) {
            next(error);
        }
    },

    async getEmployeeStats(req: Request, res: Response, next: NextFunction) {
        try {
            const stats = await employeeService.getEmployeeStats();
            res.status(200).json({
                success: true,
                data: stats,
            });
        } catch (error) {
            next(error);
        }
    },

    async exportEmployees(req: Request, res: Response, next: NextFunction) {
        try {
            const filePath = await employeeService.exportEmployeesToCSV(req.query);
            res.download(filePath, "employees.csv", (err) => {
                setTimeout(() => {
                    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                }, 60_000);
                if (err && !res.headersSent) next(err);
            });
        } catch (error) {
            next(error);
        }
    },

    async getEmployeesByDepartment(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const result = await employeeService.getEmployeesByDepartment(
                req.params.departmentId,
            );
            res.status(200).json({
                success: true,
                data: result,
            });
        } catch (error) {
            next(error);
        }
    },
};
