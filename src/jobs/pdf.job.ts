/** @format */

import { JobsOptions } from "bullmq";
import { pdfQueue } from "../queues/pdf.queue";
import type { SalarySlipPdfData, PayrollReportPdfData } from "./types/pdf.types";

const opts = (overrides?: JobsOptions): JobsOptions => ({
    attempts: 2,
    backoff: { type: "fixed", delay: 3000 },
    ...overrides,
});

export const pdfJobs = {
    generateSalarySlip: (data: SalarySlipPdfData, options?: JobsOptions) =>
        pdfQueue.add("generate-salary-slip", data, opts(options)),

    generatePayrollReport: (data: PayrollReportPdfData, options?: JobsOptions) =>
        pdfQueue.add("generate-payroll-report", data, opts(options)),
};
