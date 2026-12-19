import axios from "axios";

// Provider: Fonnte. Ganti isi fungsi ini kalau pindah provider.
export const sendWhatsApp = async (phone: string, message: string) => {
  const token = process.env.WA_API_TOKEN;

  if (!token) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("WA_API_TOKEN belum diisi");
    }
    console.warn(`[WA DEV] ke ${phone}: ${message}`);
    return;
  }

  const { data } = await axios.post(
    "https://api.fonnte.com/send",
    new URLSearchParams({ target: phone, message }),
    { headers: { Authorization: token }, timeout: 10000 },
  );

  if (data?.status !== true) {
    throw new Error(`Fonnte: ${data?.reason ?? "gagal mengirim"}`);
  }
};