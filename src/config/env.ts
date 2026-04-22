/** @format */

import { z } from "zod";

const envSchema = z.object({
    NODE_ENV: z
        .enum(["development", "production", "test"])
        .default("development"),
    PORT: z.coerce.number().default(5000),

    MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),

    JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
    JWT_EXPIRES_IN: z.string().default("15m"),
    JWT_REFRESH_SECRET: z
        .string()
        .min(16, "JWT_REFRESH_SECRET must be at least 16 characters"),
    JWT_REFRESH_EXPIRES_IN: z.string().default("30d"),

    REDIS_HOST: z.string().default("localhost"),
    REDIS_PORT: z.coerce.number().default(6379),
    REDIS_PASSWORD: z.string().optional(),
    REDIS_DB: z.coerce.number().default(0),
    REDIS_URL: z.string().optional(),

    MAIL_HOST: z.string().default("smtp.gmail.com"),
    MAIL_PORT: z.coerce.number().default(587),
    MAIL_USER: z.string().min(1, "MAIL_USER is required"),
    MAIL_PASS: z.string().min(1, "MAIL_PASS is required"),
    MAIL_FROM: z.string().min(1, "MAIL_FROM is required"),

    FRONTEND_URL: z.string().default("http://localhost:3000"),

    BCRYPT_ROUNDS: z.coerce.number().min(10).max(14).default(12),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().default(15 * 60 * 1000),
    RATE_LIMIT_MAX: z.coerce.number().default(100),

    CLOUDINARY_CLOUD_NAME: z.string().optional(),
    CLOUDINARY_API_KEY:    z.string().optional(),
    CLOUDINARY_API_SECRET: z.string().optional(),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
    console.error("❌ Invalid environment variables:");
    for (const [field, errors] of Object.entries(
        result.error.flatten().fieldErrors,
    )) {
        console.error(`  ${field}: ${errors?.join(", ")}`);
    }
    process.exit(1);
}

export const env = result.data;
export type Env = typeof env;
