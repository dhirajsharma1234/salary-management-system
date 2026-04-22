/** @format */

import { Queue } from "bullmq";
import { redisConnection } from "./connection";

export const PDF_QUEUE = "pdf-queue";

export const pdfQueue = new Queue(PDF_QUEUE, {
    connection: redisConnection,
    defaultJobOptions: {
        attempts: 2,
        backoff: { type: "fixed", delay: 3000 },
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 100 },
    },
});
