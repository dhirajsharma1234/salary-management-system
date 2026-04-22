/** @format */

import { Department } from "../models/Department.model";
import { Employee } from "../models/Employee.model";
import { AppError } from "../utils/AppError";

export const departmentService = {
    async createDepartment(data: any) {
        const existing = await Department.findOne({
            $or: [{ name: data.name }, { code: data.code?.toUpperCase() }],
        });
        if (existing)
            throw new AppError("Department name or code already exists", 400);

        return Department.create({ ...data, code: data.code?.toUpperCase() });
    },

    async getDepartments() {
        // Removed bogus .populate("name") — "name" is a String field, not a ref
        return Department.find({ isActive: true }).sort({ name: 1 });
    },

    async getDepartmentById(id: string) {
        const department = await Department.findById(id);
        if (!department) throw new AppError("Department not found", 404);
        return department;
    },

    async updateDepartment(id: string, data: any) {
        if (data.code) data.code = data.code.toUpperCase();

        const department = await Department.findByIdAndUpdate(id, data, {
            returnDocument: "after",
        });
        if (!department) throw new AppError("Department not found", 404);
        return department;
    },

    async deleteDepartment(id: string) {
        const department = await Department.findById(id);
        if (!department) throw new AppError("Department not found", 404);

        const employeeCount = await Employee.countDocuments({
            departmentId: id,
        });
        if (employeeCount > 0) {
            throw new AppError(
                `Cannot delete. ${employeeCount} employee(s) are in this department.`,
                400,
            );
        }

        return Department.findByIdAndUpdate(
            id,
            { isActive: false },
            { returnDocument: "after" },
        );
    },

    async getDepartmentStats() {
        // Use aggregation instead of N+1 queries
        return Department.aggregate([
            { $match: { isActive: true } },
            {
                $lookup: {
                    from: "employees",
                    let: { deptId: "$_id" },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $and: [
                                        { $eq: ["$departmentId", "$$deptId"] },
                                        { $eq: ["$status", "active"] },
                                    ],
                                },
                            },
                        },
                        { $count: "count" },
                    ],
                    as: "employeeData",
                },
            },
            {
                $addFields: {
                    employeeCount: {
                        $ifNull: [
                            { $arrayElemAt: ["$employeeData.count", 0] },
                            0,
                        ],
                    },
                },
            },
            { $project: { employeeData: 0 } },
            { $sort: { name: 1 } },
        ]);
    },
};
