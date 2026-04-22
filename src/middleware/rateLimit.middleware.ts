/** @format */

import rateLimit from "express-rate-limit";
import { env } from "../config/env";

export const globalLimiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max:      env.RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders:   false,
    message: { success: false, message: "Too many requests, please try again later." },
    skip: () => env.NODE_ENV === "test",
});

export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max:      10,
    standardHeaders: true,
    legacyHeaders:   false,
    message: { success: false, message: "Too many login attempts, please try again after 15 minutes." },
    skip: () => env.NODE_ENV === "test",
});

export const pdfLimiter = rateLimit({
    windowMs: 60 * 1000,
    max:      5,
    standardHeaders: true,
    legacyHeaders:   false,
    message: { success: false, message: "Too many PDF requests, please slow down." },
    skip: () => env.NODE_ENV === "test",
});
