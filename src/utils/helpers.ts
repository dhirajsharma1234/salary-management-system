/** @format */

// src/utils/helpers.ts (Add these functions)

import crypto from "crypto";
import { Employee } from "../models/Employee.model";

// Generate unique employee ID
export const generateEmployeeId = async (): Promise<string> => {
    const prefix = "EMP";
    const year = new Date().getFullYear().toString().slice(-2);
    const random = crypto.randomBytes(3).toString("hex").toUpperCase();
    const employeeId = `${prefix}${year}${random}`;

    const exists = await Employee.findOne({ employeeId });
    if (exists) return generateEmployeeId();

    return employeeId;
};

// Format currency in Indian Rupees
export const formatCurrency = (amount: number): string => {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(amount);
};

// Calculate age from date of birth
export const calculateAge = (dateOfBirth: Date): number => {
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (
        monthDiff < 0 ||
        (monthDiff === 0 && today.getDate() < birthDate.getDate())
    ) {
        age--;
    }
    return age;
};

// Format date
export const formatDate = (
    date: Date | string,
    format: string = "YYYY-MM-DD",
): string => {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");

    return format
        .replace("YYYY", year.toString())
        .replace("MM", month)
        .replace("DD", day);
};
