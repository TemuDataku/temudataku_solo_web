// Rekening baru baru boleh dipakai menarik dana setelah masa tunggu.
// Dihitung dari createdAt, jadi tidak perlu kolom database baru.
const coolingHours = () => {
  const h = Number(process.env.WITHDRAWAL_METHOD_COOLING_HOURS);
  return Number.isFinite(h) && h >= 0 ? h : 12;
};

export const getUsableAt = (createdAt: Date) =>
  new Date(createdAt.getTime() + coolingHours() * 3600_000);

export const getCoolingStatus = (createdAt: Date) => {
  const usableAt = getUsableAt(createdAt);
  const ready = usableAt.getTime() <= Date.now();
  const when = usableAt.toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  return {
    ready,
    usableAt,
    message: `Rekening baru bisa dipakai menarik dana setelah ${when} WIB (masa tunggu ${coolingHours()} jam untuk keamanan).`,
  };
};