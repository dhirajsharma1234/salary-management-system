/** @format */

import "dotenv/config";
import app from "./app";
import { connectDB } from "./config/database";
import { connectRedis } from "./config/redis";
import { startWorkers } from "./workers";
import { logger } from "./config/logger";
import { env } from "./config/env";

let workersHandle: Awaited<ReturnType<typeof startWorkers>> | null = null;

async function bootstrap() {
    try {
        logger.info("Connecting to database...");
        await connectDB();

        logger.info("Connecting to Redis...");
        await connectRedis();

        logger.info("Starting job workers...");
        workersHandle = await startWorkers();

        app.listen(env.PORT, () => {
            logger.info(`Server running`, {
                port: env.PORT,
                env: env.NODE_ENV,
            });
        });
    } catch (error) {
        logger.error("Failed to start server", {
            error: (error as Error).message,
        });
        process.exit(1);
    }
}

async function shutdown(signal: string) {
    logger.info(`${signal} received — shutting down gracefully`);
    await workersHandle?.close();
    process.exit(0);
}

bootstrap();

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("uncaughtException", (err) => {
    logger.error("Uncaught exception", {
        error: err.message,
        stack: err.stack,
    });
    process.exit(1);
});
process.on("unhandledRejection", (reason) => {
    logger.error("Unhandled rejection", { reason: String(reason) });
    process.exit(1);
});
