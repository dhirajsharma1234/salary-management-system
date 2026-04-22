/** @format */

import { JobsOptions } from "bullmq";
import { salaryQueue } from "../queues/salary.queue";
import type {
    ApproveSalaryData,
    RejectSalaryData,
    BulkGenerateSalariesData,
    MarkSalaryPaidData,
} from "./types/salary.types";

const opts = (overrides?: JobsOptions): JobsOptions => ({
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    ...overrides,
});

export const salaryJobs = {
    approveSalary: (data: ApproveSalaryData, options?: JobsOptions) =>
        salaryQueue.add("approve-salary", data, opts(options)),

    rejectSalary: (data: RejectSalaryData, options?: JobsOptions) =>
        salaryQueue.add("reject-salary", data, opts(options)),

    bulkGenerate: (data: BulkGenerateSalariesData, options?: JobsOptions) =>
        salaryQueue.add("bulk-generate-salaries", data, opts(options)),

    markPaid: (data: MarkSalaryPaidData, options?: JobsOptions) =>
        salaryQueue.add("mark-salary-paid", data, opts(options)),
};
