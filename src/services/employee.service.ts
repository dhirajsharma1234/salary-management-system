/** @format */

import mongoose from "mongoose";
import path from "path";
import fs from "fs";
import { Parser } from "json2csv";
import { Employee } from "../models/Employee.model";
import { EmployeeStatus, UserRole, IEmployee } from "../types";
import { Department } from "../models/Department.model";
import { Designation } from "../models/Designation.model";
import { Location } from "../models/Location.model";
import { User } from "../models/User.model";
import { AppError } from "../utils/AppError";
import { generateEmployeeId } from "../utils/helpers";
import { emailJobs } from "../jobs/email.job";
import { config } from "../config";
import { logger } from "../config/logger";

export const employeeService = {
    async createEmployee(data: any, createdBy: string): Promise<IEmployee> {
        const existingEmployee = await Employee.findOne({ email: data.email });
        if (existingEmployee)
            throw new AppError("Employee with this email already exists", 400);

        const [department, designation, location] = await Promise.all([
            Department.findById(data.departmentId),
            Designation.findById(data.designationId),
            Location.findById(data.locationId),
        ]);

        if (!department) throw new AppError("Department not found", 400);
        if (!designation) throw new AppError("Designation not found", 400);
        if (!location) throw new AppError("Location not found", 400);

        if (data.profileImage !== undefined && typeof data.profileImage !== "string") delete data.profileImage;
        if (data.profileImage === "") delete data.profileImage;

        const employeeId = await generateEmployeeId();
        const employee = await Employee.create({
            ...data,
            employeeId,
            createdBy: new mongoose.Types.ObjectId(createdBy),
            status: EmployeeStatus.ACTIVE,
        });

        if (data.createLogin !== false) {
            // Generate temp password — pass PLAIN text; User model pre-save hook will hash it
            const tempPassword = Math.random().toString(36).slice(-8) + "A1!";

            const user = await User.create({
                name: data.name,
                email: data.email,
                password: tempPassword, // ← plain text; pre-save hook hashes it
                role: UserRole.EMPLOYEE,
                employeeId: employee._id,
            });

            employee.userId = user._id;
            await employee.save({ validateBeforeSave: false });

            // Use new typed job helper with correct payload shape
            await emailJobs
                .sendWelcomeEmail({
                    employeeName: data.name,
                    employeeEmail: data.email,
                    temporaryPassword: tempPassword,
                    employeeId: employee.employeeId,
                    loginUrl: `${config.frontendUrl}/login`,
                })
                .catch((err: Error) =>
                    logger.error("Failed to queue welcome email", {
                        error: err.message,
                    }),
                );
        }

        return Employee.findById(employee._id)
            .populate("departmentId", "name code")
            .populate("designationId", "name code level")
            .populate("locationId", "name code city state")
            .populate("managerId", "name employeeId")
            .lean() as Promise<IEmployee>;
    },

    async getEmployees(query: any = {}) {
        const {
            page = 1,
            limit = 10,
            search,
            departmentId,
            designationId,
            locationId,
            status,
            sortBy = "createdAt",
            sortOrder = "desc",
        } = query;

        const skip = (Number(page) - 1) * Number(limit);
        const filter: any = {};

        if (search) {
            filter.$or = [
                { name: { $regex: search, $options: "i" } },
                { employeeId: { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } },
            ];
        }

        if (departmentId)
            filter.departmentId = new mongoose.Types.ObjectId(
                departmentId as string,
            );
        if (designationId)
            filter.designationId = new mongoose.Types.ObjectId(
                designationId as string,
            );
        if (locationId)
            filter.locationId = new mongoose.Types.ObjectId(
                locationId as string,
            );
        if (status) filter.status = status;

        const [employees, total] = await Promise.all([
            Employee.find(filter)
                .populate("departmentId", "name code")
                .populate("designationId", "name code level")
                .populate("locationId", "name code city state")
                .populate("managerId", "name employeeId")
                .sort({ [sortBy]: sortOrder === "desc" ? -1 : 1 })
                .skip(skip)
                .limit(Number(limit))
                .lean(),
            Employee.countDocuments(filter),
        ]);

        return {
            employees,
            meta: {
                page: Number(page),
                limit: Number(limit),
                total,
                totalPages: Math.ceil(total / Number(limit)),
                hasNextPage: Number(page) * Number(limit) < total,
                hasPrevPage: Number(page) > 1,
            },
        };
    },

    async getEmployeeById(id: string): Promise<IEmployee> {
        const employee = await Employee.findById(id)
            .populate("departmentId", "name code description")
            .populate("designationId", "name code level minSalary maxSalary")
            .populate("locationId", "name code address city state pincode")
            .populate("managerId", "name employeeId email phone")
            .populate("userId", "name email role isActive lastLogin")
            .populate("createdBy", "name email")
            .populate("updatedBy", "name email")
            .lean();

        if (!employee) throw new AppError("Employee not found", 404);
        return employee as IEmployee;
    },

    async updateEmployee(
        id: string,
        data: any,
        updatedBy: string,
    ): Promise<IEmployee> {
        const employee = await Employee.findById(id);
        if (!employee) throw new AppError("Employee not found", 404);

        // Strip profileImage if it is not a non-empty string (e.g. frontend sends {} or null)
        if (data.profileImage !== undefined && typeof data.profileImage !== "string") {
            delete data.profileImage;
        }
        if (data.profileImage === "") {
            delete data.profileImage;
        }

        if (data.departmentId) {
            const dept = await Department.findById(data.departmentId);
            if (!dept) throw new AppError("Department not found", 400);
        }
        if (data.designationId) {
            const des = await Designation.findById(data.designationId);
            if (!des) throw new AppError("Designation not found", 400);
        }
        if (data.locationId) {
            const loc = await Location.findById(data.locationId);
            if (!loc) throw new AppError("Location not found", 400);
        }
        if (data.email && data.email !== employee.email) {
            const exists = await Employee.findOne({ email: data.email });
            if (exists)
                throw new AppError(
                    "Employee with this email already exists",
                    400,
                );
        }

        return Employee.findByIdAndUpdate(
            id,
            { ...data, updatedBy: new mongoose.Types.ObjectId(updatedBy) },
            { returnDocument: "after" },
        )
            .populate("departmentId", "name code")
            .populate("designationId", "name code level")
            .populate("locationId", "name code city")
            .populate("managerId", "name employeeId")
            .lean() as Promise<IEmployee>;
    },

    async changeStatus(
        id: string,
        status: string,
        updatedBy: string,
    ): Promise<IEmployee> {
        const employee = await Employee.findById(id);
        if (!employee) throw new AppError("Employee not found", 404);

        // Validate status value
        const validStatuses = Object.values(EmployeeStatus);
        if (!validStatuses.includes(status as EmployeeStatus)) {
            throw new AppError(
                `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
                400,
            );
        }

        employee.status = status as EmployeeStatus;
        employee.updatedBy = new mongoose.Types.ObjectId(updatedBy) as any;
        await employee.save({ validateBeforeSave: false });

        const isDeactivated =
            status === EmployeeStatus.INACTIVE ||
            status === EmployeeStatus.TERMINATED;
        if (employee.userId) {
            await User.findByIdAndUpdate(employee.userId, {
                isActive: !isDeactivated,
            });
        }

        return employee.toObject() as IEmployee;
    },

    async getEmployeeStats() {
        const [
            total,
            active,
            inactive,
            onLeave,
            terminated,
            departmentStats,
            salarySummary,
        ] = await Promise.all([
            Employee.countDocuments(),
            Employee.countDocuments({ status: EmployeeStatus.ACTIVE }),
            Employee.countDocuments({ status: EmployeeStatus.INACTIVE }),
            Employee.countDocuments({ status: EmployeeStatus.ON_LEAVE }),
            Employee.countDocuments({ status: EmployeeStatus.TERMINATED }),
            Employee.aggregate([
                { $group: { _id: "$departmentId", count: { $sum: 1 } } },
                {
                    $lookup: {
                        from: "departments",
                        localField: "_id",
                        foreignField: "_id",
                        as: "dept",
                    },
                },
                {
                    $unwind: {
                        path: "$dept",
                        preserveNullAndEmptyArrays: true,
                    },
                },
                { $project: { departmentName: "$dept.name", count: 1 } },
                { $sort: { count: -1 } },
            ]),
            Employee.aggregate([
                {
                    $group: {
                        _id: null,
                        totalSalary: { $sum: "$currentSalary" },
                        avgSalary: { $avg: "$currentSalary" },
                    },
                },
            ]),
        ]);

        return {
            total,
            active,
            inactive,
            onLeave,
            terminated,
            departments: departmentStats,
            salary: salarySummary[0] || { totalSalary: 0, avgSalary: 0 },
        };
    },

    async getEmployeesByDepartment(departmentId: string) {
        const department = await Department.findById(departmentId);
        if (!department) throw new AppError("Department not found", 404);

        const employees = await Employee.find({
            departmentId: new mongoose.Types.ObjectId(departmentId),
            status: EmployeeStatus.ACTIVE,
        })
            .select("name employeeId designationId email phone currentSalary")
            .populate("designationId", "name code level")
            .populate("locationId", "name city")
            .lean();

        return { department, employees, count: employees.length };
    },

    async exportEmployeesToCSV(query: any): Promise<string> {
        const filter: any = {};

        if (query.search) {
            filter.$or = [
                { name: { $regex: query.search, $options: "i" } },
                { employeeId: { $regex: query.search, $options: "i" } },
                { email: { $regex: query.search, $options: "i" } },
            ];
        }
        if (query.departmentId)
            filter.departmentId = new mongoose.Types.ObjectId(
                query.departmentId,
            );
        if (query.designationId)
            filter.designationId = new mongoose.Types.ObjectId(
                query.designationId,
            );
        if (query.locationId)
            filter.locationId = new mongoose.Types.ObjectId(query.locationId);
        if (query.status) filter.status = query.status;

        const employees = await Employee.find(filter)
            .populate("departmentId", "name code")
            .populate("designationId", "name code level")
            .populate("locationId", "name city state")
            .populate("managerId", "name employeeId")
            .sort({ createdAt: -1 })
            .lean();

        if (employees.length === 0)
            throw new AppError("No employees found for the given filters", 404);

        const rows = employees.map((e: any) => ({
            "Employee ID": e.employeeId,
            Name: e.name,
            Email: e.email,
            Phone: e.phone || "",
            Gender: e.gender || "",
            "Date of Birth": e.dateOfBirth
                ? new Date(e.dateOfBirth).toLocaleDateString("en-IN")
                : "",
            "Joining Date": e.joiningDate
                ? new Date(e.joiningDate).toLocaleDateString("en-IN")
                : "",
            Department: e.departmentId?.name || "",
            "Dept Code": e.departmentId?.code || "",
            Designation: e.designationId?.name || "",
            "Desig Code": e.designationId?.code || "",
            Level: e.designationId?.level ?? "",
            Location: e.locationId?.name || "",
            City: e.locationId?.city || "",
            State: e.locationId?.state || "",
            "Current Salary": e.currentSalary,
            Status: e.status,
            Manager: e.managerId?.name || "",
            "Manager ID": e.managerId?.employeeId || "",
            PAN: e.panNumber || "",
            UAN: e.uanNumber || "",
        }));

        const parser = new Parser();
        const csv = parser.parse(rows);

        const tempDir = path.join(process.cwd(), "temp", "exports");
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

        const tag = query.status || query.departmentId || "all";
        const filename = `employees-${tag}-${Date.now()}.csv`;
        const filePath = path.join(tempDir, filename);
        fs.writeFileSync(filePath, csv, "utf8");

        return filePath;
    },

    async getUpcomingBirthdays() {
        const today = new Date();
        const currentYear = today.getFullYear();

        const employees = await Employee.find(
            {
                status: EmployeeStatus.ACTIVE,
                dateOfBirth: { $exists: true, $ne: null },
            },
            { name: 1, employeeId: 1, dateOfBirth: 1 },
        ).lean();

        return employees
            .map((emp: any) => {
                const dob = new Date(emp.dateOfBirth);
                const nextBirthday = new Date(
                    currentYear,
                    dob.getMonth(),
                    dob.getDate(),
                );
                if (nextBirthday < today)
                    nextBirthday.setFullYear(currentYear + 1);
                const daysLeft = Math.ceil(
                    (nextBirthday.getTime() - today.getTime()) / 86400000,
                );
                if (daysLeft > 30) return null;
                return {
                    _id: emp._id,
                    name: emp.name,
                    employeeId: emp.employeeId,
                    daysLeft,
                };
            })
            .filter(Boolean)
            .sort((a: any, b: any) => a.daysLeft - b.daysLeft);
    },

    async getUpcomingAnniversaries() {
        const today = new Date();
        const currentYear = today.getFullYear();

        const employees = await Employee.find(
            {
                status: EmployeeStatus.ACTIVE,
                joiningDate: { $exists: true, $ne: null },
            },
            { name: 1, employeeId: 1, joiningDate: 1 },
        ).lean();

        return employees
            .map((emp: any) => {
                const joining = new Date(emp.joiningDate);
                const nextAnniversary = new Date(
                    currentYear,
                    joining.getMonth(),
                    joining.getDate(),
                );
                if (nextAnniversary < today)
                    nextAnniversary.setFullYear(currentYear + 1);
                const daysLeft = Math.ceil(
                    (nextAnniversary.getTime() - today.getTime()) / 86400000,
                );
                const yearsCompleted =
                    currentYear -
                    joining.getFullYear() -
                    (nextAnniversary.getFullYear() > currentYear ? 1 : 0);
                if (daysLeft > 30) return null;
                return {
                    _id: emp._id,
                    name: emp.name,
                    employeeId: emp.employeeId,
                    daysLeft,
                    yearsCompleted,
                };
            })
            .filter(Boolean)
            .sort((a: any, b: any) => a.daysLeft - b.daysLeft);
    },
};

export default employeeService;
