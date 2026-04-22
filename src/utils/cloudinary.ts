/** @format */

import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env";

cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key:    env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
});

export function isCloudinaryConfigured(): boolean {
    return !!(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
}

export async function uploadImage(
    buffer: Buffer,
    folder: string,
    publicId: string,
): Promise<string> {
    if (!isCloudinaryConfigured()) {
        throw new Error("Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET.");
    }

    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder,
                public_id:     publicId,
                resource_type: "image",
                overwrite:     true,
                // Auto-crop to a square face-centred thumbnail
                transformation: [
                    { width: 400, height: 400, crop: "fill", gravity: "face" },
                ],
            },
            (error, result) => {
                if (error || !result) return reject(error ?? new Error("Cloudinary upload failed"));
                resolve(result.secure_url);
            },
        );
        stream.end(buffer);
    });
}

export async function deleteImage(folder: string, publicId: string): Promise<void> {
    if (!isCloudinaryConfigured()) return;
    await cloudinary.uploader.destroy(`${folder}/${publicId}`).catch(() => {});
}
