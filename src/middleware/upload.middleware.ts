/** @format */

import { RequestHandler } from "express";
import multer from "multer";
import { AppError } from "../utils/AppError";

const ALLOWED_MIME = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

const fileFilter: multer.Options["fileFilter"] = (_req, file, cb) => {
    if (!ALLOWED_MIME.includes(file.mimetype)) {
        cb(new AppError("Only JPEG, PNG, and WebP images are allowed", 400));
    } else {
        cb(null, true);
    }
};

const multerUpload = multer({
    storage: multer.memoryStorage(),
    limits:  { fileSize: 5 * 1024 * 1024 }, // 5 MB
    fileFilter,
}).single("profileImage");

/**
 * Conditionally applies multer only for multipart/form-data requests.
 *
 * For application/json requests, multer is skipped entirely — express.json()
 * (registered globally in app.ts) already parsed req.body. If multer ran on a
 * JSON request there is a risk it could consume the body stream before
 * express.json() gets to it depending on middleware ordering, leaving req.body
 * empty. Checking the content-type here makes JSON and multipart both
 * work correctly regardless of ordering.
 */
export const uploadProfileImage: RequestHandler = (req, res, next) => {
    const contentType = req.headers["content-type"] ?? "";

    if (!contentType.includes("multipart/form-data")) {
        // Not a file upload request — skip multer, req.body already set by express.json()
        return next();
    }

    multerUpload(req, res, next);
};
