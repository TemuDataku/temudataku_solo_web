"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import axios from "axios";
import { Turnstile } from "@marsidev/react-turnstile";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { GoogleLogin } from "@react-oauth/google";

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

export default function LoginModal({
  isOpen,
  setIsOpen,
  openRegister,
}: {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  openRegister: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Di halaman form publik (/form/...) dan daftar event (/event) tetap di
  // halaman yang sama setelah login, apa pun rolenya.
  const isPublicFormPage =
    pathname.startsWith("/form/") || pathname === "/event";

  const isElearningDetailPage = pathname.startsWith("/elearning/");
  const isElearningListPage =
    pathname === "/elearning" || pathname === "/elearningfull";

  const returnUrl = isElearningDetailPage
    ? `${pathname}${searchParams.toString() ? `?${searchParams}` : ""}`
    : isElearningListPage
      ? "/elearning"
      : pathname === "/aycl" ||
          pathname === "/mentoring" ||
          pathname === "/redeem" ||
          pathname.startsWith("/programs/") ||
          pathname === "/artikel" ||
          pathname.startsWith("/artikel/")
        ? `${pathname}${searchParams.toString() ? `?${searchParams}` : ""}`
        : null;

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const [captchaRequired, setCaptchaRequired] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);

  const router = useRouter();
  const { setCurrentUser } = useAuth();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // 1. Login → server kasih cookie
      await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/auth/login`,
        { email, password },
        {
          withCredentials: true,
          headers: { "x-captcha-token": captchaToken },
        },
      );

      // 2. Fetch user detail dari /me
      const me = await axios.get(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/auth/me`,
        { withCredentials: true },
      );
      const user = me.data?.data;

      if (!user) throw new Error("Gagal mengambil data user");

      // 3. Simpan ke context
      setCurrentUser(user);

      // 4. Redirect sesuai role
      const roles: string[] = (user?.userRoles || []).map((r: any) =>
        r?.role?.roleName?.toLowerCase(),
      );

      const adminRoles = ["admin"];
      // Tujuan khusus role restricted (cw/curdev/cm/guest), null kalau bukan
      const restrictedHome = getRestrictedAdminHome(roles);

      setCurrentUser(user);
      setIsOpen(false);
      toast.success("Login berhasil, selamat datang kembali!");

      // 🔥 Kasih tahu komponen lain (mis. SubscriptionStatusBanner) untuk
      // fetch ulang, karena kalau redirect-nya ke path yang sama komponen
      // tidak akan remount otomatis.
      window.dispatchEvent(new Event("elearning-subscription:refresh"));

      setTimeout(() => {
        // 🔥 TAMBAHAN: role CW → langsung ke /admin/artikel. Dicek PALING
        // AWAL supaya kalaupun user kebetulan juga punya role restricted
        // lain (guest/curdev/cm), CW tetap menang.
        if (isPublicFormPage) {
          // Tetap di halaman form; halaman form memuat ulang dirinya sendiri
          // begitu user login (lewat AuthContext).
        } else if (restrictedHome) {
          // cw → /admin/artikel, curdev/guest → /admin/elearning,
          // cm → /admin/form-builder
          router.push(restrictedHome);
        } else if (roles.some((r) => adminRoles.includes(r))) {
          router.push("/admin");
        } else if (roles.includes("mentor")) {
          router.push("/dashboard/mentor");
        } else {
          if (returnUrl) {
            router.push(returnUrl);
          } else {
            router.push("/");
          }
        }
      }, 100);
    } catch (err: any) {
      console.error("Login error:", err);
      // Token CAPTCHA hanya sekali pakai
      if (err.response?.data?.captchaRequired) setCaptchaRequired(true);
      setCaptchaToken("");
      setCaptchaKey((k) => k + 1);

      let msg =
        err.response?.data?.message ||
        err.message ||
        "Login gagal, periksa kembali email & password";

      if (
        msg.toLowerCase().includes("invalid credentials") ||
        msg.toLowerCase().includes("unauthorized") ||
        msg.toLowerCase().includes("validation error")
      ) {
        msg = "Email atau password salah";
      }

      toast.error(msg);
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
              className="w-[95%] h-[85%] object-contain"
            />
          </div>

          {/* Right side - Form */}
          <div className="p-5 relative bg-white flex flex-col justify-center">
            <DialogHeader>
              <DialogTitle>
                <p className="text-xl font-bold text-gray-900 mb-1.5 text-center">
                  Masuk
                </p>
                <p className="text-xs text-gray-500 mb-4 text-center">
                  Selamat datang kembali!!
                </p>
              </DialogTitle>
            </DialogHeader>

            <form className="space-y-4" onSubmit={handleLogin}>
              {/* Email */}
              <div>
                <label className="block text-[11px] font-medium text-gray-700 mb-1">
                  Email
                </label>
                <Input
                  type="email"
                  placeholder="Masukkan email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="h-8 text-xs px-2.5 placeholder:text-gray-400 placeholder:text-xs"
                />
              </div>

              {/* Password */}
              <div>
                <label className="block text-[11px] font-medium text-gray-700 mb-1">
                  Kata Sandi
                </label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="Masukkan kata sandi"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="h-8 text-xs px-2.5 pr-9 placeholder:text-gray-400 placeholder:text-xs border border-gray-300 focus:border-[#0CA678] focus:ring-1 focus:ring-[#0CA678] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                  >
                    {showPassword ? (
                      <EyeOff className="w-3 h-3" />
                    ) : (
                      <Eye className="w-3 h-3" />
                    )}
                  </button>
                </div>
              </div>

              {/* Ingat saya + Lupa password */}
              <div className="flex items-center justify-between">
                <label className="flex items-center space-x-2 text-xs text-gray-600">
                  <input
                    type="checkbox"
                    className="rounded border-gray-300 text-[#0CA678]"
                  />
                  <span>Ingat Saya</span>
                </label>
                <Link
                  href="/send-email"
                  className="text-[11px] text-emerald-600 hover:underline"
                >
                  Lupa kata sandi?
                </Link>
              </div>

{captchaRequired && (
                <Turnstile
                  key={captchaKey}
                  siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
                  onSuccess={setCaptchaToken}
                  onExpire={() => setCaptchaToken("")}
                />
              )}

              {/* Button submit */}
              <Button
                type="submit"
                disabled={loading || (captchaRequired && !captchaToken)}
                className="w-full bg-[#0CA678] hover:bg-[#08916C] text-white py-1.5 text-xs"
              >
                {loading ? "Memproses..." : "Masuk"}
              </Button>

              <div className="text-center text-gray-500 text-xs">atau</div>

              {/* Google login */}
              <div className="flex justify-center">
                <div className="w-full max-w-sm">
                  <GoogleLogin
                    onSuccess={async (credentialResponse) => {
                      try {
                        await axios.post(
                          `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/auth/google`,
                          {
                            token: credentialResponse.credential,
                          },
                          { withCredentials: true },
                        );

                        // ambil data user
                        const me = await axios.get(
                          `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/auth/me`,
                          { withCredentials: true },
                        );

                        const user = me.data?.data;

                        setCurrentUser(user);

                        const roles: string[] = (user?.userRoles || []).map(
                          (r: any) => r?.role?.roleName?.toLowerCase(),
                        );

                        const adminRoles = ["admin"];
                        const restrictedHome = getRestrictedAdminHome(roles);

                        setIsOpen(false);
                        toast.success("Login Google berhasil");

                        // 🔥 Sama seperti login manual — kasih tahu
                        // SubscriptionStatusBanner (dan komponen lain yang
                        // relevan) untuk fetch ulang.
                        window.dispatchEvent(
                          new Event("elearning-subscription:refresh"),
                        );

                        // 🔥 TAMBAHAN: role CW → /admin/artikel, dicek
                        // paling awal (menang dibanding restrictedRoles lain).
                        if (isPublicFormPage) {
                          // Tetap di halaman form (lihat catatan di login manual)
                        } else if (restrictedHome) {
                          router.push(restrictedHome);
                        } else if (roles.some((r) => adminRoles.includes(r))) {
                          router.push("/admin");
                        } else if (roles.includes("mentor")) {
                          router.push("/dashboard/mentor");
                        } else {
                          if (returnUrl) {
                            router.push(returnUrl);
                          } else {
                            router.push("/");
                          }
                        }
                      } catch (err) {
                        console.error(err);
                        toast.error("Login Google gagal");
                      }
                    }}
                    onError={() => toast.error("Login Google gagal")}
                  />
                </div>
              </div>

              <p className="text-xs text-gray-500 text-center mt-1">
                Belum punya akun?{" "}
                <button
                  onClick={() => {
                    setIsOpen(false);
                    openRegister();
                  }}
                  className="text-[#0CA678] hover:underline font-medium"
                >
                  Daftar
                </button>
              </p>
            </form>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}