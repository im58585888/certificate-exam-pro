"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { streamPost } from "@/components/Tutor";
import { LESSON_BY_ID, LESSON_PROGRESS_KEY, lessonHref, type Lesson } from "@/lib/lab/lessons";
import { cx, RichText, plainText, type Rich } from "./rich";
import css from "./console.module.css";

// The engine every Cloud Lab lesson runs on. A lesson provides a simulated console (screens that read and change a
// world object) and 2–4 missions. Each mission sets up a world, asks for a prediction, grades the world after every
// change the learner saves in the console, then walks through See it → Break it → Remember.

export { RichText, cx, type Rich };

export interface Check { checks: boolean[]; msg?: Rich }
export interface Hop { label: string; ok: boolean; skip?: boolean; why?: string }
export interface TestResult { name: string; ok: boolean; hops: Hop[]; expect?: boolean }

export interface Mission<W> {
  who: string;
  ticket: Rich;
  setup: () => W;
  /** Screen the mission opens on. */
  screen: string;
  predict: { q: Rich; opts: [Rich, boolean][]; right: Rich; wrong: Rich };
  tasks: string[];
  grade: (w: W) => Check;
  /** Connectivity or request tests the learner can run any time. `expect` false means it should fail. */
  tests?: (w: W) => TestResult[];
  see: Rich;
  brk: { text: Rich; button: string; apply: (api: Api<W>) => void; result: Rich };
  remember: Rich[];
}

export interface LessonDef<W> {
  id: string;
  service: string;
  nav: [group: string, items: [screen: string, label: string][]][];
  missions: Mission<W>[];
  /** Label of the test button (default: Run connectivity test). */
  testLabel?: string;
  Screen: (p: { api: Api<W> }) => ReactNode;
  /** Breadcrumbs for the current screen. */
  crumbs: (api: Api<W>) => string[];
  /** Screens shown without the service sidebar (edit pages and wizards). */
  wide?: (screen: string) => boolean;
  /** Plain-text summary of the world for Ask Mia. */
  describe?: (w: W) => string;
}

type Step = "situation" | "do" | "see" | "break" | "remember";
interface State<W> {
  mission: number;
  step: Step;
  w: W;
  screen: string;
  params: Record<string, string>;
  flash: { kind: "ok" | "bad" | "info" | "warn"; title: Rich; body?: Rich } | null;
  grade: Check | null;
  tests: TestResult[] | null;
  picked: number | null;
  broke: boolean;
  done: number[];
  mia: { me: boolean; text: string }[];
  miaBusy: boolean;
}

export interface Api<W> {
  w: W;
  screen: string;
  params: Record<string, string>;
  mission: number;
  go: (screen: string, params?: Record<string, string>) => void;
  /** Change the world without grading (typing, opening menus). */
  up: (fn: (w: W) => void) => void;
  /** Commit a console change: shows the flash, re-grades the mission and moves on when every task passes. */
  commit: (fn: (w: W) => void, flash?: State<W>["flash"], screen?: string, params?: Record<string, string>) => void;
  setFlash: (f: State<W>["flash"]) => void;
  flash: State<W>["flash"];
}

class Store<T> {
  private ls = new Set<() => void>();
  private v = 0;
  constructor(public s: T) {}
  sub = (l: () => void) => { this.ls.add(l); return () => { this.ls.delete(l); }; };
  snap = () => this.v;
  up = (fn: (s: T) => void) => { fn(this.s); this.v++; this.ls.forEach((l) => l()); };
}

const STEPS: Step[] = ["situation", "do", "see", "break", "remember"];
const STEP_LABEL = ["Situation", "Do it", "See it", "Break it", "Remember"];

function readDone(id: string): number[] {
  try { return JSON.parse(localStorage.getItem(LESSON_PROGRESS_KEY) || "{}")[id] ?? []; } catch { return []; }
}
function saveDone(id: string, done: number[]) {
  try {
    const all = JSON.parse(localStorage.getItem(LESSON_PROGRESS_KEY) || "{}");
    all[id] = done;
    localStorage.setItem(LESSON_PROGRESS_KEY, JSON.stringify(all));
  } catch { /* storage blocked */ }
}

