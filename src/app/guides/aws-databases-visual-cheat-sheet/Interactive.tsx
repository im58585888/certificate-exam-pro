"use client";

import { useState } from "react";
import { FAMILY, QUIZ, SERVICES, type Fam } from "./data";
import s from "./page.module.css";

export function ServiceGrid() {
  const [filter, setFilter] = useState<Fam | "all">("all");
  const shown = SERVICES.filter((v) => filter === "all" || v.f === filter);
  return (
    <>
      <div className={s.filters} role="group" aria-label="Filter by database type">
        {(["all", ...Object.keys(FAMILY)] as (Fam | "all")[]).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f === "all" ? "All" : FAMILY[f]}</button>
        ))}
      </div>
      <div className={s.grid}>
        {shown.map((v) => (
          <article key={v.name} className={`card ${s.svcCard}`} data-f={v.f}>
            <span className={s.speed} title="Typical latency">{v.speed}</span>
            <span className={s.fam}>{FAMILY[v.f]}</span>
            <h3>{v.name}</h3>
            <p className={s.one}>{v.one}</p>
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

export function Quiz() {
  const [picked, setPicked] = useState<Record<number, number>>({});
  return (
    <div className={s.quiz}>
      {QUIZ.map((q, i) => {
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
