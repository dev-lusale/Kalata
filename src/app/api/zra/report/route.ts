import { audit, requireApi } from "@/server/auth";
import { breakdown, monthlyTrend } from "@/server/zra";

const csv = (rows: (string | number)[][]) => rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");

export async function GET(req: Request) {
  const s = await requireApi(["zra", "admin"]);
  if (s instanceof Response) return s;
  const type = new URL(req.url).searchParams.get("type") ?? "monthly";
  let body: string;
  if (type === "province" || type === "category") {
    const rows = await breakdown(type);
    body = csv([[type, "registered_traders", "active_traders_30d", "confirmed_revenue_ytd_zmw", "recorded_sales_30d_zmw"], ...rows.map((r) => [r.key, r.traders, r.active, r.revenue.toFixed(2), r.turnover30.toFixed(2)])]);
  } else {
    const rows = await monthlyTrend(12);
    body = csv([["month", "confirmed_revenue_zmw", "paying_traders", "new_registrations"], ...rows.map((r) => [r.m, r.revenue.toFixed(2), r.payers, r.registrations])]);
  }
  await audit(s, "zra.report_download", type);
  const note = s.demo ? "# Kalata demo data - simulated, not real tax revenue\r\n" : "";
  return new Response(note + body, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="kalata-${type}-report-${new Date().toISOString().slice(0, 10)}.csv"` },
  });
}
