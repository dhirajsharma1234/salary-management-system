/** @format */

import nodemailer from "nodemailer";
import ejs from "ejs";
import path from "path";
import fs from "fs";
import { config } from "../config";

const EMAILS_DIR = path.join(process.cwd(), "views", "emails");
export const LOGO_PATH = path.join(process.cwd(), "company-logo-img.png");
export const LOGO_CID  = "company-logo@ddpcs";

export const COMPANY = {
    name:    "DDPCS",
    address: "Plot No R7, Focal point, Phase 5, Near Rockman Industries",
    city:    "Ludhiana - 141010",
    email:   "info@ddpcs.in",
    phone:   "161 520 3777",
};

export async function renderEmailTemplate(name: string, data: Record<string, unknown>): Promise<string> {
    return ejs.renderFile(path.join(EMAILS_DIR, `${name}.ejs`), {
        ...data,
        company: COMPANY,
        logoCid: LOGO_CID,
    });
}

function buildLogoAttachment(): { filename: string; path: string; cid: string } | null {
    return fs.existsSync(LOGO_PATH)
        ? { filename: "company-logo.png", path: LOGO_PATH, cid: LOGO_CID }
        : null;
}

class EmailService {
    private transporter;

    constructor() {
        this.transporter = nodemailer.createTransport({
            host:   config.mail.host,
            port:   config.mail.port,
            secure: config.mail.port === 465,
            auth: {
                user: config.mail.user,
                pass: config.mail.pass,
            },
        });
    }

    async sendEmail(options: {
        to:           string;
        subject:      string;
        html:         string;
        text?:        string;
        attachments?: { filename: string; path: string }[];
    }) {
        const logoAttachment = buildLogoAttachment();
        const inlineImages   = logoAttachment ? [logoAttachment] : [];

        return this.transporter.sendMail({
            from:        config.mail.from,
            to:          options.to,
            subject:     options.subject,
            html:        options.html,
            text:        options.text,
            attachments: [
                ...(options.attachments ?? []),
                ...inlineImages,
            ],
        });
    }
}

export const emailService = new EmailService();
