/** @format */
/** Simple validation middleware for Express - manual approach */

import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError";

type ValidationRule = {
    field: string;
    required?: boolean;
    type?: "string" | "number" | "email" | "date" | "boolean" | "array" | "object";
    minLength?: number;
    maxLength?: number;
    min?: number;
    max?: number;
    pattern?: RegExp;
    custom?: (value: any) => string | null;
};

type ValidationSchema = ValidationRule[];

function validate(schema: ValidationSchema) {
    return (req: Request, _res: Response, next: NextFunction) => {
        const errors: string[] = [];
        const body = req.body || {};
        const query = req.query || {};
        const params = req.params || {};

        for (const rule of schema) {
            const value = body[rule.field] ?? query[rule.field] ?? params[rule.field];

            if (rule.required && (value === undefined || value === null || value === "")) {
                errors.push(`${rule.field} is required`);
                continue;
            }

            if (value === undefined || value === null) continue;

            if (rule.type) {
                if (rule.type === "string" && typeof value !== "string") {
                    errors.push(`${rule.field} must be a string`);
                } else if (rule.type === "number" && isNaN(Number(value))) {
                    errors.push(`${rule.field} must be a number`);
                } else if (rule.type === "boolean" && typeof value !== "boolean") {
                    errors.push(`${rule.field} must be a boolean`);
                } else if (rule.type === "array" && !Array.isArray(value)) {
                    errors.push(`${rule.field} must be an array`);
                } else if (rule.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
                    errors.push(`${rule.field} must be a valid email`);
                } else if (rule.type === "date" && isNaN(Date.parse(value))) {
                    errors.push(`${rule.field} must be a valid date`);
                }
            }

            if (rule.minLength && typeof value === "string" && value.length < rule.minLength) {
                errors.push(`${rule.field} must be at least ${rule.minLength} characters`);
            }

            if (rule.maxLength && typeof value === "string" && value.length > rule.maxLength) {
                errors.push(`${rule.field} must be at most ${rule.maxLength} characters`);
            }

            if (rule.min !== undefined && !isNaN(Number(value)) && Number(value) < rule.min) {
                errors.push(`${rule.field} must be at least ${rule.min}`);
            }

            if (rule.max !== undefined && !isNaN(Number(value)) && Number(value) > rule.max) {
                errors.push(`${rule.field} must be at most ${rule.max}`);
            }

            if (rule.pattern && typeof value === "string" && !rule.pattern.test(value)) {
                errors.push(`${rule.field} format is invalid`);
            }

            if (rule.custom) {
                const customError = rule.custom(value);
                if (customError) errors.push(customError);
            }
        }

        if (errors.length > 0) {
            return next(new AppError(errors.join(", "), 400));
        }

        next();
    };
}

export const authValidation = {
    register: validate([
        { field: "name", required: true, type: "string", minLength: 2 },
        { field: "email", required: true, type: "email" },
        { field: "password", required: true, type: "string", minLength: 6 },
    ]),
    login: validate([
        { field: "email", required: true, type: "email" },
        { field: "password", required: true, type: "string" },
    ]),
    refreshToken: validate([
        { field: "refreshToken", required: true, type: "string" },
    ]),
    changePassword: validate([
        { field: "currentPassword", required: true, type: "string" },
        { field: "newPassword", required: true, type: "string", minLength: 6 },
    ]),
    forgotPassword: validate([
        { field: "email", required: true, type: "email" },
    ]),
    resetPassword: validate([
        { field: "token", required: true, type: "string" },
        { field: "newPassword", required: true, type: "string", minLength: 6 },
    ]),
};

export const employeeValidation = {
    create: validate([
        { field: "name", required: true, type: "string", minLength: 2 },
        { field: "email", required: true, type: "email" },
        { field: "phone", required: true, type: "string", minLength: 10 },
        { field: "gender", required: true, type: "string" },
        { field: "dateOfBirth", required: true, type: "date" },
        { field: "departmentId", required: true, type: "string" },
        { field: "designationId", required: true, type: "string" },
        { field: "locationId", required: true, type: "string" },
        { field: "currentSalary", required: true, type: "number", min: 0 },
    ]),
    update: validate([
        { field: "name", type: "string", minLength: 2 },
        { field: "email", type: "email" },
        { field: "phone", type: "string", minLength: 10 },
        { field: "currentSalary", type: "number", min: 0 },
    ]),
    query: validate([
        { field: "page", type: "number", min: 1 },
        { field: "limit", type: "number", min: 1, max: 100 },
    ]),
    changeStatus: validate([
        { field: "status", required: true, type: "string" },
    ]),
};

export const salaryValidation = {
    create: validate([
        { field: "employeeId", required: true, type: "string" },
        { field: "basicSalary", required: true, type: "number", min: 0 },
    ]),
    query: validate([
        { field: "page", type: "number", min: 1 },
        { field: "limit", type: "number", min: 1, max: 100 },
    ]),
};

export const departmentValidation = {
    create: validate([
        { field: "name", required: true, type: "string", minLength: 2 },
        { field: "code", required: true, type: "string", minLength: 2, maxLength: 10 },
    ]),
    update: validate([
        { field: "name", type: "string", minLength: 2 },
        { field: "code", type: "string", minLength: 2, maxLength: 10 },
    ]),
};

export const loanValidation = {
    create: validate([
        { field: "employeeId", required: true, type: "string" },
        { field: "amount", required: true, type: "number", min: 100 },
    ]),
    approve: validate([
        { field: "remarks", type: "string" },
    ]),
    reject: validate([
        { field: "remarks", required: true, type: "string" },
    ]),
};

export default { validate };