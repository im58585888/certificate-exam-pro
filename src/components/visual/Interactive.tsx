"use client";

import { useState } from "react";
import s from "./sheet.module.css";

// Interactive parts of the visual cheat sheets: filterable service cards and a tap-to-answer quiz.
// `f` is a color key styled in sheet.module.css ([data-f=...]).

export interface SheetService { f: string; name: string; speed?: string; one: string; analogy?: string; clues: string[]; trap: string }
export interface QuizItem { q: string; options: string[]; answer: number; why: string }

export function ServiceGrid({ services, families, filterLabel = "Filter by type" }: { services: SheetService[]; families: Record<string, string>; filterLabel?: string }) {
  const [filter, setFilter] = useState("all");
  const used = Object.keys(families).filter((f) => services.some((v) => v.f === f));
  const shown = services.filter((v) => filter === "all" || v.f === filter);
  return (
    <>
      <div className={s.filters} role="group" aria-label={filterLabel}>
        {["all", ...used].map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f === "all" ? "All" : families[f]}</button>
        ))}
      </div>
      <div className={s.grid}>
        {shown.map((v) => (
          <article key={v.name} className={`card ${s.svcCard}`} data-f={v.f}>
            {v.speed && <span className={s.speed} title="Typical latency">{v.speed}</span>}
            <span className={s.fam}>{families[v.f]}</span>
            <h3>{v.name}</h3>
            <p className={s.one}>{v.one}</p>
            {v.analogy && <p className={s.analogy}><span aria-hidden>💡</span> {v.analogy}</p>}
            <div>
              <p className={s.lbl}>Clue words</p>
              <div className={s.clues}>{v.clues.map((c) => <span key={c} className={s.clue}>{c}</span>)}</div>
            </div>
            <p className={s.trap}><b>Trap:</b> {v.trap}</p>
          </article>
        ))}
      </div>
    </>
  );
}

export function Quiz({ items }: { items: QuizItem[] }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  return (
    <div className={s.quiz}>
      {items.map((q, i) => {
        const p = picked[i];
        return (
          <div key={i} className={`card ${s.qz}`}>
            <p>{i + 1}. {q.q}</p>
            <div className={s.opts}>
              {q.options.map((o, j) => (
                <button key={o} type="button" disabled={p !== undefined}
                  className={p === undefined ? "" : j === q.answer ? s.right : j === p ? s.wrong : ""}
                  onClick={() => setPicked({ ...picked, [i]: j })}>{o}</button>
              ))}
            </div>
            {p !== undefined && <p className={s.why} role="status"><b>{p === q.answer ? "Right." : `Answer: ${q.options[q.answer]}.`}</b> {q.why}</p>}
          </div>
        );
      })}
    </div>
  );
}