export function LessonPlayer<W>({ def, start }: { def: LessonDef<W>; start: number }) {
  const lesson = LESSON_BY_ID[def.id] as Lesson;
  const [store] = useState(() => {
    const m = def.missions[start - 1] ?? def.missions[0];
    return new Store<State<W>>({
      mission: def.missions[start - 1] ? start : 1, step: "situation", w: m.setup(), screen: m.screen, params: {}, flash: null,
      grade: null, tests: null, picked: null, broke: false, done: [], mia: [], miaBusy: false,
    });
  });
  useSyncExternalStore(store.sub, store.snap, store.snap);
  const st = store.s;
  const M = def.missions[st.mission - 1];

  useEffect(() => { store.up((s) => { s.done = readDone(def.id); }); }, [store, def.id]);

  const regrade = (s: State<W>) => {
    s.grade = M.grade(s.w);
    if (s.tests) s.tests = M.tests?.(s.w) ?? null;
    if (s.step === "do" && s.grade.checks.every(Boolean)) s.step = "see";
  };
  const api: Api<W> = {
    w: st.w, screen: st.screen, params: st.params, mission: st.mission, flash: st.flash,
    go: (screen, params = {}) => store.up((s) => { s.screen = screen; s.params = params; s.flash = null; }),
    up: (fn) => store.up((s) => fn(s.w)),
    commit: (fn, flash, screen, params) => store.up((s) => {
      fn(s.w);
      s.flash = flash ?? null;
      if (screen) { s.screen = screen; s.params = params ?? {}; }
      regrade(s);
    }),
    setFlash: (f) => store.up((s) => { s.flash = f; }),
  };

  const startMission = (n: number) => {
    const m = def.missions[n - 1];
    store.up((s) => {
      Object.assign(s, { mission: n, step: "situation", w: m.setup(), screen: m.screen, params: {}, flash: null, grade: null, tests: null, picked: null, broke: false });
    });
    window.history.replaceState(null, "", lessonHref(def.id, n));
    document.querySelector(`.${css.root}`)?.scrollTo(0, 0);
  };

  // Test hook for local development only.
  useEffect(() => {
    if (process.env.NODE_ENV === "development") (window as unknown as Record<string, unknown>).__lesson = { store, api, def, startMission };
  });

  const side = !def.wide?.(st.screen);
  return (
    <div className={css.root}>
      <div className="top">
        <span className="mark"><Link href="/lab?exam=saa-c03"><svg viewBox="0 0 20 20" aria-hidden><rect x="2" y="2" width="16" height="16" rx="4" fill="#16191f" /><path d="M6 10.5l2.6 2.6L14 7.7" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" /></svg></Link><Link href="/lab?exam=saa-c03">CloudLab</Link></span>
        <span className="ico">⊞</span>
        <span className="search">⌕ Search <kbd>[Option+S]</kbd></span>
        <span className="sp" />
        <span className="ico">▣</span><span className="ico">🔔</span><span className="ico">?</span><span className="ico">⚙</span>
        <span className="region">US East (N. Virginia) ▾</span>
        <span className="acct">learner ▾<small>Lab account 1111-2222-3333</small></span>
      </div>
      <div className="crumbbar">
        <span className="ico" style={{ width: 22 }}>▤</span>
        {def.crumbs(api).map((c, i, all) => i < all.length - 1
          ? <span key={i}><a onClick={() => i === 0 && api.go(def.missions[st.mission - 1].screen)}>{c}</a> <span className="sep">/</span></span>
          : <span key={i}>{c}</span>)}
      </div>
      <div className={cx("shell", !side && "noside")}>
        <nav className="side" style={{ visibility: side ? undefined : "hidden" }}>
          <h4>{def.service} <span>‹</span></h4>
          {def.nav.map(([g, items]) => (
            <div key={g}>
              <div className="grp">⌄ {g}</div>
              {items.map(([sc, label]) => <div key={sc + label} className={cx("it", st.screen === sc && "on")} style={{ cursor: "pointer" }} onClick={() => api.go(sc)}>{label}</div>)}
            </div>
          ))}
        </nav>
        <main className="main">
          <div className="inner">
            {st.flash && (
              <div className={cx("flash", st.flash.kind)}>
                <span style={{ color: st.flash.kind === "ok" ? "var(--ok)" : st.flash.kind === "bad" ? "var(--bad)" : "var(--blue)" }}>{st.flash.kind === "ok" ? "✓" : st.flash.kind === "bad" ? "⊗" : "ⓘ"}</span>
                <div><b><RichText text={st.flash.title} /></b>{st.flash.body && <RichText text={st.flash.body} />}</div>
                <span className="x" onClick={() => api.setFlash(null)}>✕</span>
              </div>
            )}
            <def.Screen api={api} />
          </div>
        </main>
        <Panel def={def} lesson={lesson} store={store} startMission={startMission} M={M} />
      </div>
      <div className="foot"><span>▣ CloudShell</span><span>Feedback</span><span className="sp" /><span>Cloud Lab simulated console · not affiliated with any cloud provider</span></div>
    </div>
  );
}

