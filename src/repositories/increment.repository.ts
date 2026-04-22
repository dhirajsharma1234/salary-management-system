/** @format */

import mongoose from "mongoose";
import { Increment } from "../models/Increment.model";

export class IncrementRepository {
    private model = Increment;

    async findById(id: string) {
        return this.model.findById(id).populate("employeeId", "name employeeId email").lean();
    }

    async findByEmployeeId(employeeId: string) {
        return this.model.find({ employeeId: new mongoose.Types.ObjectId(employeeId) })
            .sort({ effectiveDate: -1 }).limit(100).lean();
    }

    async findAll(query?: any) {
        return this.model.find(query || {}).populate("employeeId", "name employeeId email").lean();
    }

    async create(data: any) {
        return new this.model(data).save();
    }

    async updateById(id: string, data: any) {
        return this.model.findByIdAndUpdate(id, data, { new: true, runValidators: true }).lean();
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
}

export const incrementRepository = new IncrementRepository();