import { connectMongo } from "@/server/db/mongodb";
import {
  clearSessionCookie,
  getCookie,
  sessionCookie,
  SESSION_COOKIE,
} from "@/server/http/cookies";
import { ApiError } from "@/server/http/errors";
import {
  permissionAllows,
  type PermissionAction,
  type PermissionModule,
} from "@/lib/employee-permissions";
import { EmployeeAccessModel, type EmployeeAccessDocument } from "@/server/models/EmployeeAccess";
import { SessionModel } from "@/server/models/Session";
import { UserModel, type UserDocument } from "@/server/models/User";
import { ClientModel, type ClientDocument } from "@/server/models/Client";
import { getClientIp } from "@/server/security/rate-limit";
import { toSafeAuthUser, type SafeAuthUser } from "@/server/serializers/auth";
import { hmac, randomToken, sha256 } from "@/server/utils/crypto";

const SESSION_HOURS = 8;
const REMEMBER_DAYS = 30;

export interface AuthSessionContext {
  user: UserDocument;
  safeUser: SafeAuthUser;
  token: string;
  employeeAccess?: EmployeeAccessDocument | null;
}

export interface ClientSessionContext extends AuthSessionContext {
  client: ClientDocument | null;
}

function expiry(remember?: boolean): Date {
  const ttl = remember ? REMEMBER_DAYS * 24 * 60 * 60 * 1000 : SESSION_HOURS * 60 * 60 * 1000;
  return new Date(Date.now() + ttl);
}

export async function createSessionCookie(
  request: Request,
  user: UserDocument,
  remember?: boolean,
): Promise<{ user: SafeAuthUser; cookie: string }> {
  await connectMongo();
  const employeeAccess =
    user.role === "employee" ? await EmployeeAccessModel.findOne({ userId: user._id }) : null;
  const token = randomToken(48);
  const expiresAt = expiry(remember);
  await SessionModel.create({
    userId: user._id,
    tokenHash: sha256(token),
    expiresAt,
    lastUsedAt: new Date(),
    userAgent: request.headers.get("user-agent") ?? undefined,
    ipHash: hmac(getClientIp(request), "session-ip"),
  });
  return { user: toSafeAuthUser(user, employeeAccess), cookie: sessionCookie(token, expiresAt) };
}

export async function getAuthSession(request: Request): Promise<AuthSessionContext | null> {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;
  await connectMongo();

  const session = await SessionModel.findOne({
    tokenHash: sha256(token),
    revoked: false,
    expiresAt: { $gt: new Date() },
  });
  if (!session) return null;

  const user = await UserModel.findById(session.userId);
  if (!user || user.status !== "active") return null;
  const employeeAccess =
    user.role === "employee" ? await EmployeeAccessModel.findOne({ userId: user._id }) : null;
  if (user.role === "employee" && !employeeAccess?.active) return null;

  session.lastUsedAt = new Date();
  await session.save();

  return { user, safeUser: toSafeAuthUser(user, employeeAccess), token, employeeAccess };
}

export async function requireUser(request: Request): Promise<AuthSessionContext> {
  const session = await getAuthSession(request);
  if (!session) throw new ApiError(401, "UNAUTHORIZED", "Authentication required.");
  return session;
}

export async function requireAdmin(request: Request): Promise<AuthSessionContext> {
  const session = await requireUser(request);
  if (session.user.role === "admin") return session;
  if (session.user.role === "employee") {
    const required = permissionForAdminRequest(request);
    if (
      required &&
      session.employeeAccess?.active &&
      permissionAllows(session.employeeAccess.permissions, required.module, required.action)
    ) {
      return session;
    }
  }
  throw new ApiError(403, "FORBIDDEN", "Admin or permitted employee access required.");
}

export async function requireAdminOnly(request: Request): Promise<AuthSessionContext> {
  const session = await requireUser(request);
  if (session.user.role !== "admin") {
    throw new ApiError(403, "FORBIDDEN", "Admin access required.");
  }
  return session;
}

