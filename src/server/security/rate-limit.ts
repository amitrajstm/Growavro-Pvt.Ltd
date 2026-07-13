import { ApiError } from "@/server/http/errors";

type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

export function getClientIp(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

export function assertRateLimit(
  key: string,
  options: { windowMs: number; max: number; message?: string },
): void {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + options.windowMs });
    return;
  }
  current.count += 1;
  if (current.count > options.max) {
    throw new ApiError(
      429,
      "RATE_LIMITED",
      options.message ?? "Too many attempts. Try again later.",
    );
  }
}
