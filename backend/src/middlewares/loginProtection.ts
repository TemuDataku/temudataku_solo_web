import { createHmac } from "crypto";
import { NextFunction, Request, Response } from "express";
import axios from "axios";
import { isAdminAccount } from "./loginRateLimit.js";
import { sendNotificationEmail } from "../utils/sendEmailVerification.js";

const CAPTCHA_AFTER = 3; // gagal sebanyak ini → wajib CAPTCHA
const LOCK_EVERY = 5; // setiap kelipatan ini → lockout
const BASE_LOCK_MS = 60 * 1000; // 1, 2, 4, 8 ... menit
const MAX_LOCK_MS = 60 * 60 * 1000;
const FORGET_MS = 24 * 60 * 60 * 1000;
const DEVICE_MAX_AGE = 180 * 24 * 60 * 60 * 1000;

type Attempt = { fails: number; lockedUntil: number; last: number; busy: boolean };
const store = new Map<string, Attempt>();

setInterval(() => {
  for (const [key, a] of store) {
    if (!a.busy && Date.now() - a.last > FORGET_MS) store.delete(key);
  }
}, 60 * 60 * 1000).unref();

const getAttempt = (key: string) => {
  let a = store.get(key);
  if (!a) {
    a = { fails: 0, lockedUntil: 0, last: Date.now(), busy: false };
    store.set(key, a);
  }
  return a;
};

// Teks alert memuat data dari request (mis. user-agent), jadi wajib di-escape
const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const sendAlert = (text: string) => {
  console.warn("[SECURITY]", text);

  const to = process.env.SECURITY_ALERT_EMAIL;
  if (to) {
    sendNotificationEmail({
      to,
      subject: "Alert Keamanan Login - TemuDataku",
      message: escapeHtml(text),
    }).catch((err) => console.error("Gagal kirim email alert:", err.message));
  }

  const url = process.env.SECURITY_ALERT_WEBHOOK_URL;
  if (!url) return;
  // Discord membaca "content", Slack membaca "text"
  axios
    .post(url, { text, content: text }, { timeout: 5000 })
    .catch((err) => console.error("Gagal kirim alert:", err.message));
};

export const verifyCaptcha = async (token: string, ip?: string) => {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    console.warn("TURNSTILE_SECRET_KEY kosong, CAPTCHA dilewati");
    return true;
  }
  if (!token) return false;
  try {
    const { data } = await axios.post(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      new URLSearchParams({ secret, response: token, remoteip: ip ?? "" }),
      { timeout: 5000 },
    );
    return data.success === true;
  } catch {
    return false;
  }
};

// Perangkat dikenali lewat cookie bertanda tangan, tanpa ubah skema database
const checkDevice = (req: Request, res: Response, user: any) => {
  const name = `kd_${user.id}`;
  const sig = createHmac("sha256", process.env.JWT_SECRET!)
    .update(`device:${user.id}`)
    .digest("hex");

  if (req.cookies?.[name] !== sig) {
    sendAlert(
      `Login dari perangkat baru: ${user.email} | IP ${req.ip} | ${req.get("user-agent")}`,
    );
  }

  res.cookie(name, sig, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: DEVICE_MAX_AGE,
  });
};

type Options = { failStatuses: number[]; isLogin: boolean };

const createProtection =
  (opts: Options) =>
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const email = String(req.body.email).trim().toLowerCase();
    const isAdmin = await isAdminAccount(req, res);
    const keys = isAdmin ? [] : [`email:${email}`, `ip:${req.ip}`];
    const attempts = keys.map(getAttempt);
    const account = attempts[0];

    if (account) {
      const wait = Math.ceil((account.lockedUntil - Date.now()) / 1000);
      if (wait > 0 || account.busy) {
        res.set("Retry-After", String(Math.max(wait, 1)));
        res.status(429).json({
          success: false,
          message: `Terlalu banyak percobaan. Coba lagi dalam ${Math.max(Math.ceil(wait / 60), 1)} menit.`,
        });
        return;
      }

      // Satu percobaan per akun dalam satu waktu (cegah request paralel)
      account.busy = true;
      res.on("close", () => (account.busy = false));

      const needsCaptcha = attempts.some((a) => a.fails >= CAPTCHA_AFTER);
      if (
        needsCaptcha &&
        !(await verifyCaptcha(req.get("x-captcha-token") ?? "", req.ip))
      ) {
        res.status(403).json({
          success: false,
          captchaRequired: true,
          message: "Selesaikan verifikasi CAPTCHA terlebih dahulu.",
        });
        return;
      }
    }

    const json = res.json.bind(res);
    res.json = (body: any) => {
      if (res.statusCode < 300 && body?.user) {
        // Login sukses mereset email + IP. Register hanya mereset email,
        // supaya membuat akun baru tidak bisa dipakai menghapus hitungan IP.
        (opts.isLogin ? keys : keys.slice(0, 1)).forEach((key) =>
          store.delete(key),
        );
        if (opts.isLogin) checkDevice(req, res, body.user);
      } else if (opts.failStatuses.includes(res.statusCode) && account) {
        for (const a of attempts) {
          a.fails += 1;
          a.last = Date.now();
        }
        if (account.fails % LOCK_EVERY === 0) {
          const lockMs = Math.min(
            BASE_LOCK_MS * 2 ** (account.fails / LOCK_EVERY - 1),
            MAX_LOCK_MS,
          );
          account.lockedUntil = Date.now() + lockMs;
          sendAlert(
            `Akun dikunci ${lockMs / 60000} menit: ${email} | ${account.fails}x gagal | IP ${req.ip}`,
          );
        }
        body = {
          ...body,
          captchaRequired: attempts.some((a) => a.fails >= CAPTCHA_AFTER),
        };
      }
      return json(body);
    };

    next();
  } catch (err) {
    next(err);
  }
  };

export const loginProtection = createProtection({
  failStatuses: [401, 404],
  isLogin: true,
});

// /register mengecek password kalau email sudah terdaftar (401), jadi
// jalurnya sama dengan brute-force login
export const registerProtection = createProtection({
  failStatuses: [401],
  isLogin: false,
});