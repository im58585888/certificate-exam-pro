"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import s from "./HeroWeakSpot.module.css";

// The landing hero's demo of Mia's Weak Spot Report, with sample data: ten answers fill in, Mia reads them, then her
// report builds itself (her take, the three services to fix first, the study plan). Starts when it scrolls into view
// and loops. People who prefer reduced motion see the finished report, with no loop. Nothing here calls the AI.

const ANSWERS = [1, 0, 1, 1, 0, 1, 1, 0, 1, 0];
const FIX = [
  { service: "Amazon S3", pct: 30, color: "var(--bad)" },
  { service: "Amazon DynamoDB", pct: 45, color: "var(--warn)" },
  { service: "Amazon VPC", pct: 58, color: "var(--warn)" },
];
type Phase = "answers" | "reading" | "report";

export function HeroWeakSpot() {
  const [filled, setFilled] = useState(0);
  const [phase, setPhase] = useState<Phase>("answers");
  const [bars, setBars] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const box = useRef<HTMLDivElement>(null);

  const play = useCallback(function run() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setFilled(ANSWERS.length); setPhase("report"); setBars(true);
      return;
    }
    setFilled(0); setPhase("answers"); setBars(false);
    ANSWERS.forEach((_, i) => at(300 + i * 260, () => setFilled(i + 1)));
    at(3000, () => setPhase("reading"));
    at(4600, () => setPhase("report"));
    at(5600, () => setBars(true));
    at(10600, run); // hold the finished report for 5 seconds, then start over
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { play(); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(el);
    const t = timers.current;
    return () => { io.disconnect(); t.forEach(clearTimeout); };
  }, [play]);

  const right = ANSWERS.filter(Boolean).length;
  const report = phase === "report";

  const say = phase === "answers" ? "Answer 10 questions and I'll find your weak spots." : phase === "reading" ? "Reading your answers…" : "Start with S3. That's your biggest win.";

  return (
    <div className={s.stage} ref={box}>
      <div className={s.mia} aria-hidden="true">
        <p key={phase} className={s.bubble}>{say}</p>
        <Image src="/mia/friendly.webp" alt="" width={308} height={440} priority className={s.miaImg} />
      </div>
      <div className={s.card} aria-label="Sample Weak Spot Report">
        <span className={s.sample}>Sample</span>
        <div className={s.head}>
          <Image src="/mia/reviewing.webp" alt="" width={48} height={48} className={s.avatar} />
          <div>
            <small>Mia&apos;s Weak Spot Report · SAA-C03</small>
            <strong>{report ? "Here's what's costing you points" : "Your 10 answers"}</strong>
          </div>
        </div>
        <div className={s.body}>
          <div className={s.dots} aria-hidden="true">
            {ANSWERS.map((ok, i) => (
              <span key={i} className={`${s.dot} ${i < filled ? (ok ? s.ok : s.no) : ""}`}>{i < filled ? (ok ? "✓" : "✗") : ""}</span>
            ))}
          </div>
          <p className={s.status} aria-live="polite">
            {phase === "reading" ? <>Mia is reading your answers<span className={s.typing}><i /><i /><i /></span></> : report ? `${right} of 10 correct` : ""}
          </p>
          <div className={`${s.report} ${report ? s.show : ""}`}>
            <p className={`${s.r} ${s.take}`} style={{ "--d": "0s" } as CSSProperties}><b>Mia&apos;s take:</b> You know the core services, but you miss the one feature the question hinges on.</p>
            <p className={`${s.r} ${s.label}`} style={{ "--d": ".35s" } as CSSProperties}>Fix these first</p>
            <ol className={s.fix}>
              {FIX.map((f, i) => (
                <li key={f.service} className={`${s.r} ${s.row}`} style={{ "--d": `${0.7 + i * 0.3}s` } as CSSProperties}>
                  <span className={s.n}>{i + 1}</span>{f.service}
                  <span className={s.bar}><i style={{ width: bars ? `${f.pct}%` : 0, background: f.color }} /></span>
                </li>
              ))}
            </ol>
            <p className={`${s.r} ${s.plan}`} style={{ "--d": "1.8s" } as CSSProperties}>✓ Your study plan is ready <em>3 steps</em></p>
          </div>
        </div>
      </div>
    </div>
  );
}
