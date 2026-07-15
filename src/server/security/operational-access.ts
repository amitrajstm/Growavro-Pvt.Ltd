import { getServerEnv } from "@/server/config/env";
import { ApiError } from "@/server/http/errors";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { safeEqual, sha256 } from "@/server/utils/crypto";

type OperationalAccessOptions = {
  allowAdmin?: boolean;
  requireCsrfForAdmin?: boolean;
};

function deploymentSecretFromRequest(request: Request): string | undefined {
  const authorization = request.headers.get("authorization") ?? "";
  if (authorization.toLowerCase().startsWith("bearer ")) {
    const token = authorization.slice("bearer ".length).trim();
    if (token) return token;
  }
  return request.headers.get("x-deployment-secret")?.trim() || undefined;
}

export function hasValidDeploymentSecret(request: Request): boolean {
  const env = getServerEnv();
  const expected = env.cronSecret;
  const actual = deploymentSecretFromRequest(request);
  if (!expected || !actual) return false;
  return safeEqual(sha256(actual), sha256(expected));
}

export async function assertOperationalAccess(
  request: Request,
  options: OperationalAccessOptions = {},
): Promise<void> {
  const allowAdmin = options.allowAdmin ?? true;
  const providedSecret = deploymentSecretFromRequest(request);

  if (providedSecret) {
    if (hasValidDeploymentSecret(request)) return;
    throw new ApiError(403, "FORBIDDEN", "Invalid operational secret.");
  }

  if (!allowAdmin) {
    throw new ApiError(401, "UNAUTHORIZED", "Operational secret is required.");
  }

  if (options.requireCsrfForAdmin) assertCsrf(request);
  await requireAdmin(request);
}
