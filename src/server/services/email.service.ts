import nodemailer from "nodemailer";
import { getServerEnv } from "@/server/config/env";

const logo = `<img src="/Growavro-Logo.png" alt="Growavro" width="180" height="120" style="display:block;height:auto;max-width:180px;margin-bottom:24px" />`;

interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

async function sendEmail(input: SendEmailInput): Promise<{ delivered: boolean }> {
  if (process.env.REQUIRE_BACKEND_E2E === "true") {
    return { delivered: false };
  }

  const env = getServerEnv();
  if (!env.smtpHost || !env.smtpUser || !env.smtpPassword) {
    console.warn(`Email delivery skipped for ${input.subject}; SMTP is not configured.`);
    return { delivered: false };
  }

  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: { user: env.smtpUser, pass: env.smtpPassword },
  });

  try {
    await transporter.sendMail({
      from: `"${env.emailFromName}" <${env.emailFromAddress}>`,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
    return { delivered: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown SMTP error";
    console.warn(`Email delivery failed for ${input.subject}: ${message}`);
    return { delivered: false };
  }
}

export async function sendGenericEmail(input: SendEmailInput): Promise<{ delivered: boolean }> {
  return sendEmail(input);
}

export async function sendSignupOtpEmail(email: string, name: string, otp: string): Promise<void> {
  const safeName = escapeHtml(name);
  await sendEmail({
    to: email,
    subject: "Verify your Growavro email",
    text: `Hi ${name}, your Growavro verification code is ${otp}. It expires soon.`,
    html: `<div style="font-family:Inter,Arial,sans-serif">${logo}<h1>Verify your Growavro email</h1><p>Hi ${safeName},</p><p>Your verification code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${otp}</p><p>This code expires soon. If you did not request this, you can ignore this email.</p></div>`,
  });
}

export async function sendForgotPasswordOtpEmail(
  email: string,
  name: string,
  otp: string,
): Promise<void> {
  const safeName = escapeHtml(name);
  await sendEmail({
    to: email,
    subject: "Reset your Growavro password",
    text: `Hi ${name}, your Growavro password reset code is ${otp}. It expires soon.`,
    html: `<div style="font-family:Inter,Arial,sans-serif">${logo}<h1>Reset your Growavro password</h1><p>Hi ${safeName},</p><p>Your password reset code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${otp}</p><p>If you did not request this, contact Growavro support.</p></div>`,
  });
}

export async function sendPasswordResetSuccessEmail(email: string, name: string): Promise<void> {
  await sendEmail({
    to: email,
    subject: "Your Growavro password was reset",
    text: `Hi ${name}, your Growavro password was reset successfully.`,
    html: `<div style="font-family:Inter,Arial,sans-serif">${logo}<h1>Password reset complete</h1><p>Your Growavro password was reset successfully.</p><p>If this was not you, contact Growavro support immediately.</p></div>`,
  });
}
