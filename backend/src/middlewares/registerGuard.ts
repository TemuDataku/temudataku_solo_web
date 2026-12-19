import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Role yang boleh dipilih sendiri lewat pendaftaran publik dan Google login.
// Role lain (admin, mentor, cm, curdev, cw, guest) hanya dibuat oleh admin.
export const PUBLIC_ROLES = ["mentee", "affiliator"];

// /register tidak memakai authenticate, jadi sesi admin dibaca manual dan
// dicek ke database (bukan hanya dari klaim di token).
const isAdminRequest = async (req: Request) => {
  const bearer = req.get("authorization")?.replace(/^Bearer\s+/i, "");
  const token = req.cookies?.token ?? bearer;
  if (!token) return false;

  try {
    const { userId } = jwt.verify(token, process.env.JWT_SECRET!) as {
      userId: string;
    };
    const admin = await prisma.userRole.findFirst({
      where: { userId, role: { roleName: "admin" } },
      select: { id: true },
    });
    return !!admin;
  } catch {
    return false;
  }
};

// Dipasang SETELAH validate(registerSchema) di POST /register
export const registerGuard = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const role = String(req.body.role ?? "mentee");
    const createdByAdmin =
      req.body.createdByAdmin === true || req.body.createdByAdmin === "true";

    if (PUBLIC_ROLES.includes(role) && !createdByAdmin) return next();
    if (await isAdminRequest(req)) return next();

    res.status(403).json({
      success: false,
      message: "Role ini hanya dapat dibuat oleh admin.",
    });
  } catch (err) {
    next(err);
  }
};