import { connectMongo } from "@/server/db/mongodb";
import {
  clearSessionCookie,
  getCookie,
  sessionCookie,
  SESSION_COOKIE,
} from "@/server/http/cookies";
import { ApiError } from "@/server/http/errors";
import { SessionModel } from "@/server/models/Session";
import { UserModel, type UserDocument } from "@/server/models/User";
import { getClientIp } from "@/server/security/rate-limit";
import { toSafeAuthUser, type SafeAuthUser } from "@/server/serializers/auth";
import { hmac, randomToken, sha256 } from "@/server/utils/crypto";

const SESSION_HOURS = 8;
const REMEMBER_DAYS = 30;

export interface AuthSessionContext {
  user: UserDocument;
  safeUser: SafeAuthUser;
  token: string;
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
  return { user: toSafeAuthUser(user), cookie: sessionCookie(token, expiresAt) };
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

  session.lastUsedAt = new Date();
  await session.save();

  return { user, safeUser: toSafeAuthUser(user), token };
}

export async function requireUser(request: Request): Promise<AuthSessionContext> {
  const session = await getAuthSession(request);
  if (!session) throw new ApiError(401, "UNAUTHORIZED", "Authentication required.");
  return session;
}

export async function requireAdmin(request: Request): Promise<AuthSessionContext> {
  const session = await requireUser(request);
  if (session.user.role !== "admin") {
    throw new ApiError(403, "FORBIDDEN", "Admin access required.");
  }
  return session;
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
