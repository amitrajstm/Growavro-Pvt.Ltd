import { connectMongo } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { AccountModel } from "@/server/models/Account";
import { SessionModel } from "@/server/models/Session";
import { UserModel, type UserDocument } from "@/server/models/User";
import { createSessionCookie } from "@/server/services/session.service";
import {
  sendForgotPasswordOtpEmail,
  sendPasswordResetSuccessEmail,
  sendSignupOtpEmail,
} from "./email.service";
import { createOtp, verifyOtp } from "./otp.service";
import { hashPassword, verifyPassword } from "./password.service";
import { getClientIp } from "@/server/security/rate-limit";
import { hmac, normalizeEmail } from "@/server/utils/crypto";
import type { SafeAuthUser } from "@/server/serializers/auth";

const GENERIC_LOGIN_ERROR = "Invalid email or password.";

export async function signupLocal(
  request: Request,
  input: { name: string; email: string; password: string },
): Promise<{ email: string; message: string }> {
  await connectMongo();
  const emailNormalized = normalizeEmail(input.email);
  const passwordHash = await hashPassword(input.password);
  const user = await UserModel.findOne({ emailNormalized }).select("+passwordHash");

  if (user && user.status === "active" && user.emailVerified) {
    throw new ApiError(409, "CONFLICT", "An account with this email already exists.", {
      email: ["An account with this email already exists."],
    });
  }
  if (user && user.role !== "client") {
    throw new ApiError(409, "CONFLICT", "This email cannot be used for client signup.", {
      email: ["This email cannot be used for client signup."],
    });
  }

  const email = input.email.trim();
  const name = input.name.trim();
  const otp = await createOtp({
    email,
    userId: user?._id.toString(),
    purpose: "signup_email_verification",
    pendingSignup: {
      name,
      email,
      passwordHash,
      termsAcceptedAt: new Date(),
      requestIpHash: hmac(getClientIp(request), "signup-request-ip"),
      userAgentHash: hmac(request.headers.get("user-agent") ?? "unknown", "signup-user-agent"),
    },
  });
  await sendSignupOtpEmail(email, name, otp);
  return { email, message: "Verification code sent." };
}

export async function verifySignupEmail(
  request: Request,
  input: { email: string; otp: string; remember?: boolean },
): Promise<{ user: SafeAuthUser; cookie: string }> {
  await connectMongo();
  const emailNormalized = normalizeEmail(input.email);
  const otpRecord = await verifyOtp({
    email: input.email,
    otp: input.otp,
    purpose: "signup_email_verification",
  });
  const pendingSignup = otpRecord.pendingSignup;
  const user = await UserModel.findOne({ emailNormalized }).select("+passwordHash");

  if (!pendingSignup?.name || !pendingSignup.email || !pendingSignup.passwordHash) {
    if (!user) throw new ApiError(400, "BAD_REQUEST", "Invalid or expired verification code.");
    user.emailVerified = true;
    user.status = "active";
    await user.save();
    return createSessionCookie(request, user, input.remember);
  }

  if (user && user.status === "active" && user.emailVerified) {
    throw new ApiError(409, "CONFLICT", "An account with this email already exists.");
  }
  if (user && user.role !== "client") {
    throw new ApiError(409, "CONFLICT", "This email cannot be used for client signup.");
  }

  const verifiedUser =
    user ??
    (await UserModel.create({
      name: pendingSignup.name,
      email: pendingSignup.email,
      emailNormalized,
      passwordHash: pendingSignup.passwordHash,
      role: "client",
      authProviders: ["local"],
      emailVerified: true,
      status: "active",
    }));

  verifiedUser.name = pendingSignup.name;
  verifiedUser.email = pendingSignup.email;
  verifiedUser.emailNormalized = emailNormalized;
  verifiedUser.passwordHash = pendingSignup.passwordHash;
  verifiedUser.authProviders = Array.from(new Set([...verifiedUser.authProviders, "local"]));
  verifiedUser.emailVerified = true;
  verifiedUser.status = "active";
  verifiedUser.lastLoginAt = new Date();
  await verifiedUser.save();

  return createSessionCookie(request, verifiedUser, input.remember);
}

