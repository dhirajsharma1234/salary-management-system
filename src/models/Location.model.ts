/** @format */

// src/models/Location.model.ts
import mongoose, { Schema } from "mongoose";
import { ILocation } from "../types";

const locationSchema = new Schema<ILocation>(
    {
        name: {
            type: String,
            required: [true, "Location name is required"],
            unique: true,
            trim: true,
        },
        code: {
            type: String,
            required: [true, "Location code is required"],
            unique: true,
            uppercase: true,
            trim: true,
        },
        address: {
            type: String,
            required: [true, "Address is required"],
        },
        city: {
            type: String,
            required: [true, "City is required"],
        },
        state: {
            type: String,
            required: [true, "State is required"],
        },
        country: {
            type: String,
            required: [true, "Country is required"],
            default: "India",
        },
        pincode: {
            type: String,
            required: [true, "Pincode is required"],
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

export const Location = mongoose.model<ILocation>("Location", locationSchema);
