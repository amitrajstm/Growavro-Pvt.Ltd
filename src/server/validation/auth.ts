import { z } from "zod";

const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(200, "Password is too long")
  .regex(/[a-z]/, "Password needs a lowercase letter")
  .regex(/[A-Z]/, "Password needs an uppercase letter")
  .regex(/[0-9]/, "Password needs a number")
  .regex(/[^A-Za-z0-9]/, "Password needs a special character");

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email").max(320),
  password: z.string().min(1, "Password is required").max(200),
  remember: z.boolean().optional(),
  expectedRole: z.enum(["admin", "client"]).optional(),
});

export const signupSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name").max(160),
    email: z.string().email("Enter a valid email").max(320),
    password: passwordSchema,
    confirmPassword: z.string().max(200),
    termsAccepted: z.literal(true, {
      errorMap: () => ({ message: "Please accept the terms and privacy policy" }),
    }),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const verifyEmailSchema = z.object({
  email: z.string().email("Enter a valid email").max(320),
  otp: z.string().regex(/^\d{6}$/, "Enter the six-digit code"),
  remember: z.boolean().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Enter a valid email").max(320),
});

export const resetPasswordSchema = z
  .object({
    email: z.string().email("Enter a valid email").max(320),
    otp: z.string().regex(/^\d{6}$/, "Enter the six-digit code"),
    password: passwordSchema,
    confirmPassword: z.string().max(200),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });
