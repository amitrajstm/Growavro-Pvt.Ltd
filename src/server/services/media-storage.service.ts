import crypto from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import type { StorageHealthRecord } from "@/features/admin/phase2d-types";
import { ApiError } from "@/server/http/errors";
import type { MediaAssetCategory } from "@/server/models/MediaAsset";

export interface UploadInput {
  file: File;
  category: MediaAssetCategory;
  folder?: string;
}

export interface StoredMedia {
  fileName: string;
  originalName: string;
  storageKey: string;
  publicUrl: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
}

export interface MediaStorageAdapter {
  upload(input: UploadInput): Promise<StoredMedia>;
  delete(storageKey: string): Promise<void>;
  getPublicUrl(storageKey: string): string;
}

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
const IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/svg+xml"]);
const DOCUMENT_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
]);
const ALLOWED_MIME_TYPES = new Set([...IMAGE_MIME_TYPES, ...DOCUMENT_MIME_TYPES]);
const LOCAL_UPLOAD_ROOT = path.resolve(process.cwd(), "public", "uploads", "media");

function safeBaseName(name: string): string {
  const parsed = path.parse(name);
  const base = parsed.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
  const ext = parsed.ext.toLowerCase().replace(/[^a-z0-9.]/g, "");
  return `${base || "asset"}${ext || ""}`;
}

function sniffMime(buffer: Buffer, declared: string): string {
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") return "application/pdf";
  const textStart = buffer.subarray(0, 512).toString("utf8").trimStart().toLowerCase();
  if (textStart.startsWith("<svg") || textStart.startsWith("<?xml")) return "image/svg+xml";
  return declared || "application/octet-stream";
}

function assertSafeSvg(buffer: Buffer) {
  const svg = buffer.toString("utf8").toLowerCase();
  const dangerous = [
    "<script",
    "javascript:",
    "onload=",
    "onerror=",
    "onclick=",
    "<foreignobject",
    "<iframe",
    "<object",
    "<embed",
  ];
  if (dangerous.some((marker) => svg.includes(marker))) {
    throw new ApiError(400, "BAD_REQUEST", "SVG contains unsafe content.");
  }
}

function assertAllowedUpload(file: File, buffer: Buffer): string {
  if (!file.size || file.size > MAX_UPLOAD_BYTES) {
    throw new ApiError(400, "BAD_REQUEST", "File exceeds the configured upload size limit.");
  }
  const mimeType = sniffMime(buffer, file.type);
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new ApiError(400, "BAD_REQUEST", "Unsupported or unsafe file type.");
  }
  if (mimeType === "image/svg+xml") assertSafeSvg(buffer);
  return mimeType;
}

class LocalDevelopmentMediaStorageAdapter implements MediaStorageAdapter {
  async upload(input: UploadInput): Promise<StoredMedia> {
    if (process.env.NODE_ENV === "production") {
      throw new ApiError(
        503,
        "SERVICE_UNAVAILABLE",
        "Production media storage is not configured. Configure Cloudinary, S3 or S3-compatible storage.",
      );
    }

    const buffer = Buffer.from(await input.file.arrayBuffer());
    const mimeType = assertAllowedUpload(input.file, buffer);
    const safeName = safeBaseName(input.file.name);
    const stamp = `${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`;
    const folder = (input.folder || input.category || "other")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const storageKey = `${folder || "other"}/${stamp}-${safeName}`;
    const target = path.resolve(LOCAL_UPLOAD_ROOT, storageKey);
    if (!target.startsWith(LOCAL_UPLOAD_ROOT)) {
      throw new ApiError(400, "BAD_REQUEST", "Invalid media storage path.");
    }
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, buffer);
    return {
      fileName: path.basename(storageKey),
      originalName: input.file.name,
      storageKey,
      publicUrl: this.getPublicUrl(storageKey),
      mimeType,
      sizeBytes: input.file.size,
    };
  }

  async delete(storageKey: string): Promise<void> {
    const target = path.resolve(LOCAL_UPLOAD_ROOT, storageKey);
    if (!target.startsWith(LOCAL_UPLOAD_ROOT)) {
      throw new ApiError(400, "BAD_REQUEST", "Invalid media storage path.");
    }
    await unlink(target).catch((error: unknown) => {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    });
  }

  getPublicUrl(storageKey: string): string {
    return `/uploads/media/${storageKey.split(path.sep).join("/")}`;
  }
}

class CloudinaryMediaStorageAdapter implements MediaStorageAdapter {
  private cloudName: string;
  private apiKey: string;
  private apiSecret: string;

  constructor() {
    this.cloudName = requiredEnv("CLOUDINARY_CLOUD_NAME");
    this.apiKey = requiredEnv("CLOUDINARY_API_KEY");
    this.apiSecret = requiredEnv("CLOUDINARY_API_SECRET");
  }

