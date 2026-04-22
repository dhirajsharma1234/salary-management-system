/** @format */

import { JobsOptions } from "bullmq";
import { emailQueue } from "../queues/email.queue";
import type {
    WelcomeEmailData,
    PasswordResetData,
    SalarySlipEmailData,
    MonthlySummaryData,
} from "./types/email.types";

const opts = (overrides?: JobsOptions): JobsOptions => ({
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    ...overrides,
});

export const emailJobs = {
    sendWelcomeEmail: (data: WelcomeEmailData, options?: JobsOptions) =>
        emailQueue.add("send-welcome-email", data, opts(options)),

    sendPasswordReset: (data: PasswordResetData, options?: JobsOptions) =>
        emailQueue.add(
            "send-password-reset",
            data,
            opts({ delay: 0, ...options }),
        ),

    sendSalarySlip: (data: SalarySlipEmailData, options?: JobsOptions) =>
        emailQueue.add("send-salary-slip", data, opts(options)),

    sendMonthlySummary: (data: MonthlySummaryData, delay?: number) =>
        emailQueue.add("send-monthly-summary", data, opts({ delay })),
};
