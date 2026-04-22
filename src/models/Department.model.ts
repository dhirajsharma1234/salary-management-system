/** @format */

// src/models/Department.model.ts
import mongoose, { Schema } from "mongoose";
import { IDepartment } from "../types";

const departmentSchema = new Schema<IDepartment>(
    {
        name: {
            type: String,
            required: [true, "Department name is required"],
            unique: true,
            trim: true,
        },
        code: {
            type: String,
            required: [true, "Department code is required"],
            unique: true,
            uppercase: true,
            trim: true,
        },
        description: {
            type: String,
            trim: true,
        },
        isActive: {
            type: Boolean,
            default: true,
        },
    },
    {
        timestamps: true,
    },
);

export const Department = mongoose.model<IDepartment>(
    "Department",
    departmentSchema,
);
