/** @format */

export type PdfJobName = "generate-salary-slip" | "generate-payroll-report";

export interface SalarySlipPdfData {
    salaryId: string;
    employeeId: string;
    outputPath?: string;
}

export interface PayrollReportPdfData {
    month: number;
    year: number;
    employeeIds?: string[];
    outputPath?: string;
}

export type PdfJobData = SalarySlipPdfData | PayrollReportPdfData;
