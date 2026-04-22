/** @format */

export type SalaryJobName =
    | "approve-salary"
    | "reject-salary"
    | "bulk-generate-salaries"
    | "mark-salary-paid";

export interface ApproveSalaryData {
    salaryId: string;
    approvedBy: string;
    sendEmail: boolean;
}

export interface RejectSalaryData {
    salaryId: string;
    rejectedBy: string;
    reason: string;
}

export interface BulkGenerateSalariesData {
    month: number;
    year: number;
    employeeIds?: string[];
    generatedBy: string;
}

export interface MarkSalaryPaidData {
    salaryId: string;
    paidBy: string;
    paymentReference?: string;
}

export type SalaryJobData =
    | ApproveSalaryData
    | RejectSalaryData
    | BulkGenerateSalariesData
    | MarkSalaryPaidData;
