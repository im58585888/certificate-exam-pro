import "server-only";
import type { Owner } from "./auth";
import { one } from "./db";
import { answeredCount } from "./engine";
import { FREE_TRIAL_QUESTIONS, WEEKLY_FREE_QUESTIONS } from "./exams";

// Free questions without a pass: the one-time trial (anyone, no account), then, with a free account, a few new
// questions every week per exam. Weeks start Monday 00:00 UTC. The trial's questions never count against a week.

export interface FreeAllowance {
  /** "trial" while the one-time trial lasts, "weekly" for free accounts after it, "none" for visitors without an account. */
  phase: "trial" | "weekly" | "none";
  left: number;
  /** When the weekly allowance refills (weekly phase only). */
  resets: Date | null;
}

export function weekStart(now = new Date()): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d;
}

/** New questions a free account answered this week, not counting the first FREE_TRIAL_QUESTIONS it ever answered. */
async function weeklyUsed(userId: string, exam: string, since: Date): Promise<number> {
  const row = await one<{ n: number }>(
    `with firsts as (select question_id, min(created_at) as t from attempts where exam = $1 and user_id = $2 group by question_id),
          ranked as (select t, row_number() over (order by t) as r from firsts)
     select count(*)::int as n from ranked where r > $3 and t >= $4`,
    [exam, userId, FREE_TRIAL_QUESTIONS, since.toISOString()],
  );
  return row?.n ?? 0;
}

export async function freeAllowance(owner: Owner, exam: string): Promise<FreeAllowance> {
  const answered = await answeredCount(owner, exam);
  if (answered < FREE_TRIAL_QUESTIONS) return { phase: "trial", left: FREE_TRIAL_QUESTIONS - answered, resets: null };
  if (!owner.userId) return { phase: "none", left: 0, resets: null };
  const start = weekStart();
  const resets = new Date(start.getTime() + 7 * 86400_000);
  return { phase: "weekly", left: Math.max(0, WEEKLY_FREE_QUESTIONS - (await weeklyUsed(owner.userId, exam, start))), resets };
}

export const resetDay = (d: Date) => d.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
