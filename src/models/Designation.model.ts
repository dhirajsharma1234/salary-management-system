/** @format */

// src/models/Designation.model.ts
import mongoose, { Schema } from "mongoose";
import { IDesignation } from "../types";

const designationSchema = new Schema<IDesignation>(
    {
        name: {
            type: String,
            required: [true, "Designation name is required"],
            unique: true,
            trim: true,
        },
        code: {
            type: String,
            required: [true, "Designation code is required"],
            unique: true,
            uppercase: true,
            trim: true,
        },
        level: {
            type: Number,
            required: [true, "Level is required"],
            min: 1,
            max: 20,
        },
        minSalary: {
            type: Number,
            required: [true, "Minimum salary is required"],
            min: 0,
        },
        maxSalary: {
            type: Number,
            required: [true, "Maximum salary is required"],
            min: 0,
        },
        responsibilities: [String],
        isActive: {
            type: Boolean,
            default: true,
        },
    },
    {
        timestamps: true,
    },
);

export const Designation = mongoose.model<IDesignation>(
    "Designation",
    designationSchema,
);
