import { aiAvailable, labChat, spendAllowance } from "@/lib/ai";
import { ensureAnonId, getUser, type Owner } from "@/lib/auth";
import { getAccess, hasLabAccess } from "@/lib/billing";
import { getExam } from "@/lib/exams";
import { LESSON_BY_ID, isFreeLesson } from "@/lib/lab/lessons";
import { fail, LIMIT_MESSAGE, textStream, validTurns } from "../shared";

export const maxDuration = 60;

/** Ask Mia inside a Cloud Lab lesson. The free lesson is open to everyone; the rest need Cloud Lab. Counts against the same daily AI allowance as the tutor. */
export async function POST(req: Request) {
  if (!aiAvailable) return fail(503, "Mia's AI answers aren't available right now.");
  const body = await req.json().catch(() => ({}));
  const turns = validTurns(body.turns);
  const lab = typeof body.lesson === "string" && Object.hasOwn(LESSON_BY_ID, body.lesson) ? LESSON_BY_ID[body.lesson] : null;
  const mode = body.mode === "trouble" ? "trouble" : body.mode === "guided" ? "guided" : null;
  const exam = lab ? getExam(lab.exam) : undefined;
  if (!turns || !lab || !mode || !exam) return fail(400, "Bad request.");
  // The screen summary comes from the client, so it's trimmed and only used to describe what the learner sees.
  const screen = typeof body.context === "string" ? body.context.slice(0, 4000) : "";

  const user = await getUser();
  if (!isFreeLesson(lab.id) && !(await hasLabAccess(user?.id))) return fail(403, "This lesson is part of Cloud Lab.");
  const owner: Owner = user ? { userId: user.id } : { anonId: await ensureAnonId() };
  const access = user ? await getAccess(user.id, exam.slug) : { active: false, admin: false };
  if (!(await spendAllowance(owner, access.active, access.admin))) return fail(429, LIMIT_MESSAGE);
  return textStream(labChat(exam.name, lab.title, lab.environment, mode === "trouble", screen, turns));
}
