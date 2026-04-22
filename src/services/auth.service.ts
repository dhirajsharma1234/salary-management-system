/** @format */

import jwt, { JwtPayload } from "jsonwebtoken";
import crypto from "crypto";
import { IUserDocument, User } from "../models/User.model";
import { AppError } from "../utils/AppError";
import { config } from "../config";
import { JwtPayloadWithId, UserRole } from "../types";
import { emailService } from "../utils/email";
import { emailJobs } from "../jobs/email.job";
import { logger } from "../config/logger";

export const authService = {
    generateAccessToken(id: string, email: string, role: UserRole): string {
        return jwt.sign({ id, email, role }, config.jwt.secret, {
            expiresIn: config.jwt.expiresIn,
        });
    },

    generateRefreshToken(id: string): string {
        return jwt.sign({ id }, config.jwt.refreshSecret, {
            expiresIn: config.jwt.refreshExpiresIn,
        });
    },

    verifyAccessToken(token: string): JwtPayloadWithId {
        try {
            return jwt.verify(token, config.jwt.secret) as JwtPayloadWithId;
        } catch {
            throw new AppError("Invalid or expired token", 401);
        }
    },

    verifyRefreshToken(token: string): { id: string } {
        try {
            const decoded = jwt.verify(token, config.jwt.refreshSecret) as JwtPayload;
            if (!decoded.id) throw new Error("Invalid token payload");
            return { id: decoded.id };
        } catch {
            throw new AppError("Invalid or expired refresh token", 401);
        }
    },

    async login(email: string, password: string) {
        const user = (await User.findOne({ email }).select("+password")) as IUserDocument | null;

        if (!user || !user.isActive) throw new AppError("Invalid email or password", 401);

        const isValid = await user.comparePassword(password);
        if (!isValid) throw new AppError("Invalid email or password", 401);

        user.lastLogin = new Date();
        await user.save({ validateBeforeSave: false });

        return {
            user: { id: user._id, name: user.name, email: user.email, role: user.role },
            accessToken: this.generateAccessToken(user._id.toString(), user.email, user.role),
            refreshToken: this.generateRefreshToken(user._id.toString()),
        };
    },

    async refreshTokens(refreshToken: string) {
        const { id } = this.verifyRefreshToken(refreshToken);
        const user = await User.findById(id);
        if (!user || !user.isActive) throw new AppError("User not found or inactive", 401);

        return {
            accessToken: this.generateAccessToken(user._id.toString(), user.email, user.role),
            refreshToken: this.generateRefreshToken(user._id.toString()),
        };
    },

    async register(data: { name: string; email: string; password: string; role?: UserRole }) {
        const existing = await User.findOne({ email: data.email });
        if (existing) throw new AppError("User already exists with this email", 400);

        const user = await User.create({
            name: data.name,
            email: data.email,
            password: data.password, // pre-save hook hashes it
            role: data.role || UserRole.EMPLOYEE,
        });

        return {
            user: { id: user._id, name: user.name, email: user.email, role: user.role },
            accessToken: this.generateAccessToken(user._id.toString(), user.email, user.role),
            refreshToken: this.generateRefreshToken(user._id.toString()),
        };
    },

    async changePassword(userId: string, currentPassword: string, newPassword: string) {
        const user = (await User.findById(userId).select("+password")) as IUserDocument | null;
        if (!user) throw new AppError("User not found", 404);

        const isValid = await user.comparePassword(currentPassword);
        if (!isValid) throw new AppError("Current password is incorrect", 401);

        user.password = newPassword; // pre-save hook hashes it
        user.passwordChangedAt = new Date();
        await user.save();

        return { message: "Password changed successfully" };
    },

    async forgotPassword(email: string) {
        const user: IUserDocument | null = await User.findOne({ email });

        // Always return same message to avoid email enumeration
        if (!user) return { message: "If that email exists, a reset link has been sent" };

        const plainToken = crypto.randomBytes(32).toString("hex");
        const hashedToken = crypto.createHash("sha256").update(plainToken).digest("hex");

        user.passwordResetToken = hashedToken;
        user.passwordResetExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 min
        await user.save({ validateBeforeSave: false });

        const resetUrl = `${config.frontendUrl}/reset-password?token=${plainToken}`;

        try {
            await emailJobs.sendPasswordReset({
                name: user.name,
                email,
                resetUrl,
                expiresInMinutes: 10,
            });
            logger.info("Password reset email queued", { email });
        } catch (err: any) {
            // Roll back token if queueing fails
            user.passwordResetToken = undefined;
            user.passwordResetExpires = undefined;
            await user.save({ validateBeforeSave: false });
            throw new AppError("Failed to send reset email. Please try again.", 500);
        }

        return { message: "If that email exists, a reset link has been sent" };
    },

    async resetPassword(token: string, newPassword: string) {
        const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

        const user = await User.findOne({
            passwordResetToken: hashedToken,
            passwordResetExpires: { $gt: new Date() },
        });

        if (!user) {
            // Check separately to give a helpful expired-vs-invalid message
            const expired = await User.findOne({ passwordResetToken: hashedToken });
            throw new AppError(
                expired ? "Reset token has expired. Please request a new one." : "Invalid or expired reset token",
                400,
            );
        }

        user.password = newPassword; // pre-save hook hashes it
        user.passwordResetToken = undefined;
        user.passwordResetExpires = undefined;
        user.passwordChangedAt = new Date();
        await user.save();

        logger.info("Password reset successful", { userId: user._id.toString() });
        return { message: "Password reset successful" };
    },

    async getCurrentUser(userId: string) {
        const user = await User.findById(userId);
        if (!user) throw new AppError("User not found", 404);
        return user;
    },
};
