/** @format */

import { SignOptions } from "jsonwebtoken";
import { env } from "./env";

export const config = {
    env: env.NODE_ENV,
    port: env.PORT,
    redis: {
        host: env.REDIS_HOST,
        port: env.REDIS_PORT,
        password: env.REDIS_PASSWORD,
        url: env.REDIS_URL,
    },
    mongodb: {
        uri: env.MONGODB_URI,
    },
    jwt: {
        secret: env.JWT_SECRET,
        expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
        refreshSecret: env.JWT_REFRESH_SECRET,
        refreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions["expiresIn"],
    },
    mail: {
        host: env.MAIL_HOST,
        port: env.MAIL_PORT,
        user: env.MAIL_USER,
        pass: env.MAIL_PASS,
        from: env.MAIL_FROM,
    },
    frontendUrl: env.FRONTEND_URL,
    bcryptRounds: env.BCRYPT_ROUNDS,
    rateLimit: {
        windowMs: env.RATE_LIMIT_WINDOW_MS,
        max: env.RATE_LIMIT_MAX,
    },
    isDev: env.NODE_ENV === "development",
    isProd: env.NODE_ENV === "production",
};
