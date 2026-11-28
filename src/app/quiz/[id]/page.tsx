import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { aiAvailable } from "@/lib/ai";
import { getAccess, paymentsMode } from "@/lib/billing";
import { getExam } from "@/lib/exams";
import { googleConfigured } from "@/lib/google";
import { discountedCents, hadOffer, money, OFFER_HOURS, OFFER_PERCENT } from "@/lib/offers";
import { PASS_PRICE_CENTS } from "@/lib/exams";
import { QuizPlayer, type QuizPlayerProps } from "@/components/QuizPlayer";
import { query } from "@/lib/db";
import { flagsFor } from "@/lib/flags";
import { ensureBank, feedbackFor, getQuestion, toPublic } from "@/lib/questions";
import { deadlineOf, isDeferred, isExpired, loadOwnedSession, resumeSession, sessionAttempts, sessionLabel } from "@/lib/quiz";

export const metadata: Metadata = { title: "Practice", robots: { index: false } };

export default async function QuizPage({ params, searchParams }: PageProps<"/quiz/[id]">) {
  await ensureBank();
  const { id } = await params;
  const loaded = await loadOwnedSession(id);
  if (!loaded) notFound();
  const { owner } = loaded;
  const session = await resumeSession(loaded.session);
  if (session.finished_at) redirect(`/results/${id}`);
  if (isExpired(session)) {
    await query(`update quiz_sessions set finished_at = now() where id = $1 and finished_at is null`, [id]);
    redirect(`/results/${id}`);
  }

  const questions = session.question_ids.map(getQuestion).filter((q) => !!q);
  const initial: QuizPlayerProps["initial"] = {};
  for (const a of await sessionAttempts(id)) {
    const q = getQuestion(a.question_id);
    if (q) initial[q.id] = isDeferred(session) ? { picks: a.picks } : { picks: a.picks, feedback: feedbackFor(q, a.picks) };
  }

  const passActive = !!owner.userId && (await getAccess(owner.userId, session.exam)).active;
  // Free trial: the sign-up and half-price pop-ups (the offer is once per person, and not for pass holders).
  const examInfo = getExam(session.exam);
  const trialOffer = session.mode === "trial" && examInfo ? {
    exam: session.exam, examCode: examInfo.code, percent: OFFER_PERCENT,
    price: money(discountedCents()), fullPrice: money(PASS_PRICE_CENTS),
    reserve: paymentsMode === "waitlist", hours: OFFER_HOURS, google: googleConfigured,
    eligible: !passActive && !(owner.userId && (await hadOffer(owner.userId))),
  } : undefined;
  const inSession = new Set(session.question_ids);
  const flagged = (await flagsFor(owner, session.exam)).map((f) => f.question_id).filter((qid) => inSession.has(qid));

  return (
    <QuizPlayer
      sessionId={id}
      mode={session.mode}
      questions={questions.map((q) => toPublic(q, id))}
      initialFlags={flagged}
      initial={initial}
      deadline={deadlineOf(session)}
      deferred={isDeferred(session)}
      overtime={!!session.overtime}
      label={sessionLabel(session)}
      canSave={!!owner.userId && session.mode !== "trial" && passActive}
      startAt={typeof (await searchParams).q === "string" ? ((await searchParams).q as string) : undefined}
      trialOffer={trialOffer}
      sheetAccess={!owner.userId ? "signed-out" : passActive ? "ok" : "no-pass"}
      signedIn={!!owner.userId}
      examCode={getExam(session.exam)?.code ?? session.exam.toUpperCase()}
      waitlist={paymentsMode === "waitlist"}
      tutor={aiAvailable}
    />
  );
}
