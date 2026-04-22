/** @format */

import path from "path";
import fs from "fs";
import ejs from "ejs";
import { Salary } from "../models/Salary.model";
import { getBrowser } from "./browser.util";

const OUTPUT_DIR = path.join(process.cwd(), "temp", "pdfs");
const VIEWS_DIR  = path.join(process.cwd(), "views");
const LOGO_PATH  = path.join(process.cwd(), "company-logo-img.png");

export const COMPANY = {
    name:    "DDPCS",
    address: "Plot No R7, Focal point, Phase 5, Near Rockman Industries",
    city:    "Ludhiana - 141010",
    email:   "info@ddpcs.in",
    phone:   "161 520 3777",
};

const MONTH_NAMES = [
    "January","February","March","April","May","June",
    "July","August","September","October","November","December",
];

export function ensurePdfDir() {
    if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

let cachedLogo: string | null = null;
function getLogoBase64(): string {
    if (cachedLogo === null) {
        cachedLogo = fs.existsSync(LOGO_PATH)
            ? `data:image/png;base64,${fs.readFileSync(LOGO_PATH).toString("base64")}`
            : "";
    }
    return cachedLogo;
}

async function htmlToPdf(html: string, outputPath: string): Promise<void> {
    const browser = await getBrowser();
    const page = await browser.newPage();
    try {
        // "domcontentloaded" fires once HTML is parsed — no waiting for network activity.
        // "networkidle0" causes 30s timeouts on Windows because Chrome makes internal
        // requests (font cache, update checks) that never fully settle.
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

export async function buildSalarySlipPdf(salaryId: string, outputPath?: string): Promise<string> {
    const salary = await Salary.findById(salaryId)
        .populate({
            path: "employeeId",
            select: "name email employeeId phone joiningDate bankDetails panNumber uanNumber departmentId designationId",
            populate: [
                { path: "departmentId",  select: "name" },
                { path: "designationId", select: "name" },
            ],
        })
        .lean();

    if (!salary) throw new Error(`Salary ${salaryId} not found`);

    const employee = salary.employeeId as any;

    const html = await ejs.renderFile(path.join(VIEWS_DIR, "salary-slip.ejs"), {
        salary,
        employee,
        logoBase64: getLogoBase64(),
        monthName:  MONTH_NAMES[salary.month - 1],
        company:    COMPANY,
    });

    ensurePdfDir();
    const filename = outputPath || path.join(OUTPUT_DIR, `salary-${employee.employeeId}-${salary.month}-${salary.year}.pdf`);
    await htmlToPdf(html, filename);
    return filename;
}
