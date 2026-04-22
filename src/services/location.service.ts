/** @format */

import { Location } from "../models/Location.model";
import { Employee } from "../models/Employee.model";
import { AppError } from "../utils/AppError";

export const locationService = {
    async createLocation(data: any) {
        const existing = await Location.findOne({
            $or: [{ name: data.name }, { code: data.code?.toUpperCase() }],
        });
        if (existing)
            throw new AppError("Location name or code already exists", 400);

        return Location.create({ ...data, code: data.code?.toUpperCase() });
    },

    async getLocations() {
        return Location.find({ isActive: true }).sort({ name: 1 });
    },

    async getLocationById(id: string) {
        const location = await Location.findById(id);
        if (!location) throw new AppError("Location not found", 404);
        return location;
    },

    async updateLocation(id: string, data: any) {
        if (data.code) data.code = data.code.toUpperCase();
        const location = await Location.findByIdAndUpdate(id, data, {
            returnDocument: "after",
        });
        if (!location) throw new AppError("Location not found", 404);
        return location;
    },

    async deleteLocation(id: string) {
        const location = await Location.findById(id);
        if (!location) throw new AppError("Location not found", 404);

        const employeeCount = await Employee.countDocuments({ locationId: id });
        if (employeeCount > 0) {
            throw new AppError(
                `Cannot delete. ${employeeCount} employee(s) are at this location.`,
                400,
            );
        }

        return Location.findByIdAndUpdate(
            id,
            { isActive: false },
            { returnDocument: "after" },
        );
    },
};
