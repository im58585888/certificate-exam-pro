import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { startQuizAction } from "../../actions";
import { PracticeSetup } from "@/components/PracticeSetup";
import { DUE, FLAGGED, QUEUED, SEEN, type SetupRow } from "@/lib/setupRows";
import { areaOf, areasFor } from "@/lib/areas";
import { currentOwner, getUser } from "@/lib/auth";
import { getAccess } from "@/lib/billing";
import { answeredCount, attemptsFor, dueIds, reviewQueue } from "@/lib/engine";
import { FREE_TRIAL_QUESTIONS, getExam, WEEKLY_FREE_QUESTIONS } from "@/lib/exams";
import { freeAllowance } from "@/lib/freeQuota";
import { flagsFor } from "@/lib/flags";
import { ensureBank, questionsFor } from "@/lib/questions";
import { serviceTag } from "@/lib/serviceTags";
import { JsonLd } from "@/components/JsonLd";
import { examDescription, examProduct, examTitle, graph } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/practice/[exam]">): Promise<Metadata> {
  const exam = getExam((await params).exam);
  if (!exam) return { title: "Practice" };
  await ensureBank();
  const description = examDescription(exam, questionsFor(exam.slug).length);
  return { title: examTitle(exam), description, alternates: { canonical: `/practice/${exam.slug}` }, openGraph: { title: examTitle(exam), description } };
}

