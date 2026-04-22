/** @format */

import mongoose from "mongoose";
import { Loan } from "../models/Loan.model";
import { LoanStatus } from "../types";

export class LoanRepository {
    private model = Loan;

    async findById(id: string) {
        return this.model
            .findById(id)
            .populate("employeeId", "name employeeId email")
            .lean();
    }

    async findByEmployeeId(employeeId: string) {
        return this.model
            .find({ employeeId: new mongoose.Types.ObjectId(employeeId) })
            .sort({ createdAt: -1 })
            .limit(100)
            .lean();
    }

    async findAll(query?: any) {
        return this.model
            .find(query || {})
            .populate("employeeId", "name employeeId email")
            .lean();
    }

    async findByStatus(status: LoanStatus) {
        return this.model
            .find({ status })
            .populate("employeeId", "name employeeId email")
            .lean();
    }

    async findActive() {
        return this.findByStatus(LoanStatus.ACTIVE);
    }

    async findPending() {
        return this.findByStatus(LoanStatus.PENDING);
    }

    async findApproved() {
        return this.findByStatus(LoanStatus.APPROVED);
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
                    status: LoanStatus.ACTIVE,
                    approvedBy: new mongoose.Types.ObjectId(approvedBy),
                    approvedAt: new Date(),
                },
                { returnDocument: "after" },
            )
            .lean();
    }

    async reject(id: string, rejectedBy: string, remarks: string) {
        return this.model
            .findByIdAndUpdate(
                id,
                {
                    status: LoanStatus.REJECTED,
                    rejectedBy: new mongoose.Types.ObjectId(rejectedBy),
                    rejectedAt: new Date(),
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

    async getLoanStats() {
        const result = await this.model.aggregate([
            { $match: { status: LoanStatus.ACTIVE } },
            {
                $group: {
                    _id: null,
                    totalDisbursed: { $sum: "$amount" },
                    totalOutstanding: { $sum: "$remainingAmount" },
                },
            },
        ]);
        return result[0] || { totalDisbursed: 0, totalOutstanding: 0 };
    }
}

export const loanRepository = new LoanRepository();