  async upload(input: UploadInput): Promise<StoredMedia> {
    const buffer = Buffer.from(await input.file.arrayBuffer());
    const mimeType = assertAllowedUpload(input.file, buffer);
    const safeName = safeBaseName(input.file.name);
    const folder = (input.folder || input.category || "other")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const publicId = `${folder || "other"}/${Date.now().toString(36)}-${crypto
      .randomUUID()
      .slice(0, 8)}-${path.parse(safeName).name}`;
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = cloudinarySignature({ public_id: publicId, timestamp });
    const form = new FormData();
    form.set("file", new Blob([buffer], { type: mimeType }), safeName);
    form.set("api_key", this.apiKey);
    form.set("timestamp", String(timestamp));
    form.set("public_id", publicId);
    form.set("signature", signature);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(this.cloudName)}/auto/upload`,
      { method: "POST", body: form },
    );
    if (!response.ok) {
      throw new ApiError(503, "SERVICE_UNAVAILABLE", "Media provider upload failed.");
    }
    const payload = (await response.json()) as {
      secure_url?: string;
      public_id?: string;
      bytes?: number;
      format?: string;
      width?: number;
      height?: number;
    };
    if (!payload.secure_url || !payload.public_id) {
      throw new ApiError(503, "SERVICE_UNAVAILABLE", "Media provider returned an invalid upload.");
    }
    return {
      fileName: safeName,
      originalName: input.file.name,
      storageKey: payload.public_id,
      publicUrl: payload.secure_url,
      mimeType,
      sizeBytes: payload.bytes ?? input.file.size,
      width: payload.width,
      height: payload.height,
    };
  }

  async delete(storageKey: string): Promise<void> {
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = cloudinarySignature({ public_id: storageKey, timestamp });
    const form = new FormData();
    form.set("api_key", this.apiKey);
    form.set("timestamp", String(timestamp));
    form.set("public_id", storageKey);
    form.set("signature", signature);
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(this.cloudName)}/image/destroy`,
      { method: "POST", body: form },
    );
    if (!response.ok) {
      throw new ApiError(503, "SERVICE_UNAVAILABLE", "Media provider delete failed.");
    }
  }

  getPublicUrl(storageKey: string): string {
    return `https://res.cloudinary.com/${this.cloudName}/image/upload/${storageKey}`;
  }
}

class UnconfiguredProductionStorageAdapter implements MediaStorageAdapter {
  async upload(): Promise<StoredMedia> {
    throw new ApiError(
      503,
      "SERVICE_UNAVAILABLE",
      "Production media storage is not configured. Configure Cloudinary, S3 or S3-compatible storage.",
    );
  }

  async delete(): Promise<void> {
    return;
  }

  getPublicUrl(storageKey: string): string {
    return storageKey;
  }
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new ApiError(503, "SERVICE_UNAVAILABLE", "Production media storage is not configured.");
  }
  return value;
}

function cloudinarySignature(params: Record<string, string | number>) {
  const apiSecret = requiredEnv("CLOUDINARY_API_SECRET");
  const base = Object.entries(params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  return crypto.createHash("sha1").update(`${base}${apiSecret}`).digest("hex");
}

export function getMediaStorageAdapter(): MediaStorageAdapter {
  const provider = process.env.MEDIA_STORAGE_PROVIDER?.toLowerCase();
  if (provider === "cloudinary") return new CloudinaryMediaStorageAdapter();
  if (!provider || provider === "local") return new LocalDevelopmentMediaStorageAdapter();
  return new UnconfiguredProductionStorageAdapter();
}

export function isProductionMediaConfigured(): boolean {
  const provider = process.env.MEDIA_STORAGE_PROVIDER?.toLowerCase();
  if (provider === "cloudinary") {
    return Boolean(
      process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
    );
  }
  return Boolean(provider && provider !== "local");
}

export function getMediaStorageHealth(): StorageHealthRecord {
  const provider = process.env.MEDIA_STORAGE_PROVIDER?.toLowerCase() || "local";
  if (provider === "cloudinary") {
    const configured = isProductionMediaConfigured();
    return {
      provider,
      configured,
      productionSafe: configured,
      message: configured
        ? "Cloudinary media storage is configured."
        : "Cloudinary is selected but credentials are missing.",
    };
  }
  if (provider === "local") {
    return {
      provider,
      configured: process.env.NODE_ENV !== "production",
      productionSafe: process.env.NODE_ENV !== "production",
      message:
        process.env.NODE_ENV === "production"
          ? "Local media storage is disabled in production."
          : "Local development media storage is active.",
    };
  }
  return {
    provider,
    configured: false,
    productionSafe: false,
    message: "Unsupported media storage provider.",
  };
}
