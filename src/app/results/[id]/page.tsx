import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { SessionFlagButton } from "@/components/FlagButton";
import { ReportQuestion } from "@/components/ReportQuestion";
import { MiaPose } from "@/components/Mia";
import { Tutor } from "@/components/Tutor";
import { MiaReview } from "@/components/MiaReview";
import { deepDive } from "@/lib/deepdive";
import { DOMAIN_LABEL, ExplanationPanel, OptionList, QuestionMeta, QuestionText } from "@/components/QuestionParts";
import { aiAvailable } from "@/lib/ai";
import { getAccess, paymentsMode } from "@/lib/billing";
import { getExam, PASS_DAYS, PASS_PRICE_CENTS, WEEKLY_FREE_QUESTIONS } from "@/lib/exams";
import { ensureBank, feedbackFor, getQuestion, toPublic } from "@/lib/questions";
import { flagsFor } from "@/lib/flags";
import { deadlineOf, isDeferred, loadOwnedSession, sessionAttempts, sessionLabel } from "@/lib/quiz";
import { studySheet } from "@/lib/studysheet";
import { serviceTag } from "@/lib/serviceTags";
import { freeAllowance } from "@/lib/freeQuota";
import { googleConfigured } from "@/lib/google";
import { FreeNext, type SessionService, type WeakService } from "@/components/FreeNext";

export const metadata: Metadata = { title: "Results", robots: { index: false } };

