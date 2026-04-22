/** @format */

import mongoose from "mongoose";
import path from "path";
import fs from "fs";
import { Parser } from "json2csv";
import { Salary } from "../models/Salary.model";
import { Employee } from "../models/Employee.model";
import { AppError } from "../utils/AppError";
import { SalaryStatus } from "../types/salary.types";
import { logger } from "../config/logger";
import { emailJobs } from "../jobs/email.job";
import { emailQueue } from "../queues/email.queue";
import { notificationJobs } from "../jobs/notification.job";
import { buildSalarySlipPdf } from "../utils/pdf.util";

// ─── helpers ────────────────────────────────────────────────────────────────

function calcIncomeTax(annualBasic: number): number {
    let tax = 0;
    if (annualBasic <= 250000) return 0;
    if (annualBasic > 250000)
        tax += Math.min(annualBasic - 250000, 250000) * 0.05;
    if (annualBasic > 500000)
        tax += Math.min(annualBasic - 500000, 500000) * 0.2;
    if (annualBasic > 1000000) tax += (annualBasic - 1000000) * 0.3;
    return Math.floor(tax / 12); // monthly
}

function buildComponents(employee: any, data: any) {
    const totalWorkingDays: number = Number(data.totalWorkingDays) || 26;
    const presentDays: number = Number(data.presentDays) || totalWorkingDays;
    const halfDays: number = Number(data.halfDays) || 0;
    const absentDays = totalWorkingDays - presentDays - halfDays;
    const paidDays = presentDays + halfDays * 0.5;

    const perDaySalary = employee.currentSalary / totalWorkingDays;
    const basicSalary = Math.round(perDaySalary * paidDays);

    const hra =
        data.hra != null ? Number(data.hra) : Math.round(basicSalary * 0.1);
    const da =
        data.da != null ? Number(data.da) : Math.round(basicSalary * 0.05);
    const ta = data.ta != null ? Number(data.ta) : 800;
    const otherAllowances = Number(data.otherAllowances) || 0;
    const bonusAmount = Number(data.bonusAmount) || 0;
    const overtimeAmount = Number(data.overtimeAmount) || 0;
    const totalEarnings =
        basicSalary +
        hra +
        da +
        ta +
        otherAllowances +
        bonusAmount +
        overtimeAmount;

    const pfDeduction =
        data.pfDeduction != null
            ? Number(data.pfDeduction)
            : Math.min(Math.round(basicSalary * 0.12), 1800);
    const professionalTax =
        data.professionalTax != null
            ? Number(data.professionalTax)
            : basicSalary > 25000
              ? 200
              : 0;
    const incomeTax =
        data.incomeTax != null
            ? Number(data.incomeTax)
            : calcIncomeTax(basicSalary * 12);
    const loanDeduction = Number(data.loanDeduction) || 0;
    const otherDeductions = Number(data.otherDeductions) || 0;
    const totalDeductions =
        pfDeduction +
        professionalTax +
        incomeTax +
        loanDeduction +
        otherDeductions;

    const netSalary = totalEarnings - totalDeductions;

    return {
        totalWorkingDays,
        presentDays,
        halfDays,
        absentDays: Math.max(0, absentDays),
        paidDays,
        perDaySalary: Math.round(perDaySalary),
        basicSalary,
        hra,
        da,
        ta,
        otherAllowances,
        bonusAmount,
        overtimeAmount,
        totalEarnings,
        pfDeduction,
        professionalTax,
        incomeTax,
        loanDeduction,
        otherDeductions,
        totalDeductions,
        netSalary,
    };
}

// ─── service ─────────────────────────────────────────────────────────────────

