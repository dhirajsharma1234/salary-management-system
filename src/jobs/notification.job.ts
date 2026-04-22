/** @format */

import { JobsOptions } from "bullmq";
import { notificationQueue } from "../queues/notification.queue";
import type {
    SalaryApprovedData,
    LoanStatusData,
    IncrementData,
    BirthdayData,
} from "./types/notification.types";

const opts = (overrides?: JobsOptions): JobsOptions => ({
    attempts: 2,
    backoff: { type: "fixed", delay: 1000 },
    ...overrides,
});

export const notificationJobs = {
    salaryApproved: (data: SalaryApprovedData) =>
        notificationQueue.add("notify-salary-approved", data, opts()),

    salaryPaid: (data: SalaryApprovedData) =>
        notificationQueue.add("notify-salary-paid", data, opts()),

    loanApproved: (data: LoanStatusData) =>
        notificationQueue.add("notify-loan-approved", data, opts()),

    loanRejected: (data: LoanStatusData) =>
        notificationQueue.add("notify-loan-rejected", data, opts()),

    incrementApplied: (data: IncrementData) =>
        notificationQueue.add("notify-increment-applied", data, opts()),

    birthday: (data: BirthdayData, delay?: number) =>
        notificationQueue.add("notify-birthday", data, opts({ delay })),

    workAnniversary: (data: BirthdayData, delay?: number) =>
        notificationQueue.add("notify-work-anniversary", data, opts({ delay })),
};
