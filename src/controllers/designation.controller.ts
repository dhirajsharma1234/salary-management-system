/** @format */

// src/controllers/designation.controller.ts
import { Request, Response, NextFunction } from "express";
import { designationService } from "../services/designation.service";

export const designationController = {
    async createDesignation(req: Request, res: Response, next: NextFunction) {
        try {
            const designation = await designationService.createDesignation(
                req.body,
            );
            res.status(201).json({
                success: true,
                message: "Designation created successfully",
                data: designation,
            });
        } catch (error) {
            next(error);
        }
    },

    async getDesignations(req: Request, res: Response, next: NextFunction) {
        try {
            const designations = await designationService.getDesignations();
            res.status(200).json({
                success: true,
                data: designations,
            });
        } catch (error) {
            next(error);
        }
    },

    async getDesignationById(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const designation = await designationService.getDesignationById(
                req.params.id,
            );
            res.status(200).json({
                success: true,
                data: designation,
            });
        } catch (error) {
            next(error);
        }
    },

    async updateDesignation(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const designation = await designationService.updateDesignation(
                req.params.id,
                req.body,
            );
            res.status(200).json({
                success: true,
                message: "Designation updated successfully",
                data: designation,
            });
        } catch (error) {
            next(error);
        }
    },

    async deleteDesignation(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            await designationService.deleteDesignation(req.params.id);
            res.status(200).json({
                success: true,
                message: "Designation deleted successfully",
            });
        } catch (error) {
            next(error);
        }
    },
};
