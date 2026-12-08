export const kwacha = (n: number, opts: { decimals?: boolean } = {}) =>
  `K${Number(n || 0).toLocaleString("en-ZM", { minimumFractionDigits: opts.decimals ? 2 : 0, maximumFractionDigits: opts.decimals ? 2 : 0 })}`;

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lusaka" });

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lusaka" });

export const monthLabel = (ym: string) => new Date(`${ym}-01T12:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "2-digit" });

export const txLabel: Record<string, string> = { contribution: "Tax Pot saving", tax_payment: "Tax payment to ZRA", withdrawal: "Withdrawal from Tax Pot" };
export const statusLabel: Record<string, string> = { pending: "Awaiting confirmation", confirmed: "Confirmed", failed: "Failed", cancelled: "Cancelled" };

/** Accepts 097…, 26097…, +26097… → +26097XXXXXXX (Zambian mobile). */
export function normalizePhone(input: string): string | null {
  const d = input.replace(/\D/g, "");
  let n = d;
  if (n.startsWith("260")) n = n.slice(3);
  if (n.startsWith("0")) n = n.slice(1);
  if (!/^(7|9)\d{8}$/.test(n)) return null;
  return `+260${n}`;
}
