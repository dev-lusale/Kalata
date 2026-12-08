import { audit, requireApi } from "@/server/auth";
import { q } from "@/server/db";
import { readJson } from "@/server/validate";

export async function PATCH(req: Request) {
  const s = await requireApi(["trader"]);
  if (s instanceof Response) return s;
  const b = await readJson(req);
  const daily = Number(b.dailyAmount);
  const target = Number(b.monthlyTarget);
  const turnover = b.estMonthlyTurnover === "" || b.estMonthlyTurnover == null ? null : Number(b.estMonthlyTurnover);
  const time = String(b.reminderTime ?? "18:00");
  if (!(daily >= 1 && daily <= 5000)) return Response.json({ error: "Daily amount must be between K1 and K5,000." }, { status: 400 });
  if (!(target >= 1 && target <= 150000)) return Response.json({ error: "Monthly target must be between K1 and K150,000." }, { status: 400 });
  if (turnover !== null && !(turnover >= 0 && turnover <= 1_000_000)) return Response.json({ error: "Check your monthly sales estimate." }, { status: 400 });
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return Response.json({ error: "Choose a reminder time." }, { status: 400 });
  await q(
    `INSERT INTO tax_pots(user_id, daily_amount, monthly_target, est_monthly_turnover, reminders_enabled, reminder_time, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,now())
     ON CONFLICT (user_id) DO UPDATE SET daily_amount=$2, monthly_target=$3, est_monthly_turnover=$4, reminders_enabled=$5, reminder_time=$6, updated_at=now()`,
    [s.sub, daily, target, turnover, b.remindersEnabled !== false, time],
  );
  await audit(s, "taxpot.settings_updated");
  return Response.json({ ok: true });
}