export async function loginLocal(
  request: Request,
  input: {
    email: string;
    password: string;
    remember?: boolean;
    expectedRole?: "admin" | "employee" | "client";
  },
): Promise<{ user: SafeAuthUser; cookie: string }> {
  await connectMongo();
  const user = await UserModel.findOne({ emailNormalized: normalizeEmail(input.email) }).select(
    "+passwordHash",
  );

  if (!user?.passwordHash || !(await verifyPassword(input.password, user.passwordHash))) {
    throw new ApiError(401, "UNAUTHORIZED", GENERIC_LOGIN_ERROR);
  }
  if (user.status !== "active" || !user.emailVerified) {
    throw new ApiError(403, "FORBIDDEN", "Please verify your email before signing in.");
  }
  if (input.expectedRole && user.role !== input.expectedRole) {
    throw new ApiError(403, "FORBIDDEN", "This account cannot access that area.");
  }

  user.lastLoginAt = new Date();
  await user.save();
  return createSessionCookie(request, user, input.remember);
}

export async function requestPasswordReset(input: { email: string }): Promise<void> {
  await connectMongo();
  const user = await UserModel.findOne({
    emailNormalized: normalizeEmail(input.email),
    status: { $ne: "suspended" },
    authProviders: "local",
  });
  if (!user) return;

  const otp = await createOtp({
    email: user.email,
    userId: user._id.toString(),
    purpose: "forgot_password",
  });
  await sendForgotPasswordOtpEmail(user.email, user.name, otp);
}

export async function resetPasswordWithOtp(input: {
  email: string;
  otp: string;
  password: string;
}): Promise<void> {
  await connectMongo();
  const emailNormalized = normalizeEmail(input.email);
  await verifyOtp({ email: input.email, otp: input.otp, purpose: "forgot_password" });
  const user = await UserModel.findOne({ emailNormalized }).select("+passwordHash");
  if (!user) return;
  user.passwordHash = await hashPassword(input.password);
  user.authProviders = Array.from(new Set([...user.authProviders, "local"]));
  user.emailVerified = true;
  if (user.status === "pending") user.status = "active";
  await user.save();
  await SessionModel.updateMany(
    { userId: user._id, revoked: false },
    { $set: { revoked: true, revokedAt: new Date() } },
  );
  await sendPasswordResetSuccessEmail(user.email, user.name);
}

export async function findOrCreateOAuthUser(input: {
  provider: "google" | "linkedin";
  providerAccountId: string;
  email: string;
  emailVerified: boolean;
  name: string;
  avatarUrl?: string;
}): Promise<UserDocument> {
  await connectMongo();
  const existingAccount = await AccountModel.findOne({
    provider: input.provider,
    providerAccountId: input.providerAccountId,
  });
  if (existingAccount) {
    const user = await UserModel.findById(existingAccount.userId);
    if (!user) throw new ApiError(401, "UNAUTHORIZED", GENERIC_LOGIN_ERROR);
    return user;
  }

  if (!input.emailVerified) {
    throw new ApiError(403, "FORBIDDEN", "Please verify your email before continuing.");
  }

  const emailNormalized = normalizeEmail(input.email);
  let user = await UserModel.findOne({ emailNormalized });
  if (!user) {
    user = await UserModel.create({
      name: input.name,
      email: input.email,
      emailNormalized,
      avatarUrl: input.avatarUrl,
      role: "client",
      authProviders: [input.provider],
      emailVerified: true,
      status: "active",
      lastLoginAt: new Date(),
    });
  } else {
    if (!user.emailVerified) {
      throw new ApiError(403, "FORBIDDEN", "Please verify your email before continuing.");
    }
    user.authProviders = Array.from(new Set([...user.authProviders, input.provider]));
    user.avatarUrl = user.avatarUrl ?? input.avatarUrl;
    user.lastLoginAt = new Date();
    await user.save();
  }

  await AccountModel.create({
    userId: user._id,
    provider: input.provider,
    providerAccountId: input.providerAccountId,
    providerEmail: emailNormalized,
  });

  return user;
}
