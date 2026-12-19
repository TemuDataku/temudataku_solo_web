"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import SuccessWithdrawModal from "./successWithdraw";
import FailedWithdrawModal from "./failedWithdraw";
import axios from "axios";
import { toast } from "sonner";
import { Turnstile } from "@marsidev/react-turnstile";

interface WithdrawalMethod {
  id: string;
  type: "bank" | "eWallet";
  providerName: string;
  accountNumber: string;
  accountName: string;
  usableAt?: string; // rekening baru belum bisa dipakai sebelum waktu ini
}

interface ReferralCode {
  id: string;
  code: string;
}

export default function PenarikanSaldo() {
  const [method, setMethod] = useState("");
  const [methods, setMethods] = useState<WithdrawalMethod[]>([]);
  const [amountValue, setAmountValue] = useState<number>(0); // simpan angka asli
  const [amountDisplay, setAmountDisplay] = useState(""); // untuk tampilan
  const [showSuccess, setShowSuccess] = useState(false);
  const [showFailed, setShowFailed] = useState(false);
  const [referralCode, setReferralCode] = useState<ReferralCode | null>(null);
  const [saldoTersedia, setSaldoTersedia] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);

  // Kode terikat ke metode dan jumlah, jadi kalau berubah kode harus diminta ulang
  useEffect(() => {
    setOtpSent(false);
    setOtp("");
  }, [method, amountValue]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Format angka ke Rupiah
  const formatRupiah = (num: number) => {
    if (!num) return "";
    return "Rp" + num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "");
    const numeric = parseInt(raw || "0", 10);
    setAmountValue(isNaN(numeric) ? 0 : numeric);
    setAmountDisplay(formatRupiah(numeric));
  };

  // Saldo dihitung server (komisi H+3 dikurangi penarikan pending dan paid),
  // sama dengan yang dipakai server saat memvalidasi penarikan.
  const fetchSaldoDanData = async (rc?: ReferralCode) => {
    if (!rc) return;
    try {
      const res = await axios.get(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/referral/affiliator/profile`,
        { withCredentials: true },
      );
      setSaldoTersedia(
        res.data.data?.commissionSummary?.availableBalance ?? 0,
      );
    } catch (err) {
      console.warn("Gagal ambil saldo:", err);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Ambil withdrawal methods affiliator
        const wmRes = await axios.get(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/withdrawals`,
          { withCredentials: true },
        );
        if (wmRes.data.success) {
          setMethods(wmRes.data.data || []);
        }

        // Ambil referral codes affiliator
        const refRes = await axios.get(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/referral/affiliator/referral-codes`,
          { withCredentials: true },
        );
        const codes = refRes.data.data.referralCodes;
        if (!codes || codes.length === 0) {
          toast.error("Referral code tidak ditemukan. Tidak bisa tarik saldo.");
          return;
        }
        setReferralCode(codes[0]);

        // Hitung saldo
        await fetchSaldoDanData(codes[0]);
      } catch (err) {
        console.error("Gagal ambil data:", err);
        toast.error("Gagal memuat data withdraw/saldo");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleSendOtp = async () => {
    if (amountValue > saldoTersedia) {
      setShowFailed(true);
      return;
    }

    try {
      setSending(true);
      const res = await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/referral/affiliator/commission-payments/otp`,
        { withdrawalMethodId: method, amount: amountValue },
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

  const handleWithdraw = async () => {
    if (!method || !referralCode) return;

    // cek jumlah valid
    if (isNaN(amountValue) || amountValue <= 0) {
      toast.error("Jumlah tidak valid");
      return;
    }

    // Cek lebih besar dari saldo
    if (amountValue > saldoTersedia) {
      setShowFailed(true); // modal gagal khusus saldo
      return;
    }

    try {
      const res = await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/referral/affiliator/commission-payments/request`,
        {
          referralCodeId: referralCode.id,
          amount: amountValue,
          withdrawalMethodId: method,
          otp,
        },
        { withCredentials: true },
      );

      if (res.data.success) {
        setShowSuccess(true);
        setAmountValue(0);
        setAmountDisplay("");
        setMethod("");
        setOtp("");
        setOtpSent(false);
        // Refresh saldo dari backend agar sinkron
        await fetchSaldoDanData(referralCode);
      } else {
        toast.error("Penarikan gagal diproses");
      }
    } catch (err: any) {
      console.error("Gagal request penarikan:", err);
      toast.error(
        err.response?.data?.message ??
          "Terjadi kesalahan jaringan. Coba lagi nanti.",
      );
    }
  };

  return (
    <>
      <Card className="p-6 shadow-sm border border-gray-200 bg-white">
        <h2
          className="font-bold text-gray-900 mb-2"
          style={{ fontSize: "18px" }}
        >
          Penarikan Saldo
        </h2>

        {!referralCode ? (
          <p className="text-red-500" style={{ fontSize: "13px" }}>
            Tidak ada referral code. Anda tidak bisa melakukan penarikan saldo.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Pilih metode */}
            <div className="flex flex-col">
              <label
                className="block font-semibold text-gray-900 mb-1.5"
                style={{ fontSize: "12.5px" }}
              >
                Metode Penarikan Saldo
              </label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full border border-gray-300 rounded-lg p-2 focus:ring-emerald-500 focus:border-emerald-500"
                style={{ fontSize: "13px" }}
              >
                <option value="">Pilih metode</option>
                {methods.map((m) => {
                  const waiting =
                    !!m.usableAt && new Date(m.usableAt).getTime() > Date.now();
                  return (
                    <option key={m.id} value={m.id} disabled={waiting}>
                      {m.providerName} - {m.accountNumber} a.n {m.accountName}
                      {waiting &&
                        ` (bisa dipakai ${new Date(m.usableAt!).toLocaleString(
                          "id-ID",
                          {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          },
                        )})`}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Input jumlah */}
            <div className="flex flex-col">
              <label
                className="block font-semibold text-gray-900 mb-1.5"
                style={{ fontSize: "12.5px" }}
              >
                Jumlah
              </label>
              <input
                type="text"
                placeholder="Rp0"
                value={amountDisplay}
                onChange={handleAmountChange}
                className="w-full border border-gray-300 rounded-lg p-2 focus:ring-emerald-500 focus:border-emerald-500"
                style={{ fontSize: "13px" }}
              />
              <p className="text-gray-500 mt-1" style={{ fontSize: "11px" }}>
                Saldo Tersedia:{" "}
                {loading
                  ? "Loading..."
                  : `Rp${saldoTersedia.toLocaleString("id-ID")}`}
              </p>
            </div>
          </div>
        )}

        {referralCode && method && amountValue > 0 && (
          <div className="mt-4 mb-4 space-y-2">
            <label className="block font-semibold text-gray-900">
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
                placeholder="Masukkan 6 digit kode"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                className="w-full border border-gray-300 rounded-lg p-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
            )}
          </div>
        )}

        {/* Tombol */}
        <div className="mt-0">
          <Button
            className="bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg"
            style={{ fontSize: "13px", padding: "9px 20px" }}
            onClick={handleWithdraw}
            disabled={
              !method ||
              amountValue <= 0 ||
              loading ||
              !referralCode ||
              !otpSent ||
              otp.length !== 6
            }
          >
            Tarik Saldo
          </Button>
        </div>
      </Card>

      <SuccessWithdrawModal
        open={showSuccess}
        onClose={() => setShowSuccess(false)}
      />

      <FailedWithdrawModal
        open={showFailed}
        onClose={() => setShowFailed(false)}
      />
    </>
  );
}