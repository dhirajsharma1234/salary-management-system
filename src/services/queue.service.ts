/** @format */

/**
 * Thin façade kept for backward compatibility.
 * All queue/worker logic now lives in:
 *   src/queues/   – Queue instances
 *   src/jobs/     – Type-safe job helpers
 *   src/workers/  – Worker processors
 */

export { emailJobs as emailJob, salaryJobs as salaryJob, pdfJobs as pdfJob, notificationJobs as notificationJob } from "../jobs";
export { emailQueue, salaryQueue, pdfQueue, notificationQueue } from "../queues";

export const QUEUE_NAMES = {
    EMAIL: "email-queue",
    SALARY: "salary-queue",
    PDF: "pdf-queue",
    NOTIFICATION: "notification-queue",
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export default {
    /** @deprecated Use startWorkers() in src/workers/index.ts */
    async initialize() {
        const { startWorkers } = await import("../workers");
        return startWorkers();
    },
    /** @deprecated Handled by graceful shutdown in server.ts */
    async close() {},
};
