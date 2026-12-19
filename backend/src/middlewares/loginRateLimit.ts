import { Request, Response } from "express";
import { rateLimit } from "express-rate-limit";
import * as AuthService from "../services/auth.service.js";

export const isAdminAccount = async (req: Request, res: Response) => {
  if (res.locals.isAdminAccount === undefined) {
    const user = await AuthService.getUserByEmail(req.body.email);
    res.locals.isAdminAccount =
      user?.userRoles.some(
        (ur) => ur.role.roleName.toLowerCase() === "admin",
      ) ?? false;
  }
  return res.locals.isAdminAccount as boolean;
};

export const loginIpLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  skip: isAdminAccount,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-6",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Terlalu banyak percobaan login. Coba lagi dalam 1 menit.",
  },
});

// Hanya percobaan password salah (401) yang dihitung, supaya error validasi
// biasa tidak ikut memblokir user.
export const registerIpLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  skip: isAdminAccount,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => res.statusCode !== 401,
  standardHeaders: "draft-6",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Terlalu banyak percobaan. Coba lagi dalam 1 menit.",
  },
});