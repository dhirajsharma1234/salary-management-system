/** @format */

import { Types } from "mongoose";

// src/types/salary.types.ts
export enum SalaryStatus {
    DRAFT = "draft",
    PENDING = "pending",
    APPROVED = "approved",
    PAID = "paid",
    REJECTED = "rejected",
}

export interface ISalary {
    _id: string;
    employeeId: string | Types.ObjectId;
    month: number;
    year: number;

    // Manual attendance inputs (user will provide)
    totalWorkingDays: number; // Total working days in month (e.g., 26)
    presentDays: number; // Days employee was present
    halfDays: number; // Half days (counts as 0.5)

    // Calculated fields
    absentDays: number; // totalWorkingDays - (presentDays + halfDays)
    paidDays: number; // presentDays + (halfDays * 0.5)
    perDaySalary: number; // currentSalary / totalWorkingDays

    // Salary components
    basicSalary: number; // perDaySalary * paidDays
    hra: number; // House Rent Allowance
    da: number; // Dearness Allowance
    ta: number; // Travel Allowance
    otherAllowances: number;

    // Earnings
    bonusAmount: number;
    overtimeAmount: number;
    totalEarnings: number;

    // Deductions
    pfDeduction: number; // Provident Fund (12% of basic)
    professionalTax: number;
    incomeTax: number;
    loanDeduction: number;
    otherDeductions: number;
    totalDeductions: number;

    // Net salary
    netSalary: number;

    // Status
    status: SalaryStatus;
    paymentDate?: Date;
    paymentMode?: string;
    transactionId?: string;

    // Metadata
    generatedBy?: string | Types.ObjectId;
    approvedBy?: string | Types.ObjectId;
    approvedAt?: Date;
    remarks?: string;

    // Tracking
    incrementApplied: boolean;
    incrementAmount?: number;
    previousSalary?: number;

    createdAt: Date;
    updatedAt: Date;
}

export interface SalaryCalculationInput {
    employeeId: string;
    month: number;
    year: number;
    totalWorkingDays: number; // NEW - manual input
    presentDays: number; // NEW - manual input
    halfDays: number; // NEW - manual input
    bonusAmount?: number;
    overtimeAmount?: number;
    otherAllowances?: number;
    otherDeductions?: number;
}
