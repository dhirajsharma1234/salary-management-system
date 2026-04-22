/** @format */

import mongoose, { Model, Document } from "mongoose";
import { User } from "../models/User.model";
import { UserRole } from "../types";

export class UserRepository {
    private model = User;

    async findById(id: string) {
        return this.model.findById(id).lean();
    }

    async findByEmail(email: string) {
        return this.model.findOne({ email: email.toLowerCase() }).lean();
    }

    async findByRole(role: UserRole) {
        return this.model.find({ role }).lean();
    }

    async create(data: any) {
        return new this.model(data).save();
    }

    async updateById(id: string, data: any) {
        return this.model
            .findByIdAndUpdate(id, data, { returnDocument: "after" })
            .lean();
    }

    async setUserActive(id: string, isActive: boolean) {
        return this.model
            .findByIdAndUpdate(id, { isActive }, { returnDocument: "after" })
            .lean();
    }

    async count(query?: any) {
        return this.model.countDocuments(query);
    }

    async aggregate(pipeline: any[]) {
        return this.model.aggregate(pipeline);
    }
}

export const userRepository = new UserRepository();
