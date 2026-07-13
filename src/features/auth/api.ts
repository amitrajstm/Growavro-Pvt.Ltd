import type { AuthUser, UserRole } from "./types";

interface ApiSuccess<T> {
  success: true;
  data: T;
  message?: string;
}

interface ApiFailure {
  success: false;
  error: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string[]>;
  };
}

export class ApiClientError extends Error {
  code: string;
  fieldErrors?: Record<string, string[]>;

  constructor(error: ApiFailure["error"]) {
    super(error.message);
    this.name = "ApiClientError";
    this.code = error.code;
    this.fieldErrors = error.fieldErrors;
  }
}

let csrfToken: string | null = null;

async function getCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken;
  const response = await fetch("/api/auth/csrf", { credentials: "same-origin" });
  const payload = (await response.json()) as ApiSuccess<{ csrfToken: string }> | ApiFailure;
  if (!payload.success) throw new ApiClientError(payload.error);
  csrfToken = payload.data.csrfToken;
  return csrfToken;
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  if (method !== "GET" && method !== "HEAD") {
    headers.set("content-type", "application/json");
    headers.set("x-csrf-token", await getCsrfToken());
  }
  const response = await fetch(path, { ...init, headers, credentials: "same-origin" });
  const payload = (await response.json()) as ApiSuccess<T> | ApiFailure;
  if (!payload.success) {
    if (payload.error.code === "FORBIDDEN") csrfToken = null;
    throw new ApiClientError(payload.error);
  }
  return payload.data;
}

export const authApi = {
  me: () => requestJson<{ user: AuthUser | null }>("/api/auth/me"),
  login: (input: {
    email: string;
    password: string;
    remember?: boolean;
    expectedRole?: UserRole;
  }) =>
    requestJson<{ user: AuthUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  signup: (input: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
    termsAccepted: boolean;
  }) =>
    requestJson<{ email: string; message: string }>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  verifyEmail: (input: { email: string; otp: string; remember?: boolean }) =>
    requestJson<{ user: AuthUser }>("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  forgotPassword: (input: { email: string }) =>
    requestJson<{ message: string }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  resetPassword: (input: {
    email: string;
    otp: string;
    password: string;
    confirmPassword: string;
  }) =>
    requestJson<{ ok: true }>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  logout: () =>
    requestJson<{ ok: true }>("/api/auth/logout", {
      method: "POST",
      body: JSON.stringify({}),
    }),
};
