"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { startQuizAction } from "@/app/actions";
import { DUE, FLAGGED, QUEUED, SEEN, type SetupRow } from "@/lib/setupRows";
import { squarify } from "./ServiceMap";
import s from "./PracticeSetup.module.css";

/**
 * The practice page's one setup card: how to practise (untimed, timed, or the official exam), which questions (new,
 * your mistakes, your flags), then AWS services, exam domains and topics, difficulty, and the session setup (questions,
 * timer, when answers show, what happens when time runs out). Counts update live from one compact row per question.
 */


interface Props {
  exam: { slug: string; code: string; questions: number; minutes: number; passing: number };
  domains: { id: string; label: string }[];
  areas: { id: string; name: string }[];
  rows: SetupRow[];
  /** From links: start on these domains or services, or on your mistakes. */
  preset?: { domains?: string[]; services?: string[]; src?: Src };
}

type How = "practice" | "timed" | "official";
type Src = "new" | "mistakes" | "flagged";
const LEVELS = [["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"]] as const;
const ALL = 500;

const chip = (on: boolean) =>
  `inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm font-semibold transition disabled:cursor-default disabled:opacity-35 ${on ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface text-muted hover:text-ink"}`;
const small = (on: boolean) => `${chip(on)} !px-2.5 !py-1 !text-[13px]`;
const short = (n: string) => n.replace(/^(Amazon|AWS) /, "");
const fmt = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`);
const toggled = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

export function PracticeSetup({ exam, domains, areas, rows, preset }: Props) {
  const key = `cep-setup:${exam.slug}`;
  const allDomains = domains.map((d) => d.id);
  const [how, setHow] = useState<How>("practice");
  const [src, setSrc] = useState<Src>(preset?.src ?? "new");
  const [view, setView] = useState<"chips" | "map">("chips");
  const [second, setSecond] = useState(true);
  const [info, setInfo] = useState(false);
  const [services, setServices] = useState<string[]>(preset?.services ?? []);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>(preset?.domains?.length ? preset.domains : allDomains);
  const [pickedAreas, setPickedAreas] = useState<string[]>([]);
  const [showAreas, setShowAreas] = useState(false);
  const [levels, setLevels] = useState<string[]>([]);
  const [count, setCount] = useState(preset?.src && preset.src !== "new" ? ALL : 20);
  const [timer, setTimer] = useState<"off" | "pace" | "custom">("off");
  const [mins, setMins] = useState(40);
  const [answers, setAnswers] = useState<"instant" | "end">("instant");
  const [timeup, setTimeup] = useState<"submit" | "over">("submit");

  // Restore this device's last setup after mount (a link's preset wins for what it sets).
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(key) ?? "null");
      if (!v) return;
      /* eslint-disable react-hooks/set-state-in-effect -- one-time restore of a saved preference */
      if (v.view === "chips" || v.view === "map") setView(v.view);
      if (typeof v.second === "boolean") setSecond(v.second);
      if (!preset) {
        if (Array.isArray(v.domains)) { const d = v.domains.filter((x: string) => allDomains.includes(x)); if (d.length) setPicked(d); }
        if (Array.isArray(v.areas)) { const a = v.areas.filter((x: string) => areas.some((y) => y.id === x)); setPickedAreas(a); if (a.length) setShowAreas(true); }
        if (Array.isArray(v.services)) setServices(v.services.filter((x: unknown) => typeof x === "string"));
        if (Array.isArray(v.levels)) setLevels(v.levels.filter((x: string) => LEVELS.some(([l]) => l === x)));
      }
      if (v.how === "practice" || v.how === "timed" || v.how === "official") setHow(v.how);
      if (v.timer === "off" || v.timer === "pace" || v.timer === "custom") setTimer(v.timer);
      if (typeof v.mins === "number") setMins(Math.min(180, Math.max(5, v.mins)));
      if (v.answers === "instant" || v.answers === "end") setAnswers(v.answers);
      if (v.timeup === "submit" || v.timeup === "over") setTimeup(v.timeup);
      if (typeof v.count === "number" && !preset?.src) setCount(v.count);
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restore once
  }, [key]);
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify({ view, second, domains: picked, areas: pickedAreas, services, levels, how, timer, mins, answers, timeup, count })); } catch {}
  }, [key, view, second, picked, pickedAreas, services, levels, how, timer, mins, answers, timeup, count]);

  const official = how === "official";
  const svc = (r: SetupRow) => (second && r[1] ? [r[0], r[1]] : [r[0]]);
  const base = (r: SetupRow) => picked.includes(r[4]) && (!pickedAreas.length || pickedAreas.includes(r[6])) && (!levels.length || levels.includes(r[5]));
  const sourceRows = useMemo(() => (src === "mistakes" ? rows.filter((r) => r[7] & QUEUED) : src === "flagged" ? rows.filter((r) => r[7] & FLAGGED) : rows), [rows, src]);
  const mistakes = useMemo(() => rows.filter((r) => r[7] & QUEUED), [rows]);
  const flaggedN = useMemo(() => rows.filter((r) => r[7] & FLAGGED).length, [rows]);
  const dueN = mistakes.filter((r) => r[7] & DUE).length;

  const category = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of rows) { m.set(r[0], r[2]); if (r[1] && !m.has(r[1])) m.set(r[1], r[3] || "Concepts"); }
    return m;
  }, [rows]);
  const counts = new Map<string, number>(), totals = new Map<string, number>(), dueSvc = new Set<string>();
  for (const r of sourceRows) for (const x of svc(r)) {
    totals.set(x, (totals.get(x) ?? 0) + 1);
    if (base(r)) counts.set(x, (counts.get(x) ?? 0) + 1);
    if (src === "mistakes" && r[7] & DUE) dueSvc.add(x);
  }
  const groups = [...totals].reduce((g, [name, n]) => {
    const c = category.get(name) ?? "Concepts";
    g.set(c, [...(g.get(c) ?? []), [name, n] as [string, number]]);
    return g;
  }, new Map<string, [string, number][]>());
  const cats = [...groups].map(([c, list]) => ({ c, list: list.sort((a, b) => b[1] - a[1]), total: list.reduce((t, x) => t + x[1], 0) }))
    .sort((a, b) => Number(a.c === "Concepts") - Number(b.c === "Concepts") || b.total - a.total);
  const chosen = services.filter((x) => totals.has(x));
  const pool = sourceRows.filter((r) => base(r) && (!chosen.length || svc(r).some((x) => chosen.includes(x))));
  const n = official ? exam.questions : Math.min(count, pool.length || count);
  const pace = Math.max(1, Math.round((n * exam.minutes) / exam.questions));
  const timed = official || timer !== "off";
  const minutes = official ? exam.minutes : timer === "pace" ? pace : mins;
  const atEnd = official || answers === "end";
  const twoN = rows.filter((r) => r[1]).length, conceptN = rows.filter((r) => r[2] === "Concepts").length;
  const noun = src === "mistakes" ? "mistake" : "question";

  const pickHow = (h: How) => {
    setHow(h);
    if (h === "practice") { setTimer("off"); setAnswers("instant"); }
    if (h === "timed") { setTimer("pace"); setAnswers("end"); }
  };
  const pickTimer = (t: typeof timer) => { setTimer(t); if (t !== "off" && how === "practice") setHow("timed"); if (t === "off" && how === "timed") setHow("practice"); };
  const pickSrc = (x: Src) => { setSrc(x); setServices([]); setOpen([]); setQuery(""); setCount(x === "new" ? 20 : ALL); };
  const toggleService = (x: string) => setServices((l) => toggled(l, x));
  const toggleDomain = (id: string) => setPicked((p) => { const nx = toggled(p, id); return nx.length ? nx : p; });

  const serviceChip = (name: string) => {
    const c = counts.get(name) ?? 0, on = chosen.includes(name);
    return (
      <button key={name} type="button" className={chip(on)} aria-pressed={on} disabled={!c && !on} onClick={() => toggleService(name)}>
        {on ? "✓ " : ""}{short(name)} <span className="text-xs font-normal opacity-70">{c}</span>
        {dueSvc.has(name) && <i className={s.due} aria-label="has questions due now" />}
      </button>
    );
  };

  const startLabel = official ? `Start official exam · ${fmt(exam.minutes)}`
    : src === "mistakes" ? `${timed ? "Start timed review" : "Review"} · ${n} mistake${n === 1 ? "" : "s"}${timed ? ` · ${fmt(minutes)}` : ""}`
    : src === "flagged" ? `Practise ${n} flagged${timed ? ` · ${fmt(minutes)}` : ""}`
    : timed ? `Start timed practice · ${fmt(minutes)}` : "Start practice";

  return (
    <form action={startQuizAction}>
      <input type="hidden" name="exam" value={exam.slug} />
      <input type="hidden" name="mode" value={official ? "exam" : src === "mistakes" ? "review" : src === "flagged" ? "flagged" : "practice"} />
      {!official && (
        <>
          {picked.length < domains.length && picked.map((d) => <input key={d} type="hidden" name="domains" value={d} />)}
          {pickedAreas.map((a) => <input key={a} type="hidden" name="areas" value={a} />)}
          {levels.map((l) => <input key={l} type="hidden" name="difficulty" value={l} />)}
          {chosen.map((x) => <input key={x} type="hidden" name="services" value={x} />)}
          <input type="hidden" name="second" value={second ? "1" : "0"} />
          <input type="hidden" name="count" value={count} />
          <input type="hidden" name="timer" value={timer} />
          <input type="hidden" name="minutes" value={mins} />
          <input type="hidden" name="answers" value={answers} />
          <input type="hidden" name="timeup" value={timeup} />
        </>
      )}

      <p className="mb-1.5 text-sm font-extrabold text-muted">How do you want to practise?</p>
      <div className={s.modes} role="group" aria-label="How to practise">
        <button type="button" className={s.mode} aria-pressed={how === "practice"} onClick={() => pickHow("practice")}>
          <b><span aria-hidden>💡</span>Practice</b><span>Untimed. See the answer and Mia&apos;s explanation after each question.</span>
        </button>
        <button type="button" className={s.mode} aria-pressed={how === "timed"} onClick={() => pickHow("timed")}>
          <b><span aria-hidden>⏱️</span>Timed practice</b><span>Your services and settings, against the clock. You set the timer.</span>
        </button>
        <button type="button" className={s.mode} aria-pressed={official} onClick={() => pickHow("official")}>
          <b><span aria-hidden>🎓</span>Official exam</b><span>{exam.questions} questions in {fmt(exam.minutes)}, weighted like the real {exam.code}. Scored at the end.</span>
        </button>
      </div>

      {official ? (
        <p className={s.lock}><span aria-hidden>🔒</span><span>The real exam covers every service and domain, so service, domain and difficulty filters are switched off. Your score is estimated on the 100–1,000 scale, with a pass line at {exam.passing}.</span></p>
      ) : (
        <>
          <h2 className={s.step}><span className={s.num}>1</span>Which questions?</h2>
          <div className={s.modes} role="group" aria-label="Which questions">
            <button type="button" className={s.mode} aria-pressed={src === "new"} onClick={() => pickSrc("new")}>
              <b><span aria-hidden>✨</span>New to me</b><span>Questions you haven&apos;t seen yet come first, so your score reflects understanding, not memory.</span>
            </button>
            <button type="button" className={s.mode} aria-pressed={src === "mistakes"} onClick={() => pickSrc("mistakes")} disabled={!mistakes.length}>
              <b><span aria-hidden>🔁</span>My mistakes <span className={s.count}>{mistakes.length}</span></b>
              <span>{mistakes.length ? <>{dueN} due now{dueN > 0 && <i className={s.due} />}. Each comes back after 1, 3, 7 and 14 days until you&apos;ve got it.</> : "Questions you miss land here and come back on a spaced schedule."}</span>
            </button>
            <button type="button" className={s.mode} aria-pressed={src === "flagged"} onClick={() => pickSrc("flagged")} disabled={!flaggedN}>
              <b><span aria-hidden>🚩</span>Flagged <span className={s.count}>{flaggedN}</span></b>
              <span>{flaggedN ? "Questions you flagged as weak, even ones you got right." : "Tap 🚩 on any question you're unsure about and it collects here."}</span>
            </button>
          </div>

          <h2 className={s.step}>
            <span className={s.num}>2</span>AWS services
            {src === "mistakes" && <small>· counts = your mistakes · <i className={s.due} /> due now</small>}
            {src === "flagged" && <small>· counts = your flags</small>}
          </h2>
          <div className={s.tools}>
            <div className={s.tool}>View
              <div className={s.seg} role="group" aria-label="Service picker view">
                <button type="button" aria-pressed={view === "chips"} onClick={() => setView("chips")}>Chips</button>
                <button type="button" aria-pressed={view === "map"} onClick={() => setView("map")}>Tile map</button>
              </div>
            </div>
            <div className={s.tool}>Count a question under
              <div className={s.seg} role="group" aria-label="Count a question under">
                <button type="button" aria-pressed={!second} onClick={() => setSecond(false)}>Main service</button>
                <button type="button" aria-pressed={second} onClick={() => setSecond(true)}>Main + second</button>
              </div>
              <button type="button" className={s.info} aria-expanded={info} aria-label="What does this mean?" onClick={() => setInfo((v) => !v)}>?</button>
            </div>
          </div>
          {info && (
            <p className={s.infoBox}>
              {twoN} of {rows.length} {exam.code} questions involve two services. With &ldquo;Main + second&rdquo;, an S3 + CloudFront question counts under both.
              {" "}{rows.length - conceptN} questions have a service; {conceptN} are concept questions, under &ldquo;No single service&rdquo;.
            </p>
          )}
          <div className="mb-2.5 flex flex-wrap items-center gap-2">
            <input className="input min-w-[180px] flex-1 !py-2" type="search" placeholder={`Search ${totals.size} services… (try “cache” or “KMS”)`} value={query}
              onChange={(e) => setQuery(e.target.value)} aria-label="Search AWS services" />
            <button type="button" className={chip(!chosen.length)} aria-pressed={!chosen.length} onClick={() => setServices([])}>{!chosen.length ? "✓ " : ""}All services</button>
          </div>
          {query.trim() ? (
            <div className={s.cats}>
              <div className="flex flex-wrap gap-1.5 py-2.5">
                {[...totals.keys()].filter((x) => x.toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0)).map(serviceChip)}
                {![...totals.keys()].some((x) => x.toLowerCase().includes(query.trim().toLowerCase())) && <p className="text-sm text-muted">No service matches. Concept questions are under &ldquo;No single service&rdquo;.</p>}
              </div>
            </div>
          ) : view === "chips" ? (
            <div className={s.cats}>
              {cats.map((g) => {
                const expanded = open.includes(g.c);
                const top = g.list.filter(([, k], i) => i < 6 && k >= (src === "new" ? 3 : 1));
                const shown = expanded ? g.list : top.length ? top : g.list.slice(0, 3);
                const hidden = g.list.length - shown.length;
                return (
                  <div key={g.c} className={s.cat}>
                    <h3>{g.c === "Concepts" ? "No single service" : g.c}<span>{g.total} {noun}{g.total === 1 ? "" : "s"}</span></h3>
                    <div className="flex flex-wrap gap-1.5">
                      {shown.map(([name]) => serviceChip(name))}
                      {hidden > 0 && <button type="button" className={s.more} onClick={() => setOpen((o) => [...o, g.c])}>+{hidden} more</button>}
                      {expanded && g.list.length > 3 && <button type="button" className={s.more} onClick={() => setOpen((o) => o.filter((x) => x !== g.c))}>Show fewer</button>}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <TileMap cats={cats} counts={counts} chosen={chosen} onToggle={toggleService} cut={src === "new" ? 5 : 1} />
          )}
          <div className="mt-2.5 flex min-h-8 flex-wrap items-center gap-1.5 text-sm text-soft">
            {chosen.length ? (
              <>
                <span>Practising:</span>
                {chosen.map((x) => <button key={x} type="button" className="rounded-full bg-brand px-3 py-1 text-[13px] font-bold text-on-brand" onClick={() => toggleService(x)} aria-label={`Remove ${x}`}>{short(x)} ✕</button>)}
                <button type="button" className={s.more} onClick={() => setServices([])}>Clear</button>
              </>
            ) : <span className="text-muted">No service picked = all services. Pick one or several.</span>}
          </div>

          <h2 className={s.step}><span className={s.num}>3</span>Exam domains <small>· all on = everything</small></h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Exam domains">
            {domains.map((d) => (
              <button key={d.id} type="button" aria-pressed={picked.includes(d.id)} onClick={() => toggleDomain(d.id)} className={chip(picked.includes(d.id))}>
                {picked.includes(d.id) ? "✓ " : ""}{d.label}
              </button>
            ))}
          </div>
          <div className="mt-2">
            <button type="button" className="text-sm font-bold text-brand" aria-expanded={showAreas} onClick={() => setShowAreas((v) => !v)}>
              {showAreas ? "▾" : "▸"} Pick topics{pickedAreas.length ? ` (${pickedAreas.length} selected)` : " (all)"}
            </button>
            {showAreas && (
              <div className="mt-2 flex flex-wrap gap-2 rounded-xl border border-line p-3" role="group" aria-label="Topics">
                <button type="button" aria-pressed={!pickedAreas.length} onClick={() => setPickedAreas([])} className={chip(!pickedAreas.length)}>All topics</button>
                {areas.map((a) => {
                  const k = sourceRows.filter((r) => r[6] === a.id && picked.includes(r[4])).length;
                  return k ? (
                    <button key={a.id} type="button" aria-pressed={pickedAreas.includes(a.id)} onClick={() => setPickedAreas((l) => toggled(l, a.id))} className={chip(pickedAreas.includes(a.id))}>
                      {a.name} <span className="font-normal opacity-70">{k}</span>
                    </button>
                  ) : null;
                })}
              </div>
            )}
          </div>

          <h2 className={s.step}><span className={s.num}>4</span>Difficulty</h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Difficulty">
            <button type="button" aria-pressed={!levels.length} onClick={() => setLevels([])} className={chip(!levels.length)}>Any</button>
            {LEVELS.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={levels.includes(id)} onClick={() => setLevels((l) => toggled(l, id))} className={chip(levels.includes(id))}>
                {levels.includes(id) ? "✓ " : ""}{label}
              </button>
            ))}
          </div>

          <p className="mt-4 rounded-xl bg-surface-2 px-4 py-3 text-sm text-soft" aria-live="polite">
            {!pool.length ? "Nothing in this scope. Pick more services, domains or levels."
              : src === "mistakes" ? <><b className="text-lg text-ink">{pool.length}</b> mistakes in scope · {pool.filter((r) => r[7] & DUE).length} due now, served first</>
              : src === "flagged" ? <><b className="text-lg text-ink">{pool.length}</b> flagged questions in scope · longest unseen first</>
              : <><b className="text-lg text-ink">{pool.length}</b> questions in scope · {pool.filter((r) => !(r[7] & SEEN)).length} you haven&apos;t seen</>}
          </p>
        </>
      )}

      <h2 className={s.step}>{!official && <span className={s.num}>5</span>}Session setup</h2>
      <div className={s.setup}>
        <div className={s.row}>
          <p>Questions</p>
          <div className="flex flex-wrap gap-1.5">
            {official ? <span className={small(true)}>✓ {exam.questions} · the full exam</span>
              : (src === "new" ? [5, 10, 20, 30, exam.questions] : [5, 10, 20, ALL]).map((k) => (
                <button key={k} type="button" className={small(count === k)} aria-pressed={count === k} disabled={k !== ALL && k > pool.length} onClick={() => setCount(k)}>
                  {count === k ? "✓ " : ""}{k === 5 ? "Quick 5" : k === ALL ? `All ${pool.length}` : k === exam.questions ? `${k} · exam length` : k}
                </button>
              ))}
          </div>
        </div>
        <div className={s.row}>
          <p>Timer</p>
          {official ? <div><span className={small(true)}>✓ {fmt(exam.minutes)}, like the real exam</span></div> : (
            <div className="grid gap-2">
              <div className="flex flex-wrap gap-1.5">
                <button type="button" className={small(timer === "off")} aria-pressed={timer === "off"} onClick={() => pickTimer("off")}>{timer === "off" ? "✓ " : ""}No timer</button>
                <button type="button" className={small(timer === "pace")} aria-pressed={timer === "pace"} onClick={() => pickTimer("pace")}>{timer === "pace" ? "✓ " : ""}Exam pace · {fmt(pace)}</button>
                <button type="button" className={small(timer === "custom")} aria-pressed={timer === "custom"} onClick={() => pickTimer("custom")}>{timer === "custom" ? "✓ " : ""}Set my own</button>
              </div>
              {timer === "pace" && <p className="text-xs text-muted">Same time per question as the real {exam.code}: {exam.minutes} min ÷ {exam.questions} = {(exam.minutes / exam.questions).toFixed(1)} min each.</p>}
              {timer === "custom" && (
                <div className={s.slider}>
                  <input type="range" min={5} max={180} step={5} value={mins} onChange={(e) => setMins(Number(e.target.value))} aria-label="Timer in minutes" />
                  <output>{fmt(mins)}</output>
                  <span className="text-xs text-muted">{(mins / Math.max(1, n)).toFixed(1)} min per question · real exam: {(exam.minutes / exam.questions).toFixed(1)}</span>
                </div>
              )}
            </div>
          )}
        </div>
        <div className={s.row}>
          <p>Answers</p>
          <div className="flex flex-wrap gap-1.5">
            {official ? <span className={small(true)}>✓ At the end, like the real exam</span> : (
              <>
                <button type="button" className={small(answers === "instant")} aria-pressed={answers === "instant"} onClick={() => setAnswers("instant")}>{answers === "instant" ? "✓ " : ""}After each question</button>
                <button type="button" className={small(answers === "end")} aria-pressed={answers === "end"} onClick={() => setAnswers("end")}>{answers === "end" ? "✓ " : ""}All at the end</button>
              </>
            )}
          </div>
        </div>
        {timed && (
          <div className={s.row}>
            <p>Time&apos;s up</p>
            <div className="flex flex-wrap gap-1.5">
              {official ? <span className={small(true)}>✓ Submit automatically</span> : (
                <>
                  <button type="button" className={small(timeup === "submit")} aria-pressed={timeup === "submit"} onClick={() => setTimeup("submit")}>{timeup === "submit" ? "✓ " : ""}Submit automatically</button>
                  <button type="button" className={small(timeup === "over")} aria-pressed={timeup === "over"} onClick={() => setTimeup("over")}>{timeup === "over" ? "✓ " : ""}Let me finish, mark overtime</button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <div className={s.summary}>
        <span><b className="text-lg">{n}</b> {official ? "questions" : `${noun}${n === 1 ? "" : "s"}`}</span>
        <span>⏱️ <b>{timed ? fmt(minutes) : "No timer"}</b></span>
        <span>{atEnd ? "Answers at the end" : "Answers after each question"}</span>
        {official ? <span>Scored 100–1,000</span> : chosen.length > 0 && <span>{chosen.map(short).join(", ")}</span>}
      </div>
      <button className="btn-primary w-full" disabled={!official && !pool.length}>{startLabel}</button>
    </form>
  );
}

type Cat = { c: string; list: [string, number][]; total: number };

/** The service picker as a treemap, like the study sheet's heat map: tile size = number of questions. */
function TileMap({ cats, counts, chosen, onToggle, cut }: { cats: Cat[]; counts: Map<string, number>; chosen: string[]; onToggle: (x: string) => void; cut: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setW(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const narrow = w > 0 && w < 560;
  const min = narrow ? Math.max(cut, 6) : cut;
  const h = narrow ? 520 : 420, G = 3;
  const groups = cats.map((g) => ({ name: g.c, items: g.list.filter(([, k]) => k >= min).map(([svc, k]) => ({ svc, v: k })) })).filter((g) => g.items.length);
  const left = cats.reduce((t, g) => t + g.list.filter(([, k]) => k < min).length, 0);
  return (
    <div>
      <div ref={ref} className={s.map} style={{ height: h }}>
        {w > 0 && squarify(groups.map((g) => ({ ...g, v: g.items.reduce((t, a) => t + a.v, 0) })), { x: 0, y: 0, w, h }).map((cl) => {
          const roomy = cl.w > 80 && cl.h > 60;
          const inner = roomy ? { x: cl.x + G + 3, y: cl.y + G + 19, w: cl.w - 2 * G - 6, h: cl.h - 2 * G - 22 } : { x: cl.x + G + 1, y: cl.y + G + 1, w: cl.w - 2 * G - 2, h: cl.h - 2 * G - 2 };
          return (
            <div key={cl.name}>
              <div className={s.cluster} style={{ left: cl.x + G, top: cl.y + G, width: cl.w - 2 * G, height: cl.h - 2 * G }} aria-hidden="true">
                {roomy && <span>{cl.name === "Concepts" ? "No single service" : cl.name}</span>}
              </div>
              {squarify(cl.items, inner).map((t) => {
                const tw = t.w - 3, th = t.h - 3, k = counts.get(t.svc) ?? 0, on = chosen.includes(t.svc);
                return (
                  <button key={t.svc} type="button" className={s.tile} aria-pressed={on} disabled={!k && !on} title={`${t.svc}: ${k}`} aria-label={`${t.svc}: ${k}`}
                    style={{ left: t.x + 1.5, top: t.y + 1.5, width: tw, height: th }} onClick={() => onToggle(t.svc)}>
                    {tw > 52 && th > 30 && <><b style={{ fontSize: tw < 90 ? 11 : undefined }}>{short(t.svc)}</b>{th > 44 && <em>{k}</em>}</>}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      <p className="mt-1.5 text-xs text-muted">Tile size = number of questions.{left > 0 && ` ${left} smaller services are reachable through search.`}</p>
    </div>
  );
}
