/** @format */

import { Worker, Job } from "bullmq";
import { redisConnection } from "../queues/connection";
import { SALARY_QUEUE } from "../queues/salary.queue";
import { Salary } from "../models/Salary.model";
import { Employee } from "../models/Employee.model";
import { logger } from "../config/logger";
import { emailJobs } from "../jobs/email.job";
import { notificationJobs } from "../jobs/notification.job";
import type {
    SalaryJobName,
    ApproveSalaryData,
    RejectSalaryData,
    BulkGenerateSalariesData,
    MarkSalaryPaidData,
} from "../jobs/types/salary.types";

async function handleApproveSalary(data: ApproveSalaryData) {
    const salary = await Salary.findByIdAndUpdate(
        data.salaryId,
        {
            status: "approved",
            approvedBy: data.approvedBy,
            approvedAt: new Date(),
        },
        { returnDocument: "after" },
    ).populate("employeeId", "name email _id");

    if (!salary) throw new Error(`Salary ${data.salaryId} not found`);

    const employee = salary.employeeId as any;

    if (data.sendEmail && employee?.email) {
        await emailJobs.sendSalarySlip({
            salaryId: data.salaryId,
            employeeId: employee._id.toString(),
            employeeName: employee.name,
            employeeEmail: employee.email,
            month: salary.month,
            year: salary.year,
            netSalary: salary.netSalary,
        });
    }

    await notificationJobs.salaryApproved({
        employeeId: employee._id.toString(),
        salaryId: data.salaryId,
        month: salary.month,
        year: salary.year,
        netSalary: salary.netSalary,
    });
}

async function handleRejectSalary(data: RejectSalaryData) {
    await Salary.findByIdAndUpdate(data.salaryId, {
        status: "rejected",
        remarks: data.reason,
    });
}

async function handleBulkGenerate(data: BulkGenerateSalariesData) {
    const query: Record<string, any> = { status: "active" };
    if (data.employeeIds?.length) query._id = { $in: data.employeeIds };

    const employees = await Employee.find(query)
        .select("_id currentSalary employeeId")
        .lean();

    // Single query instead of N queries inside loop
    const existing = await Salary.find({
        employeeId: { $in: employees.map((e) => e._id) },
        month: data.month,
        year: data.year,
    })
        .select("employeeId")
        .lean();

    const existingIds = new Set(existing.map((s) => s.employeeId.toString()));
    const toCreate = employees.filter(
        (e) => !existingIds.has(e._id.toString()),
    );

    if (toCreate.length > 0) {
        await Salary.insertMany(
            toCreate.map((emp) => ({
                employeeId: emp._id,
                month: data.month,
                year: data.year,
                basicSalary: emp.currentSalary,
                totalEarnings: emp.currentSalary,
                totalDeductions: 0,
                netSalary: emp.currentSalary,
                status: "draft",
                generatedBy: data.generatedBy,
                totalWorkingDays: 26,
                presentDays: 26,
                halfDays: 0,
                paidDays: 26,
                absentDays: 0,
            })),
        );
    }

    logger.info("Bulk salary generation complete", {
        month: data.month,
        year: data.year,
        generated: toCreate.length,
        skipped: existingIds.size,
    });
}

async function handleMarkPaid(data: MarkSalaryPaidData) {
    const salary = await Salary.findByIdAndUpdate(
        data.salaryId,
        {
            status: "paid",
            paymentDate: new Date(),
            transactionId: data.paymentReference,
        },
        { returnDocument: "after" },
    ).populate("employeeId", "name email _id");

    if (!salary) throw new Error(`Salary ${data.salaryId} not found`);

    const employee = salary.employeeId as any;

    await notificationJobs.salaryPaid({
        employeeId: employee._id.toString(),
        salaryId: data.salaryId,
        month: salary.month,
        year: salary.year,
        netSalary: salary.netSalary,
    });
}

const processor = async (job: Job<unknown, void, SalaryJobName>) => {
    logger.debug(`Processing salary job: ${job.name}`, { jobId: job.id });

    switch (job.name) {
        case "approve-salary":
            await handleApproveSalary(job.data as ApproveSalaryData);
            break;
        case "reject-salary":
            await handleRejectSalary(job.data as RejectSalaryData);
            break;
        case "bulk-generate-salaries":
            await handleBulkGenerate(job.data as BulkGenerateSalariesData);
            break;
        case "mark-salary-paid":
            await handleMarkPaid(job.data as MarkSalaryPaidData);
            break;
        default:
            throw new Error(`Unknown salary job: ${job.name}`);
    }
};

export const salaryWorker = new Worker<unknown, void, SalaryJobName>(
    SALARY_QUEUE,
    processor,
    {
        connection: redisConnection,
        concurrency: 5,
        limiter: { max: 10, duration: 1000 },
    },
);

salaryWorker.on("completed", (job) =>
    logger.info(`Salary job completed`, { jobId: job.id, name: job.name }),
);

salaryWorker.on("failed", (job, err) =>
    logger.error(`Salary job failed`, {
        jobId: job?.id,
        name: job?.name,
        error: err.message,
    }),
);
