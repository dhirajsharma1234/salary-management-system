/** @format */

import { Worker, Job } from "bullmq";
import { redisConnection } from "../queues/connection";
import { NOTIFICATION_QUEUE } from "../queues/notification.queue";
import { logger } from "../config/logger";
import type {
    NotificationJobName,
    SalaryApprovedData,
    LoanStatusData,
    IncrementData,
    BirthdayData,
} from "../jobs/types/notification.types";

async function logNotification(type: string, employeeId: string, meta: Record<string, unknown>) {
    logger.info(`Notification dispatched`, { type, employeeId, ...meta });
    // TODO: persist to a Notification collection and/or push via WebSocket/FCM
}

const processor = async (job: Job<unknown, void, NotificationJobName>) => {
    logger.debug(`Processing notification job: ${job.name}`, { jobId: job.id });

    switch (job.name) {
        case "notify-salary-approved": {
            const d = job.data as SalaryApprovedData;
            await logNotification("SALARY_APPROVED", d.employeeId, {
                salaryId: d.salaryId,
                month: d.month,
                year: d.year,
                netSalary: d.netSalary,
            });
            break;
        }
        case "notify-salary-paid": {
            const d = job.data as SalaryApprovedData;
            await logNotification("SALARY_PAID", d.employeeId, {
                salaryId: d.salaryId,
                month: d.month,
                year: d.year,
                netSalary: d.netSalary,
            });
            break;
        }
        case "notify-loan-approved":
        case "notify-loan-rejected": {
            const d = job.data as LoanStatusData;
            await logNotification(job.name === "notify-loan-approved" ? "LOAN_APPROVED" : "LOAN_REJECTED", d.employeeId, {
                loanId: d.loanId,
                loanAmount: d.loanAmount,
                reason: d.reason,
            });
            break;
        }
        case "notify-increment-applied": {
            const d = job.data as IncrementData;
            await logNotification("INCREMENT_APPLIED", d.employeeId, {
                incrementId: d.incrementId,
                oldSalary: d.oldSalary,
                newSalary: d.newSalary,
                effectiveDate: d.effectiveDate,
            });
            break;
        }
        case "notify-birthday":
        case "notify-work-anniversary": {
            const d = job.data as BirthdayData;
            await logNotification(job.name === "notify-birthday" ? "BIRTHDAY" : "WORK_ANNIVERSARY", d.employeeId, {
                employeeName: d.employeeName,
            });
            break;
        }
        default:
            throw new Error(`Unknown notification job: ${job.name}`);
    }
};

export const notificationWorker = new Worker<unknown, void, NotificationJobName>(
    NOTIFICATION_QUEUE,
    processor,
    { connection: redisConnection, concurrency: 20 },
);

notificationWorker.on("completed", (job) =>
    logger.debug(`Notification job done`, { jobId: job.id, name: job.name }),
);

notificationWorker.on("failed", (job, err) =>
    logger.error(`Notification job failed`, { jobId: job?.id, name: job?.name, error: err.message }),
);
