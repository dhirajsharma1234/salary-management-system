/** @format */

import mongoose from "mongoose";
import { Employee } from "../models/Employee.model";
import { BaseRepository } from "./base.repository";
import { EmployeeStatus } from "../types";

export interface EmployeeQuery {
    page?: number;
    limit?: number;
    search?: string;
    departmentId?: string;
    designationId?: string;
    locationId?: string;
    status?: EmployeeStatus;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
}

export class EmployeeRepository extends BaseRepository<any> {
    constructor() {
        super(Employee);
    }

    async findByEmployeeId(employeeId: string): Promise<any | null> {
        return this.findOne({ employeeId });
    }

    async findByEmail(email: string): Promise<any | null> {
        return this.findOne({ email: email.toLowerCase() });
    }

    async findActiveEmployees(): Promise<any[]> {
        const result = await this.find({ status: EmployeeStatus.ACTIVE });
        return result.documents;
    }

    async findByDepartment(departmentId: string): Promise<any[]> {
        const result = await this.find(
            { departmentId: new mongoose.Types.ObjectId(departmentId) },
            { limit: 1000 },
        );
        return result.documents;
    }

    async findByDesignation(designationId: string): Promise<any[]> {
        const result = await this.find(
            { designationId: new mongoose.Types.ObjectId(designationId) },
            { limit: 1000 },
        );
        return result.documents;
    }

    async findByLocation(locationId: string): Promise<any[]> {
        const result = await this.find(
            { locationId: new mongoose.Types.ObjectId(locationId) },
            { limit: 1000 },
        );
        return result.documents;
    }

    async findTeamMembers(managerId: string): Promise<any[]> {
        const result = await this.find({
            managerId: new mongoose.Types.ObjectId(managerId),
            status: EmployeeStatus.ACTIVE,
        });
        return result.documents;
    }

    async getEmployeeStats() {
        const [total, active, inactive, onLeave, terminated] = await Promise.all([
            this.count(),
            this.count({ status: EmployeeStatus.ACTIVE }),
            this.count({ status: EmployeeStatus.INACTIVE }),
            this.count({ status: EmployeeStatus.ON_LEAVE }),
            this.count({ status: EmployeeStatus.TERMINATED }),
        ]);

        const departmentStats = await this.aggregate([
            { $lookup: { from: "departments", localField: "departmentId", foreignField: "_id", as: "department" } },
            { $unwind: "$department" },
            { $group: { _id: "$departmentId", departmentName: { $first: "$department.name" }, count: { $sum: 1 } } },
            { $sort: { count: -1 } },
        ]);

        const designationStats = await this.aggregate([
            { $lookup: { from: "designations", localField: "designationId", foreignField: "_id", as: "designation" } },
            { $unwind: "$designation" },
            { $group: { _id: "$designationId", designationName: { $first: "$designation.name" }, count: { $sum: 1 } } },
            { $sort: { count: -1 } },
        ]);

        const salarySummary = await this.aggregate([
            { $group: { _id: null, totalSalary: { $sum: "$currentSalary" }, avgSalary: { $avg: "$currentSalary" } } },
        ]);

        return { total, active, inactive, onLeave, terminated, departments: departmentStats, designations: designationStats, salary: salarySummary[0] || {} };
    }

    buildFilter(query: EmployeeQuery): any {
        const filter: any = {};

        if (query.search) {
            filter.$or = [
                { name: { $regex: query.search, $options: "i" } },
                { employeeId: { $regex: query.search, $options: "i" } },
                { email: { $regex: query.search, $options: "i" } },
            ];
        }

        if (query.departmentId) filter.departmentId = new mongoose.Types.ObjectId(query.departmentId);
        if (query.designationId) filter.designationId = new mongoose.Types.ObjectId(query.designationId);
        if (query.locationId) filter.locationId = new mongoose.Types.ObjectId(query.locationId);
        if (query.status) filter.status = query.status;

        return filter;
    }

    buildSort(sortBy = "createdAt", sortOrder: "asc" | "desc" = "desc"): any {
        return { [sortBy]: sortOrder === "desc" ? -1 : 1 };
    }
}

export const employeeRepository = new EmployeeRepository();