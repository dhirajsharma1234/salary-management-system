/** @format */

// src/middleware/auth.middleware.ts
import { Request, Response, NextFunction } from "express";
import { authService } from "../services/auth.service";
import { AppError } from "../utils/AppError";
import { AuthRequest, UserRole } from "../types";
import { IUserDocument } from "../models/User.model";
import { redisConnection } from "../config/redis";

export const protect = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction,
) => {
    try {
        let token: string | undefined;

        // Get token from Authorization header
        if (req.headers.authorization?.startsWith("Bearer")) {
            token = req.headers.authorization.split(" ")[1];
        }

        // Check if token exists
        if (!token) {
            throw new AppError(
                "You are not logged in. Please log in to access this resource.",
                401,
            );
        }

        // Verify token
        const decoded = authService.verifyAccessToken(token);

        // Check if user still exists — cache for 5 min to avoid DB hit on every request
        const cacheKey = `auth:user:${decoded.id}`;
        const cached   = await redisConnection.get(cacheKey);

        let user: IUserDocument | null = null;
        if (cached) {
            const data = JSON.parse(cached);
            if (!data.isActive)                     throw new AppError("Your account has been deactivated. Please contact admin.", 401);
            if ((decoded.iat || 0) < data.passwordChangedAt) throw new AppError("Password was recently changed. Please log in again.", 401);
        } else {
            const { User } = await import("../models/User.model");
            user = (await User.findById(decoded.id).select("isActive passwordChangedAt")) as IUserDocument | null;
            if (!user) throw new AppError("The user belonging to this token no longer exists.", 401);
            if (!user.isActive) throw new AppError("Your account has been deactivated. Please contact admin.", 401);
            if (user.changedPasswordAfter(decoded.iat || 0)) throw new AppError("Password was recently changed. Please log in again.", 401);

            await redisConnection.setex(cacheKey, 300, JSON.stringify({
                isActive: user.isActive,
                passwordChangedAt: (user as any).passwordChangedAt?.getTime?.() || 0,
            }));
        }

        // Attach user to request
        req.user = {
            id: decoded.id,
            email: decoded.email,
            role: decoded.role,
        };

        next();
    } catch (error: any) {
        next(new AppError(error.message || "Authentication failed", 401));
    }
};

// Restrict access to specific roles
export const restrictTo = (...roles: UserRole[]) => {
    return (req: AuthRequest, res: Response, next: NextFunction) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return next(
                new AppError(
                    "You do not have permission to perform this action",
                    403,
                ),
            );
        }
        next();
    };
};

// Optional auth (doesn't throw error if no token)
export const optionalAuth = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction,
) => {
    try {
        const token = req.headers.authorization?.split(" ")[1];
        if (token) {
            const decoded = authService.verifyAccessToken(token);
            const { User } = await import("../models/User.model");
            const user = await User.findById(decoded.id);
            if (user && user.isActive) {
                req.user = {
                    id: decoded.id,
                    email: decoded.email,
                    role: decoded.role,
                };
            }
        }
        next();
    } catch {
        next();
    }
};
