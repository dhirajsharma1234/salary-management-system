/** @format */

import { logger } from "../config/logger";
import { closeBrowser } from "../utils/browser.util";

export async function startWorkers() {
    const [{ emailWorker }, { salaryWorker }, { pdfWorker }, { notificationWorker }] =
        await Promise.all([
            import("./email.worker"),
            import("./salary.worker"),
            import("./pdf.worker"),
            import("./notification.worker"),
        ]);

    logger.info("✅ All workers started", {
        workers: ["email", "salary", "pdf", "notification"],
    });

    return {
        async close() {
            await Promise.all([
                emailWorker.close(),
                salaryWorker.close(),
                pdfWorker.close(),
                notificationWorker.close(),
                closeBrowser(),
            ]);
            logger.info("All workers closed");
        },
    };
}
