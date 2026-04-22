/** @format */

import { Model } from "mongoose";
import { Paginator } from "../types";

export interface PaginatorResult<T> {
    documents: T[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
}

export class BaseRepository<T = any> {
    constructor(protected readonly model: Model<any>) {}

    async findById(id: string): Promise<T | null> {
        return this.model.findById(id).lean();
    }

    async findOne(query: any): Promise<T | null> {
        return this.model.findOne(query).lean();
    }

    async find(query: any, options: any = {}): Promise<PaginatorResult<T>> {
        const page = options.page || 1;
        const limit = options.limit || 10;
        const skip = (page - 1) * limit;
        const sort = options.sort || { createdAt: -1 };
        const populate = options.populate;

        let q = this.model.find(query);

        if (populate) {
            if (Array.isArray(populate)) {
                populate.forEach((p: string) => q.populate(p));
            } else {
                q.populate(populate);
            }
        }

        const [documents, total] = await Promise.all([
            q.sort(sort).skip(skip).limit(limit).lean(),
            this.model.countDocuments(query),
        ]);

        return {
            documents: documents as T[],
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
            hasNextPage: page * limit < total,
            hasPrevPage: page > 1,
        };
    }

    async create(data: Partial<T>): Promise<T> {
        return new this.model(data).save();
    }

    async updateById(id: string, data: any): Promise<T | null> {
        return this.model.findByIdAndUpdate(id, data, { new: true, runValidators: true }).lean();
    }

    async updateOne(query: any, data: any): Promise<T | null> {
        return this.model.findOneAndUpdate(query, data, { new: true, runValidators: true }).lean();
    }

    async deleteById(id: string): Promise<boolean> {
        const result = await this.model.findByIdAndDelete(id);
        return !!result;
    }

    async deleteOne(query: any): Promise<boolean> {
        const result = await this.model.findOneAndDelete(query);
        return !!result;
    }

    async count(query?: any): Promise<number> {
        return this.model.countDocuments(query);
    }

    async aggregate(pipeline: any[]): Promise<any[]> {
        return this.model.aggregate(pipeline);
    }
}