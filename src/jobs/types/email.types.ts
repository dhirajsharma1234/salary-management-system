/** @format */

export type EmailJobName =
    | "send-welcome-email"
    | "send-password-reset"
    | "send-salary-slip"
    | "send-monthly-summary";

export interface WelcomeEmailData {
    employeeName: string;
    employeeEmail: string;
    temporaryPassword: string;
    employeeId: string;
    loginUrl: string;
}

export interface PasswordResetData {
    name: string;
    email: string;
    resetUrl: string;
    expiresInMinutes: number;
}

export interface SalarySlipEmailData {
    salaryId: string;
    employeeId: string;
    employeeName: string;
    employeeEmail: string;
    month: number;
    year: number;
    netSalary: number;
    pdfPath?: string;
}

export interface MonthlySummaryData {
    month: number;
    year: number;
    totalEmployees: number;
    totalPayroll: number;
    adminEmail: string;
}

export type EmailJobData =
    | WelcomeEmailData
    | PasswordResetData
    | SalarySlipEmailData
    | MonthlySummaryData;
