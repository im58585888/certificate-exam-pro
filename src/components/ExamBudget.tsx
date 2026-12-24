"use client";

import { useState } from "react";
import Link from "next/link";
import { EXAM_LIST } from "@/lib/exams";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const field = "mt-2 w-full rounded-xl border border-line bg-white p-3 text-ink";

export function ExamBudget() {
  const [slug, choose] = useState("clf-c02");
  const [voucher, discount] = useState(0);
  const [retakes, change] = useState(0);
  const [prep, spend] = useState("0");
  const exam = EXAM_LIST.find(e => e.slug === slug)!;
  const fee = { Foundational: 100, Associate: 150, Professional: 300, Specialty: 300 }[exam.level];
  const valid = /^\d{1,7}(\.\d{1,2})?$/.test(prep);
  const first = fee * (1 - voucher / 100);
  const total = first + fee * retakes + Number(prep);

  return (
    <section id="calculator" className="mt-8 scroll-mt-20 rounded-2xl bg-brand-soft p-5 sm:p-7" aria-labelledby="budget-title">
      <h2 id="budget-title" className="text-2xl font-extrabold">AWS certification cost calculator</h2>
      <p className="mt-2 text-soft">Plan for one exam in US dollars. Apply an eligible voucher to the first attempt only.</p>
      <div className="my-5 grid gap-4 sm:grid-cols-2">
        <label className="min-w-0 font-semibold">Exam
          <select className={field} value={slug} onChange={e => choose(e.target.value)}>
            {EXAM_LIST.map(e => <option key={e.slug} value={e.slug}>{e.code} · {e.shortName}</option>)}
          </select>
        </label>
        <label className="font-semibold">First attempt voucher
          <select className={field} value={voucher} onChange={e => discount(Number(e.target.value))}>
            <option value={0}>No voucher</option><option value={50}>50% off</option><option value={100}>Full fee covered</option>
          </select>
        </label>
        <label className="font-semibold">Full-price retakes
          <select className={field} value={retakes} onChange={e => change(Number(e.target.value))}>
            {[0,1,2,3].map(n => <option key={n}>{n}</option>)}
          </select>
        </label>
        <label className="font-semibold">Total study expenses (USD)
          <input className={field} inputMode="decimal" value={prep} aria-invalid={!valid} onChange={e => spend(e.target.value)} />
        </label>
      </div>
      <div className="rounded-xl bg-white p-4" aria-live="polite" aria-atomic="true">
        <p className="text-sm font-bold">Estimated total before tax</p>
        {valid ? <><p className="text-3xl font-extrabold text-brand">{usd.format(total)}</p>
          <p className="text-sm text-soft">{usd.format(first)} first attempt + {usd.format(retakes * fee)} retakes + {usd.format(Number(prep))} study expenses</p></> :
          <p>Enter a nonnegative amount up to 9,999,999.99 without commas.</p>}
      </div>
      <p className="my-3 text-sm text-soft">Local prices and taxes vary. Check the <a className="underline" href="https://aws.amazon.com/certification/faqs/">AWS fees and retake rules</a> before booking.</p>
      <Link href={`/exams/${slug}/free-questions`} className="font-bold text-brand hover:underline">Try free {exam.code} questions →</Link>
    </section>
  );
}
