/** @format */

export type NotificationJobName =
    | "notify-salary-approved"
    | "notify-salary-paid"
    | "notify-loan-approved"
    | "notify-loan-rejected"
    | "notify-increment-applied"
    | "notify-birthday"
    | "notify-work-anniversary";

export interface SalaryApprovedData {
    employeeId: string;
    salaryId: string;
    month: number;
    year: number;
    netSalary: number;
}

export interface LoanStatusData {
    employeeId: string;
    loanId: string;
    loanAmount: number;
    status: "approved" | "rejected";
    reason?: string;
}

export interface IncrementData {
    employeeId: string;
    incrementId: string;
    oldSalary: number;
    newSalary: number;
    effectiveDate: string;
}

export interface BirthdayData {
    employeeId: string;
    employeeName: string;
    managerId?: string;
}

export type NotificationJobData =
    | SalaryApprovedData
    | LoanStatusData
    | IncrementData
    | BirthdayData;
