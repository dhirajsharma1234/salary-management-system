/** @format */

// src/controllers/salary.controller.ts
import { Request, Response, NextFunction } from "express";
import { salaryService } from "../services/salary.service";
import { AuthRequest } from "../types";
import { logger } from "../config/logger";
import fs from "fs";

export const salaryController = {
    // Calculate salary (preview without saving)
    async calculateSalary(req: Request, res: Response, next: NextFunction) {
        try {
            const calculation = await salaryService.calculateSalary(req.body);
            res.status(200).json({
                success: true,
                data: calculation,
            });
        } catch (error) {
            next(error);
        }
    },

    // Generate salary for single employee
    async generateSalary(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const salary = await salaryService.generateSalary(
                req.body,
                req.user!.id,
            );
            res.status(201).json({
                success: true,
                message: "Salary generated successfully",
                data: salary,
            });
        } catch (error) {
            next(error);
        }
    },

    // Generate salaries for all employees (bulk)
    async generateBulkSalaries(
        req: AuthRequest,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const { month, year, attendanceData } = req.body;

            // Convert attendanceData array to Map
            const attendanceMap = new Map();
            if (attendanceData && Array.isArray(attendanceData)) {
                attendanceData.forEach((item: any) => {
                    attendanceMap.set(item.employeeId, {
                        totalWorkingDays: item.totalWorkingDays,
                        presentDays: item.presentDays,
                        halfDays: item.halfDays || 0,
                    });
                });
            }

            const result = await salaryService.generateBulkSalaries(
                month,
                year,
                attendanceMap,
                req.user!.id,
            );

            res.status(202).json({
                success: true,
                message: "Bulk salary generation completed",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    },

    // Get all salaries
    async getSalaries(req: Request, res: Response, next: NextFunction) {
        try {
            const { employeeId } = req.query;

            if (employeeId) {
                const result = await salaryService.getEmployeeSalaries(
                    employeeId as string,
                    req.query,
                );
                res.status(200).json({
                    success: true,
                    data: result.salaries,
                    meta: result.meta,
                });
            } else {
                const result = await salaryService.getAllSalaries(req.query);
                res.status(200).json({
                    success: true,
                    data: result.salaries,
                    meta: result.meta,
                });
            }
        } catch (error) {
            next(error);
        }
    },

    // Get salary by ID
    async getSalaryById(req: Request | any, res: Response, next: NextFunction) {
        try {
            const salary = await salaryService.getSalaryById(req.params.id);
            res.status(200).json({
                success: true,
                data: salary,
            });
        } catch (error) {
            next(error);
        }
    },

    // Approve salary
    async approveSalary(
        req: AuthRequest | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const salary = await salaryService.approveSalary(
                req.params.id,
                req.user!.id,
                req.body.remarks,
            );
            res.status(200).json({
                success: true,
                message: "Salary approved successfully",
                data: salary,
            });
        } catch (error) {
            next(error);
        }
    },

    // Mark as paid
    async markAsPaid(
        req: AuthRequest | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const { paymentMode, transactionId } = req.body;
            const salary = await salaryService.markAsPaid(
                req.params.id,
                paymentMode,
                transactionId,
            );
            res.status(200).json({
                success: true,
                message: "Salary marked as paid",
                data: salary,
            });
        } catch (error) {
            next(error);
        }
    },

    // Reject salary
    async rejectSalary(
        req: AuthRequest | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const { reason } = req.body;
            const salary = await salaryService.rejectSalary(
                req.params.id,
                req.user!.id,
                reason,
            );
            res.status(200).json({
                success: true,
                message: "Salary rejected",
                data: salary,
            });
        } catch (error) {
            next(error);
        }
    },

    // Get salary statistics
    async getSalaryStats(req: Request, res: Response, next: NextFunction) {
        try {
            const { month, year } = req.query;
            const stats = await salaryService.getSalaryStats(
                parseInt(month as string),
                parseInt(year as string),
            );
            res.status(200).json({
                success: true,
                data: stats,
            });
        } catch (error) {
            next(error);
        }
    },

    // Get salary slip data
    async getSalarySlip(req: Request | any, res: Response, next: NextFunction) {
        try {
            const slipData = await salaryService.getSalarySlipData(
                req.params.id,
            );
            res.status(200).json({
                success: true,
                data: slipData,
            });
        } catch (error) {
            next(error);
        }
    },

    // Download Salary Slip PDF
    async downloadSalarySlip(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const filePath = await salaryService.downloadSalarySlip(
                req.params.id,
            );

            const filename = `Salary-Slip-${req.params.id}.pdf`;
            res.download(filePath, filename, (err) => {
                if (err) logger.error("Salary slip download error", { error: (err as Error).message });
                setTimeout(() => {
                    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                }, 30000);
            });
        } catch (error) {
            next(error);
        }
    },

    // Export Salaries to CSV
    async exportSalariesToCSV(req: Request, res: Response, next: NextFunction) {
        try {
            const filePath = await salaryService.exportSalariesToCSV(req.query);

            res.download(filePath, "salary_report.csv", (err) => {
                if (err) console.error("Download error:", err);
                setTimeout(() => {
                    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                }, 60000);
            });
        } catch (error) {
            next(error);
        }
    },

    // Send Salary Slip via Email
    async sendSalarySlipEmail(
        req: AuthRequest | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const { email } = req.body;
            await salaryService.sendSalarySlipEmail(req.params.id, email);
            res.status(200).json({
                success: true,
                message: "Salary slip sent via email successfully",
            });
        } catch (error) {
            next(error);
        }
    },

    // Send Bulk Salary Slips
    async sendBulkSalarySlips(
        req: AuthRequest,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const { month, year } = req.body;
            const result = await salaryService.sendBulkSalarySlips(month, year);
            res.status(200).json({
                success: true,
                message: "Bulk salary slips sent",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    },
};
