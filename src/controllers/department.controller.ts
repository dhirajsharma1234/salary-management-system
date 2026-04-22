/** @format */

// src/controllers/department.controller.ts
import { Request, Response, NextFunction } from "express";
import { departmentService } from "../services/department.service";

export const departmentController = {
    async createDepartment(req: Request, res: Response, next: NextFunction) {
        try {
            const department = await departmentService.createDepartment(
                req.body,
            );
            res.status(201).json({
                success: true,
                message: "Department created successfully",
                data: department,
            });
        } catch (error) {
            next(error);
        }
    },

    async getDepartments(req: Request, res: Response, next: NextFunction) {
        try {
            const departments = await departmentService.getDepartments();
            res.status(200).json({
                success: true,
                data: departments,
            });
        } catch (error) {
            next(error);
        }
    },

    async getDepartmentById(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const department = await departmentService.getDepartmentById(
                req.params.id,
            );
            res.status(200).json({
                success: true,
                data: department,
            });
        } catch (error) {
            next(error);
        }
    },

    async updateDepartment(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const department = await departmentService.updateDepartment(
                req.params.id,
                req.body,
            );
            res.status(200).json({
                success: true,
                message: "Department updated successfully.",
                data: department,
            });
        } catch (error) {
            next(error);
        }
    },

    async deleteDepartment(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            await departmentService.deleteDepartment(req.params.id);
            res.status(200).json({
                success: true,
                message: "Department deleted successfully",
            });
        } catch (error) {
            next(error);
        }
    },

    async getDepartmentStats(req: Request, res: Response, next: NextFunction) {
        try {
            const stats = await departmentService.getDepartmentStats();
            res.status(200).json({
                success: true,
                data: stats,
            });
        } catch (error) {
            next(error);
        }
    },
};