export default async function ResultsPage({ params, searchParams }: PageProps<"/results/[id]">) {
  await ensureBank();
  const { id } = await params;
  // Coming back from the study sheet: reopen the question the learner saved from.
  const reopen = (await searchParams).open;
  const loaded = await loadOwnedSession(id);
  if (!loaded) notFound();
  const { session, owner } = loaded;
  const attempts = await sessionAttempts(id);
  if (!session.finished_at && isDeferred(session)) redirect(`/quiz/${id}`);
  const exam = getExam(session.exam)!;
  const access = await getAccess(owner.userId, session.exam);
  const flagged = new Set((await flagsFor(owner, session.exam)).map((f) => f.question_id));

  const byQ = new Map(attempts.map((a) => [a.question_id, a]));
  const items = session.question_ids.map((qid) => ({ q: getQuestion(qid)!, a: byQ.get(qid) })).filter((x) => x.q);
  const answered = items.filter((x) => x.a);
  const correct = answered.filter((x) => x.a!.correct).length;
  const total = isDeferred(session) ? items.length : answered.length;
  const pct = total ? correct / total : 0;
  const scaled = Math.round(100 + 900 * pct);
  const avgSec = answered.length ? Math.round(answered.reduce((s, x) => s + (x.a!.time_ms ?? 0), 0) / answered.length / 1000) : 0;

  const domains = exam.domains.map((d) => {
    const rows = answered.filter((x) => x.q.domain === d.id);
    return { ...d, n: rows.length, ok: rows.filter((x) => x.a!.correct).length };
  }).filter((d) => d.n > 0);

  const sessionTopics = new Set(answered.map((x) => x.q.topic));
  const sheet = (await studySheet(owner, session.exam)).filter((t) => sessionTopics.has(t.topic));
  const newTopics = sheet.filter((t) => t.firstSessionId === id).length;
  const missedQs = answered.filter((x) => !x.a!.correct).map((x) => x.q);
  if (isDeferred(session)) missedQs.push(...items.filter((x) => !x.a).map((x) => x.q));
  const dive = deepDive(missedQs);

  const deadline = deadlineOf(session);
  const overtimeMin = session.overtime && deadline && session.finished_at ? Math.max(0, Math.ceil((new Date(session.finished_at).getTime() - deadline) / 60000)) : 0;
  // Without a pass: this session's services and the ones to fix first (most missed), for the free-account prompt.
  const services: SessionService[] = [];
  const weak: WeakService[] = [];
  if (!access.active) {
    const bySvc = new Map<string, SessionService>();
    for (const x of answered) {
      const name = serviceTag(session.exam, x.q).main;
      const v = bySvc.get(name) ?? { name, right: 0, total: 0 };
      v.total++;
      if (x.a!.correct) v.right++;
      bySvc.set(name, v);
    }
    services.push(...[...bySvc.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)));
    const missedBy = new Map<string, WeakService>();
    for (const q of missedQs) {
      const name = serviceTag(session.exam, q).main;
      const w = missedBy.get(name) ?? { name, missed: 0, tip: q.explanation.examTip ?? "" };
      w.missed++;
      missedBy.set(name, w);
    }
    weak.push(...[...missedBy.values()].sort((a, b) => b.missed - a.missed || a.name.localeCompare(b.name)).slice(0, 3));
  }
  const allowance = !access.active && owner.userId ? await freeAllowance(owner, session.exam) : null;
  const passLabel = paymentsMode === "waitlist" ? "Get notified when passes launch" : `Unlock ${exam.code}: ${PASS_DAYS} days for $${(PASS_PRICE_CENTS / 100).toFixed(2)}`;

  const ordered = [...items].sort((x, y) => Number(x.a?.correct ?? false) - Number(y.a?.correct ?? false));

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <p className="eyebrow">{exam.code} · {sessionLabel(session)} results</p>
      <div className="mt-3 grid gap-5 md:grid-cols-[auto_1fr] md:items-center">
        <div className="grid h-36 w-36 place-items-center rounded-full" style={{ background: `conic-gradient(var(--brand) ${pct * 360}deg, var(--line) 0)` }}>
          <div className="grid h-28 w-28 place-items-center rounded-full bg-bg text-center">
            <div><b className="block text-3xl">{Math.round(pct * 100)}%</b><span className="text-xs text-muted">{correct}/{total} correct</span></div>
          </div>
        </div>
        <div>
          {session.mode === "exam" ? (
            <>
              <h1 className="text-3xl font-extrabold">Estimated score: {scaled} <span className="text-lg font-bold text-muted">/ 1000</span></h1>
              <p className={`mt-1 font-bold ${scaled >= exam.passingScaled ? "text-ok" : "text-bad"}`}>
                {scaled >= exam.passingScaled ? "Above" : "Below"} the {exam.passingScaled} passing line
              </p>
              <p className="mt-1 text-sm text-muted">A practice estimate, not an official score. AWS scales scores across exam versions.</p>
            </>
          ) : (
            <h1 className="text-3xl font-extrabold">{pct >= 0.8 ? "Excellent work." : pct >= 0.6 ? "Solid progress." : "Good start. Now close the gaps."}</h1>
          )}
          <p className="mt-2 text-soft">Average time per question: {avgSec}s{session.time_limit_sec ? ` (the real exam allows about ${Math.round((exam.examMinutes * 60) / exam.examQuestions)}s)` : ""}.</p>
          {overtimeMin > 0 && <p className="mt-1 text-sm font-semibold text-warn">⏱️ Finished {overtimeMin} min over your {Math.round(session.time_limit_sec! / 60)}-minute timer.</p>}
        </div>
      </div>

      {domains.length > 0 && (
        <div className="card mt-8 p-5">
          <h2 className="font-extrabold">By exam domain</h2>
          <div className="mt-4 space-y-3">
            {domains.map((d) => (
              <div key={d.id}>
                <div className="flex justify-between text-sm"><span className="font-semibold">{DOMAIN_LABEL[d.id]}</span><span className="text-muted">{d.ok}/{d.n}</span></div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand" style={{ width: `${(d.ok / d.n) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </div>
      )}

      {answered.length > 0 && (
        <section className="card mt-8 p-5" aria-labelledby="mia-review">
          <div className="flex gap-4">
            <MiaPose pose="reviewing" height={72} className="shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-brand">Your AI tutor</p>
              <h2 id="mia-review" className="font-extrabold">Mia reviewed your results</h2>
              {aiAvailable && <MiaReview sessionId={id} />}
            </div>
          </div>

          {dive.length > 0 ? (
            <div className="mt-5 border-t border-line pt-4">
              <h3 className="font-extrabold">Deep dive these topics</h3>
              <p className="text-sm text-soft">What you missed, most missed first, with what to read for each.</p>
              <ul className="mt-3 grid gap-3">
                {dive.map((t) => (
                  <li key={t.topic} className="rounded-xl border border-line bg-surface px-4 py-3">
                    <p className="font-bold">{t.topic} <span className="text-sm font-normal text-muted">· missed {t.missed}</span></p>
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                      {t.pages.map((p) => (
                        <Link key={p.href} href={p.href} className="font-semibold text-brand hover:underline">{p.kind === "service" ? `${p.label} cheat sheet` : p.label}</Link>
                      ))}
                      {t.docs.map((d) => (
                        <a key={d.url} href={d.url} target="_blank" rel="noopener noreferrer" className="text-soft hover:text-ink hover:underline">AWS docs: {d.title} ↗</a>
                      ))}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="mt-4 border-t border-line pt-4 text-sm text-soft">You didn&apos;t miss anything this time. Your Weak Spot Report shows your weakest topics overall.</p>
          )}

          {sheet.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-2 px-4 py-3">
              <p className="min-w-0 flex-1 text-sm text-soft">
                <b className="text-ink">{access.active ? "Added to your Weak Spot Report" : "🔒 Ready for your full Weak Spot Report"}:</b>{" "}
                {newTopics ? `${newTopics} new concept${newTopics === 1 ? "" : "s"}` : "no new concepts"}{sheet.length > newTopics ? `, ${sheet.length - newTopics} updated` : ""}. Ask Mia to explain any of them further.
              </p>
              <Link className="btn-primary" href={`/study/${session.exam}?back=${encodeURIComponent(`/results/${id}`)}`}>{access.active ? "Open your report" : "See your full report"}</Link>
            </div>
          )}
        </section>
      )}

      {!access.active ? (
        <FreeNext sessionId={id} exam={session.exam} examCode={exam.code} signedIn={!!owner.userId} google={googleConfigured}
          allowance={allowance} weak={weak} services={services} passLabel={passLabel} weeklyCount={WEEKLY_FREE_QUESTIONS} />
      ) : (
        <div className="mt-8 flex flex-wrap gap-3">
          <Link className="btn-primary" href={`/practice/${session.exam}`}>Start another session</Link>
          <Link className="btn-ghost" href="/dashboard">View analytics</Link>
        </div>
      )}

      <h2 className="mt-12 text-2xl font-extrabold">Review every question</h2>
      <p className="mt-1 text-soft">Mistakes are listed first. Open any question for the full reasoning, and flag the ones you&apos;re unsure about so they come back in review.</p>
      <div className="mt-5 space-y-3">
        {ordered.map(({ q, a }, i) => {
          const pub = toPublic(q, id);
          const fb = a || access.active ? feedbackFor(q, a?.picks ?? []) : null;
          return (
            <details key={q.id} id={`q-${q.id}`} className="card group scroll-mt-4 p-5" open={q.id === reopen || (!reopen && i === 0 && !a?.correct)}>
              <summary className="flex cursor-pointer list-none items-start gap-3">
                <span className={`pill mt-0.5 shrink-0 ${!a ? "bg-surface-2 text-muted" : a.correct ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad"}`}>
                  {!a ? "Skipped" : a.correct ? "Correct" : "Missed"}
                </span>
                <span className="flex-1 font-semibold leading-snug">{q.prompt} <span className="font-normal text-muted">· {q.topic}</span></span>
                {flagged.has(q.id) && <span className="pill shrink-0 bg-warn-soft text-warn" aria-label="Flagged">🚩</span>}
              </summary>
              <div className="mt-4 border-t border-line pt-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <QuestionMeta q={pub} />
                  <SessionFlagButton sessionId={id} questionId={q.id} initial={flagged.has(q.id)} />
                </div>
                <QuestionText q={pub} />
                {a || access.active ? (
                  <>
                    <div className="mt-4"><OptionList q={pub} picks={a?.picks ?? []} feedback={fb} /></div>
                    {a && aiAvailable && <Tutor sessionId={id} questionId={q.id} answered sheetAccess={!owner.userId ? "signed-out" : access.active ? "ok" : "no-pass"} backHref={`/results/${id}?open=${encodeURIComponent(q.id)}#q-${q.id}`} />}
                    <ExplanationPanel feedback={fb!} />
                    <ReportQuestion questionId={q.id} />
                  </>
                ) : (
                  <p className="mt-4 rounded-xl bg-surface-2 px-4 py-3 text-sm text-soft">You skipped this one. Answer it in a session to unlock its explanation.</p>
                )}
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
