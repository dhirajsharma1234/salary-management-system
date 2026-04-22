/** @format */

// src/controllers/location.controller.ts
import { Request, Response, NextFunction } from "express";
import { locationService } from "../services/location.service";

export const locationController = {
    async createLocation(req: Request, res: Response, next: NextFunction) {
        try {
            const location = await locationService.createLocation(req.body);
            res.status(201).json({
                success: true,
                message: "Location created successfully",
                data: location,
            });
        } catch (error) {
            next(error);
        }
    },

    async getLocations(req: Request, res: Response, next: NextFunction) {
        try {
            const locations = await locationService.getLocations();
            res.status(200).json({
                success: true,
                data: locations,
            });
        } catch (error) {
            next(error);
        }
    },

    async getLocationById(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const location = await locationService.getLocationById(
                req.params.id,
            );
            res.status(200).json({
                success: true,
                data: location,
            });
        } catch (error) {
            next(error);
        }
    },

    async updateLocation(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            const location = await locationService.updateLocation(
                req.params.id,
                req.body,
            );
            res.status(200).json({
                success: true,
                message: "Location updated successfully",
                data: location,
            });
        } catch (error) {
            next(error);
        }
    },

    async deleteLocation(
        req: Request | any,
        res: Response,
        next: NextFunction,
    ) {
        try {
            await locationService.deleteLocation(req.params.id);
            res.status(200).json({
                success: true,
                message: "Location deleted successfully",
            });
        } catch (error) {
            next(error);
        }
    },
};