export const salaryService = {
    // Preview — no DB write
    async calculateSalary(data: any) {
        const employee = await Employee.findById(data.employeeId);
        if (!employee) throw new AppError("Employee not found", 404);
        return buildComponents(employee, data);
    },

    // Generate single salary slip
    async generateSalary(data: any, createdBy: string) {
        const employee = await Employee.findById(data.employeeId);
        if (!employee) throw new AppError("Employee not found", 404);

        const month = Number(data.month);
        const year = Number(data.year);

        const existing = await Salary.findOne({
            employeeId: employee._id,
            month,
            year,
        });
        if (existing && existing.status !== SalaryStatus.REJECTED) {
            throw new AppError(
                `Salary already exists for this month with status: ${existing.status}`,
                400,
            );
        }

        const components = buildComponents(employee, data);

        if (existing) {
            const salary = await Salary.findByIdAndUpdate(
                existing._id,
                {
                    ...components,
                    status: SalaryStatus.DRAFT,
                    generatedBy: new mongoose.Types.ObjectId(createdBy),
                    remarks: `Re-generated after rejection. Previous reason: ${existing.remarks || "N/A"}`,
                },
                { returnDocument: "after" },
            )
                .populate("employeeId", "name employeeId email")
                .populate("generatedBy", "name email")
                .lean();
            return salary;
        }

        const salary = await Salary.create({
            ...components,
            employeeId: employee._id,
            month,
            year,
            status: SalaryStatus.DRAFT,
            generatedBy: new mongoose.Types.ObjectId(createdBy),
        });

        return Salary.findById(salary._id)
            .populate("employeeId", "name employeeId email")
            .populate("generatedBy", "name email")
            .lean();
    },

    // Generate salaries for all / subset of active employees
    async generateBulkSalaries(
        month: number,
        year: number,
        attendanceMap: Map<string, any>,
        createdBy: string,
    ) {
        const employees = await Employee.find({ status: "active" }).select(
            "_id currentSalary employeeId",
        );
        const generated: string[] = [];
        const skipped: string[] = [];
        const errors: { employeeId: string; error: string }[] = [];

        for (const emp of employees) {
            try {
                const exists = await Salary.findOne({
                    employeeId: emp._id,
                    month,
                    year,
                });
                if (exists && exists.status !== SalaryStatus.REJECTED) {
                    skipped.push(emp.employeeId);
                    continue;
                }

                const attendance = attendanceMap.get(emp._id.toString()) || {
                    totalWorkingDays: 26,
                    presentDays: 26,
                    halfDays: 0,
                };

                const components = buildComponents(emp, attendance);

                if (exists) {
                    await Salary.findByIdAndUpdate(exists._id, {
                        ...components,
                        status: SalaryStatus.DRAFT,
                        generatedBy: new mongoose.Types.ObjectId(createdBy),
                        remarks: `Re-generated after rejection. Previous reason: ${exists.remarks || "N/A"}`,
                    });
                    generated.push(emp.employeeId);
                    continue;
                }

                await Salary.create({
                    ...components,
                    employeeId: emp._id,
                    month,
                    year,
                    status: SalaryStatus.DRAFT,
                    generatedBy: new mongoose.Types.ObjectId(createdBy),
                });
                generated.push(emp.employeeId);
            } catch (err: any) {
                errors.push({ employeeId: emp.employeeId, error: err.message });
            }
        }

        return { generated: generated.length, skipped: skipped.length, errors };
    },

    // List all salaries
    async getAllSalaries(query: any = {}) {
        const {
            page = 1,
            limit = 10,
            status,
            month,
            year,
            sortBy = "createdAt",
            sortOrder = "desc",
        } = query;
        const skip = (Number(page) - 1) * Number(limit);
        const filter: any = {};

        if (status) filter.status = status;
        if (month) filter.month = Number(month);
        if (year) filter.year = Number(year);

        const [salaries, total] = await Promise.all([
            Salary.find(filter)
                .populate("employeeId", "name employeeId email")
                .sort({ [sortBy]: sortOrder === "desc" ? -1 : 1 })
                .skip(skip)
                .limit(Number(limit))
                .lean(),
            Salary.countDocuments(filter),
        ]);

        return {
            salaries,
            meta: {
                page: Number(page),
                limit: Number(limit),
                total,
                totalPages: Math.ceil(total / Number(limit)),
            },
        };
    },

    // List salaries for a specific employee
    async getEmployeeSalaries(employeeId: string, query: any = {}) {
        const { page = 1, limit = 10, status, year } = query;
        const skip = (Number(page) - 1) * Number(limit);
        const filter: any = {
            employeeId: new mongoose.Types.ObjectId(employeeId),
        };

        if (status) filter.status = status;
        if (year) filter.year = Number(year);

        const [salaries, total] = await Promise.all([
            Salary.find(filter)
                .sort({ year: -1, month: -1 })
                .skip(skip)
                .limit(Number(limit))
                .lean(),
            Salary.countDocuments(filter),
        ]);

        return {
            salaries,
            meta: {
                page: Number(page),
                limit: Number(limit),
                total,
                totalPages: Math.ceil(total / Number(limit)),
            },
        };
    },

    async getSalaryById(id: string) {
        const salary = await Salary.findById(id)
            .populate(
                "employeeId",
                "name employeeId email phone departmentId designationId",
            )
            .populate("approvedBy", "name email")
            .populate("generatedBy", "name email")
            .lean();
        if (!salary) throw new AppError("Salary not found", 404);
        return salary;
    },

    async approveSalary(id: string, approvedBy: string, remarks?: string) {
        const salary = await Salary.findById(id);
        if (!salary) throw new AppError("Salary not found", 404);
        if (
            salary.status !== SalaryStatus.PENDING &&
            salary.status !== SalaryStatus.DRAFT
        ) {
            throw new AppError(
                `Cannot approve salary with status: ${salary.status}`,
                400,
            );
        }

        const approved = await Salary.findByIdAndUpdate(
            id,
            {
                status: SalaryStatus.APPROVED,
                approvedBy: new mongoose.Types.ObjectId(approvedBy),
                approvedAt: new Date(),
                remarks,
            },
            { returnDocument: "after" },
        )
            .populate("employeeId", "name email")
            .lean();

        if (approved) {
            const emp = approved.employeeId as any;
            notificationJobs
                .salaryApproved({
                    employeeId: emp._id.toString(),
                    salaryId: id,
                    month: approved.month,
                    year: approved.year,
                    netSalary: approved.netSalary,
                })
                .catch((err: Error) =>
                    logger.error(
                        "Failed to queue salary-approved notification",
                        { error: err.message },
                    ),
                );

            if (emp?.email) {
                emailJobs
                    .sendSalarySlip({
                        salaryId: id,
                        employeeId: emp._id.toString(),
                        employeeName: emp.name,
                        employeeEmail: emp.email,
                        month: approved.month,
                        year: approved.year,
                        netSalary: approved.netSalary,
                    })
                    .catch((err: Error) =>
                        logger.error("Failed to queue salary-slip email", {
                            error: err.message,
                        }),
                    );
            }
        }

        return approved;
    },

    async rejectSalary(id: string, rejectedBy: string, reason: string) {
        const salary = await Salary.findById(id);
        if (!salary) throw new AppError("Salary not found", 404);
        if (salary.status === SalaryStatus.PAID) {
            throw new AppError("Cannot reject a paid salary", 400);
        }

        return Salary.findByIdAndUpdate(
            id,
            { status: SalaryStatus.REJECTED, remarks: reason },
            { returnDocument: "after" },
        )
            .populate("employeeId", "name email")
            .lean();
    },

    async markAsPaid(id: string, paymentMode: string, transactionId?: string) {
        const salary = await Salary.findById(id);
        if (!salary) throw new AppError("Salary not found", 404);
        if (salary.status !== SalaryStatus.APPROVED) {
            throw new AppError(
                "Only approved salaries can be marked as paid",
                400,
            );
        }

        const paid = await Salary.findByIdAndUpdate(
            id,
            {
                status: SalaryStatus.PAID,
                paymentDate: new Date(),
                paymentMode,
                transactionId,
            },
            { returnDocument: "after" },
        )
            .populate("employeeId", "name email")
            .lean();

        if (paid) {
            const emp = paid.employeeId as any;
            notificationJobs
                .salaryPaid({
                    employeeId: emp._id.toString(),
                    salaryId: id,
                    month: paid.month,
                    year: paid.year,
                    netSalary: paid.netSalary,
                })
                .catch((err: Error) =>
                    logger.error("Failed to queue salary-paid notification", {
                        error: err.message,
                    }),
                );
        }

        return paid;
    },

    async getSalaryStats(month: number, year: number) {
        const { redisConnection } = await import("../config/redis");
        const cacheKey = `salary:stats:${month || "all"}:${year || "all"}`;
        const cached = await redisConnection.get(cacheKey);
        if (cached) return JSON.parse(cached);

        const filter: any = {};
        if (month) filter.month = month;
        if (year) filter.year = year;

        const [total, byStatus, financials] = await Promise.all([
            Salary.countDocuments(filter),
            Salary.aggregate([
                { $match: filter },
                { $group: { _id: "$status", count: { $sum: 1 } } },
            ]),
            Salary.aggregate([
                { $match: filter },
                {
                    $group: {
                        _id: null,
                        totalGross: { $sum: "$totalEarnings" },
                        totalNet: { $sum: "$netSalary" },
                        totalDeductions: { $sum: "$totalDeductions" },
                        avgNet: { $avg: "$netSalary" },
                    },
                },
            ]),
        ]);

        const result = {
            total,
            byStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
            financials: financials[0] || {
                totalGross: 0,
                totalNet: 0,
                totalDeductions: 0,
                avgNet: 0,
            },
        };

        await redisConnection.setex(cacheKey, 3600, JSON.stringify(result));
        return result;
    },

    async getSalarySlipData(id: string) {
        const salary = await Salary.findById(id)
            .populate({
                path: "employeeId",
                select: "name employeeId email phone dateOfBirth joiningDate bankDetails",
                populate: [
                    { path: "departmentId", select: "name" },
                    { path: "designationId", select: "name" },
                    { path: "locationId", select: "name city" },
                ],
            })
            .populate("approvedBy", "name")
            .lean();

        if (!salary) throw new AppError("Salary not found", 404);
        return salary;
    },

    async downloadSalarySlip(id: string): Promise<string> {
        const exists = await Salary.exists({ _id: id });
        if (!exists) throw new AppError("Salary not found", 404);
        return buildSalarySlipPdf(id);
    },

    async exportSalariesToCSV(query: any): Promise<string> {
        const filter: any = {};
        if (query.month) filter.month = Number(query.month);
        if (query.year) filter.year = Number(query.year);
        if (query.status) filter.status = query.status;

        const salaries = await Salary.find(filter)
            .populate("employeeId", "name employeeId email")
            .lean();

        const rows = salaries.map((s: any) => ({
            "Employee ID": s.employeeId?.employeeId || "",
            Name: s.employeeId?.name || "",
            Email: s.employeeId?.email || "",
            Month: s.month,
            Year: s.year,
            "Basic Salary": s.basicSalary,
            HRA: s.hra,
            DA: s.da,
            TA: s.ta,
            "Total Earnings": s.totalEarnings,
            PF: s.pfDeduction,
            "Prof. Tax": s.professionalTax,
            "Income Tax": s.incomeTax,
            Loan: s.loanDeduction,
            "Total Deductions": s.totalDeductions,
            "Net Salary": s.netSalary,
            Status: s.status,
        }));

        const parser = new Parser();
        const csv = parser.parse(rows);

        const tempDir = path.join(process.cwd(), "temp", "exports");
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

        const filename = `salaries-${query.month || "all"}-${query.year || "all"}-${Date.now()}.csv`;
        const outputPath = path.join(tempDir, filename);
        fs.writeFileSync(outputPath, csv, "utf8");

        return outputPath;
    },

    async sendSalarySlipEmail(id: string, toEmail?: string) {
        const salary = await Salary.findById(id)
            .populate("employeeId", "name email employeeId _id")
            .lean();
        if (!salary) throw new AppError("Salary not found", 404);

        const emp = salary.employeeId as any;
        const recipient = toEmail || emp.email;
        if (!recipient)
            throw new AppError("No email address found for employee", 400);

        await emailJobs.sendSalarySlip({
            salaryId: id,
            employeeId: emp._id.toString(),
            employeeName: emp.name,
            employeeEmail: recipient,
            month: salary.month,
            year: salary.year,
            netSalary: salary.netSalary,
        });

        return { sent: true, to: recipient };
    },

    async sendBulkSalarySlips(month: number, year: number) {
        const salaries = await Salary.find({
            month: Number(month),
            year: Number(year),
            status: { $in: [SalaryStatus.APPROVED] },
        })
            .populate("employeeId", "name email employeeId _id")
            .lean();

        const errors: string[] = [];
        const validSalaries = salaries.filter((s) => {
            const emp = s.employeeId as any;
            if (!emp?.email) {
                errors.push(
                    `${emp?.employeeId ?? "unknown"}: No email address`,
                );
                return false;
            }
            return true;
        });

        console.log("valid email");
        console.log();

        if (validSalaries.length > 0) {
            await emailQueue.addBulk(
                validSalaries.map((salary) => {
                    const emp = salary.employeeId as any;
                    return {
                        name: "send-salary-slip" as const,
                        data: {
                            salaryId: salary._id.toString(),
                            employeeId: emp._id.toString(),
                            employeeName: emp.name,
                            employeeEmail: emp.email,
                            month: salary.month,
                            year: salary.year,
                            netSalary: salary.netSalary,
                        },
                        opts: {
                            attempts: 3,
                            backoff: {
                                type: "exponential" as const,
                                delay: 2000,
                            },
                            removeOnComplete: { count: 200 },
                            removeOnFail: { count: 500 },
                        },
                    };
                }),
            );
        }

        logger.info("Bulk salary slips queued", {
            month,
            year,
            total: salaries.length,
            queued: validSalaries.length,
            skipped: errors.length,
        });

        return {
            total: salaries.length,
            queued: validSalaries.length,
            skipped: errors.length,
            errors,
        };
    },

    // Legacy — used by salary worker (kept for compat)
    async getMonthlySalaryReport(month: number, year: number) {
        const salaries = await Salary.find({
            month: Number(month),
            year: Number(year),
            status: SalaryStatus.APPROVED,
        })
            .populate("employeeId", "name employeeId departmentId")
            .lean();

        const summary = salaries.reduce(
            (acc, s) => ({
                totalGross: acc.totalGross + (s.totalEarnings || 0),
                totalNet: acc.totalNet + (s.netSalary || 0),
                totalDeductions: acc.totalDeductions + (s.totalDeductions || 0),
                count: acc.count + 1,
            }),
            { totalGross: 0, totalNet: 0, totalDeductions: 0, count: 0 },
        );

        return { salaries, summary };
    },

    async calculateDeductions(basicSalary: number) {
        return {
            pfDeduction: Math.min(Math.round(basicSalary * 0.12), 1800),
            professionalTax: basicSalary > 25000 ? 200 : 0,
            incomeTax: calcIncomeTax(basicSalary * 12),
        };
    },
};

export default salaryService;
