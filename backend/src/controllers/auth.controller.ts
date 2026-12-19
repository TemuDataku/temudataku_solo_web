import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import * as AuthService from "../services/auth.service.js";
import { HttpError } from "../utils/httpError.js";
import { sendResetPasswordEmail } from "../utils/sendEmailVerification.js";
import { AuthenticatedRequest } from "../middlewares/authenticate.js";
import path from "path";
import fs from "fs";
import { uploadPath } from "../middlewares/uploadImage.js";
import { PrismaClient } from "@prisma/client";
import { logActivity } from "../utils/logActivtiy.js";
import { recordLogin } from "../utils/recordLogin.js";
import { OAuth2Client } from "google-auth-library";
import { PUBLIC_ROLES } from "../middlewares/registerGuard.js";

const prisma = new PrismaClient();
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

export const register = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const {
      email,
      password,
      fullName,
      role,
      phoneNumber,
      city,
      province,
      createdByAdmin,
    } = req.body;

    const uploadedFileName = req.file?.filename ?? "default.jpg";

    // Call Service
    const { user, token, status } = await AuthService.registerUser({
      email,
      password,
      fullName,
      role,
      phoneNumber,
      city,
      province,
      profilePicture: uploadedFileName,
      createdByAdmin,
    });

    // Ambil role user
    const userRoles = await prisma.userRole.findMany({
      where: { userId: user.id },
      include: { role: true },
    });

    const roleNames = userRoles.map((r) => r.role.roleName);

    // Rename file jika upload
    if (req.file && user.id) {
      const oldPath = path.join(uploadPath, uploadedFileName);
      const ext = path.extname(uploadedFileName);
      const newFileName = `${role ?? "mentee"}-PP-${user.id}${ext}`;
      const newPath = path.join(uploadPath, newFileName);

      try {
        await fs.promises.rename(oldPath, newPath);

        await prisma.user.update({
          where: { id: user.id },
          data: { profilePicture: newFileName },
        });
      } catch (err) {
        console.error("Error renaming profile picture:", err);
      }
    }

    const isDev = process.env.NODE_ENV === "development";

    res.status(201).json({
      message:
        status === "new_user"
          ? "User registered successfully. Please verify your email."
          : status === "role_added"
            ? "Role added successfully."
            : "Role already exists.",
      status,
      user: {
        id: user.id,
        email: user.email,
        full_name: user.fullName,
        roles: roleNames,
        profile_picture: user.profilePicture,
      },
      ...(isDev && token && { verification_token: token }),
    });
  } catch (err) {
    next(err);
  }
};

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, password } = req.body;
    const user = await AuthService.loginUser(email, password);

    // Ambil semua roles yang dimiliki user
    const roles = user.userRoles.map((ur) => ({
      role_id: ur.roleId,
      role_name: ur.role.roleName,
    }));

    const mentorProfileId = user.mentorProfile?.id ?? undefined;

    // Portal affiliator hanya untuk affiliator/admin. Dicek di server supaya
    // sesi (cookie) tidak pernah dibuat untuk role yang tidak diizinkan.
    if (req.body.portal === "affiliator") {
      const names = roles.map((r) => r.role_name.toLowerCase());
      if (!names.some((n) => ["affiliator", "admin"].includes(n))) {
        res.status(403).json({
          success: false,
          message: "Role Anda tidak diizinkan untuk login di halaman ini",
        });
        return;
      }
    }

    // Generate access token
    const accessToken = jwt.sign(
      {
        userId: user.id,
        roles: roles.map((r) => r.role_name),
        mentorProfileId,
        email: user.email,
        phoneNumber: user.phoneNumber,
        fullName: user.fullName,
      },
      process.env.JWT_SECRET!,
      { expiresIn: "1d" },
    );

    // Generate refresh token
    const refreshToken = jwt.sign(
      {
        userId: user.id,
        roles: roles.map((r) => r.role_name),
        mentorProfileId,
        email: user.email,
        phoneNumber: user.phoneNumber,
        fullName: user.fullName,
      },
      process.env.JWT_REFRESH_SECRET!,
      { expiresIn: "7d" },
    );

    // Set kedua token di cookie
    res.cookie("token", accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24, // 1 hari
    });

    res.cookie("refresh_token", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24 * 7, // 7 hari
    });

    // === CATAT RIWAYAT LOGIN (semua role) + update lastLogin ===
    await recordLogin({
      req,
      userId: user.id,
      method: "PASSWORD",
      roles: roles.map((r) => r.role_name),
    });

    // === LOG ACTIVITY (HANYA ADMIN) ===
    const isAdmin = roles.some((r) => r.role_name.toLowerCase() === "admin");

    if (isAdmin) {
      await logActivity({
        userId: user.id,
        action: "ADMIN_LOGIN",
        type: "AUTH",
        description: `Admin ${user.fullName} berhasil login.`,
        req,
      });
    }

    res.status(200).json({
      message: "Login successful",
      user: {
        id: user.id,
        email: user.email,
        phoneNumber: user.phoneNumber,
        full_name: user.fullName,
        profile_picture: user.profilePicture,
        roles,
        mentorProfileId,
      },
      token: accessToken,
    });
  } catch (err) {
    next(err);
  }
};

export const verifyAccount = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { token } = req.query;
    if (!token || typeof token !== "string") {
      throw new HttpError("Invalid verification token", 400);
    }

    const roles = await AuthService.verifyUser(token);

    res.status(200).json({
      message: "Account verified successfully",
      roles,
    });
  } catch (err) {
    next(err);
  }
};

