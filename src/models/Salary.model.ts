/** @format */

// src/models/Salary.model.ts
import mongoose, { Schema } from "mongoose";
import { ISalary, SalaryStatus } from "../types/salary.types";

const salarySchema = new Schema<ISalary>(
    {
        employeeId: {
            type: Schema.Types.ObjectId,
            ref: "Employee",
            required: true,
        },
        month: {
            type: Number,
            required: true,
            min: 1,
            max: 12,
        },
        year: {
            type: Number,
            required: true,
            min: 2000,
            max: 2100,
        },

        // Manual attendance inputs
        totalWorkingDays: { type: Number, required: true, min: 1, max: 31 },
        presentDays: { type: Number, required: true, min: 0 },
        halfDays: { type: Number, required: true, min: 0, default: 0 },

        // Calculated fields
        absentDays: { type: Number, default: 0 },
        paidDays: { type: Number, default: 0 },
        perDaySalary: { type: Number, default: 0 },

        // Salary components
        basicSalary: { type: Number, default: 0 },
        hra: { type: Number, default: 0 },
        da: { type: Number, default: 0 },
        ta: { type: Number, default: 0 },
        otherAllowances: { type: Number, default: 0 },

        // Earnings
        bonusAmount: { type: Number, default: 0 },
        overtimeAmount: { type: Number, default: 0 },
        totalEarnings: { type: Number, default: 0 },

        // Deductions
        pfDeduction: { type: Number, default: 0 },
        professionalTax: { type: Number, default: 0 },
        incomeTax: { type: Number, default: 0 },
        loanDeduction: { type: Number, default: 0 },
        otherDeductions: { type: Number, default: 0 },
        totalDeductions: { type: Number, default: 0 },

        // Net
        netSalary: { type: Number, default: 0 },

        // Status
        status: {
            type: String,
            enum: Object.values(SalaryStatus),
            default: SalaryStatus.DRAFT,
        },
        paymentDate: Date,
        paymentMode: String,
        transactionId: String,

        // Metadata
        generatedBy: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        approvedBy: {
            type: Schema.Types.ObjectId,
            ref: "User",
        },
        approvedAt: Date,
        remarks: String,

        // Increment tracking
        incrementApplied: { type: Boolean, default: false },
        incrementAmount: Number,
        previousSalary: Number,
    },
    {
        timestamps: true,
    },
);

// Compound index to prevent duplicate salary generation
salarySchema.index({ employeeId: 1, month: 1, year: 1 });

export const Salary = mongoose.model<ISalary>("Salary", salarySchema);
