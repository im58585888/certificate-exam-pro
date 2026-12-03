import Link from "next/link";
import { startQuizAction } from "@/app/actions";
import type { FreeAllowance } from "@/lib/freeQuota";
import s from "./FreeNext.module.css";

// Mia's Weak Spot Report for a free session (no pass). Signed out: this session's services, with the three to fix first
// and a short study plan behind a one-click sign-up. Signed in with a free account: the three to fix, the study plan,
// this week's free questions, and the pass.

export interface WeakService { name: string; missed: number; tip: string }
export interface SessionService { name: string; right: number; total: number }

const shortName = (n: string) => n.replace(/^(Amazon|AWS) /, "");
const step = (pct: number) => (pct < 25 ? 0 : pct < 50 ? 1 : pct < 70 ? 2 : pct < 85 ? 3 : 4);

function ServiceTiles({ services }: { services: SessionService[] }) {
  if (!services.length) return null;
  return (
    <div className={s.tiles} role="list" aria-label="Your services in this session">
      {services.map((v) => (
        <div key={v.name} role="listitem" className={s.tile} data-step={step((v.right / v.total) * 100)} style={{ flexGrow: v.total }} title={`${v.name}: ${v.right} of ${v.total} right`}>
          <b>{shortName(v.name)}</b><span>{v.right}/{v.total} right</span>
        </div>
      ))}
    </div>
  );
}

function WeakList({ weak }: { weak: WeakService[] }) {
  return (
    <ol className={s.weak}>
      {weak.map((w, i) => (
        <li key={w.name}>
          <span className={s.num}>{i + 1}</span>
          <div><b>{w.name}</b> <span className={s.missed}>· missed {w.missed}</span>{w.tip && <p>{w.tip}</p>}</div>
        </li>
      ))}
    </ol>
  );
}

/** A short study plan built from the services to fix first. */
function StudyPlan({ weak }: { weak: WeakService[] }) {
  if (!weak.length) return null;
  const [first, second] = weak;
  const steps = [
    `Start with ${first.name}: reread its rule above, then the full explanation for each question you missed below.`,
    second ? `Next, ${second.name}: open those questions and ask Mia why the right answer wins.` : "Ask Mia about any answer you weren't sure of, even the ones you got right.",
    "Practise another set. Your report gets sharper with every session.",
  ];
  return (
    <div className={s.plan}>
      <p className={s.planTitle}>Your study plan</p>
      <ol>{steps.map((t) => <li key={t}>{t}</li>)}</ol>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg className={s.g} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 38.2 44 33 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function FreeNext({ sessionId, exam, examCode, signedIn, google, allowance, weak, services, passLabel, weeklyCount }: {
  sessionId: string; exam: string; examCode: string; signedIn: boolean; google: boolean;
  allowance: FreeAllowance | null; weak: WeakService[]; services: SessionService[]; passLabel: string; weeklyCount: number;
}) {
  const back = encodeURIComponent(`/results/${sessionId}`);
  const heading = weak.length ? `Your ${weak.length === 1 ? "service" : `${weak.length} services`} to fix first` : "Nothing to fix from this session";

  if (!signedIn) {
    return (
      <section className={`card ${s.box}`} aria-labelledby="free-next">
        <p className="eyebrow">Mia&apos;s Weak Spot Report · {examCode}</p>
        <ServiceTiles services={services} />
        <div className={s.lock}>
          <div className={s.blur} aria-hidden="true">
            {weak.length ? <WeakList weak={weak} /> : <ol className={s.weak}><li><span className={s.num}>1</span><div><b>Your weakest service</b><p>And the rule to remember for it.</p></div></li></ol>}
            <StudyPlan weak={weak.length ? weak : [{ name: "your weakest service", missed: 1, tip: "" }]} />
          </div>
          <div className={s.gate}>
            <div className={s.gateBox}>
              <h2 id="free-next">Your Weak Spot Report is ready</h2>
              <p>{weak.length ? `Mia found your ${weak.length === 1 ? "weakest service" : `${weak.length} weakest services`} and built your study plan. ` : "Mia built your study plan. "}Create a free account to see it, save these results and get {weeklyCount} more free {examCode} questions every week.</p>
              {google && <a className={`btn ${s.googleBtn}`} href={`/api/auth/google?next=${back}`}><GoogleIcon />Continue with Google</a>}
              <Link className={google ? s.alt : "btn-primary w-full !py-3"} href={`/register?next=${back}`}>{google ? "or sign up with email" : "Create a free account"}</Link>
            </div>
          </div>
        </div>
        <p className={s.pass}>Ready for everything? <Link href="/register?next=/pricing" className="font-bold text-brand hover:underline">{passLabel}</Link></p>
      </section>
    );
  }

  const left = allowance?.left ?? 0;
  return (
    <section className={`card ${s.box}`} aria-labelledby="free-next">
      <p className="eyebrow">Mia&apos;s Weak Spot Report · {examCode}</p>
      <ServiceTiles services={services} />
      <h2 id="free-next" className="mt-5 text-xl font-extrabold">{heading}</h2>
      {weak.length > 0 && <WeakList weak={weak} />}
      <StudyPlan weak={weak} />
      <div className={s.week}>
        <div className="min-w-0 flex-1">
          <p className="font-extrabold text-ink">{left > 0 ? `${left} free ${examCode} question${left === 1 ? "" : "s"} left${allowance?.phase === "weekly" ? " this week" : ""}` : `You've used this week's free ${examCode} questions`}</p>
          <p className="text-sm text-soft">{allowance?.phase === "weekly" || left <= 0 ? `Your free account gets ${weeklyCount} new questions every week${allowance?.resets ? `, next on ${allowance.resets.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" })}` : ""}.` : `Then ${weeklyCount} new questions every week with your free account.`}</p>
        </div>
        {left > 0 && (
          <form action={startQuizAction}>
            <input type="hidden" name="exam" value={exam} />
            <input type="hidden" name="mode" value="trial" />
            <button className="btn-primary">Practise {left} free</button>
          </form>
        )}
      </div>
      <p className={s.pass}>Want it all now? <Link href="/pricing" className="font-bold text-brand hover:underline">{passLabel}</Link></p>
    </section>
  );
}
