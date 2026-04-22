/** @format */

import { Queue } from "bullmq";
import { redisConnection } from "./connection";

export const NOTIFICATION_QUEUE = "notification-queue";

export const notificationQueue = new Queue(NOTIFICATION_QUEUE, {
    connection: redisConnection,
    defaultJobOptions: {
        attempts: 2,
        backoff: { type: "fixed", delay: 1000 },
        removeOnComplete: { count: 500 },
        removeOnFail: { count: 100 },
    },
});
