/** @format */

import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import path from "path";
import mongoSanitize from "express-mongo-sanitize";
import routes from "./routes/index";
import { errorHandler } from "./middleware/error.middleware";
import {
    globalLimiter,
    authLimiter,
    pdfLimiter,
} from "./middleware/rateLimit.middleware";
import { env } from "./config/env";

const app = express();

// ── Trust proxy ───────────────────────────────────────────────────────────────
// Required for express-rate-limit to correctly identify client IPs when
// requests pass through a reverse proxy (Nginx, load balancer, Vercel, etc.)
// that adds the X-Forwarded-For header.
// In development the browser itself sends this header for cross-origin requests.
app.set("trust proxy", 1);

// ── Security headers ──────────────────────────────────────────────────────────
app.use(
    helmet({
        crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
);

// ── CORS ─────────────────────────────────────────────────────────────────────
const allowedOrigins = [
    env.FRONTEND_URL,
    ...(env.NODE_ENV === "development"
        ? ["http://localhost:3000", "http://localhost:5173"]
        : []),
];
app.use(
    cors({
        origin: "*", // Allow all origins for simplicity; adjust as needed for production
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
    }),
);

// ── Body parsing ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb" }));

// ── NoSQL injection sanitization ──────────────────────────────────────────────
// app.use(mongoSanitize());

// ── Request logging ───────────────────────────────────────────────────────────
if (env.NODE_ENV !== "test") {
    app.use(morgan(env.NODE_ENV === "development" ? "dev" : "combined"));
}

// ── Rate limiting ─────────────────────────────────────────────────────────────
// app.use("/api", globalLimiter);
// app.use("/api/auth/login", authLimiter);
app.use("/api/auth/forgot-password", authLimiter);
app.use("/api/salaries/:id/download-pdf", pdfLimiter);

// ── View engine ───────────────────────────────────────────────────────────────
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "../views"));

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/api", routes);

// ── Global error handler ──────────────────────────────────────────────────────
app.use(errorHandler);

export default app;