function Panel<W>({ def, lesson, store, startMission, M }: { def: LessonDef<W>; lesson: Lesson; store: Store<State<W>>; startMission: (n: number) => void; M: Mission<W> }) {
  const st = store.s;
  const si = STEPS.indexOf(st.step);
  const g = st.grade;
  const setStep = (step: Step) => store.up((s) => {
    s.step = step;
    if (step === "do" && M.tests) s.tests = M.tests(s.w);
    if (step === "remember" && !s.done.includes(s.mission)) { s.done = [...s.done, s.mission].sort(); saveDone(def.id, s.done); }
  });
  const fakeApi = (s: State<W>): Api<W> => ({
    w: s.w, screen: s.screen, params: s.params, mission: s.mission, flash: s.flash,
    go: (screen, params = {}) => { s.screen = screen; s.params = params; },
    up: (fn) => fn(s.w),
    commit: (fn, flash, screen, params) => { fn(s.w); s.flash = flash ?? null; if (screen) { s.screen = screen; s.params = params ?? {}; } },
    setFlash: (f) => { s.flash = f; },
  });
  return (
    <aside className="panel">
      <span className="tag">Lesson {lesson.id.toUpperCase()} · {lesson.title}</span>
      <div className="mnav">
        {def.missions.map((_, i) => (
          <span key={i} className={cx(i + 1 === st.mission ? "on" : st.done.includes(i + 1) && "done")} onClick={() => startMission(i + 1)}>
            {st.done.includes(i + 1) && i + 1 !== st.mission ? "✓ " : ""}{def.missions.length > 3 ? `M${i + 1}` : `Mission ${i + 1}`}
          </span>
        ))}
      </div>
      <h2>{lesson.missions[st.mission - 1].title}</h2>
      <div className="steps">{STEP_LABEL.map((l, i) => <span key={l} className={cx(i < si ? "done" : i === si && "on")}>{l}</span>)}</div>
      <div className="ticket"><div className="who">{M.who}</div><RichText text={M.ticket} /></div>

      {st.step === "situation" && (
        <>
          <h3 style={{ marginTop: 12 }}>Predict first</h3>
          <p style={{ fontSize: 13, marginTop: 4 }}><RichText text={M.predict.q} /></p>
          {M.predict.opts.map(([t, ok], i) => (
            <button key={i} className={cx("popt", st.picked !== null && (ok ? "right" : st.picked === i && "wrong"))}
              onClick={() => store.up((s) => { if (s.picked === null) s.picked = i; })}><RichText text={t} /></button>
          ))}
          {st.picked !== null && (
            <>
              <div className={cx("flash", M.predict.opts[st.picked][1] ? "ok" : "warn")}><div><RichText text={M.predict.opts[st.picked][1] ? M.predict.right : M.predict.wrong} /></div></div>
              <button className="btn" onClick={() => setStep("do")}>Start the mission →</button>
            </>
          )}
        </>
      )}

      {st.step === "do" && (
        <>
          <h3>Your task</h3>
          {M.tasks.map((t, i) => <div key={i} className={cx("task", g?.checks[i] && "ok")}><i>{g?.checks[i] ? "✓" : ""}</i>{t}</div>)}
          {g?.msg && <div className="flash warn" style={{ marginTop: 8 }}><div><RichText text={g.msg} /></div></div>}
          {M.tests && <button className="btn sec" style={{ marginTop: 8 }} onClick={() => store.up((s) => { s.tests = M.tests!(s.w); })}>▶ {def.testLabel ?? "Run connectivity test"}</button>}
          {st.tests && <Tests tests={st.tests} />}
          <p className="note">Use the console as you would at work. There are no click-by-click steps. Your tasks tick off when you save a change that meets them.</p>
        </>
      )}

      {st.step === "see" && (
        <>
          <div className="flash ok"><span style={{ color: "var(--ok)" }}>✓</span><div><RichText text={M.see} /></div></div>
          {M.tests && <Tests tests={M.tests(st.w)} />}
          <button className="btn sec" style={{ marginTop: 6 }} onClick={() => setStep("break")}>Break it →</button>
        </>
      )}

      {st.step === "break" && (
        <>
          <p style={{ fontSize: 13 }}><RichText text={M.brk.text} /></p>
          <button className="btn sec" style={{ marginTop: 8 }} disabled={st.broke} onClick={() => store.up((s) => { s.broke = true; M.brk.apply(fakeApi(s)); if (M.tests) s.tests = M.tests(s.w); })}>{M.brk.button}</button>
          {st.broke && (
            <>
              {st.tests && <Tests tests={st.tests} />}
              <div className="flash bad" style={{ marginTop: 8 }}><div>⚠ <RichText text={M.brk.result} /></div></div>
              <button className="btn" onClick={() => setStep("remember")}>Remember →</button>
            </>
          )}
        </>
      )}

      {st.step === "remember" && (
        <>
          <ul className="facts">{M.remember.map((x, i) => <li key={i}><RichText text={x} /></li>)}</ul>
          <div className="recall"><span>📅 Recall questions tomorrow</span><span>📅 And again in 7 days</span></div>
          {st.mission < def.missions.length
            ? <button className="btn" style={{ marginTop: 12 }} onClick={() => startMission(st.mission + 1)}>Next mission →</button>
            : <div className="flash ok" style={{ marginTop: 12 }}><div><b>Lesson {lesson.id.toUpperCase()} complete</b>{linkedCount(lesson)} bank questions link to this lesson. <Link href="/practice">Practice now</Link> · <Link href="/lab?exam=saa-c03">All lessons</Link></div></div>}
        </>
      )}

      {lesson.cards && st.step === "remember" && (
        <div style={{ marginTop: 14 }}>
          <h3>Feature cards</h3>
          {lesson.cards.map((c) => <details key={c.title} className="ticket"><summary style={{ cursor: "pointer", fontWeight: 700 }}>🃏 {c.title}</summary><p style={{ marginTop: 6 }}>{c.body}</p></details>)}
        </div>
      )}

      <AskMia def={def} lesson={lesson} store={store} />
    </aside>
  );
}

