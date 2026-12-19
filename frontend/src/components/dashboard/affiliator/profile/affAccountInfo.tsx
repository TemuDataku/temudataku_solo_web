"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { Turnstile } from "@marsidev/react-turnstile";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AffAccountInfo() {
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [city, setCity] = useState("");
  const [loading, setLoading] = useState(false);
  const [otpRequired, setOtpRequired] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);

  // Kode terikat ke nomor baru, jadi kalau nomor berubah kode harus diminta ulang
  useEffect(() => {
    setOtpSent(false);
    setOtp("");
  }, [phoneNumber]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleSendOtp = async () => {
    try {
      setSending(true);
      const res = await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/user/phone-otp`,
        { phoneNumber },
        { withCredentials: true, headers: { "x-captcha-token": captchaToken } },
      );
      toast.success(res.data.message);
      setOtpSent(true);
      setCooldown(res.data.resendIn ?? 60);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Gagal mengirim kode, coba lagi");
    } finally {
      setSending(false);
      // Token CAPTCHA hanya sekali pakai
      setCaptchaToken("");
      setCaptchaKey((k) => k + 1);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const formData = new FormData();
      if (fullName.trim()) formData.append("fullName", fullName);
      if (phoneNumber.trim()) formData.append("phoneNumber", phoneNumber);
      if (city.trim()) formData.append("city", city);
      if (otp) formData.append("otp", otp);

      const res = await axios.put(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/user/update`,
        formData,
        {
          withCredentials: true,
          headers: {
            "Content-Type": "multipart/form-data",
          },
        },
      );

      if (res.data.success) {
        toast.success("Informasi berhasil diperbarui, Refresh Website Anda");
        setOtpRequired(false);
        setOtp("");
        setOtpSent(false);
      }
    } catch (err: any) {
      // Ganti nomor telepon butuh verifikasi WhatsApp
      if (err.response?.data?.otpRequired) setOtpRequired(true);

      if (err.response?.data?.message) {
        toast.error(err.response.data.message);
      } else {
        toast.error("Gagal memperbarui informasi");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-6 shadow-sm border border-gray-200 bg-gray-50">
      <h2 className="font-bold text-gray-800 mb-1" style={{ fontSize: "18px" }}>
        Informasi Pribadi
      </h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Nama Lengkap */}
        <div className="space-y-1.5">
          <Label
            htmlFor="fullName"
            className="text-gray-700"
            style={{ fontSize: "12.5px" }}
          >
            Nama Lengkap
          </Label>
          <Input
            id="fullName"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Masukkan Nama Lengkap Kamu"
            className="bg-gray-50"
            style={{ fontSize: "13px" }}
          />
        </div>

        {/* Nomor Telepon */}
        <div className="space-y-1.5">
          <Label
            htmlFor="phone"
            className="text-gray-700"
            style={{ fontSize: "12.5px" }}
          >
            Nomor Telepon
          </Label>
          <Input
            id="phone"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="Masukkan No HP Kamu (Ex: 08xxxxxxxxx)"
            className="bg-gray-50"
            style={{ fontSize: "13px" }}
          />
        </div>

        {/* Domisili */}
        <div className="space-y-1.5">
          <Label
            htmlFor="domicile"
            className="text-gray-700"
            style={{ fontSize: "12.5px" }}
          >
            Domisili
          </Label>
          <Input
            id="domicile"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Masukkan Domisili Kamu"
            className="bg-gray-50"
            style={{ fontSize: "13px" }}
          />
        </div>

        {otpRequired && (
          <div className="space-y-2">
            <Label>Verifikasi WhatsApp</Label>
            <p className="text-gray-500">
              Mengganti nomor telepon perlu verifikasi. Kode dikirim ke nomor
              WhatsApp lama kamu (atau ke nomor baru jika belum ada nomor).
            </p>
            {cooldown === 0 && phoneNumber.trim() && (
              <Turnstile
                key={captchaKey}
                siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
                onSuccess={setCaptchaToken}
                onExpire={() => setCaptchaToken("")}
              />
            )}
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={handleSendOtp}
              disabled={
                sending || cooldown > 0 || !captchaToken || !phoneNumber.trim()
              }
            >
              {sending
                ? "Mengirim..."
                : cooldown > 0
                  ? `Kirim ulang dalam ${cooldown} detik`
                  : otpSent
                    ? "Kirim ulang kode"
                    : "Kirim kode ke WhatsApp"}
            </Button>
            {otpSent && (
              <Input
                inputMode="numeric"
                maxLength={6}
                className="bg-gray-50"
                placeholder="Masukkan 6 digit kode"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              />
            )}
          </div>
        )}

        {/* Tombol */}
        <Button
          type="submit"
          disabled={loading || (otpRequired && otp.length !== 6)}
          className="w-full bg-emerald-500 text-white hover:bg-emerald-600 rounded-lg font-medium"
          style={{ fontSize: "13px", padding: "11px 16px" }}
        >
          {loading ? "Menyimpan..." : "Perbarui Informasi"}
        </Button>
      </form>
    </Card>
  );
}