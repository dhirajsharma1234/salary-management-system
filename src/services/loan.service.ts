/** @format */

import mongoose from "mongoose";
import { Loan } from "../models/Loan.model";
import { Employee } from "../models/Employee.model";
import { AppError } from "../utils/AppError";
import { LoanStatus } from "../types";
import { logger } from "../config/logger";
import { notificationJobs } from "../jobs/notification.job";

export const loanService = {
    calculateEMI(principal: number, annualRate: number, tenureMonths: number): number {
        if (principal <= 0 || tenureMonths <= 0) return 0;
        const monthlyRate = annualRate / 100 / 12;
        if (monthlyRate === 0) return Math.round(principal / tenureMonths);
        const emi =
            (principal * monthlyRate * Math.pow(1 + monthlyRate, tenureMonths)) /
            (Math.pow(1 + monthlyRate, tenureMonths) - 1);
        return Math.round(emi);
    },

    async createLoan(data: any, createdBy: string) {
        const employee = await Employee.findById(data.employeeId);
        if (!employee) throw new AppError("Employee not found", 404);

        if (!data.loanAmount || data.loanAmount <= 0) throw new AppError("Valid loan amount is required", 400);
        if (data.interestRate == null || data.interestRate < 0) throw new AppError("Valid interest rate is required", 400);
        if (!data.tenureMonths || data.tenureMonths <= 0) throw new AppError("Valid tenure (months) is required", 400);
        if (!data.startDate) throw new AppError("Start date is required", 400);

        const annualSalary = employee.currentSalary * 12;
        const maxLoanAmount = annualSalary * 0.5;
        if (data.loanAmount > maxLoanAmount) {
            throw new AppError(
                `Loan amount exceeds maximum (50% of annual salary = Rs.${maxLoanAmount.toLocaleString("en-IN")})`,
                400,
            );
        }

        // Count pending + approved + active loans (all non-closed)
        const activeLoanCount = await Loan.countDocuments({
            employeeId: data.employeeId,
            status: { $in: [LoanStatus.ACTIVE, LoanStatus.APPROVED, LoanStatus.PENDING] },
        });
        if (activeLoanCount >= 3) {
            throw new AppError("Employee already has 3 active/pending loans.", 400);
        }

        const calculatedEmi = this.calculateEMI(data.loanAmount, data.interestRate, data.tenureMonths);
        const maxEmi = employee.currentSalary * 0.4;
        if (calculatedEmi > maxEmi) {
            throw new AppError(
                `Monthly EMI (Rs.${calculatedEmi.toLocaleString("en-IN")}) exceeds 40% of salary (Rs.${maxEmi.toLocaleString("en-IN")}). Reduce amount or extend tenure.`,
                400,
            );
        }

        const loan = await Loan.create({
            employeeId: data.employeeId,
            loanType: data.loanType,
            loanAmount: data.loanAmount,
            interestRate: data.interestRate,
            tenureMonths: data.tenureMonths,
            startDate: data.startDate,
            purpose: data.purpose,
            approvedBy: new mongoose.Types.ObjectId(createdBy),
            approvedDate: new Date(),
            status: LoanStatus.ACTIVE,
        });

        logger.info("Loan created", { loanId: loan._id.toString(), employeeId: data.employeeId });

        return Loan.findById(loan._id)
            .populate("employeeId", "name employeeId currentSalary email phone")
            .populate("approvedBy", "name email");
    },

    async getLoanStatement(loanId: string) {
        const loan = await Loan.findById(loanId)
            .populate("employeeId", "name employeeId currentSalary")
            .populate("approvedBy", "name email");

        if (!loan) throw new AppError("Loan not found", 404);

        const paymentSchedule = [];
        let remainingBalance = loan.totalPayable;
        const startDate = new Date(loan.startDate);

        for (let i = 1; i <= loan.totalEmis; i++) {
            const paymentDate = new Date(startDate);
            paymentDate.setMonth(startDate.getMonth() + i);
            const isPaid = i <= loan.paidEmis;
            if (isPaid) remainingBalance -= loan.emiAmount;

            paymentSchedule.push({
                emiNumber: i,
                dueDate: paymentDate,
                emiAmount: loan.emiAmount,
                remainingBalance: Math.max(0, remainingBalance),
                status: isPaid ? "PAID" : "PENDING",
            });
        }

        return {
            loan: {
                _id: loan._id,
                loanType: loan.loanType,
                loanAmount: loan.loanAmount,
                interestRate: loan.interestRate,
                tenureMonths: loan.tenureMonths,
                startDate: loan.startDate,
                endDate: loan.endDate,
                purpose: loan.purpose,
                status: loan.status,
                employee: loan.employeeId,
                approvedBy: loan.approvedBy,
            },
            paymentSchedule,
            summary: {
                totalLoanAmount: loan.loanAmount,
                totalInterestPayable: loan.totalPayable - loan.loanAmount,
                totalPayable: loan.totalPayable,
                emiAmount: loan.emiAmount,
                totalEmis: loan.totalEmis,
                paidEmis: loan.paidEmis,
                remainingEmis: loan.totalEmis - loan.paidEmis,
                remainingAmount: loan.remainingAmount,
                progressPercentage: Math.round((loan.paidEmis / loan.totalEmis) * 100),
            },
        };
    },

    async getLoans(query: any) {
        const { page = 1, limit = 10, employeeId, status, loanType, startDate, endDate } = query;
        const filter: any = {};

        // Cast employeeId to ObjectId for proper MongoDB matching
        if (employeeId) filter.employeeId = new mongoose.Types.ObjectId(employeeId as string);
        if (status) filter.status = status;
        if (loanType) filter.loanType = loanType;

        if (startDate || endDate) {
            filter.startDate = {};
            if (startDate) filter.startDate.$gte = new Date(startDate);
            if (endDate) filter.startDate.$lte = new Date(endDate);
        }

        const skip = (Number(page) - 1) * Number(limit);
        const [loans, total] = await Promise.all([
            Loan.find(filter)
                .populate("employeeId", "name employeeId currentSalary")
                .populate("approvedBy", "name email")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(Number(limit)),
            Loan.countDocuments(filter),
        ]);

        return { loans, total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / Number(limit)) };
    },

    async getLoanById(id: string) {
        const loan = await Loan.findById(id)
            .populate("employeeId", "name employeeId currentSalary email phone")
            .populate("approvedBy", "name email");
        if (!loan) throw new AppError("Loan not found", 404);
        return loan;
    },

    async updateLoanStatus(id: string, status: LoanStatus, remarks?: string) {
        const loan = await Loan.findById(id).populate("employeeId", "_id");
        if (!loan) throw new AppError("Loan not found", 404);

        loan.status = status;
        if (remarks) loan.remarks = remarks;
        if (status === LoanStatus.COMPLETED) loan.remainingAmount = 0;

        await loan.save();

        const employeeId = (loan.employeeId as any)?._id?.toString() ?? loan.employeeId.toString();

        if (status === LoanStatus.APPROVED) {
            notificationJobs.loanApproved({
                employeeId,
                loanId: id,
                loanAmount: loan.loanAmount,
                status: "approved",
            }).catch((err: Error) => logger.error("Failed to queue loan-approved notification", { error: err.message }));
        } else if (status === LoanStatus.REJECTED) {
            notificationJobs.loanRejected({
                employeeId,
                loanId: id,
                loanAmount: loan.loanAmount,
                status: "rejected",
                reason: remarks,
            }).catch((err: Error) => logger.error("Failed to queue loan-rejected notification", { error: err.message }));
        }

        return loan;
    },

    async recordEmiPayment(id: string) {
        const loan = await Loan.findById(id);
        if (!loan) throw new AppError("Loan not found", 404);

        if (loan.status !== LoanStatus.ACTIVE) {
            throw new AppError(`Cannot pay EMI for loan with status: ${loan.status}`, 400);
        }
        if (loan.paidEmis >= loan.totalEmis) {
            throw new AppError("All EMIs have already been paid", 400);
        }

        loan.paidEmis += 1;
        loan.remainingAmount = Math.max(0, loan.totalPayable - loan.paidEmis * loan.emiAmount);

        if (loan.paidEmis >= loan.totalEmis) {
            loan.status = LoanStatus.COMPLETED;
            loan.remainingAmount = 0;
        }

        await loan.save();

        return Loan.findById(id)
            .populate("employeeId", "name employeeId")
            .populate("approvedBy", "name email");
    },

    async getEmployeeLoanSummary(employeeId: string) {
        const employee = await Employee.findById(employeeId);
        if (!employee) throw new AppError("Employee not found", 404);

        const loans = await Loan.find({ employeeId: new mongoose.Types.ObjectId(employeeId) }).sort({ createdAt: -1 });

        const activeLoans = loans.filter((l) => l.status === LoanStatus.ACTIVE);
        const completedLoans = loans.filter((l) => l.status === LoanStatus.COMPLETED);

        const totalLoanAmount = loans.reduce((sum, l) => sum + l.loanAmount, 0);
        const totalRemaining = loans.reduce((sum, l) => sum + l.remainingAmount, 0);
        const totalPaid = totalLoanAmount - totalRemaining;
        const monthlyDeduction = activeLoans.reduce((sum, l) => sum + l.monthlyDeduction, 0);
        const totalInterest = loans.reduce((sum, l) => sum + (l.totalPayable - l.loanAmount), 0);

        return {
            employee: {
                id: employee._id,
                name: employee.name,
                employeeId: employee.employeeId,
                monthlySalary: employee.currentSalary,
            },
            summary: {
                totalLoans: loans.length,
                activeLoans: activeLoans.length,
                completedLoans: completedLoans.length,
                totalLoanAmount,
                totalPaid,
                totalRemaining,
                totalInterest,
                monthlyDeduction,
                deductionPercentage: ((monthlyDeduction / employee.currentSalary) * 100).toFixed(2),
                salaryAfterDeduction: employee.currentSalary - monthlyDeduction,
            },
            loans,
        };
    },
};
