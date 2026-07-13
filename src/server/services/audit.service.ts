import { AuditLogModel } from "@/server/models/AuditLog";
import { getClientIp } from "@/server/security/rate-limit";
import { hmac } from "@/server/utils/crypto";

export async function writeAuditLog(
  request: Request,
  input: {
    userId?: string;
    action: string;
    entityType: string;
    entityId?: string;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  try {
    await AuditLogModel.create({
      ...input,
      ipHash: hmac(getClientIp(request), "audit-ip"),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
  } catch (error) {
    console.error(
      error instanceof Error ? `Audit log failed: ${error.message}` : "Audit log failed",
    );
  }
}
