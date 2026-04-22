/** @format */

// src/models/User.model.ts
import mongoose, { Schema, HydratedDocument } from "mongoose";
import bcrypt from "bcryptjs";
import { IUser, UserRole } from "../types";

export type IUserDocument = HydratedDocument<IUser> & {
    comparePassword(candidatePassword: string): Promise<boolean>;
    changedPasswordAfter(JWTTimestamp: number): boolean;
};

const userSchema = new Schema<IUser>(
    {
        name: {
            type: String,
            required: [true, "Name is required"],
            trim: true,
            minlength: [2, "Name must be at least 2 characters"],
            maxlength: [100, "Name cannot exceed 100 characters"],
        },
        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            lowercase: true,
            trim: true,
            match: [/^\S+@\S+\.\S+$/, "Please provide a valid email"],
        },
        password: {
            type: String,
            required: [true, "Password is required"],
            minlength: [8, "Password must be at least 8 characters"],
            select: false,
        },
        role: {
            type: String,
            enum: Object.values(UserRole),
            default: UserRole.EMPLOYEE,
        },
        isActive: {
            type: Boolean,
            default: true,
        },
        employeeId: {
            type: Schema.Types.ObjectId,
            ref: "Employee",
            default: null,
        },
        lastLogin: {
            type: Date,
        },
        passwordChangedAt: Date,
        passwordResetToken: String,
        passwordResetExpires: Date,
    },
    {
        timestamps: true,
        toJSON: {
            virtuals: true,
            transform: (_, ret: any) => {
                delete ret.password;
                delete ret.__v;
                return ret;
            },
        },
    },
);

// Hash password before saving
userSchema.pre("save", async function (this: IUserDocument) {
    if (!this.isModified("password")) return;

    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
});

// Update passwordChangedAt when password is modified
userSchema.pre("save", function (this: IUserDocument) {
    if (!this.isModified("password") || this.isNew) return;
    this.passwordChangedAt = new Date(Date.now() - 1000);
});

// Compare password method
userSchema.methods.comparePassword = async function (
    candidatePassword: string,
): Promise<boolean> {
    return bcrypt.compare(candidatePassword, this.password);
};

// Check if password was changed after JWT was issued
userSchema.methods.changedPasswordAfter = function (
    this: IUserDocument,
    JWTTimestamp: number,
): boolean {
    if (this.passwordChangedAt) {
        const changedTimestamp = Math.floor(
            this.passwordChangedAt.getTime() / 1000,
        );
        return JWTTimestamp < changedTimestamp;
    }
    return false;
};

export const User = mongoose.model<IUser>("User", userSchema);
