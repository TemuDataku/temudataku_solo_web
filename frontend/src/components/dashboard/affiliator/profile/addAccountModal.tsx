"use client";

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import SuccessModal from "./successAddAccountModal";
import { toast } from "sonner";
import axios from "axios";
import { Turnstile } from "@marsidev/react-turnstile";

export default function AddAccountModal({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const [withdrawType, setWithdrawType] = useState<"bank" | "ewallet">("bank");
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [form, setForm] = useState({ bankOrWallet: "", number: "", name: "" });
  const [confirmNumber, setConfirmNumber] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);

  const bankOptions = ["BCA", "Mandiri", "BNI", "BRI"];
  const ewalletOptions = ["Dana", "OVO", "GoPay", "ShopeePay"];

  const apiType = withdrawType === "bank" ? "bank" : "eWallet";

  // Kode terikat ke rekening, jadi kalau data berubah kode harus diminta ulang
  useEffect(() => {
    setOtpSent(false);
    setOtp("");
  }, [form.bankOrWallet, form.number, withdrawType]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const validateForm = () => {
    if (!form.bankOrWallet || !form.number || !form.name) {
      toast.error("Harap isi semua data metode pembayaran terlebih dahulu");
      return false;
    }
    if (form.number !== confirmNumber) {
      toast.error("Nomor dan konfirmasi nomor tidak sama");
      return false;
    }
    return true;
  };

  const handleSendOtp = async () => {
    if (!validateForm()) return;

    try {
      setSending(true);
      const res = await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/withdrawals/otp`,
        {
          type: apiType,
          providerName: form.bankOrWallet,
          accountNumber: form.number,
        },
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

  const handleSave = async () => {
    if (!validateForm()) return;

    try {
      setLoading(true);

      await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/withdrawals`,
        {
          type: apiType,
          providerName: form.bankOrWallet,
          accountNumber: form.number,
          accountName: form.name,
          otp,
        },
        { withCredentials: true },
      );

      toast.success("Metode pembayaran berhasil ditambahkan");
      onClose();
      setShowSuccess(true);
      onSuccess?.();
      setForm({ bankOrWallet: "", number: "", name: "" });
      setConfirmNumber("");
      setWithdrawType("bank");
    } catch (err: any) {
      // Form tidak direset supaya user bisa memperbaiki kode OTP
      toast.error(err.response?.data?.message || "Gagal menyimpan, coba lagi");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
        <DialogContent
          onInteractOutside={(e) => e.preventDefault()}
          className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 
                   !max-w-lg w-full bg-gray-100 flex flex-col"
        >
          <VisuallyHidden>
            <DialogTitle>Tambah Metode Pembayaran</DialogTitle>
          </VisuallyHidden>

          <div className="space-y-4 mt-3">
            <h2 className="text-lg font-semibold">
              Tambah Metode Pembayaran Baru
            </h2>

            <div>
              <label className="block text-sm font-medium mb-1">
                Penarikan
              </label>
              <select
                className="w-full border rounded-lg p-2"
                value={withdrawType}
                onChange={(e) =>
                  setWithdrawType(e.target.value as "bank" | "ewallet")
                }
              >
                <option value="bank">Bank</option>
                <option value="ewallet">E-Wallet</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                {withdrawType === "bank" ? "Nama Bank" : "Jenis E-Wallet"}
              </label>
              <select
                className="w-full border rounded-lg p-2"
                value={form.bankOrWallet}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, bankOrWallet: e.target.value }))
                }
              >
                <option value="">
                  {withdrawType === "bank"
                    ? "Pilih Nama Bank"
                    : "Pilih Jenis E-Wallet"}
                </option>
                {(withdrawType === "bank" ? bankOptions : ewalletOptions).map(
                  (opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                {withdrawType === "bank" ? "Nomor Rekening" : "Nomor E-Wallet"}
              </label>
              <input
                type="text"
                className="w-full border rounded-lg p-2"
                placeholder={
                  withdrawType === "bank"
                    ? "Masukkan Nomor Rekening"
                    : "Masukkan Nomor E-Wallet"
                }
                value={form.number}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, number: e.target.value.replace(/\D/g, ""),
                  }))
                }
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Konfirmasi{" "}
                {withdrawType === "bank" ? "Nomor Rekening" : "Nomor E-Wallet"}
              </label>
              <input
                type="text"
                className="w-full border rounded-lg p-2"
                placeholder="Ketik ulang nomor (tidak bisa ditempel)"
                value={confirmNumber}
                onChange={(e) => setConfirmNumber(e.target.value.replace(/\D/g, ""))}
                onPaste={(e) => e.preventDefault()}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                {withdrawType === "bank" ? "Nama Rekening" : "Nama di E-Wallet"}
              </label>
              <input
                type="text"
                className="w-full border rounded-lg p-2"
                placeholder={
                  withdrawType === "bank"
                    ? "Masukkan Nama Rekening"
                    : "Masukkan Nama di E-Wallet"
                }
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium">
                Verifikasi WhatsApp
              </label>
              {cooldown === 0 && (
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
                disabled={sending || cooldown > 0 || !captchaToken}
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
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  className="w-full border rounded-lg p-2"
                  placeholder="Masukkan 6 digit kode"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                />
              )}
            </div>
          </div>

          {/* Keterangan tidak bisa edit di modal */}
          <p className="text-xs text-gray-400 mt-2">
            Setelah ditambahkan, data tidak dapat diedit. Untuk perubahan
            hubungi{" "}
            <a
              href="mailto:temudataku@gmail.com"
              className="text-emerald-600 underline"
            >
              temudataku@gmail.com
            </a>
          </p>

          <DialogFooter className="pt-4">
            <Button
              className="w-full bg-emerald-500 text-white hover:bg-emerald-600 rounded-lg py-3 font-medium"
              onClick={handleSave}
              disabled={loading || !otpSent || otp.length !== 6}
            >
              {loading ? "Menyimpan..." : "Simpan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SuccessModal open={showSuccess} onClose={() => setShowSuccess(false)} />
    </>
  );
}