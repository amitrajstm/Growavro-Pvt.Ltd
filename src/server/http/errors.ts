import { EnvError } from "@/server/config/env";

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION_ERROR"
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_ERROR";

export class ApiError extends Error {
  status: number;
  code: ApiErrorCode;
  fieldErrors?: Record<string, string[]>;

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function normalizeError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof EnvError) {
    return new ApiError(503, "SERVICE_UNAVAILABLE", error.message);
  }
  if (error && typeof error === "object" && "code" in error && error.code === 11000) {
    return new ApiError(409, "CONFLICT", "A record with that unique value already exists.");
  }
  console.error(error);
  return new ApiError(500, "INTERNAL_ERROR", "Something went wrong. Please try again.");
}
