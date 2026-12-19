"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Eye, EyeOff } from "lucide-react";
import Image from "next/image";
import axios from "axios";
import { Turnstile } from "@marsidev/react-turnstile";
import { toast } from "sonner";
import { GoogleLogin } from "@react-oauth/google";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

// Halaman awal admin per role restricted. Urutan prioritas sama dengan
// AdminLayout: cw > curdev > cm > guest. Harus sinkron dengan layout admin.
const RESTRICTED_ADMIN_HOME: [string, string][] = [
  ["cw", "/admin/artikel"],
  ["curdev", "/admin/elearning"],
  ["cm", "/admin/form-builder"],
  ["guest", "/admin/elearning"],
];

function getRestrictedAdminHome(roles: string[]): string | null {
  const found = RESTRICTED_ADMIN_HOME.find(([role]) => roles.includes(role));
  return found ? found[1] : null;
}

export default function RegisterModal({
  isOpen,
  setIsOpen,
  openLogin,
}: {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  openLogin: () => void;
}) {
  const { setCurrentUser } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Di halaman form publik (/form/...) dan daftar event (/event) tetap di
  // halaman yang sama setelah login
  const isPublicFormPage =
    pathname.startsWith("/form/") || pathname === "/event";

  const isElearningDetailPage = pathname.startsWith("/elearning/");
  const isElearningListPage =
    pathname === "/elearning" || pathname === "/elearningfull";

  const returnUrl = isElearningDetailPage
    ? `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`
    : isElearningListPage
      ? "/elearning"
      : pathname === "/aycl" ||
          pathname === "/mentoring" ||
          pathname === "/redeem" ||
          pathname.startsWith("/programs/") ||
          pathname === "/artikel" ||
          pathname.startsWith("/artikel/") ||
          isPublicFormPage
        ? `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`
        : null;

  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // State Register
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [captchaRequired, setCaptchaRequired] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (registerPassword !== registerConfirmPassword) {
      toast.error("Password dan konfirmasi password tidak cocok");
      return;
    }

    // Aturan password: min 8 karakter, huruf besar, huruf kecil, angka, simbol
    if (
      registerPassword.length < 8 ||
      !/^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/.test(
        registerPassword,
      )
    ) {
      toast.error(
        "Password minimal 8 karakter dan harus ada huruf besar, huruf kecil, angka, dan simbol",
      );
      return;
    }

    try {
      setLoading(true);

      if (returnUrl) {
        localStorage.setItem("returnUrl", returnUrl);
      }

      const formData = new FormData();
      formData.append("email", registerEmail);
      formData.append("password", registerPassword);
      formData.append("fullName", fullName);
      formData.append("role", "mentee");

      const res = await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/auth/register`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
            "x-captcha-token": captchaToken,
          },
        },
      );

      const { status, message } = res.data;

      // RESPONS SUCCESS DIBUAT SPESIFIK
      if (status === "new_user") {
        toast.success(
          "Akun berhasil dibuat. Silakan Cek Email Anda dan Lakukan Verifikasi.",
        );
      } else if (status === "role_added") {
        toast.success("Role mentee berhasil ditambahkan ke akun Anda.");
      } else if (status === "role_exists") {
        toast.info("Anda sudah memiliki role mentee pada akun ini.");
      } else {
        toast.success(message || "Berhasil.");
      }

      setIsOpen(false);
    } catch (err: any) {
      console.error(err);
      // Token CAPTCHA hanya sekali pakai
      if (err.response?.data?.captchaRequired) setCaptchaRequired(true);
      setCaptchaToken("");
      setCaptchaKey((k) => k + 1);

      const msg =
        err.response?.data?.message ??
        err.message ??
        "Terjadi kesalahan pada server";

      // HANDLING ERROR LEBIH JELAS
      if (msg === "Incorrect password for existing account") {
        toast.error("Password salah. Tidak bisa menambahkan role.");
      } else if (msg === "Role not found") {
        toast.error("Role tidak valid.");
      } else if (msg.includes("validation")) {
        toast.error("Input tidak valid.");
      } else {
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent
        className="sm:min-w-[360px] md:min-w-[520px] lg:min-w-4xl w-full p-0 overflow-hidden"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <div className="grid md:grid-cols-2 min-h-[440px]">
          {/* Left side - Illustration */}
          <div className="hidden md:flex items-center justify-center bg-white pl-5 pr-0">
            <Image
              src="/assets/auth/ilustration.svg"
              alt="3D Robot Illustration"
              width={320}
              height={320}
              className="w-[85%] h-[85%] object-contain"
            />
          </div>

          {/* Right side - Form */}
          <div className="p-5 relative bg-white flex flex-col justify-center">
            <DialogHeader>
              <DialogTitle>
                <p className="text-xl font-bold text-gray-900 mb-1.5 text-center">
                  Buat Akun
                </p>
                <p className="text-xs text-gray-500 mb-4 text-center">
                  Daftarkan diri Anda untuk mulai belajar
                </p>
              </DialogTitle>
            </DialogHeader>

            <form className="space-y-3" onSubmit={handleRegister}>
              <div>
                <label className="block text-[11px] font-medium text-gray-700 mb-1">
                  Nama Lengkap
                </label>
                <Input
                  type="text"
                  placeholder="Masukkan nama lengkap"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="h-8 text-xs px-2.5 placeholder:text-gray-400 placeholder:text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-gray-700 mb-1">
                  Email
                </label>
                <Input
                  type="email"
                  placeholder="Masukkan email"
                  value={registerEmail}
                  onChange={(e) => setRegisterEmail(e.target.value)}
                  required
                  className="h-8 text-xs px-2.5 placeholder:text-gray-400 placeholder:text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-gray-700 mb-1">
                  Kata Sandi
                </label>
                <div className="relative">
                  <Input
                    type={showRegisterPassword ? "text" : "password"}
                    placeholder="Masukkan kata sandi"
                    value={registerPassword}
                    onChange={(e) => setRegisterPassword(e.target.value)}
                    required
                    className="h-8 text-xs px-2.5 placeholder:text-gray-400 placeholder:text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShowRegisterPassword(!showRegisterPassword)
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                  >
                    {showRegisterPassword ? (
                      <EyeOff className="w-3 h-3" />
                    ) : (
                      <Eye className="w-3 h-3" />
                    )}
                  </button>
                </div>
                <p className="text-[10px] text-gray-400 mt-1">
                  Minimal 8 karakter, harus ada huruf besar, huruf kecil, angka,
                  dan simbol
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-gray-700 mb-1">
                  Konfirmasi Kata Sandi
                </label>
                <div className="relative">
                  <Input
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Konfirmasi kata sandi"
                    value={registerConfirmPassword}
                    onChange={(e) => setRegisterConfirmPassword(e.target.value)}
                    required
                    className="h-8 text-xs px-2.5 placeholder:text-gray-400 placeholder:text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-3 h-3" />
                    ) : (
                      <Eye className="w-3 h-3" />
                    )}
                  </button>
                </div>
              </div>

              {captchaRequired && (
                <Turnstile
                  key={captchaKey}
                  siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
                  onSuccess={setCaptchaToken}
                  onExpire={() => setCaptchaToken("")}
                />
              )}

              <Button
                type="submit"
                disabled={loading || (captchaRequired && !captchaToken)}
                className="w-full bg-[#0CA678] hover:bg-[#08916C] text-white py-1.5 text-xs"
              >
                {loading ? "Mendaftar..." : "Daftar"}
              </Button>

              <div className="text-center text-gray-500 text-xs">atau</div>

              <div className="flex justify-center">
                <div className="w-full max-w-sm">
                  <GoogleLogin
                    onSuccess={async (credentialResponse) => {
                      try {
                        if (returnUrl) {
                          localStorage.setItem("returnUrl", returnUrl);
                        } else {
                          localStorage.removeItem("returnUrl");
                        }

                        await axios.post(
                          `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/auth/google`,
                          {
                            token: credentialResponse.credential,
                          },
                          { withCredentials: true },
                        );

                        // ambil user
                        const me = await axios.get(
                          `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/auth/me`,
                          { withCredentials: true },
                        );

                        const user = me.data?.data;

                        if (!user) throw new Error("Gagal mengambil user");

                        setCurrentUser(user);

                        const roles: string[] = (user?.userRoles || []).map(
                          (r: any) => r?.role?.roleName?.toLowerCase(),
                        );

                        const adminRoles = ["admin"];
                        const restrictedHome = getRestrictedAdminHome(roles);

                        setIsOpen(false);
                        toast.success("Login Google berhasil");

                        // 🔥 Sama seperti di LoginModal — kasih tahu
                        // SubscriptionStatusBanner untuk fetch ulang.
                        window.dispatchEvent(
                          new Event("elearning-subscription:refresh"),
                        );

                        const savedReturnUrl =
                          localStorage.getItem("returnUrl");

                        if (isPublicFormPage) {
                          // Tetap di halaman form; returnUrl tidak dipakai
                          localStorage.removeItem("returnUrl");
                        } else if (restrictedHome) {
                          router.push(restrictedHome);
                        } else if (roles.some((r) => adminRoles.includes(r))) {
                          router.push("/admin");
                        } else if (roles.includes("mentor")) {
                          router.push("/dashboard/mentor");
                        } else {
                          if (savedReturnUrl) {
                            router.push(savedReturnUrl);
                            localStorage.removeItem("returnUrl");
                          } else {
                            router.push("/");
                          }
                        }
                      } catch (err) {
                        console.error(err);
                        toast.error("Login Google gagal");
                      }
                    }}
                  />
                </div>
              </div>

              <p className="text-xs text-gray-500 text-center mt-1">
                Sudah punya akun?{" "}
                <button
                  onClick={() => {
                    setIsOpen(false);
                    openLogin();
                  }}
                  className="text-[#0CA678] hover:underline font-medium"
                >
                  Masuk
                </button>
              </p>
            </form>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}