function ModeCard({ title, body, locked, children }: { title: string; body: string; locked?: boolean; children: React.ReactNode }) {
  return (
    <div className={`card flex flex-col p-6 ${locked ? "opacity-75" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">{title}</h2>
        {locked && <span className="pill bg-surface-2 text-muted">🔒 Pass</span>}
      </div>
      <p className="mt-1.5 flex-1 text-soft">{body}</p>
      <div className="mt-5">{children}</div>
    </div>
  );
}

export default async function PracticeHub({ params, searchParams }: PageProps<"/practice/[exam]">) {
  await ensureBank();
  const { exam: slug } = await params;
  const { empty, domain, service, src } = await searchParams;
  const exam = getExam(slug);
  if (!exam) notFound();
  const user = await getUser();
  const access = await getAccess(user?.id, slug);
  const owner = await currentOwner();
  const attempts = owner ? await attemptsFor(owner, slug) : [];
  const used = owner ? await answeredCount(owner, slug) : 0;
  const free = owner ? await freeAllowance(owner, slug) : { phase: "trial" as const, left: FREE_TRIAL_QUESTIONS, resets: null };
  const flags = owner ? await flagsFor(owner, slug) : [];
  const queue = reviewQueue(attempts, flags);

  const questions = questionsFor(slug);
  const bank = questions.length;

  // One compact row per question so the setup card can count any mix of filters live.
  const seen = new Set(attempts.map((a) => a.question_id));
  const queued = new Set(queue.map((r) => r.questionId));
  const due = dueIds(queue);
  const flaggedIds = new Set(flags.map((f) => f.question_id));
  const rows: SetupRow[] = questions.map((q) => {
    const t = serviceTag(slug, q);
    const bits = (seen.has(q.id) ? SEEN : 0) | (queued.has(q.id) ? QUEUED : 0) | (due.has(q.id) ? DUE : 0) | (flaggedIds.has(q.id) ? FLAGGED : 0);
    return [t.main, t.second ?? "", t.mainCategory, t.secondCategory ?? "", q.domain, q.difficulty, areaOf(slug, q.topic), bits];
  });
  const list = (v: string | string[] | undefined) => (typeof v === "string" ? [v] : v ?? []);
  const preset = domain || service || src
    ? { domains: list(domain).filter((d) => exam.domains.some((x) => x.id === d)), services: list(service), src: src === "mistakes" ? "mistakes" as const : src === "flagged" ? "flagged" as const : undefined }
    : undefined;
  const liveFlags = questions.filter((q) => flaggedIds.has(q.id)).length;
  const unlock = <Link className="btn-ghost w-full" href={user ? "/pricing" : "/register?next=/pricing"}>Unlock with a pass</Link>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <JsonLd data={graph(examProduct(exam, bank))} />
      <p className="eyebrow">{exam.vendor} · {exam.code}</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{exam.name}</h1>
      <p className="mt-2 text-soft">{bank} questions · {exam.examQuestions}-question exam in {exam.examMinutes} minutes · passing score {exam.passingScaled}/1000</p>
      {empty && <p className="mt-4 rounded-xl bg-warn-soft px-4 py-3 font-semibold text-warn">Nothing to review yet. Missed questions will appear here after you practice.</p>}

      {owner && attempts.length > 0 && (
        <section className="mt-6 grid gap-3 sm:grid-cols-3" aria-label="Smart practice summary">
          <div className="card p-4"><p className="text-2xl font-extrabold">{bank - seen.size}</p><p className="text-sm text-soft">questions you haven&apos;t seen yet. Practice sets serve these first, so scores reflect understanding, not memory.</p></div>
          <div className="card p-4"><p className="text-2xl font-extrabold">{queue.length}</p><p className="text-sm text-soft">mistakes and flags to retry, answered fresh (the answer stays hidden until you choose).</p></div>
          <div className="card p-4"><p className="text-2xl font-extrabold">{liveFlags}</p><p className="text-sm text-soft">flagged as weak. Flag any question with 🚩, even ones you got right.</p></div>
        </section>
      )}

      {access.active ? (
        <section className="card mt-8 max-w-4xl p-5 md:p-7" aria-labelledby="setup-title">
          <h2 id="setup-title" className="text-xl font-extrabold">Practice set</h2>
          <p className="mt-1 mb-5 text-soft">One place for everything: new questions, your mistakes or your flags, untimed, timed or as the official exam.</p>
          <PracticeSetup exam={{ slug, code: exam.code, questions: exam.examQuestions, minutes: exam.examMinutes, passing: exam.passingScaled }}
            domains={exam.domains.map((d) => ({ id: d.id, label: d.short }))} areas={areasFor(slug)} rows={rows} preset={preset} />
        </section>
      ) : (
        <div className="mt-8 grid items-start gap-5 md:grid-cols-2">
          <ModeCard title={free.phase === "weekly" ? "Free questions" : "Free trial"} body={
            free.phase === "weekly"
              ? (free.left > 0 ? `${free.left} of ${WEEKLY_FREE_QUESTIONS} free questions left this week, with full explanations.` : `You've used this week's ${WEEKLY_FREE_QUESTIONS} free questions. New ones arrive on Monday.`)
              : free.phase === "none"
                ? `You've used your free questions. Create a free account for ${WEEKLY_FREE_QUESTIONS} new questions every week.`
                : `${free.left} of ${FREE_TRIAL_QUESTIONS} free questions left, with full explanations.`}>
            {free.left > 0 ? (
              <form action={startQuizAction}>
                <input type="hidden" name="exam" value={slug} /><input type="hidden" name="mode" value="trial" />
                <button className="btn-primary w-full">{free.phase === "weekly" ? `Practise ${free.left} free` : used ? "Continue free trial" : "Start free trial"}</button>
              </form>
            ) : free.phase === "none" ? (
              <Link className="btn-primary w-full" href={`/register?next=${encodeURIComponent(`/practice/${slug}`)}`}>Create a free account</Link>
            ) : (
              <Link className="btn-primary w-full" href="/pricing">Get unlimited access</Link>
            )}
          </ModeCard>
          <ModeCard title="Practice set" body="Practise by AWS service, exam domain, topic and difficulty. Untimed or against a timer you set, review your mistakes by service, or take the official-length exam." locked>
            {unlock}
          </ModeCard>
        </div>
      )}
    </div>
  );
}