const linkedCount = (l: Lesson) => l.missions.reduce((n, m) => n + m.questions.length, 0);

export function Tests({ tests }: { tests: TestResult[] }) {
  return (
    <>
      {tests.map((t, i) => (
        <div key={i} className="test">
          <div className="t">{t.name} <span className={cx("res", t.ok ? "ok" : "bad")}>{t.ok ? "✓ Connected" : "✗ Failed"}</span>{t.expect === false && <span className="tpill" style={{ marginLeft: 6 }}>should fail</span>}</div>
          <div className="hops">{t.hops.map((h, j) => <span key={j} style={{ display: "contents" }}>{j > 0 && <span>→</span>}<span className={cx("hop", h.skip ? "skip" : h.ok ? "ok" : "bad")}>{h.label}</span></span>)}</div>
          {!t.ok && t.hops.at(-1)?.why && <div className="why">{t.hops.at(-1)!.why}</div>}
        </div>
      ))}
    </>
  );
}

function AskMia<W>({ def, lesson, store }: { def: LessonDef<W>; lesson: Lesson; store: Store<State<W>> }) {
  const [q, setQ] = useState("");
  const busy = useRef(false);
  const st = store.s;
  const ask = (raw: string) => {
    const text = raw.trim().slice(0, 600);
    if (!text || busy.current) return;
    busy.current = true;
    setQ("");
    store.up((s) => { s.mia.push({ me: true, text }, { me: false, text: "" }); s.miaBusy = true; });
    const turns = store.s.mia.filter((m) => m.text).slice(-12).map((m) => ({ role: m.me ? "user" as const : "assistant" as const, content: plainText(m.text) }));
    while (turns.length && turns[0].role !== "user") turns.shift();
    const M = def.missions[st.mission - 1];
    const context = [`Mission ${st.mission}: ${lesson.missions[st.mission - 1].title}. Ticket: ${plainText(M.ticket)}`, `Tasks: ${M.tasks.join("; ")}`, `Screen: ${st.screen}`, def.describe?.(st.w) ?? ""].join("\n");
    const set = (t: string) => store.up((s) => { const last = s.mia.at(-1); if (last && !last.me) last.text = t; });
    streamPost("/api/ai/lab-chat", { lesson: lesson.id, mode: "guided", context: context.slice(0, 1800), turns }, set)
      .catch((e: Error) => set(e.message || "Mia couldn't answer just now. Please try again."))
      .finally(() => { store.up((s) => { s.miaBusy = false; }); busy.current = false; });
  };
  return (
    <div className="mia">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/mia/avatar.webp" alt="" />
      <span style={{ flex: 1 }}>Ask Mia about any setting on screen. She&apos;ll give hints, not answers.</span>
      {st.mia.length > 0 && <div className="miachat" style={{ width: "100%" }}>{st.mia.map((m, i) => <div key={i} className={cx("miamsg", m.me && "me")}>{m.text || "…"}</div>)}</div>}
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <input className="inp" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask Mia" disabled={st.miaBusy} />
        <button className="btn sec" disabled={st.miaBusy || !q.trim()}>Ask</button>
      </form>
    </div>
  );
}

