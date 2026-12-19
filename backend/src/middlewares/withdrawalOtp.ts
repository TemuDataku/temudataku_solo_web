import { createHmac, randomInt, timingSafeEqual } from "crypto";
import { NextFunction, Response } from "express";
import { PrismaClient } from "@prisma/client";
import type { AuthenticatedRequest } from "./authenticate.js";
import { HttpError } from "../utils/httpError.js";
import { sendWhatsApp } from "../utils/sendWhatsApp.js";
import { verifyCaptcha } from "./loginProtection.js";
import { getCoolingStatus } from "../utils/withdrawalCooling.js";

const prisma = new PrismaClient();

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_S = 60;
const MAX_SENDS_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

type Purpose = "ADD_METHOD" | "PAYOUT" | "CHANGE_PHONE";
type Entry = { hash: string; expires: number; attempts: number; sends: number[] };
const store = new Map<string, Entry>();

setInterval(() => {
  const now = Date.now();
  for (const [key, e] of store) {
    if (e.expires < now && e.sends.every((t) => now - t > 3600_000)) {
      store.delete(key);
    }
  }
}, 10 * 60 * 1000).unref();

const normalizePhone = (raw?: string | null) => {
  let p = (raw ?? "").replace(/\D/g, "");
  if (p.startsWith("0")) p = `62${p.slice(1)}`;
  else if (p.startsWith("8")) p = `62${p}`;
  return /^62\d{9,13}$/.test(p) ? p : null;
};

const last4 = (v: unknown) => String(v).trim().slice(-4);

// Kode terikat ke user + tujuan + isi permintaan, jadi tidak bisa dipakai
// untuk rekening, jumlah, atau nomor lain.
const fingerprint = (purpose: Purpose, body: any) => {
  if (purpose === "ADD_METHOD") {
    return `${String(body.providerName).trim().toUpperCase()}|${String(body.accountNumber).trim()}`;
  }
  if (purpose === "PAYOUT") {
    return `${String(body.withdrawalMethodId).trim()}|${Number(body.amount)}`;
  }
  return normalizePhone(body.phoneNumber) ?? "";
};

const hashCode = (userId: string, purpose: Purpose, body: any, code: string) =>
  createHmac("sha256", process.env.JWT_SECRET!)
    .update(`${userId}:${purpose}:${fingerprint(purpose, body)}:${code}`)
    .digest("hex");

// Isi pesan WA dan nomor tujuan kode
const describe = async (
  purpose: Purpose,
  userId: string,
  body: any,
  currentPhone: string | null,
): Promise<{ label: string; phone: string | null }> => {
  if (purpose === "ADD_METHOD") {
    return {
      label: `tambah rekening ${body.providerName} (****${last4(body.accountNumber)})`,
      phone: currentPhone,
    };
  }

  if (purpose === "PAYOUT") {
    const amount = Number(body.amount);
    if (!body.withdrawalMethodId || !(amount > 0)) {
      throw new HttpError("Metode dan jumlah penarikan wajib diisi.", 400);
    }
    const method = await prisma.withdrawalMethod.findFirst({
      where: { id: String(body.withdrawalMethodId), userId, isActive: true },
    });
    if (!method) {
      throw new HttpError("Metode penarikan tidak ditemukan atau tidak aktif.", 404);
    }
    const cooling = getCoolingStatus(method.createdAt);
    if (!cooling.ready) throw new HttpError(cooling.message, 403);
    return {
      label: `tarik dana Rp${amount.toLocaleString("id-ID")} ke ${method.providerName} (****${last4(method.accountNumber)})`,
      phone: currentPhone,
    };
  }

  // CHANGE_PHONE: kode dikirim ke nomor LAMA (bukti pemilik asli). Kalau
  // belum ada nomor valid, kode dikirim ke nomor baru.
  const next = normalizePhone(body.phoneNumber);
  if (!next) throw new HttpError("Nomor WhatsApp baru tidak valid.", 400);
  if (next === currentPhone) {
    throw new HttpError("Nomor sama dengan nomor saat ini.", 400);
  }
  return {
    label: `ubah nomor telepon ke ****${next.slice(-4)}`,
    phone: currentPhone ?? next,
  };
};

