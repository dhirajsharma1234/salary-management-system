/** @format */

// src/models/Increment.model.ts
import mongoose, { Schema } from "mongoose";
import { IIncrement, IncrementType } from "../types";

const incrementSchema = new Schema<IIncrement>(
    {
        employeeId: {
            type: Schema.Types.ObjectId,
            ref: "Employee",
            required: [true, "Employee is required"],
        },
        incrementType: {
            type: String,
            enum: Object.values(IncrementType),
            required: [true, "Increment type is required"],
        },
        oldSalary: {
            type: Number,
            required: [true, "Old salary is required"],
            min: [0, "Salary cannot be negative"],
        },
        newSalary: {
            type: Number,
            required: [true, "New salary is required"],
            min: [0, "Salary cannot be negative"],
        },
        incrementAmount: {
            type: Number,
            default: 0, // Not required, will be calculated
        },
        incrementPercentage: {
            type: Number,
            default: 0, // Not required, will be calculated
        },
        effectiveDate: {
            type: Date,
            required: [true, "Effective date is required"],
        },
        approvedBy: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        reason: {
            type: String,
            required: [true, "Reason is required"],
        },
        remarks: String,
    },
    {
        timestamps: true,
    },
);

// Calculate increment amount and percentage BEFORE validation
incrementSchema.pre("validate", function () {
    if (this.isModified("oldSalary") || this.isModified("newSalary")) {
        this.incrementAmount = this.newSalary - this.oldSalary;
        this.incrementPercentage =
            (this.incrementAmount / this.oldSalary) * 100;
    }
    // next();
});

export const Increment = mongoose.model<IIncrement>(
    "Increment",
    incrementSchema,
);
