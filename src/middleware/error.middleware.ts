/** @format */

// src/middleware/error.middleware.ts
import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError";
import mongoose from "mongoose";

export const errorHandler = (
    err: Error | AppError,
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    // Default error values
    let statusCode = 400;
    let message = "Bad Request";
    let errorCode: string | undefined;

    // Handle AppError instances
    if (err instanceof AppError) {
        statusCode = err.statusCode;
        message = err.message;
        errorCode = err.code;
    }

    // Handle Mongoose validation errors
    if (err instanceof mongoose.Error.ValidationError) {
        statusCode = 400;
        message = Object.values(err.errors)
            .map((e) => e.message)
            .join(", ");
    }

    // Handle Mongoose duplicate key error
    if ((err as any).code === 11000) {
        statusCode = 400;
        const field = Object.keys((err as any).keyPattern)[0];
        message = `${field} already exists. Please use a different value.`;
    }

    // Handle JWT errors
    if (err.name === "JsonWebTokenError") {
        statusCode = 401;
        message = "Invalid token. Please log in again.";
    }

    if (err.name === "TokenExpiredError") {
        statusCode = 401;
        message = "Token expired. Please log in again.";
    }

    // Log error in development
    if (process.env.NODE_ENV === "development") {
        console.error("Error:", err);
    }

    res.status(statusCode).json({
        success: false,
        message,
        ...(errorCode && { code: errorCode }),
        ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
    });
};

export const notFound = (req: Request, res: Response, next: NextFunction) => {
    next(new AppError(`Cannot find ${req.originalUrl} on this server`, 404));
};
