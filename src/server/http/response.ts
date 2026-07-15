import { ZodError } from "zod";
import { ApiError, normalizeError } from "./errors.ts";

export interface ApiSuccess<T> {
  success: true;
  data: T;
  message?: string;
}

export interface ApiFailure {
  success: false;
  error: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string[]>;
  };
}

export function jsonSuccess<T>(data: T, init: ResponseInit & { message?: string } = {}): Response {
  const { message, ...responseInit } = init;
  return Response.json(
    { success: true, data, ...(message ? { message } : {}) } satisfies ApiSuccess<T>,
    responseInit,
  );
}

export function jsonError(error: ApiError): Response {
  return Response.json(
    {
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
      },
    } satisfies ApiFailure,
    { status: error.status },
  );
}

export async function readJson<T>(request: Request): Promise<T> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new ApiError(400, "BAD_REQUEST", "Expected an application/json request body.");
  }
  return (await request.json()) as T;
}

export function zodFieldErrors(error: ZodError): Record<string, string[]> {
  const flattened = error.flatten();
  return Object.fromEntries(
    Object.entries(flattened.fieldErrors).filter(([, value]) => value && value.length),
  ) as Record<string, string[]>;
}

export function validationError(error: ZodError): ApiError {
  return new ApiError(
    422,
    "VALIDATION_ERROR",
    "Please check the highlighted fields.",
    zodFieldErrors(error),
  );
}

export async function handleApi(handler: () => Promise<Response> | Response): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    if (error instanceof ZodError) return jsonError(validationError(error));
    return jsonError(normalizeError(error));
  }
}