const makeRequest =
  (purpose: Purpose) =>
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.userId;
      const key = `${userId}:${purpose}`;

      if (!(await verifyCaptcha(req.get("x-captcha-token") ?? "", req.ip))) {
        res.status(403).json({
          success: false,
          captchaRequired: true,
          message: "Selesaikan verifikasi CAPTCHA terlebih dahulu.",
        });
        return;
      }

      const now = Date.now();
      const entry = store.get(key) ?? {
        hash: "",
        expires: 0,
        attempts: 0,
        sends: [],
      };
      entry.sends = entry.sends.filter((t) => now - t < 3600_000);

      const last = entry.sends[entry.sends.length - 1];
      if (last && now - last < RESEND_COOLDOWN_S * 1000) {
        const wait = Math.ceil((RESEND_COOLDOWN_S * 1000 - (now - last)) / 1000);
        res.set("Retry-After", String(wait));
        res.status(429).json({
          success: false,
          message: `Tunggu ${wait} detik sebelum meminta kode lagi.`,
        });
        return;
      }
      if (entry.sends.length >= MAX_SENDS_PER_HOUR) {
        res.status(429).json({
          success: false,
          message: "Terlalu banyak permintaan kode. Coba lagi dalam 1 jam.",
        });
        return;
      }

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { phoneNumber: true },
      });
      const { label, phone } = await describe(
        purpose,
        userId,
        req.body ?? {},
        normalizePhone(user?.phoneNumber),
      );
      if (!phone) {
        res.status(400).json({
          success: false,
          code: "PHONE_REQUIRED",
          message:
            "Nomor WhatsApp belum valid. Isi nomor telepon di Informasi Pribadi terlebih dahulu.",
        });
        return;
      }

      const code = String(randomInt(100000, 1000000));
      entry.sends.push(now);
      entry.hash = hashCode(userId, purpose, req.body, code);
      entry.expires = now + OTP_TTL_MS;
      entry.attempts = 0;
      store.set(key, entry);

      try {
        await sendWhatsApp(
          phone,
          `*TemuDataku*\nKode verifikasi untuk ${label}: *${code}*\nBerlaku 5 menit. Jangan bagikan kode ini ke siapa pun. Abaikan pesan ini jika bukan Anda.`,
        );
      } catch (err: any) {
        console.error("Gagal kirim WA OTP:", err.message);
        throw new HttpError("Gagal mengirim kode WhatsApp. Coba lagi.", 502);
      }

      res.json({
        success: true,
        message: `Kode dikirim ke WhatsApp ${phone.slice(0, 4)}****${phone.slice(-3)}`,
        resendIn: RESEND_COOLDOWN_S,
      });
    } catch (err) {
      next(err);
    }
  };

// true kalau kode benar (dan langsung dihabiskan), selain itu respons sudah dikirim
const check = (req: AuthenticatedRequest, res: Response, purpose: Purpose) => {
  const userId = req.user!.userId;
  const entry = store.get(`${userId}:${purpose}`);
  const code = String(req.body?.otp ?? "");
  const fail = (status: number, message: string) => {
    res.status(status).json({ success: false, otpRequired: true, purpose, message });
    return false;
  };

  if (!/^\d{6}$/.test(code)) {
    return fail(400, "Kode verifikasi WhatsApp wajib diisi.");
  }
  if (!entry || !entry.hash || entry.expires < Date.now()) {
    return fail(400, "Kode kedaluwarsa. Kirim kode baru.");
  }
  if (++entry.attempts > MAX_ATTEMPTS) {
    entry.hash = "";
    return fail(429, "Terlalu banyak salah. Kirim kode baru.");
  }

  const given = Buffer.from(hashCode(userId, purpose, req.body, code));
  const expected = Buffer.from(entry.hash);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return fail(400, "Kode verifikasi salah.");
  }

  entry.hash = ""; // sekali pakai
  delete req.body.otp;
  return true;
};

const makeRequire =
  (purpose: Purpose, skipAdmin: boolean) =>
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (skipAdmin && (req.user?.roles ?? []).includes("admin")) return next();
    if (check(req, res, purpose)) next();
  };

// ── Tambah rekening (admin dikecualikan, karena menambah atas nama user) ──
export const requestWithdrawalOtp = makeRequest("ADD_METHOD");
export const requireWithdrawalOtp = makeRequire("ADD_METHOD", true);

// ── Tarik dana (tanpa pengecualian admin: ini dana milik affiliator) ──
export const requestPayoutOtp = makeRequest("PAYOUT");
export const requirePayoutOtp = makeRequire("PAYOUT", false);

// ── Ganti nomor telepon ──
export const requestPhoneChangeOtp = makeRequest("CHANGE_PHONE");

// OTP hanya diminta kalau nomor benar-benar berubah. Dipasang SETELAH
// handleUpload (body multipart harus sudah terbaca) dan SEBELUM validate.
export const requirePhoneChangeOtp = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    if ((req.user?.roles ?? []).includes("admin")) return next();
    if (req.body?.phoneNumber === undefined) return next();

    const row = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: { phoneNumber: true },
    });
    const current = normalizePhone(row?.phoneNumber);
    const incoming = normalizePhone(req.body.phoneNumber);

    if (incoming === current) {
      delete req.body.otp;
      return next();
    }
    if (check(req, res, "CHANGE_PHONE")) next();
  } catch (err) {
    next(err);
  }
};

// Tanpa ini, affiliator bisa mengganti nomor rekening lewat PUT /:id dan
// melewati OTP. Frontend sudah menyatakan data rekening tidak bisa diedit.
const LOCKED_FIELDS = ["type", "providerName", "accountNumber", "accountName"];

export const blockAccountEditForNonAdmin = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) => {
  if ((req.user?.roles ?? []).includes("admin")) return next();
  if (LOCKED_FIELDS.some((k) => k in (req.body ?? {}))) {
    res.status(403).json({
      success: false,
      message:
        "Data rekening tidak dapat diubah. Hapus dan tambah baru, atau hubungi admin.",
    });
    return;
  }
  next();
};