export async function requireAdminOrEmployee(request: Request): Promise<AuthSessionContext> {
  const session = await requireUser(request);
  if (session.user.role !== "admin" && session.user.role !== "employee") {
    throw new ApiError(403, "FORBIDDEN", "Internal access required.");
  }
  if (session.user.role === "employee" && !session.employeeAccess?.active) {
    throw new ApiError(403, "FORBIDDEN", "Employee access is inactive.");
  }
  return session;
}

export async function requirePermission(
  requestOrSession: Request | AuthSessionContext,
  module: PermissionModule,
  action: PermissionAction,
): Promise<AuthSessionContext> {
  const session =
    requestOrSession instanceof Request ? await requireUser(requestOrSession) : requestOrSession;
  if (session.user.role === "admin") return session;
  if (
    session.user.role === "employee" &&
    session.employeeAccess?.active &&
    permissionAllows(session.employeeAccess.permissions, module, action)
  ) {
    return session;
  }
  throw new ApiError(403, "FORBIDDEN", "You do not have permission to access this module.");
}

export async function requireClientSession(request: Request): Promise<ClientSessionContext> {
  const session = await requireUser(request);
  if (session.user.role !== "client") {
    throw new ApiError(403, "FORBIDDEN", "Client access required.");
  }
  await connectMongo();
  const client = await ClientModel.findOne({
    associatedUserId: session.user._id,
    archivedAt: { $exists: false },
  }).sort({ associatedUserId: -1, updatedAt: -1 });

  if (client?.status === "inactive") {
    throw new ApiError(403, "FORBIDDEN", "This client profile is inactive.");
  }
  return { ...session, client };
}

export async function revokeCurrentSession(request: Request): Promise<string> {
  const token = getCookie(request, SESSION_COOKIE);
  if (token) {
    await connectMongo();
    await SessionModel.updateOne(
      { tokenHash: sha256(token), revoked: false },
      { $set: { revoked: true, revokedAt: new Date() } },
    );
  }
  return clearSessionCookie();
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await connectMongo();
  await SessionModel.updateMany(
    { userId, revoked: false },
    { $set: { revoked: true, revokedAt: new Date() } },
  );
}

function methodToAction(method: string): PermissionAction {
  if (method === "GET" || method === "HEAD") return "view";
  if (method === "POST") return "create";
  if (method === "PATCH" || method === "PUT") return "edit";
  if (method === "DELETE") return "delete";
  return "view";
}

function permissionForAdminRequest(
  request: Request,
): { module: PermissionModule; action: PermissionAction } | null {
  const { pathname } = new URL(request.url);
  const action = methodToAction(request.method.toUpperCase());
  const matchers: Array<[string, PermissionModule]> = [
    ["/api/admin/analytics", "analytics"],
    ["/api/admin/blog", "blog"],
    ["/api/admin/clients", "clients"],
    ["/api/admin/contact-messages", "contact-messages"],
    ["/api/admin/content-dashboard", "content"],
    ["/api/admin/deliveries", "deliveries"],
    ["/api/admin/invoices", "invoices"],
    ["/api/admin/leads", "leads"],
    ["/api/admin/maintenance-plans", "maintenance"],
    ["/api/admin/media", "media"],
    ["/api/admin/newsletter", "newsletter"],
    ["/api/admin/payments", "payments"],
    ["/api/admin/projects", "projects"],
    ["/api/admin/quote-requests", "quote-requests"],
    ["/api/admin/services", "content"],
    ["/api/admin/team", "team"],
    ["/api/admin/testimonials", "testimonials"],
    ["/api/admin/trusted-brands", "content"],
    ["/api/admin/notifications", "dashboard"],
  ];
  const matched = matchers.find(([prefix]) => pathname.startsWith(prefix));
  if (!matched) return null;
  return { module: matched[1], action };
}
