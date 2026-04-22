/** @format */

// src/models/Loan.model.ts
import mongoose, { Schema } from "mongoose";
import { ILoan, LoanStatus, LoanType } from "../types";

const loanSchema = new Schema<ILoan>(
    {
        employeeId: {
            type: Schema.Types.ObjectId,
            ref: "Employee",
            required: [true, "Employee is required"],
        },
        loanType: {
            type: String,
            enum: Object.values(LoanType),
            required: [true, "Loan type is required"],
        },
        loanAmount: {
            type: Number,
            required: [true, "Loan amount is required"],
            min: [0, "Loan amount cannot be negative"],
        },
        interestRate: {
            type: Number,
            required: [true, "Interest rate is required"],
            min: [0, "Interest rate cannot be negative"],
            max: [100, "Interest rate cannot exceed 100%"],
        },
        tenureMonths: {
            type: Number,
            required: [true, "Tenure in months is required"],
            min: [1, "Tenure must be at least 1 month"],
            max: [120, "Tenure cannot exceed 120 months"],
        },
        emiAmount: {
            type: Number,
            default: 0, // Not required, will be calculated
        },
        totalPayable: {
            type: Number,
            default: 0, // Not required, will be calculated
        },
        remainingAmount: {
            type: Number,
            default: 0, // Not required, will be calculated
        },
        startDate: {
            type: Date,
            required: [true, "Start date is required"],
        },
        endDate: {
            type: Date,
            default: null, // Not required, will be calculated
        },
        purpose: {
            type: String,
            trim: true,
        },
        status: {
            type: String,
            enum: Object.values(LoanStatus),
            default: LoanStatus.ACTIVE,
        },
        approvedBy: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        approvedDate: {
            type: Date,
            default: Date.now,
        },
        monthlyDeduction: {
            type: Number,
            default: 0, // Not required, will be calculated
        },
        paidEmis: {
            type: Number,
            default: 0,
        },
        totalEmis: {
            type: Number,
            default: 0, // Not required, will be calculated
        },
        remarks: String,
    },
    {
        timestamps: true,
    },
);

// Function to calculate EMI
function calculateEMI(
    principal: number,
    annualRate: number,
    tenureMonths: number,
): number {
    if (principal <= 0 || tenureMonths <= 0) return 0;

    const monthlyRate = annualRate / 100 / 12;
    if (monthlyRate === 0) return principal / tenureMonths;

    const emi =
        (principal * monthlyRate * Math.pow(1 + monthlyRate, tenureMonths)) /
        (Math.pow(1 + monthlyRate, tenureMonths) - 1);
    return Math.round(emi);
}

// Calculate all loan fields before validation
loanSchema.pre("validate", function () {
    console.log("🔢 Calculating loan details before validation...");
    console.log(`   Loan Amount: ₹${this.loanAmount}`);
    console.log(`   Interest Rate: ${this.interestRate}%`);
    console.log(`   Tenure: ${this.tenureMonths} months`);

    // Calculate EMI
    const emi = calculateEMI(
        this.loanAmount,
        this.interestRate,
        this.tenureMonths,
    );
    this.emiAmount = emi;
    this.monthlyDeduction = emi;

    // Calculate total payable
    this.totalPayable = emi * this.tenureMonths;

    // Calculate remaining amount
    this.remainingAmount = this.totalPayable;

    // Set total EMIs
    this.totalEmis = this.tenureMonths;

    // Calculate end date
    if (this.startDate) {
        const endDate = new Date(this.startDate);
        endDate.setMonth(endDate.getMonth() + this.tenureMonths);
        this.endDate = endDate;
    }

    console.log(`   ✅ EMI Calculated: ₹${this.emiAmount}`);
    console.log(`   ✅ Total Payable: ₹${this.totalPayable}`);
    console.log(`   ✅ End Date: ${this.endDate}`);
    console.log(`   ✅ Monthly Deduction: ₹${this.monthlyDeduction}`);

    // next();
});

// Update remaining amount when EMI is paid
loanSchema.methods.payEmi = async function () {
    if (this.status !== LoanStatus.ACTIVE) {
        throw new Error("Cannot pay EMI for non-active loan");
    }

    this.paidEmis += 1;
    const totalPaid = this.paidEmis * this.emiAmount;
    this.remainingAmount = this.totalPayable - totalPaid;

    if (this.paidEmis >= this.totalEmis) {
        this.status = LoanStatus.COMPLETED;
        this.remainingAmount = 0;
    }

    await this.save();
    return this;
};

export const Loan = mongoose.model<ILoan>("Loan", loanSchema);
