/** @format */

// src/controllers/loan.controller.ts
import { Request, Response, NextFunction } from "express";
import { loanService } from "../services/loan.service";
import { AuthRequest } from "../types";

export const loanController = {
    async createLoan(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const loan = await loanService.createLoan(req.body, req.user!.id);
            res.status(201).json({
                success: true,
                message: "Loan created successfully",
                data: loan,
            });
        } catch (error) {
            next(error);
        }
    },

    async getLoans(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await loanService.getLoans(req.query);
            res.status(200).json({
                success: true,
                data: result.loans,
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

    async getLoanById(req: Request | any, res: Response, next: NextFunction) {
        try {
            const loan = await loanService.getLoanById(req.params.id);
            res.status(200).json({
                success: true,
                data: loan,
            });
        } catch (error) {
            next(error);
        }
    },

    async updateLoanStatus(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const loan = await loanService.updateLoanStatus(
                req.params.id,
                req.body.status,
                req.body.remarks,
            );
            res.status(200).json({
                success: true,
                message: "Loan status updated successfully",
                data: loan,
            });
        } catch (error) {
            next(error);
        }
    },

    async recordEmiPayment(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const loan = await loanService.recordEmiPayment(req.params.id);
            res.status(200).json({
                success: true,
                message: "EMI payment recorded successfully",
                data: loan,
            });
        } catch (error) {
            next(error);
        }
    },

    async getEmployeeLoanSummary(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const summary = await loanService.getEmployeeLoanSummary(
                req.params.employeeId,
            );
            res.status(200).json({
                success: true,
                data: summary,
            });
        } catch (error) {
            next(error);
        }
    },
};