// ---------- Console UI kit ----------

export function Btn({ kind = "pri", disabled, onClick, children, style }: { kind?: "pri" | "sec" | "txt"; disabled?: boolean; onClick?: () => void; children: ReactNode; style?: React.CSSProperties }) {
  return <button className={cx("btn", kind === "sec" && "sec", kind === "txt" && "txt")} disabled={disabled} onClick={onClick} style={style}>{children}</button>;
}

export function Head({ title, desc, actions }: { title: ReactNode; desc?: ReactNode; actions?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 12 }}>
      <div style={{ flex: 1 }}><h1>{title} <span className="info">Info</span></h1>{desc && <p className="desc" style={{ marginTop: 2 }}>{desc}</p>}</div>
      {actions && <span className="tool">{actions}</span>}
    </div>
  );
}

export function Card({ title, count, actions, desc, children, style }: { title?: ReactNode; count?: number; actions?: ReactNode; desc?: ReactNode; children?: ReactNode; style?: React.CSSProperties }) {
  return (
    <div className="card" style={style}>
      {title !== undefined && (
        <div className="hd"><h2>{title}{count !== undefined && ` (${count})`}</h2><span className="info">Info</span><span className="sp" />{actions && <span className="tool">{actions}</span>}</div>
      )}
      {desc && <p className="desc">{desc}</p>}
      {children}
    </div>
  );
}

export function Tabs({ tabs, on, set }: { tabs: string[]; on: string; set: (t: string) => void }) {
  return <div className="tabs">{tabs.map((t) => <span key={t} className={cx(t === on && "on")} onClick={() => set(t)}>{t}</span>)}</div>;
}

