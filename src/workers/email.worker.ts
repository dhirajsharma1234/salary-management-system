/** @format */

import { Worker, Job } from "bullmq";
import fs from "fs";
import { redisConnection } from "../queues/connection";
import { EMAIL_QUEUE } from "../queues/email.queue";
import { emailService, renderEmailTemplate } from "../utils/email";
import { buildSalarySlipPdf } from "../utils/pdf.util";
import { logger } from "../config/logger";
import type {
    EmailJobName,
    WelcomeEmailData,
    PasswordResetData,
    SalarySlipEmailData,
    MonthlySummaryData,
} from "../jobs/types/email.types";

const MONTH_NAMES = [
    "Jan","Feb","Mar","Apr","May","Jun",
    "Jul","Aug","Sep","Oct","Nov","Dec",
];

async function handleWelcomeEmail(data: WelcomeEmailData) {
    const html = await renderEmailTemplate("welcome", {
        employeeName:      data.employeeName,
        employeeId:        data.employeeId,
        temporaryPassword: data.temporaryPassword,
        loginUrl:          data.loginUrl,
    });

    await emailService.sendEmail({
        to:      data.employeeEmail,
        subject: `Welcome to the Team — ${data.employeeName}`,
        html,
    });
}

async function handlePasswordReset(data: PasswordResetData) {
    const html = await renderEmailTemplate("password-reset", {
        name:             data.name,
        resetUrl:         data.resetUrl,
        expiresInMinutes: data.expiresInMinutes,
    });

    await emailService.sendEmail({
        to:      data.email,
        subject: "Password Reset Request",
        html,
    });
}

async function handleSalarySlip(data: SalarySlipEmailData) {
    const monthName = MONTH_NAMES[data.month - 1];

    // Generate PDF in background and attach — gracefully skip if it fails
    let pdfPath: string | null = null;
    try {
        pdfPath = await buildSalarySlipPdf(data.salaryId);
    } catch (err) {
        logger.warn("PDF generation failed for salary email, sending without attachment", {
            salaryId: data.salaryId,
            error: (err as Error).message,
        });
    }

    const html = await renderEmailTemplate("salary-slip", {
        employeeName: data.employeeName,
        monthName,
        year:         data.year,
        netSalary:    data.netSalary,
        hasPdf:       !!pdfPath,
    });

    await emailService.sendEmail({
        to:      data.employeeEmail,
        subject: `Salary Slip — ${monthName} ${data.year}`,
        html,
        attachments: pdfPath
            ? [{ filename: `Salary-Slip-${monthName}-${data.year}.pdf`, path: pdfPath }]
            : [],
    });

    // Clean up temp PDF after sending
    if (pdfPath && fs.existsSync(pdfPath)) {
        fs.unlinkSync(pdfPath);
    }
}

async function handleMonthlySummary(data: MonthlySummaryData) {
    const monthName = MONTH_NAMES[data.month - 1];

    const html = await renderEmailTemplate("monthly-summary", {
        monthName,
        year:           data.year,
        totalEmployees: data.totalEmployees,
        totalPayroll:   data.totalPayroll,
    });

    await emailService.sendEmail({
        to:      data.adminEmail,
        subject: `Monthly Payroll Summary — ${monthName} ${data.year}`,
        html,
    });
}

const processor = async (job: Job<unknown, void, EmailJobName>) => {
    logger.info("Processing email job", { jobId: job.id, name: job.name });

    switch (job.name) {
        case "send-welcome-email":
            await handleWelcomeEmail(job.data as WelcomeEmailData);
            break;
        case "send-password-reset":
            await handlePasswordReset(job.data as PasswordResetData);
            break;
        case "send-salary-slip":
            await handleSalarySlip(job.data as SalarySlipEmailData);
            break;
        case "send-monthly-summary":
            await handleMonthlySummary(job.data as MonthlySummaryData);
            break;
        default:
            throw new Error(`Unknown email job: ${job.name}`);
    }
};

export const emailWorker = new Worker<unknown, void, EmailJobName>(EMAIL_QUEUE, processor, {
    connection:  redisConnection,
    concurrency: 5,
});

emailWorker.on("completed", (job) =>
    logger.info("Email job completed", { jobId: job.id, name: job.name }),
);

emailWorker.on("failed", (job, err) =>
    logger.error("Email job failed", { jobId: job?.id, name: job?.name, error: err.message }),
);
