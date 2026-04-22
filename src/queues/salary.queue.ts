/** @format */

import { Queue } from "bullmq";
import { redisConnection } from "./connection";

export const SALARY_QUEUE = "salary-queue";

export const salaryQueue = new Queue(SALARY_QUEUE, {
    connection: redisConnection,
    defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 200 },
    },
});
