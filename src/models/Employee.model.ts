/** @format */

// src/models/Employee.model.ts
import mongoose, { Schema } from "mongoose";
import { IEmployee, EmployeeStatus, Gender } from "../types";

const employeeSchema = new Schema<IEmployee>(
    {
        employeeId: {
            type: String,
            required: true,
            unique: true,
        },
        name: {
            type: String,
            required: true,
            trim: true,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
        },
        phone: {
            type: String,
            required: true,
        },
        alternatePhone: String,
        gender: {
            type: String,
            enum: Object.values(Gender),
            required: true,
        },
        dateOfBirth: {
            type: Date,
            required: true,
        },
        departmentId: {
            type: Schema.Types.ObjectId,
            ref: "Department",
            required: [true, "Department is required"],
        },
        designationId: {
            type: Schema.Types.ObjectId,
            ref: "Designation",
            required: [true, "Designation is required"],
        },
        locationId: {
            type: Schema.Types.ObjectId,
            ref: "Location",
            required: [true, "Location is required"],
        },
        joiningDate: {
            type: Date,
            required: true,
            default: Date.now,
        },
        currentSalary: {
            type: Number,
            required: true,
            min: 0,
        },
        status: {
            type: String,
            enum: Object.values(EmployeeStatus),
            default: EmployeeStatus.ACTIVE,
        },
        managerId: {
            type: Schema.Types.ObjectId,
            ref: "Employee",
        },
        profileImage: String,
        address: {
            street: String,
            city: String,
            state: String,
            pincode: String,
            country: { type: String, default: "India" },
        },
        emergencyContact: {
            name: String,
            phone: String,
            relation: String,
        },
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
        },
        bankDetails: {
            accountHolderName: String,
            bankName: String,
            accountNumber: String,
            ifscCode: String,
            upiId: String,
        },
        createdBy: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        updatedBy: {
            type: Schema.Types.ObjectId,
            ref: "User",
        },
        // Add these new fields
        panNumber: {
            type: String,
            trim: true,
            uppercase: true,
            match: [
                /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/,
                "Please provide a valid PAN number",
            ],
        },
        uanNumber: {
            type: String,
            trim: true,
            match: [/^[0-9]{12}$/, "UAN number must be 12 digits"],
        },
        pfAccountNumber: {
            type: String,
            trim: true,
        },
        esiNumber: {
            type: String,
            trim: true,
        },
    },
    {
        timestamps: true,
    },
);

export const Employee = mongoose.model<IEmployee>("Employee", employeeSchema);
