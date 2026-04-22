/** @format */

import IORedis from "ioredis";
import { env } from "./env";
import { logger } from "./logger";

const createConnection = () => {
    const client = env.REDIS_URL
        ? new IORedis(env.REDIS_URL, {
              maxRetriesPerRequest: null,
              enableReadyCheck: false,
              lazyConnect: true,
          })
        : new IORedis({
              host: env.REDIS_HOST,
              port: env.REDIS_PORT,
              password: env.REDIS_PASSWORD,
              db: env.REDIS_DB,
              maxRetriesPerRequest: null,
              enableReadyCheck: false,
              lazyConnect: true,
          });

    client.on("error", (err) =>
        logger.error("Redis error", { error: err.message }),
    );

    return client;
};

export const redisConnection = createConnection();

export const connectRedis = async (): Promise<void> => {
    try {
        if (redisConnection.status === "wait") {
            await redisConnection.connect();
        }
        logger.info("Redis connected");
    } catch (error) {
        logger.error("Redis connection error", {
            error: (error as Error).message,
        });
        process.exit(1);
    }
};
