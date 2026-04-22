/** @format */

// src/types/index.ts
import { Request } from "express";
import { JwtPayload } from "jsonwebtoken";
import { Types } from "mongoose";

export enum UserRole {
    ADMIN = "admin",
    MANAGER = "manager",
    EMPLOYEE = "employee",
}

export enum EmployeeStatus {
    ACTIVE = "active",
    INACTIVE = "inactive",
    TERMINATED = "terminated",
    ON_LEAVE = "on_leave",
}

export enum Gender {
    MALE = "male",
    FEMALE = "female",
    OTHER = "other",
}

export enum LoanStatus {
    PENDING = "pending",
    ACTIVE = "active",
    APPROVED = "approved",
    REJECTED = "rejected",
    COMPLETED = "completed",
    DEFAULTED = "defaulted",
    CANCELLED = "cancelled",
}

export enum LoanType {
    PERSONAL = "personal",
    HOME = "home",
    VEHICLE = "vehicle",
    EDUCATION = "education",
    OTHER = "other",
}

export enum IncrementType {
    ANNUAL = "annual",
    PROMOTION = "promotion",
    PERFORMANCE = "performance",
    SPECIAL = "special",
}

export interface IUser {
    _id: string;
    name: string;
    email: string;
    password: string;
    role: UserRole;
    isActive: boolean;
    lastLogin?: Date;
    passwordChangedAt?: Date;
    passwordResetToken?: string;
    passwordResetExpires?: Date;
    employeeId?: string | Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

export interface IDepartment {
    _id: string;
    name: string;
    code: string;
    description?: string;
    managerId?: string | Types.ObjectId;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface IDesignation {
    _id: string;
    name: string;
    code: string;
    level: number;
    minSalary: number;
    maxSalary: number;
    responsibilities?: string[];
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface ILocation {
    _id: string;
    name: string;
    code: string;
    address: string;
    city: string;
    state: string;
    country: string;
    pincode: string;
    managerId?: string | Types.ObjectId;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface ILoan {
    _id: string;
    employeeId: string | Types.ObjectId | IEmployee;
    loanType: LoanType;
    loanAmount: number;
    interestRate: number;
    tenureMonths: number;
    emiAmount: number;
    totalPayable: number;
    remainingAmount: number;
    startDate: Date;
    endDate: Date;
    purpose?: string;
    status: LoanStatus;
    approvedBy: string | Types.ObjectId;
    approvedDate: Date;
    monthlyDeduction: number;
    paidEmis: number;
    totalEmis: number;
    remarks?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface IIncrement {
    _id: string;
    employeeId: string | Types.ObjectId | IEmployee;
    incrementType: IncrementType;
    oldSalary: number;
    newSalary: number;
    incrementAmount: number;
    incrementPercentage: number;
    effectiveDate: Date;
    approvedBy: string | Types.ObjectId;
    reason: string;
    remarks?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface IEmployee {
    _id: string;
    employeeId: string;
    name: string;
    email: string;
    phone: string;
    alternatePhone?: string;
    gender: Gender;
    dateOfBirth: Date;
    departmentId: string | Types.ObjectId | IDepartment;
    designationId: string | Types.ObjectId | IDesignation;
    locationId: string | Types.ObjectId | ILocation;
    joiningDate: Date;
    currentSalary: number;
    status: EmployeeStatus;
    managerId?: string | Types.ObjectId | IEmployee;
    profileImage?: string;
    address?: {
        street?: string;
        city?: string;
        state?: string;
        pincode?: string;
        country?: string;
    };
    emergencyContact?: {
        name?: string;
        phone?: string;
        relation?: string;
    };
    userId?: string | Types.ObjectId;
    bankDetails?: {
        accountHolderName: string;
        bankName: string;
        accountNumber: string;
        ifscCode: string;
        upiId?: string;
    };
    createdBy: string | Types.ObjectId;
    updatedBy?: string | Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
    panNumber: string;
    uanNumber: string;
    pfAccountNumber: string;
    esiNumber: string;
}

export interface AuthRequest extends Request {
    user?: {
        id: string;
        email: string;
        role: UserRole;
    };
}

export interface JwtPayloadWithId extends JwtPayload {
    id: string;
    email: string;
    role: UserRole;
}

export interface ApiResponse<T = any> {
    success: boolean;
    message?: string;
    data?: T;
    meta?: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
        hasNextPage: boolean;
        hasPrevPage: boolean;
    };
}

export interface QueryOptions {
    page?: number;
    limit?: number;
    sort?: Record<string, 1 | -1>;
    select?: string;
    populate?: string | string[] | { path: string; select?: string }[];
}

export interface Paginator<T> {
    documents: T[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
}

export interface RedisConfig {
    host?: string;
    port?: number;
    password?: string;
    db?: number;
}