export const resendVerification = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email } = req.body;

    if (!email || typeof email !== "string") {
      throw new HttpError("Email is required", 400);
    }

    await AuthService.resendVerificationEmail(email);

    res.status(200).json({ message: "Verification email resent successfully" });
  } catch (err) {
    next(err);
  }
};

export const refreshToken = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const refresh_token = req.cookies.refresh_token;

    if (!refresh_token) {
      res
        .status(401)
        .json({ success: false, message: "No refresh token provided" });
      return;
    }

    const decoded = jwt.verify(
      refresh_token,
      process.env.JWT_REFRESH_SECRET!,
    ) as { userId: string };

    // Role dan data user diambil ulang dari database, bukan dari token lama,
    // supaya role yang dicabut atau akun yang dihapus tidak ikut diperpanjang.
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        userRoles: { include: { role: true } },
        mentorProfile: { select: { id: true } },
      },
    });

    if (!user) {
      res.status(401).json({ success: false, message: "Invalid session" });
      return;
    }

    // Buat access token baru
    const newAccessToken = jwt.sign(
      {
        userId: user.id,
        roles: user.userRoles.map((ur) => ur.role.roleName),
        mentorProfileId: user.mentorProfile?.id ?? undefined,
        email: user.email,
        phoneNumber: user.phoneNumber,
        fullName: user.fullName,
      },
      process.env.JWT_SECRET!,
      { expiresIn: "1d" },
    );

    // Kirim token baru
    res.cookie("token", newAccessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24, // 1 hari
    });

    res.status(200).json({
      success: true,
      message: "Access token refreshed",
      token: newAccessToken,
    });
  } catch (err) {
    next(err);
  }
};

export const getCurrentUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { userId } = req.user!;

    const user = await AuthService.getUserById(userId);
    if (!user) {
      res.status(404).json({ success: false, message: "User not found" });
      return;
    }

    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
};

export const forgotPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email } = req.body;

    // Cari user berdasarkan email
    const user = await AuthService.getUserByEmail(email);
    if (!user) {
      res.status(404).json({
        success: false,
        message: "Email not found",
      });
      return;
    }

    // Generate token untuk reset password
    const resetToken = jwt.sign(
      { userId: user.id },
      process.env.JWT_RESET_PASSWORD_SECRET!,
      { expiresIn: "1h" }, // Token berlaku 1 jam
    );

    // Ambil semua role name
    const roles = user.userRoles.map((ur) => ur.role.roleName);

    // Kirim email dengan token reset password
    await sendResetPasswordEmail(email, resetToken, roles);

    // Response sukses
    res.status(200).json({
      success: true,
      message: "Password reset link has been sent to your email",
    });
  } catch (err) {
    next(err); // Passing error ke error handler
  }
};

export const resetPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { password } = req.body;
    const token = req.query.token as string;

    if (!token) {
      res.status(400).json({
        success: false,
        message: "Reset token is required",
      });
      return;
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_RESET_PASSWORD_SECRET!) as {
        userId: string;
      };
    } catch (err) {
      res.status(400).json({
        success: false,
        message: "Invalid or expired reset token",
      });
      return;
    }

    try {
      await AuthService.updatePassword(decoded.userId, password);
      res.status(200).json({
        success: true,
        message: "Password has been reset successfully",
      });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to reset password";
      res.status(400).json({
        success: false,
        message: errorMessage,
      });
    }
  } catch (err) {
    next(err);
  }
};

export const changePassword = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }

    await AuthService.changePassword(userId, oldPassword, newPassword);

    res.status(200).json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (err) {
    next(err);
  }
};

export const googleAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { token, role } = req.body; // ← tambah role

    // Role dari client harus dibatasi: tanpa ini siapa pun bisa meminta "admin"
    if (role !== undefined && !PUBLIC_ROLES.includes(role)) {
      throw new HttpError("Role tidak diizinkan", 403);
    }

    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: process.env.OAUTH_GOOGLE_CLIENT_ID!,
    });

    const payload = ticket.getPayload();
    if (!payload) throw new HttpError("Invalid Google token", 400);

    const user = await AuthService.googleLogin({
      email: payload.email!,
      fullName: payload.name!,
      googleId: payload.sub,
      picture: payload.picture,
      role: role ?? "mentee", // ← tambah pass role
    });

    const roles = user.userRoles.map((ur) => ({
      role_id: ur.roleId,
      role_name: ur.role.roleName,
    }));

    const mentorProfileId = user.mentorProfile?.id ?? undefined;

    const accessToken = jwt.sign(
      {
        userId: user.id,
        roles: roles.map((r) => r.role_name),
        mentorProfileId,
        email: user.email,
        fullName: user.fullName,
      },
      process.env.JWT_SECRET!,
      { expiresIn: "1d" },
    );

    const refreshToken = jwt.sign(
      {
        userId: user.id,
        roles: roles.map((r) => r.role_name),
        mentorProfileId,
        email: user.email,
        fullName: user.fullName,
      },
      process.env.JWT_REFRESH_SECRET!,
      { expiresIn: "7d" },
    );

    res.cookie("token", accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24,
    });

    res.cookie("refresh_token", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24 * 7,
    });

    // === CATAT RIWAYAT LOGIN (semua role) + update lastLogin ===
    // Dipanggil untuk user lama, user baru, maupun yang baru ditambah role.
    await recordLogin({
      req,
      userId: user.id,
      method: "GOOGLE",
      roles: roles.map((r) => r.role_name),
    });

    res.status(200).json({
      message: "Google login successful",
      user,
      token: accessToken,
    });
  } catch (err) {
    next(err);
  }
};