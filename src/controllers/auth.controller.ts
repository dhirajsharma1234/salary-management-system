/** @format */

// src/controllers/auth.controller.ts
import { Request, Response, NextFunction } from "express";
import { authService } from "../services/auth.service";
import { AuthRequest } from "../types";
import { AppError } from "../utils/AppError";

export const authController = {
    // Register new user
    async register(req: Request, res: Response, next: NextFunction) {
        try {
            const { name, email, password, role } = req.body;
            const result = await authService.register({
                name,
                email,
                password,
                role,
            });

            res.status(201).json({
                success: true,
                message: "User registered successfully",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    },

    // Login user
    async login(req: Request, res: Response, next: NextFunction) {
        try {
            const { email, password } = req.body;
            const result = await authService.login(email, password);

            res.status(200).json({
                success: true,
                message: "Login successful",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    },

    // Refresh access token
    async refreshToken(req: Request, res: Response, next: NextFunction) {
        try {
            const { refreshToken } = req.body;
            if (!refreshToken) {
                throw new AppError("Refresh token is required", 400);
            }
            const result = await authService.refreshTokens(refreshToken);

            res.status(200).json({
                success: true,
                message: "Token refreshed successfully",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    },

    // Change password
    async changePassword(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { currentPassword, newPassword } = req.body;
            const result = await authService.changePassword(
                req.user!.id,
                currentPassword,
                newPassword,
            );

            res.status(200).json({
                success: true,
                message: result.message,
            });
        } catch (error) {
            next(error);
        }
    },

    // Forgot password
    async forgotPassword(req: Request, res: Response, next: NextFunction) {
        try {
            const { email } = req.body;
            const result = await authService.forgotPassword(email);

            res.status(200).json({
                success: true,
                message: result.message,
            });
        } catch (error) {
            next(error);
        }
    },

    // Reset password
    async resetPassword(req: Request, res: Response, next: NextFunction) {
        try {
            const { token, newPassword } = req.body;
            const result = await authService.resetPassword(token, newPassword);

            res.status(200).json({
                success: true,
                message: result.message,
            });
        } catch (error) {
            next(error);
        }
    },

    // Get current user
    async getMe(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const user = await authService.getCurrentUser(req.user!.id);

            res.status(200).json({
                success: true,
                data: user,
            });
        } catch (error) {
            next(error);
        }
    },
};
