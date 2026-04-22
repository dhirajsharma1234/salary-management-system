/** @format */

// src/controllers/increment.controller.ts
import { Request, Response, NextFunction } from "express";
import { incrementService } from "../services/increment.service";
import { AuthRequest } from "../types";

export const incrementController = {
    async createIncrement(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const increment = await incrementService.createIncrement(
                req.body,
                req.user!.id,
            );
            res.status(201).json({
                success: true,
                message: "Increment recorded successfully",
                data: increment,
            });
        } catch (error) {
            next(error);
        }
    },

    async getIncrements(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await incrementService.getIncrements(req.query);
            res.status(200).json({
                success: true,
                data: result.increments,
                meta: {
                    page: result.page,
                    limit: result.limit,
                    total: result.total,
                    totalPages: result.totalPages,
                },
            });
        } catch (error) {
            next(error);
        }
    },

    async getIncrementById(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const increment = await incrementService.getIncrementById(
                req.params.id,
            );
            res.status(200).json({
                success: true,
                data: increment,
            });
        } catch (error) {
            next(error);
        }
    },

    async getEmployeeIncrementHistory(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const history = await incrementService.getEmployeeIncrementHistory(
                req.params.employeeId,
            );
            res.status(200).json({
                success: true,
                data: history,
            });
        } catch (error) {
            next(error);
        }
    },

    async getIncrementStats(req: Request, res: Response, next: NextFunction) {
        try {
            const { year } = req.query;
            const stats = await incrementService.getIncrementStats(
                year ? parseInt(year as string) : undefined,
            );
            res.status(200).json({
                success: true,
                data: stats,
            });
        } catch (error) {
            next(error);
        }
    },
};
