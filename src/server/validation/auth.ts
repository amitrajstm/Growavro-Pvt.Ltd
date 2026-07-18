import { z } from "zod";

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(200, "Password is too long")
  .regex(/[a-z]/, "Add at least one lowercase letter.")
  .regex(/[A-Z]/, "Add at least one uppercase letter.")
  .regex(/[0-9]/, "Add at least one number.")
  .regex(/[^A-Za-z0-9]/, "Add at least one special character.");

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(320),
  password: z.string().min(1, "Password is required").max(200),
  remember: z.boolean().optional(),
  expectedRole: z.enum(["admin", "employee", "client"]).optional(),
});

export const signupSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name.").max(100, "Name is too long."),
    email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(320),
    password: passwordSchema,
    confirmPassword: z.string().max(200),
    termsAccepted: z
      .boolean()
      .refine((value) => value === true, "You must accept the Terms and Privacy Policy."),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const verifyEmailSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(320),
  otp: z.string().regex(/^\d{6}$/, "Enter the six-digit code"),
  remember: z.boolean().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(320),
});

export const resetPasswordSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Enter a valid email").max(320),
    otp: z.string().regex(/^\d{6}$/, "Enter the six-digit code"),
    password: passwordSchema,
    confirmPassword: z.string().max(200),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });
