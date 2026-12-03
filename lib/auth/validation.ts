import { z } from "zod";
import { LANGUAGE_CODES } from "@/lib/languages";

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  department: z.string().trim().max(120).optional().or(z.literal("")),
  batch: z.string().trim().max(40).optional().or(z.literal("")),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  department: z.string().trim().max(120).optional().or(z.literal("")),
  batch: z.string().trim().max(40).optional().or(z.literal("")),
  bio: z.string().trim().max(500).optional().or(z.literal("")),
  preferredLanguages: z
    .array(z.enum(LANGUAGE_CODES as [string, ...string[]]))
    .max(6)
    .optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, "New password must be at least 8 characters").max(128),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
