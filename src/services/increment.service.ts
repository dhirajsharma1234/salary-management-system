/** @format */

import mongoose from "mongoose";
import { Increment } from "../models/Increment.model";
import { Employee } from "../models/Employee.model";
import { AppError } from "../utils/AppError";
import { logger } from "../config/logger";
import { notificationJobs } from "../jobs/notification.job";

export const incrementService = {
    async createIncrement(data: any, approvedBy: string) {
        const employee = await Employee.findById(data.employeeId);
        if (!employee) throw new AppError("Employee not found", 404);

        // Use employee's actual current salary as oldSalary (ignore client value to prevent race conditions)
        const oldSalary = employee.currentSalary;
        const newSalary = Number(data.newSalary);

        if (!newSalary || newSalary <= 0) throw new AppError("New salary must be a positive number", 400);
        if (newSalary <= oldSalary) throw new AppError("New salary must be greater than current salary", 400);

        // Create increment record (model pre-validate hook calculates incrementAmount & incrementPercentage)
        const increment: any = await Increment.create({
            employeeId: data.employeeId,
            incrementType: data.incrementType,
            oldSalary,
            newSalary,
            effectiveDate: data.effectiveDate,
            reason: data.reason,
            remarks: data.remarks,
            approvedBy: new mongoose.Types.ObjectId(approvedBy),
        });

        // Update employee salary
        employee.currentSalary = newSalary;
        await employee.save({ validateBeforeSave: false });

        logger.info("Salary increment applied", {
            employeeId: employee.employeeId,
            oldSalary,
            newSalary,
            incrementId: increment._id.toString(),
        });

        notificationJobs.incrementApplied({
            employeeId: data.employeeId,
            incrementId: increment._id.toString(),
            oldSalary,
            newSalary,
            effectiveDate: new Date(data.effectiveDate).toISOString(),
        }).catch((err: Error) => logger.error("Failed to queue increment-applied notification", { error: err.message }));

        return increment.populate([
            { path: "employeeId", select: "name employeeId" },
            { path: "approvedBy", select: "name email" },
        ]);
    },

    async getIncrements(query: any) {
        const { page = 1, limit = 10, employeeId, incrementType, startDate, endDate } = query;
        const filter: any = {};

        // Cast to ObjectId for reliable MongoDB matching
        if (employeeId) filter.employeeId = new mongoose.Types.ObjectId(employeeId as string);
        if (incrementType) filter.incrementType = incrementType;

        if (startDate || endDate) {
            filter.effectiveDate = {};
            if (startDate) filter.effectiveDate.$gte = new Date(startDate);
            if (endDate) filter.effectiveDate.$lte = new Date(endDate);
        }

        const skip = (Number(page) - 1) * Number(limit);
        const [increments, total] = await Promise.all([
            Increment.find(filter)
                .populate("employeeId", "name employeeId currentSalary")
                .populate("approvedBy", "name email")
                .sort({ effectiveDate: -1 })
                .skip(skip)
                .limit(Number(limit)),
            Increment.countDocuments(filter),
        ]);

        return {
            increments,
            total,
            page: Number(page),
            limit: Number(limit),
            totalPages: Math.ceil(total / Number(limit)),
        };
    },

    async getIncrementById(id: string) {
        const increment = await Increment.findById(id)
            .populate("employeeId", "name employeeId currentSalary")
            .populate("approvedBy", "name email");
        if (!increment) throw new AppError("Increment record not found", 404);
        return increment;
    },

    async getEmployeeIncrementHistory(employeeId: string) {
        const increments = await Increment.find({
            employeeId: new mongoose.Types.ObjectId(employeeId),
        }).sort({ effectiveDate: -1 });

        const totalIncrement = increments.reduce((sum, inc) => sum + inc.incrementAmount, 0);
        const averagePercentage =
            increments.length > 0
                ? increments.reduce((sum, inc) => sum + inc.incrementPercentage, 0) / increments.length
                : 0;

        const salaryProgression = [...increments].reverse().map((inc) => ({
            date: inc.effectiveDate,
            oldSalary: inc.oldSalary,
            newSalary: inc.newSalary,
            incrementAmount: inc.incrementAmount,
            incrementPercentage: inc.incrementPercentage,
            type: inc.incrementType,
        }));

        return {
            totalIncrements: increments.length,
            totalIncrementAmount: totalIncrement,
            averageIncrementPercentage: Number(averagePercentage.toFixed(2)),
            lastIncrement: increments[0] || null,
            salaryProgression,
            increments,
        };
    },

    async getIncrementStats(year?: number) {
        const matchFilter: any = {};
        if (year) {
            matchFilter.effectiveDate = {
                $gte: new Date(`${year}-01-01`),
                $lte: new Date(`${year}-12-31`),
            };
        }

        const [stats, monthlyStats, countAgg, amountAgg] = await Promise.all([
            Increment.aggregate([
                { $match: matchFilter },
                {
                    $group: {
                        _id: "$incrementType",
                        count: { $sum: 1 },
                        totalAmount: { $sum: "$incrementAmount" },
                        avgPercentage: { $avg: "$incrementPercentage" },
                    },
                },
            ]),
            Increment.aggregate([
                { $match: matchFilter },
                {
                    $group: {
                        _id: { year: { $year: "$effectiveDate" }, month: { $month: "$effectiveDate" } },
                        count: { $sum: 1 },
                        totalAmount: { $sum: "$incrementAmount" },
                    },
                },
                { $sort: { "_id.year": -1, "_id.month": -1 } },
            ]),
            Increment.countDocuments(matchFilter),
            Increment.aggregate([
                { $match: matchFilter },
                { $group: { _id: null, total: { $sum: "$incrementAmount" } } },
            ]),
        ]);

        return {
            totalIncrements: countAgg,
            totalIncrementAmount: amountAgg[0]?.total || 0,
            byType: stats,
            monthlyBreakdown: monthlyStats,
        };
    },
};
