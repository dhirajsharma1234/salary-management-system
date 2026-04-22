/** @format */

import { Model } from "mongoose";
import { Location } from "../models/Location.model";

export class LocationRepository {
    private model = Location;

    async findById(id: string) {
        return this.model.findById(id).lean();
    }

    async findByCode(code: string) {
        return this.model.findOne({ code: code.toUpperCase() }).lean();
    }

    async findAll(query?: any) {
        return this.model.find(query || {}).lean();
    }

    async findActive() {
        return this.model.find({ isActive: true }).lean();
    }

    async findByCity(city: string) {
        return this.model
            .find({ city: { $regex: city, $options: "i" } })
            .lean();
    }

    async create(data: any) {
        return new this.model(data).save();
    }

    async updateById(id: string, data: any) {
        return this.model
            .findByIdAndUpdate(id, data, { returnDocument: "after" })
            .lean();
    }

    async deleteById(id: string) {
        return this.model.findByIdAndDelete(id);
    }

    async count(query?: any) {
        return this.model.countDocuments(query);
    }

    async existsByCode(code: string) {
        const count = await this.model.countDocuments({
            code: code.toUpperCase(),
        });
        return count > 0;
    }
}

export const locationRepository = new LocationRepository();
