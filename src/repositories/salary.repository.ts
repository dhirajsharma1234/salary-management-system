/** @format */

import mongoose from "mongoose";
import { Salary } from "../models/Salary.model";
import { SalaryStatus } from "../types/salary.types";

export class SalaryRepository {
    private model = Salary;

    async findById(id: string) {
        return this.model
            .findById(id)
            .populate("employeeId", "name employeeId email")
            .lean();
    }

    async findByEmployeeId(employeeId: string) {
        return this.model
            .find({ employeeId: new mongoose.Types.ObjectId(employeeId) })
            .sort({ paymentDate: -1 })
            .limit(100)
            .lean();
    }

    async findAll(query?: any) {
        return this.model
            .find(query || {})
            .populate("employeeId", "name employeeId email")
            .lean();
    }

    async findByStatus(status: SalaryStatus) {
        return this.model
            .find({ status })
            .populate("employeeId", "name employeeId email")
            .lean();
    }

    async findPending() {
        return this.findByStatus(SalaryStatus.PENDING);
    }

    async findApproved() {
        return this.findByStatus(SalaryStatus.APPROVED);
    }

    async create(data: any) {
        return new this.model(data).save();
    }

    async updateById(id: string, data: any) {
        return this.model
            .findByIdAndUpdate(id, data, { new: true, runValidators: true })
            .lean();
    }

    async approve(id: string, approvedBy: string) {
        return this.model
            .findByIdAndUpdate(
                id,
                {
                    status: SalaryStatus.APPROVED,
                    approvedBy: new mongoose.Types.ObjectId(approvedBy),
                    approvedAt: new Date(),
                },
                { returnDocument: "after" },
            )
            .lean();
    }

    async reject(id: string, remarks: string) {
        return this.model
            .findByIdAndUpdate(
                id,
                {
                    status: SalaryStatus.REJECTED,
                    remarks,
                },
                { returnDocument: "after" },
            )
            .lean();
    }

    async deleteById(id: string) {
        return this.model.findByIdAndDelete(id);
    }

    async count(query?: any) {
        return this.model.countDocuments(query);
    }

    async aggregate(pipeline: any[]) {
        return this.model.aggregate(pipeline);
    }

    buildFilter(query: any): any {
        const filter: any = {};

        if (query.employeeId)
            filter.employeeId = new mongoose.Types.ObjectId(query.employeeId);
        if (query.status) filter.status = query.status;
        if (query.month) filter.month = query.month;
        if (query.year) filter.year = query.year;

        return filter;
    }
}

export const salaryRepository = new SalaryRepository();
