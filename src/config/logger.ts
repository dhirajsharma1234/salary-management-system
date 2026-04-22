/** @format */

import { env } from "./env";

type LogLevel = "info" | "warn" | "error" | "debug";

const COLORS: Record<LogLevel | "reset", string> = {
    info: "\x1b[36m",
    warn: "\x1b[33m",
    error: "\x1b[31m",
    debug: "\x1b[90m",
    reset: "\x1b[0m",
};

function log(level: LogLevel, message: string, meta?: Record<string, unknown>) {
    if (level === "debug" && env.NODE_ENV !== "development") return;

    const ts = new Date().toISOString();
    const color = COLORS[level];
    const metaStr = meta ? ` ${JSON.stringify(meta)}` : "";
    const line = `${ts} ${color}[${level.toUpperCase()}]${COLORS.reset} ${message}${metaStr}`;

    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
}

export const logger = {
    info: (msg: string, meta?: Record<string, unknown>) => log("info", msg, meta),
    warn: (msg: string, meta?: Record<string, unknown>) => log("warn", msg, meta),
    error: (msg: string, meta?: Record<string, unknown>) => log("error", msg, meta),
    debug: (msg: string, meta?: Record<string, unknown>) => log("debug", msg, meta),
};
