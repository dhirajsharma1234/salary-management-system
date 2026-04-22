/** @format */

import { Worker, Job } from "bullmq";
import path from "path";
import fs from "fs";
import { redisConnection } from "../queues/connection";
import { PDF_QUEUE } from "../queues/pdf.queue";
import { Salary } from "../models/Salary.model";
import { logger } from "../config/logger";
import { buildSalarySlipPdf, ensurePdfDir, COMPANY } from "../utils/pdf.util";
import { getBrowser } from "../utils/browser.util";
import type { PdfJobName, SalarySlipPdfData, PayrollReportPdfData } from "../jobs/types/pdf.types";

const OUTPUT_DIR  = path.join(process.cwd(), "temp", "pdfs");
const MONTH_NAMES = [
    "January","February","March","April","May","June",
    "July","August","September","October","November","December",
];

async function htmlToPdf(html: string, outputPath: string): Promise<void> {
    const browser = await getBrowser();
    const page = await browser.newPage();
    try {
        await page.setContent(html, { waitUntil: "domcontentloaded", timeout: 15_000 });
        await page.pdf({
            path: outputPath,
            format: "A4",
            printBackground: true,
            margin: { top: "0", right: "0", bottom: "0", left: "0" },
        });
    } finally {
        await page.close();
    }
}

async function generateSalarySlipPdf(data: SalarySlipPdfData): Promise<string> {
    return buildSalarySlipPdf(data.salaryId, data.outputPath);
}

async function generatePayrollReportPdf(data: PayrollReportPdfData): Promise<string> {
    const filter: Record<string, unknown> = {
        month:  data.month,
        year:   data.year,
        status: { $in: ["approved", "paid"] },
    };
    if (data.employeeIds?.length) filter.employeeId = { $in: data.employeeIds };

    const salaries = await Salary.find(filter)
        .populate("employeeId", "name employeeId")
        .lean();

    const totalPayroll  = salaries.reduce((sum, s) => sum + s.netSalary, 0);
    const monthName     = MONTH_NAMES[data.month - 1];

    const rows = salaries.map((s, i) => {
        const emp = s.employeeId as any;
        return { index: i + 1, name: emp?.name || "N/A", employeeId: emp?.employeeId || "N/A", netSalary: s.netSalary };
    });

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family:Arial,sans-serif; font-size:12px; color:#333; }
  .header { background:#1e3a5f; color:white; padding:18px 30px; display:flex; justify-content:space-between; align-items:center; }
  .header h1 { font-size:18px; letter-spacing:2px; }
  .header p  { font-size:11px; opacity:0.8; margin-top:3px; }
  .summary { display:flex; gap:20px; padding:12px 30px; background:#eff6ff; border-bottom:2px solid #2563eb; font-size:12px; color:#1e3a5f; font-weight:600; }
  table { width:100%; border-collapse:collapse; margin:20px 0; }
  th { background:#1e3a5f; color:white; padding:9px 14px; text-align:left; font-size:11px; }
  th:last-child { text-align:right; }
  td { padding:8px 14px; border-bottom:1px solid #f1f5f9; font-size:11px; }
  td:last-child { text-align:right; font-weight:600; }
  tr:nth-child(even) td { background:#f8fafc; }
  .total-row td { background:#f0fdf4 !important; font-weight:700; color:#15803d; border-top:2px solid #16a34a; }
  .content { padding:0 30px; }
  .footer { text-align:center; font-size:9px; color:#94a3b8; padding:10px; border-top:1px solid #e2e8f0; margin-top:10px; }
</style>
</head>
<body>
<div class="header">
  <div>
    <h1>PAYROLL REPORT</h1>
    <p>${monthName} ${data.year}</p>
  </div>
  <div style="text-align:right; font-size:11px; opacity:0.85; line-height:1.8;">
    <div>${COMPANY.address}, ${COMPANY.city}</div>
    <div>${COMPANY.email} | ${COMPANY.phone}</div>
  </div>
</div>
<div class="summary">
  <span>Total Employees: ${salaries.length}</span>
  <span>|</span>
  <span>Total Payroll: Rs. ${totalPayroll.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
  <span>|</span>
  <span>Generated: ${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</span>
</div>
<div class="content">
<table>
  <thead>
    <tr><th>#</th><th>Employee ID</th><th>Name</th><th>Net Salary (Rs.)</th></tr>
  </thead>
  <tbody>
    ${rows.map(r => `<tr><td>${r.index}</td><td>${r.employeeId}</td><td>${r.name}</td><td>${r.netSalary.toLocaleString("en-IN")}</td></tr>`).join("")}
    <tr class="total-row"><td colspan="3">Grand Total</td><td>${totalPayroll.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td></tr>
  </tbody>
</table>
</div>
<div class="footer">${COMPANY.name} | ${COMPANY.address}, ${COMPANY.city} | ${COMPANY.email}</div>
</body>
</html>`;

    ensurePdfDir();
    const filename   = `payroll-${data.month}-${data.year}.pdf`;
    const outputPath = data.outputPath || path.join(OUTPUT_DIR, filename);

    await htmlToPdf(html, outputPath);
    return outputPath;
}

const processor = async (job: Job<unknown, string, PdfJobName>) => {
    logger.info(`Processing PDF job`, { jobId: job.id, name: job.name });

    switch (job.name) {
        case "generate-salary-slip":
            return generateSalarySlipPdf(job.data as SalarySlipPdfData);
        case "generate-payroll-report":
            return generatePayrollReportPdf(job.data as PayrollReportPdfData);
        default:
            throw new Error(`Unknown PDF job: ${job.name}`);
    }
};

export const pdfWorker = new Worker<unknown, string, PdfJobName>(PDF_QUEUE, processor, {
    connection: redisConnection,
    concurrency: 2,
});

pdfWorker.on("completed", (job, result) =>
    logger.info(`PDF generated`, { jobId: job.id, name: job.name, path: result }),
);

pdfWorker.on("failed", (job, err) =>
    logger.error(`PDF job failed`, { jobId: job?.id, name: job?.name, error: err.message }),
);