export function Field({ label, hint, err, children, style }: { label?: ReactNode; hint?: ReactNode; err?: string; children: ReactNode; style?: React.CSSProperties }) {
  return (
    <div className="field" style={style}>
      {label && <label>{label}</label>}
      {children}
      {err && <div className="errmsg">{err}</div>}
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

export function Inp({ value, set, placeholder, err, disabled, style }: { value: string; set: (v: string) => void; placeholder?: string; err?: boolean; disabled?: boolean; style?: React.CSSProperties }) {
  return <input className={cx("inp", err && "err")} value={value} placeholder={placeholder} disabled={disabled} style={style} onChange={(e) => set(e.target.value)} />;
}

export function Sel({ value, set, options, err, style }: { value: string; set: (v: string) => void; options: (string | [value: string, label: string])[]; err?: boolean; style?: React.CSSProperties }) {
  return (
    <select className={cx("inp", err && "err")} value={value} style={style} onChange={(e) => set(e.target.value)}>
      {options.map((o) => { const [v, l] = typeof o === "string" ? [o, o] : o; return <option key={v} value={v}>{l}</option>; })}
    </select>
  );
}

export function Radio({ name, value, cur, set, children, sub }: { name: string; value: string; cur: string; set: (v: string) => void; children: ReactNode; sub?: ReactNode }) {
  return <label className="chk"><input type="radio" name={name} checked={cur === value} onChange={() => set(value)} /><span>{children}{sub && <small>{sub}</small>}</span></label>;
}

export function Check({ on, set, children, sub, disabled }: { on: boolean; set: (v: boolean) => void; children: ReactNode; sub?: ReactNode; disabled?: boolean }) {
  return <label className="chk" style={disabled ? { color: "#a4a7ad" } : undefined}><input type="checkbox" checked={on} disabled={disabled} onChange={(e) => set(e.target.checked)} /><span>{children}{sub && <small>{sub}</small>}</span></label>;
}

export function Flash({ kind, title, children }: { kind: "ok" | "info" | "warn" | "bad"; title?: ReactNode; children?: ReactNode }) {
  return (
    <div className={cx("flash", kind)} style={{ marginTop: 10 }}>
      <span style={{ color: kind === "info" ? "var(--blue)" : kind === "ok" ? "var(--ok)" : kind === "bad" ? "var(--bad)" : undefined }}>{kind === "info" ? "ⓘ" : kind === "ok" ? "✓" : kind === "bad" ? "⊗" : "⚠"}</span>
      <div>{title && <b>{title}</b>}{children}</div>
    </div>
  );
}

export interface Col<R> { h: string; v: (r: R) => ReactNode; f?: boolean }
export function Table<R>({ cols, rows, sel, onSel, empty, multi }: { cols: Col<R>[]; rows: [id: string, r: R][]; sel?: string | null; onSel?: (id: string) => void; empty?: ReactNode; multi?: boolean }) {
  return (
    <table>
      <thead><tr>{onSel && <th style={{ width: 28 }} />}{cols.map((c) => <th key={c.h}>{c.h}{c.f !== false && <span className="f">▽</span>}</th>)}</tr></thead>
      <tbody>
        {rows.length ? rows.map(([id, r]) => (
          <tr key={id} onClick={() => onSel?.(id)} style={onSel ? { cursor: "pointer", background: sel === id ? "var(--blue-soft)" : undefined } : undefined}>
            {onSel && <td><input type={multi ? "checkbox" : "radio"} readOnly checked={sel === id} /></td>}
            {cols.map((c) => <td key={c.h}>{c.v(r)}</td>)}
          </tr>
        )) : <tr><td colSpan={cols.length + (onSel ? 1 : 0)}><div className="empty">{empty ?? <b>No resources found</b>}</div></td></tr>}
      </tbody>
    </table>
  );
}

export function KV({ items }: { items: [string, ReactNode][] }) {
  return <div className="kv">{items.map(([k, v]) => <div key={k}><div className="hint">{k}</div>{v}</div>)}</div>;
}

export function Actions({ children }: { children: ReactNode }) {
  return <div className="actions">{children}</div>;
}

/** Simple id generator for resources the learner creates. */
export const rid = (prefix: string) => `${prefix}-0${Math.random().toString(16).slice(2, 10)}${Math.random().toString(16).slice(2, 9)}`;
