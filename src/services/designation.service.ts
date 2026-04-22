/** @format */

import { Designation } from "../models/Designation.model";
import { Employee } from "../models/Employee.model";
import { AppError } from "../utils/AppError";

export const designationService = {
    async createDesignation(data: any) {
        const existing = await Designation.findOne({
            $or: [
                { name: data.name?.trim() },
                { code: data.code?.toUpperCase() },
            ],
        });
        if (existing)
            throw new AppError("Designation name or code already exists", 400);

        if (
            data.minSalary != null &&
            data.maxSalary != null &&
            data.minSalary > data.maxSalary
        ) {
            throw new AppError(
                "Min salary cannot be greater than max salary",
                400,
            );
        }

        return Designation.create({ ...data, code: data.code?.toUpperCase() });
    },

    async getDesignations() {
        return Designation.find({ isActive: true }).sort({ level: 1 });
    },

    async getDesignationById(id: string) {
        const designation = await Designation.findById(id);
        if (!designation) throw new AppError("Designation not found", 404);
        return designation;
    },

    async updateDesignation(id: string, data: any) {
        // Fetch existing document so we can validate partial salary updates correctly
        const existing = await Designation.findById(id);
        if (!existing) throw new AppError("Designation not found", 404);

        const newMin =
            data.minSalary != null
                ? Number(data.minSalary)
                : existing.minSalary;
        const newMax =
            data.maxSalary != null
                ? Number(data.maxSalary)
                : existing.maxSalary;

        if (newMin != null && newMax != null && newMin > newMax) {
            throw new AppError(
                "Min salary cannot be greater than max salary",
                400,
            );
        }

        if (data.code) data.code = data.code.toUpperCase();

        const updated = await Designation.findByIdAndUpdate(id, data, {
            returnDocument: "after",
        });
        return updated;
    },

    async deleteDesignation(id: string) {
        const designation = await Designation.findById(id);
        if (!designation) throw new AppError("Designation not found", 404);

        const employeeCount = await Employee.countDocuments({
            designationId: id,
        });
        if (employeeCount > 0) {
            throw new AppError(
                `Cannot delete. ${employeeCount} employee(s) hold this designation.`,
                400,
            );
        }

        return Designation.findByIdAndUpdate(
            id,
            { isActive: false },
            { returnDocument: "after" },
        );
    },
};
