import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().email("Invalid email format"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .refine(
      (val) =>
        /[A-Z]/.test(val) &&
        /[a-z]/.test(val) &&
        /\d/.test(val) &&
        /[^A-Za-z0-9]/.test(val),
      {
        message:
          "Password must contain uppercase, lowercase, numbers, and symbols",
      },
    ),
  fullName: z.string().min(3, "Full name is required"),
  phoneNumber: z.string().optional(),
  city: z.string().optional(),
  province: z.string().optional(),
  role: z
    .enum(
      [
        "mentee",
        "mentor",
        "affiliator",
        "admin",
        "cm",
        "curdev",
        "cw",
        "guest",
      ],
      {
        invalid_type_error: "Invalid role selected",
      },
    )
    .default("mentee"),

  createdByAdmin: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((val) => val === true || val === "true"),
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email format"),
  password: z.string().min(8, "Password is required"),
  // Dikirim frontend affiliator; dipakai recordLogin untuk menandai portal.
  // Dideklarasikan di sini supaya tidak dibuang saat validasi.
  portal: z.enum(["web", "affiliator"]).optional(),
});

export const refreshTokenSchema = z.object({
  refresh_token: z.string().nonempty("Refresh token is required"),
});

// Validator untuk forgot-password
export const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email format"),
});

export const resetPasswordSchema = z.object({
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .refine(
      (val) =>
        /[A-Z]/.test(val) &&
        /[a-z]/.test(val) &&
        /\d/.test(val) &&
        /[^A-Za-z0-9]/.test(val),
      {
        message:
          "Password must contain uppercase, lowercase, numbers, and symbols",
      },
    ),
});

export const changePasswordSchema = z.object({
  oldPassword: z.string().min(8, "Old password is required"),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .refine(
      (val) =>
        /[A-Z]/.test(val) &&
        /[a-z]/.test(val) &&
        /\d/.test(val) &&
        /[^A-Za-z0-9]/.test(val),
      {
        message:
          "New password must contain uppercase, lowercase, numbers, and symbols",
      },
    ),
});