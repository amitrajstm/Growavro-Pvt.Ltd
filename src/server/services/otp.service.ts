import { getServerEnv } from "@/server/config/env";
import { ApiError } from "@/server/http/errors";
import {
  OtpVerificationModel,
  type OtpPurpose,
  type OtpVerificationDocument,
} from "@/server/models/OtpVerification";
import { generateOtp, hmac, normalizeEmail, safeEqual } from "@/server/utils/crypto";

export async function createOtp(input: {
  email: string;
  purpose: OtpPurpose;
  userId?: string;
  pendingSignup?: {
    name: string;
    email: string;
    passwordHash: string;
    termsAcceptedAt: Date;
    requestIpHash: string;
    userAgentHash?: string;
  };
}): Promise<string> {
  const env = getServerEnv({ requireAuthSecrets: true });
  const emailNormalized = normalizeEmail(input.email);
  const latest = await OtpVerificationModel.findOne({ emailNormalized, purpose: input.purpose })
    .sort({ createdAt: -1 })
    .exec();

  if (latest && !latest.consumed) {
    const cooldownMs = env.otpResendCooldownSeconds * 1000;
    if (latest.createdAt && Date.now() - latest.createdAt.getTime() < cooldownMs) {
      throw new ApiError(429, "RATE_LIMITED", "Please wait before requesting another code.");
    }
    if (latest.resendCount >= Math.max(3, env.otpMaxAttempts)) {
      throw new ApiError(429, "RATE_LIMITED", "Too many verification codes requested.");
    }
  }

  await OtpVerificationModel.updateMany(
    { emailNormalized, purpose: input.purpose, consumed: false },
    { $set: { consumed: true, consumedAt: new Date() } },
  );

  const otp = generateOtp();
  await OtpVerificationModel.create({
    emailNormalized,
    userId: input.userId,
    purpose: input.purpose,
    otpHash: hmac(otp, input.purpose),
    expiresAt: new Date(Date.now() + env.otpExpiryMinutes * 60 * 1000),
    resendCount: latest ? latest.resendCount + 1 : 0,
    pendingSignup: input.pendingSignup,
  });

  return otp;
}

export async function verifyOtp(input: {
  email: string;
  purpose: OtpPurpose;
  otp: string;
}): Promise<OtpVerificationDocument> {
  const env = getServerEnv({ requireAuthSecrets: true });
  const emailNormalized = normalizeEmail(input.email);
  const record = await OtpVerificationModel.findOne({
    emailNormalized,
    purpose: input.purpose,
    consumed: false,
  })
    .sort({ createdAt: -1 })
    .exec();

  if (!record || record.expiresAt.getTime() < Date.now()) {
    throw new ApiError(400, "BAD_REQUEST", "Invalid or expired verification code.");
  }

  if (record.attemptCount >= env.otpMaxAttempts) {
    throw new ApiError(429, "RATE_LIMITED", "Too many invalid code attempts.");
  }

  const expected = record.otpHash;
  const received = hmac(input.otp.trim(), input.purpose);
  if (!safeEqual(expected, received)) {
    record.attemptCount += 1;
    await record.save();
    throw new ApiError(400, "BAD_REQUEST", "Invalid or expired verification code.");
  }

  record.consumed = true;
  record.consumedAt = new Date();
  await record.save();
  return record;
}
