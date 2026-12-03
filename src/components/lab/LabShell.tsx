"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { ChatMarkdown } from "@/components/ChatMarkdown";
import { streamPost } from "@/components/Tutor";
import { labHref, PROGRESS_KEY, TRACKS } from "@/lib/lab/catalog";
import { cx, elapsedSince, lensNotes, plainText, RichText, type Core, type Goal, type Lab, type MiaMsg } from "./core";
import s from "./lab.module.css";

// The console every lab runs in: top bar, service menu, the scenario's pages in the middle, and the side panel with the
// ticket or task, Mia, goals and Ask Mia. Also the launch screen, the briefing, and the debrief at the end.

const MIA = "/mia/avatar.webp";


export interface ShellProps<D> {
  lab: Lab<D>;
  goals: Goal[];
  page: ReactNode;
  map?: ReactNode;
  bottom?: ReactNode;
  overlay?: ReactNode;
  briefingVisual?: ReactNode;
  topExtra?: ReactNode;
  penalty?: number;
  /** A plain-text description of what the learner can see right now, for the AI tutor. */
  context: () => string;
  /** Services menu: label and the page it opens (null: not part of this scenario). */
  services: [string, string | null][];
  /** Search box keywords and the page each opens. */
  search: [RegExp, string][];
}

export const allGoalsMet = (goals: Goal[]) => goals.filter((g) => !g.optional).every((g) => g.done);

export function LabShell<D>(p: ShellProps<D>) {
  const { lab, goals } = p;
  const { s: st, meta } = lab;
  const router = useRouter();
  const track = TRACKS[meta.exam];
  const met = allGoalsMet(goals);
  const [launchStep, setLaunchStep] = useState(0);

  // Launch screen: tick the provisioning lines, then show the briefing.
  useEffect(() => {
    const id = setInterval(() => setLaunchStep((n) => { if (n > meta.launch.length) { clearInterval(id); return n; } return n + 1; }), 300);
    return () => clearInterval(id);
  }, [meta.launch.length]);
  const launching = launchStep <= meta.launch.length;

  // The fix moment: the alarm turns green and a teammate says thanks.
  useEffect(() => {
    if (!met || st.celebrated || st.briefing) return;
    lab.up((x) => { x.celebrated = true; x.cheer = meta.cheer[x.mode]; });
    lab.toast(st.mode === "guided" ? "🎉 Setup check passed" : "🎉 Alarm cleared");
  }, [met, st.celebrated, st.briefing, st.mode, lab, meta]);

  // Remember finished labs for the console home.
  useEffect(() => {
    if (!st.done) return;
    try {
      const all = JSON.parse(localStorage.getItem(PROGRESS_KEY) || "{}");
      all[meta.slug] = { ...all[meta.slug], [st.mode]: Math.max(all[meta.slug]?.[st.mode] ?? 0, score(st, p.penalty)) };
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(all));
    } catch { /* storage blocked: progress just isn't remembered */ }
  }, [st.done]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && lab.s.pointing) lab.up((x) => { x.pointing = false; }); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lab]);

  const ask = useAskMia(lab, p.context);

  // Point and ask: while pointing, the next click in the console becomes a question instead of an action.
  const onClickCapture = (e: ReactMouseEvent) => {
    if (!st.pointing) return;
    const t = e.target as Element;
    if (t.closest("[data-pointbar]") || !t.closest("[data-pt-area]")) return;
    e.preventDefault(); e.stopPropagation();
    const el = t.closest("[data-name], button, a, th, td, label, select, input, h1, h2") ?? t;
    let name = el.getAttribute("data-name");
    if (!name && el instanceof HTMLSelectElement) name = el.closest("label")?.firstChild?.textContent ?? el.options[el.selectedIndex]?.text ?? "";
    if (!name && el instanceof HTMLInputElement) name = el.closest("label, [data-knob]")?.textContent ?? el.value;
    if (!name) name = (el as HTMLElement).innerText ?? el.textContent ?? "";
    name = name.replace(/\s+/g, " ").trim().slice(0, 60);
    lab.up((x) => { x.pointing = false; });
    if (name) ask(el.tagName === "BUTTON" || el.tagName === "A" ? `What does “${name}” do?` : `What is “${name}”?`);
  };

  const runSearch = (q: string) => {
    const hit = p.search.find(([re]) => re.test(q));
    if (hit) lab.go(hit[1]); else lab.toast("No matching page in this scenario.");
  };

  return (
    <div className={cx(s.lab, st.pointing && s.pointing)} onClickCapture={onClickCapture}>
      <header className={s.top}>
        <Link href={`/lab?exam=${meta.exam}`} className={s.logo}><i>◆</i> Cloud Lab</Link>
        <div style={{ position: "relative" }}>
          <button className={s.tb} onClick={() => lab.up((x) => { x.menu = x.menu === "svc" ? null : "svc"; })}>Services ▾</button>
          {st.menu === "svc" && (
            <div className={s.menu} style={{ left: 0 }}>
              <h5>Services in this lab account</h5>
              <div className={s.svcGrid}>
                {p.services.map(([label, page]) => (
                  <button key={label} onClick={() => { if (page) lab.go(page); else { lab.up((x) => { x.menu = null; }); lab.toast(`${label} isn't part of this scenario.`); } }}>{label}</button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className={s.search}>
          <input placeholder="Search services, features and resources" aria-label="Search the console" onKeyDown={(e) => { if (e.key === "Enter") runSearch(e.currentTarget.value); }} />
        </div>
        <div className={s.tright}>
          {p.topExtra}
          <Link href={`/lab?exam=${meta.exam}`} className={cx(s.tb, s.hideSm)}>🔔 Tickets</Link>
          <span className={cx(s.tb, s.hideSm)}>US East (N. Virginia) · lab</span>
          <div style={{ position: "relative" }}>
            <button className={s.tb} onClick={() => lab.up((x) => { x.menu = x.menu === "acct" ? null : "acct"; })}>CloudAdmin ▾</button>
            {st.menu === "acct" && (
              <div className={s.menu} style={{ right: 0 }}>
                <h5>Northwind Outfitters · lab account</h5>
                <a href={labHref(meta.exam, meta.slug, st.mode === "guided" ? "trouble" : "guided")}>Switch to {st.mode === "guided" ? "Troubleshoot" : "Guided"} mode</a>
                <Link href={`/lab?exam=${meta.exam}`}>Back to all scenarios</Link>
                <Link href="/">Leave Cloud Lab</Link>
              </div>
            )}
          </div>
        </div>
      </header>
      <div className={s.sub}>
        <Link href={`/lab?exam=${meta.exam}`}>Console Home</Link> › <b>{meta.svcName}</b>
        <span className={s.subRight}>
          <span className={cx(s.pill, s.brandPill)}>{track.code} track</span>
          <span className={cx(s.pill, st.mode === "guided" ? s.ok : s.bad)}>{st.mode === "guided" ? "Guided" : "Troubleshoot"}</span>
        </span>
      </div>

      <div className={s.wrap} onClick={() => { if (st.menu) lab.up((x) => { x.menu = null; }); }}>
        <nav className={s.nav} data-pt-area aria-label={`${meta.svcName} pages`}>
          {meta.nav.map((g) => (
            <div key={g.title}>
              {g.big ? <h5>{g.title}</h5> : <h6>{g.title}</h6>}
              {g.items.map(([page, label]) => (
                <button key={page} className={cx(st.page === page && s.navOn, st.pulse === page && st.page !== page && s.pulse)} onClick={() => lab.go(page)}>{label}</button>
              ))}
            </div>
          ))}
        </nav>
        <main className={s.main} data-pt-area>
          {st.pointing && (
            <div className={s.pointBar} data-pointbar>
              <span>🎯 Click anything in the console and Mia will explain it</span>
              <button onClick={() => lab.up((x) => { x.pointing = false; })}>Cancel (Esc)</button>
            </div>
          )}
          {st.done ? <Debrief lab={lab} penalty={p.penalty} onAgain={() => router.push(`${labHref(meta.exam, meta.slug, "trouble")}${st.mode === "trouble" ? `&run=${Date.now()}` : ""}`)} /> : (
            <>
              <AlarmBar lab={lab} ok={met} />
              {p.map}
              {st.flash && (
                <div className={cx(s.flash, st.flash[0] === "ok" ? s.flashOk : s.flashBad)}>
                  <span>{st.flash[1]}</span><button onClick={() => lab.up((x) => { x.flash = null; })} aria-label="Dismiss">×</button>
                </div>
              )}
              {p.page}
              {p.bottom}
            </>
          )}
        </main>
        <aside className={s.drawer}>
          <Drawer lab={lab} goals={goals} met={met} ask={ask} />
        </aside>
      </div>

      {launching ? <LaunchScreen lab={lab} step={launchStep} /> : st.briefing ? <Briefing lab={lab} goals={goals} visual={p.briefingVisual} /> : p.overlay}
      {st.toast && <div className={s.toast} role="status">{st.toast}</div>}
    </div>
  );
}

export function score<D>(st: Core<D>, penalty = 0) {
  return Math.max(0, 100 - st.hints * 10 - st.rcPenalty - penalty);
}

function Timer({ t0, run }: { t0: number; run: boolean }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!run) return;
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [run]);
  return <span>{run ? elapsedSince(t0) : ""}</span>;
}

function AlarmBar<D>({ lab, ok }: { lab: Lab<D>; ok: boolean }) {
  const g = lab.s.mode === "guided";
  const [name, failing, fine] = lab.meta.alarm[lab.s.mode];
  return (
    <div className={cx(s.alarm, ok ? s.alarmOk : g ? s.alarmWarn : s.alarmBad)} role="status" data-name={`${name} alarm`}>
      <span className={s.aDot} />
      <b>{ok ? "OK" : g ? "Setup check" : "In alarm"}</b>
      <span className={s.mono}>{name}</span>
      <span className={s.aMsg}>{ok ? fine : failing}</span>
    </div>
  );
}

function LensButton<D>({ lab }: { lab: Lab<D> }) {
  return (
    <button className={cx(s.lensBtn, lab.s.lens && s.lensOn)} onClick={() => lab.up((x) => { x.lens = !x.lens; })} aria-pressed={lab.s.lens}>
      🔍 Exam lens {lab.s.lens ? "on" : "off"}
    </button>
  );
}

function Lensed<D>({ lab, text }: { lab: Lab<D>; text: string }) {
  const notes = lensNotes(text);
  return (
    <>
      <p><RichText text={text} lens={lab.s.lens} lensClass={s.lensMark} /></p>
      {lab.s.lens && notes.length > 0 && (
        <ol className={s.lensNotes}>{notes.map(([phrase, note]) => <li key={phrase}><b>“{phrase}”</b> → {note}</li>)}</ol>
      )}
    </>
  );
}

function Drawer<D>({ lab, goals, met, ask }: { lab: Lab<D>; goals: Goal[]; met: boolean; ask: (q: string) => void }) {
  const { s: st, meta } = lab;
  const g = st.mode === "guided";
  const stepDone = (i: number) => (meta.stepDone ? meta.stepDone(i, lab.has) : lab.has(meta.steps[i].ev));
  const cur = meta.steps.findIndex((_, i) => !stepDone(i));
  const openMia = () => lab.up((x) => { x.dtab = "mia"; });

  return (
    <>
      <div className={s.drH}>
        <small><span>{g ? "Guided lab" : "Troubleshooting"} · {meta.code}</span><Timer t0={st.t0} run={!st.done && !st.briefing} /></small>
        <b>{meta.title}</b>
      </div>
      <div className={s.drTabs} role="tablist">
        <button role="tab" aria-selected={st.dtab === "lab"} className={cx(st.dtab === "lab" && s.dtabOn)} onClick={() => lab.up((x) => { x.dtab = "lab"; })}>{g ? "Task" : "Ticket"} & goals</button>
        <button role="tab" aria-selected={st.dtab === "mia"} className={cx(st.dtab === "mia" && s.dtabOn)} onClick={openMia}>💬 Ask Mia</button>
      </div>
      {st.dtab === "mia" ? <AskMia lab={lab} ask={ask} /> : (
        <>
          {st.cheer && (
            <div className={s.drS}>
              <div className={s.cheer}>
                <small># northwind-ops · just now</small>
                <div className={s.cm}><span className={s.av}>{st.cheer[0].split(" ").map((w) => w[0]).join("")}</span><div><b>{st.cheer[0]}</b><p>{st.cheer[1]}</p></div></div>
              </div>
            </div>
          )}
          {g ? (
            <>
              <div className={s.drS}>
                <h4 className={s.lensH}>Your task <LensButton lab={lab} /></h4>
                <div style={{ fontSize: 13.5 }}><Lensed lab={lab} text={meta.task} /></div>
              </div>
              <div className={s.drS}>
                <div className={s.mia}>
                  <Image src={MIA} alt="" width={40} height={40} className={s.miaImg} />
                  <p className={s.say}><RichText text={st.done ? "Lab complete. Nicely done." : cur === -1 ? "Everything's in place. Check the goals and finish the lab." : meta.steps[cur].say} /></p>
                </div>
                <button className={cx(s.btn, s.link, s.askLink)} onClick={openMia}>💬 Ask Mia about anything on screen</button>
              </div>
              <div className={s.drS}>
                <h4>Steps</h4>
                <ol className={s.steps}>
                  {meta.steps.map((step, i) => (
                    <li key={step.ev} className={cx(stepDone(i) && s.stepDone, i === cur && s.stepNow)}>
                      <RichText text={step.text} />
                      {i === cur && !st.done && (<><br /><button className={cx(s.btn, s.sec, s.small)} style={{ marginTop: 6 }} onClick={() => lab.up((x) => { x.pulse = step.page; })}>Show me where</button></>)}
                    </li>
                  ))}
                </ol>
              </div>
            </>
          ) : (
            <>
              <div className={s.drS}>
                <h4 className={s.lensH}>Your ticket <LensButton lab={lab} /></h4>
                <div className={cx(s.ticket, st.done && s.ticketDone)}>
                  <div className={s.th}><span>{meta.ticket.id} · {meta.ticket.sev}</span><span className={cx(s.pill, st.done ? s.ok : s.bad)}>{st.done ? "Resolved" : "Open"}</span></div>
                  <b>{meta.ticket.title}</b>
                  <div style={{ marginTop: 4 }}><Lensed lab={lab} text={meta.ticket.body} /></div>
                  <p className={s.from}>From {meta.ticket.from}</p>
                </div>
              </div>
              <div className={s.drS}>
                <div className={s.mia}>
                  <Image src={MIA} alt="" width={40} height={40} className={s.miaImg} />
                  <p className={s.say}>No steps this time. Reproduce the problem, find the root cause, then fix it. Hints are here if you need them, but each one costs 10 points.</p>
                </div>
                <button className={cx(s.btn, s.link, s.askLink)} onClick={openMia}>💬 Ask Mia about a button or idea (free)</button>
                {meta.hints.map((h, i) => i < st.hints
                  ? <div key={i} className={cx(s.hint, s.hintOpen)}>💡 {h}</div>
                  : i === st.hints && !st.done ? <div key={i} className={s.hint}><button className={cx(s.btn, s.link)} onClick={() => lab.up((x) => { x.hints++; })}>Show hint {i + 1} of {meta.hints.length} (−10 points)</button></div> : null)}
              </div>
            </>
          )}
          <div className={s.drS}>
            <h4>Goals</h4>
            <ul className={s.goals}>
              {goals.map((goal) => <li key={goal.text} className={cx(goal.done && s.goalDone)}><i>{goal.done ? "✓" : ""}</i><span>{goal.text}</span></li>)}
            </ul>
          </div>
          <div className={s.drF}><DrawerFoot lab={lab} met={met} /></div>
        </>
      )}
    </>
  );
}

function DrawerFoot<D>({ lab, met }: { lab: Lab<D>; met: boolean }) {
  const { s: st, meta } = lab;
  const [picked, setPicked] = useState<string[]>([]);
  if (st.done) return (<><p style={{ fontWeight: 800, color: "var(--ok)", textAlign: "left", fontSize: 13.5 }}>✓ Done. Your debrief is on the left.</p><Link href={`/lab?exam=${meta.exam}`} className={cx(s.btn, s.sec)} style={{ marginTop: 8 }}>Back to scenarios</Link></>);
  if (st.resolving) {
    const rc = meta.rootCause;
    const toggle = (k: string) => setPicked((cur) => rc.multi ? (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]) : [k]);
    const submit = () => {
      if (!picked.length) return lab.toast("Pick the root cause first.");
      lab.up((x) => {
        const wrong = picked.filter((k) => !rc.right.includes(k)).length, missed = rc.right.filter((k) => !picked.includes(k)).length;
        if (rc.multi) { x.rcPenalty = (wrong + missed) * 10; x.rcNote = wrong + missed ? `Root cause: ${missed} missed, ${wrong} wrong. ${rc.wrongNote}` : "Root cause: all found."; }
        else { x.rcPenalty = wrong ? 20 : 0; x.rcNote = wrong ? `Root cause: not quite. ${rc.wrongNote}` : "Root cause: correct."; }
        x.done = true; x.time = elapsedSince(x.t0); x.resolving = false;
      });
    };
    return (
      <>
        <h4 className={s.h4}>{rc.question}</h4>
        <div className={s.rc}>
          {rc.options.map(([k, t]) => <label key={k}><input type={rc.multi ? "checkbox" : "radio"} name="rc" value={k} checked={picked.includes(k)} onChange={() => toggle(k)} /> {t}</label>)}
        </div>
        <button className={s.btn} style={{ marginTop: 10 }} onClick={submit}>Resolve ticket</button>
      </>
    );
  }
  const g = st.mode === "guided";
  return g ? (
    <><button className={s.btn} disabled={!met} onClick={() => lab.up((x) => { x.done = true; x.time = elapsedSince(x.t0); })}>Finish lab</button><p>{met ? "All goals met." : "Meet every goal to finish."}</p></>
  ) : (
    <><button className={s.btn} disabled={!met} onClick={() => lab.up((x) => { x.resolving = true; })}>Resolve ticket</button><p>{met ? "Fixed? Name the root cause to close the ticket." : "The ticket can't close until the goals are met."}</p></>
  );
}

function LaunchScreen<D>({ lab, step }: { lab: Lab<D>; step: number }) {
  const lines = lab.meta.launch.map((l, i) => (i === lab.meta.launch.length - 1 ? (lab.s.mode === "trouble" ? `Loaded ticket ${lab.meta.ticket.id}` : "Loaded your setup task") : l));
  return (
    <div className={s.overlay}>
      <div className={s.launch} role="status">
        <h3>Setting up your lab…</h3>
        <p>{lab.meta.title} · {lab.s.mode === "guided" ? "Guided" : "Troubleshoot"}</p>
        <ul>{lines.map((l, i) => <li key={l} className={cx(i < step && s.launchOn)}>{l}</li>)}</ul>
      </div>
    </div>
  );
}

function Briefing<D>({ lab, goals, visual }: { lab: Lab<D>; goals: Goal[]; visual?: ReactNode }) {
  const { s: st, meta } = lab;
  const g = st.mode === "guided";
  return (
    <div className={s.overlay}>
      <div className={s.brief} role="dialog" aria-modal="true" aria-labelledby="lab-brief-title">
        <div className={s.briefTop}>
          <p className={s.kicker}>{g ? "Guided lab" : `Incoming ticket · ${meta.ticket.id}`} · {meta.code}</p>
          <h2 id="lab-brief-title">{g ? meta.title : meta.ticket.title}</h2>
        </div>
        <div className={s.briefBody}>
          {g ? (
            <div className={s.mia}><Image src={MIA} alt="" width={40} height={40} className={s.miaImg} /><p className={s.say}>{plainText(meta.task)}</p></div>
          ) : (
            <div className={s.ticket}>
              <div className={s.th}><span>From {meta.ticket.from}</span><span className={cx(s.pill, s.bad)}>{meta.ticket.sev} · open</span></div>
              {plainText(meta.ticket.body)}
            </div>
          )}
          {visual}
          <div className={s.bgrid}>
            <div className={s.bbox}><h4 className={s.h4}>Goals</h4><ul>{goals.filter((x) => !x.optional).map((x) => <li key={x.text}>{x.text}</li>)}</ul></div>
            <div className={s.bbox}><h4 className={s.h4}>What you&apos;ll practise</h4><ul>{meta.practise.map((x) => <li key={x}>{x}</li>)}</ul><p className={s.domain}>{meta.domain}</p></div>
          </div>
          <div className={s.briefFoot}>
            <span style={{ fontSize: 12.5, color: "var(--muted)" }}>{g ? `Mia guides every step · about ${meta.minutes} minutes` : "No steps this time. Hints cost 10 points. Tip: turn on 🔍 Exam lens in the ticket."}</span>
            <button className={s.btn} autoFocus onClick={() => lab.up((x) => { x.briefing = false; x.t0 = Date.now(); })}>{g ? "Start lab" : "Accept ticket"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Debrief<D>({ lab, penalty, onAgain }: { lab: Lab<D>; penalty?: number; onAgain: () => void }) {
  const { s: st, meta } = lab;
  const total = score(st, penalty);
  const answered = Object.keys(st.quizAns).length;
  const right = meta.quiz.filter((q, i) => st.quizAns[i] === q.a).length;
  return (
    <div className={s.deb}>
      <div className={s.debTop}>
        <div className={s.ring} style={{ ["--p" as string]: total }}><b>{total}</b><small>SCORE</small></div>
        <div>
          <p className={s.kicker}>{st.mode === "guided" ? "Guided lab complete" : `${meta.ticket.id} resolved`} · {meta.code}</p>
          <h1>{meta.title}</h1>
          <p>{st.time} · {st.hints} hint{st.hints === 1 ? "" : "s"}{st.rcNote ? ` · ${st.rcNote}` : ""}{penalty ? ` · −${penalty} ${meta.penaltyNote ?? "for an unnecessary cost"}` : ""}</p>
        </div>
      </div>
      <div className={s.debGrid}>
        <div className={cx(s.panel, s.debBox)}>
          <h3>Your path</h3>
          <ol className={s.tl}>{st.log.map(([t, text, miss], i) => <li key={i} className={cx(miss && s.tlMiss)}><span className={s.mono}>{t}</span>{text}</li>)}</ol>
          <p className={s.expert}>⭐ Expert path: {meta.expert}</p>
        </div>
        <div className={cx(s.panel, s.debBox)}>
          <h3>🎯 What the exam tests here</h3>
          <ul className={s.learn}>{meta.learn.map((x) => <li key={x}><RichText text={x} /></li>)}</ul>
          <p className={s.domain}>{meta.domain}</p>
        </div>
      </div>
      <div className={cx(s.panel, s.debBox)}>
        <div className={s.ph} style={{ padding: "0 0 6px" }}>
          <h3 style={{ margin: 0 }}>Check yourself: {meta.quiz.length} exam-style questions</h3>
          <span className={cx(s.pill, answered === meta.quiz.length ? s.ok : s.gray)}>{answered === meta.quiz.length ? `${right} of ${meta.quiz.length} correct` : `${answered} of ${meta.quiz.length} answered`}</span>
        </div>
        {meta.quiz.map((q, i) => {
          const a = st.quizAns[i];
          return (
            <div key={i} className={s.qz}>
              <p><b>{i + 1}.</b> {q.q}</p>
              <div className={s.qo}>
                {q.o.map((o, j) => (
                  <button key={j} disabled={a !== undefined} className={cx(a !== undefined && (j === q.a ? s.qRight : j === a ? s.qWrong : s.qDim))} onClick={() => lab.up((x) => { x.quizAns[i] = j; })}>
                    <span>{"ABCD"[j]}</span>{o}
                  </button>
                ))}
              </div>
              {a !== undefined && <p className={cx(s.why, a === q.a ? s.ok : s.bad)}>{a === q.a ? "✓ Correct. " : "✗ Not quite. "}{q.why}</p>}
            </div>
          );
        })}
        {answered === meta.quiz.length && (
          <div className={s.miaStrip}>
            <Image src={MIA} alt="" width={40} height={40} className={s.miaImg} />
            <span><b>Mia:</b> {right === meta.quiz.length ? "All right. You've got this one." : "Worth another look."} There are more exam questions on this in the <Link href={`/practice/${meta.exam}`}>{meta.code} question bank</Link>.</span>
          </div>
        )}
      </div>
      <div className={s.debFoot}>
        <button className={s.btn} onClick={onAgain}>{st.mode === "guided" ? "Now try it in Troubleshoot mode →" : "Run the ticket again →"}</button>
        <Link href={`/lab?exam=${meta.exam}`} className={cx(s.btn, s.sec)}>Back to scenarios</Link>
      </div>
    </div>
  );
}

// ---------- Ask Mia ----------

const ANSWER_SEEKING = /\b(answer|solution|fix it|fix this|what('?s| is) wrong|root cause|just tell|next|stuck|what should i do)\b/i;

function useAskMia<D>(lab: Lab<D>, context: () => string) {
  const busy = useRef(false);
  return (raw: string) => {
    const q = raw.trim().slice(0, 600);
    if (!q || busy.current) return;
    busy.current = true;
    const { meta } = lab;
    lab.up((x) => { x.dtab = "mia"; x.mia.push({ who: "me", text: q }); x.miaBusy = true; });
    const reply = (m: MiaMsg) => setTimeout(() => { lab.up((x) => { x.mia.push(m); x.miaBusy = false; }); busy.current = false; }, 550);

    if (ANSWER_SEEKING.test(q)) {
      if (lab.s.mode === "trouble") return reply({ who: "mia", hint: true, text: "I won't hand you the fix in Troubleshoot mode. Working it out is what makes it stick on exam day. Start from evidence: reproduce the problem, trace where it stops, then check what changed. I'm happy to explain any button or term on the way." });
      const i = meta.steps.findIndex((_, n) => !(meta.stepDone ? meta.stepDone(n, lab.has) : lab.has(meta.steps[n].ev)));
      return reply({ who: "mia", text: i === -1 ? "You've done every step. Check the goals and finish the lab." : `You're on step ${i + 1}: ${meta.steps[i].text}` });
    }
    const hit = meta.kb.find((k) => k.re.test(q));
    if (hit) return reply({ who: "mia", text: hit.t, exam: hit.exam });

    // Anything else goes to the AI tutor, with what's on screen as context.
    const turns = chatTurns(lab.s.mia);
    lab.up((x) => { x.mia.push({ who: "mia", text: "", ai: true }); });
    const set = (text: string) => lab.up((x) => { const last = x.mia.at(-1); if (last && last.who === "mia") last.text = text; });
    streamPost("/api/ai/lab-chat", { lab: meta.slug, mode: lab.s.mode, context: context().slice(0, 1800), turns }, set)
      .catch((err: Error) => set(err.message || "Mia couldn't answer just now. Please try again."))
      .finally(() => { lab.up((x) => { x.miaBusy = false; }); busy.current = false; });
  };
}

/** The chat so far as alternating learner/tutor turns (the API's shape), ending with the learner. */
function chatTurns(msgs: MiaMsg[]) {
  const turns: { role: "user" | "assistant"; content: string }[] = [];
  for (const m of msgs.slice(1)) {
    const role = m.who === "me" ? "user" : "assistant";
    const content = plainText(m.text);
    if (!content) continue;
    if (!turns.length && role === "assistant") continue;
    if (turns.at(-1)?.role === role) turns[turns.length - 1].content += `\n\n${content}`;
    else turns.push({ role, content });
  }
  while (turns.length > 13 || (turns.length && turns[0].role !== "user")) turns.shift();
  return turns;
}

function AskMia<D>({ lab, ask }: { lab: Lab<D>; ask: (q: string) => void }) {
  const { s: st, meta } = lab;
  const end = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState("");
  const lastText = st.mia.at(-1)?.text;
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [st.mia.length, st.miaBusy, lastText]);
  const chips = [...(meta.chips[st.page] ?? []), st.mode === "trouble" ? "Just tell me the answer" : "What should I do next?"];
  const send = (q: string) => { ask(q); setDraft(""); };
  const showTyping = st.miaBusy && !(st.mia.at(-1)?.who === "mia" && st.mia.at(-1)?.text);
  return (
    <div className={s.mc}>
      <div className={s.mcMsgs} aria-live="polite">
        {st.mia.map((m, i) => m.who === "me" ? <div key={i} className={cx(s.mm, s.mmMe)}>{m.text}</div> : m.text ? (
          <div key={i} className={cx(s.mm, s.mmMia)}>
            <Image src={MIA} alt="" width={30} height={30} />
            <div className={s.mmBody}>
              {m.ai ? <ChatMarkdown text={m.text} /> : <RichText text={m.text} />}
              {m.exam && <p className={s.mx}>🎯 On the exam: {m.exam}</p>}
              {m.hint && st.hints < meta.hints.length && !st.done && (
                <><br /><button className={cx(s.btn, s.sec, s.small)} style={{ marginTop: 8 }} onClick={() => lab.up((x) => { x.hints++; x.mia.push({ who: "mia", text: `💡 Hint ${x.hints}: ${meta.hints[x.hints - 1]}` }); })}>Show hint {st.hints + 1} (−10 points)</button></>
              )}
            </div>
          </div>
        ) : null)}
        {showTyping && <div className={cx(s.mm, s.mmMia)}><Image src={MIA} alt="" width={30} height={30} /><div className={cx(s.mmBody, s.typing)}><i /><i /><i /></div></div>}
        <div ref={end} />
      </div>
      <div className={s.mcChips}>{chips.map((c) => <button key={c} onClick={() => send(c)}>{c}</button>)}</div>
      <form className={s.mcIn} onSubmit={(e) => { e.preventDefault(); send(draft); }}>
        <button type="button" className={cx(s.ptBtn, st.pointing && s.ptOn)} title="Point at something on screen" aria-label="Point at something on screen" onClick={() => lab.up((x) => { x.pointing = !x.pointing; })}>🎯</button>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ask about anything on screen…" aria-label="Ask Mia" maxLength={600} />
        <button className={s.btn} disabled={st.miaBusy}>Ask</button>
      </form>
      <p className={s.mcNote}>Mia explains buttons and ideas for free.{st.mode === "trouble" ? " She won't give away the fix; hints cost points." : ""}</p>
    </div>
  );
}

/** A selectable resource table, console style. */
export function ResourceTable<D>({ lab, title, cols, rows, actions, onSelect }: {
  lab: Lab<D>; title: string; cols: string[]; rows: { id: string; cells: ReactNode[] }[]; actions?: ReactNode; onSelect?: (id: string) => void;
}) {
  const sel = lab.s.sel;
  return (
    <div className={s.panel}>
      <div className={s.ph}><h2>{title} <span className={s.cnt}>({rows.length})</span></h2><div className={s.pa}>{actions}</div></div>
      <input className={s.filter} placeholder={`Filter ${title.toLowerCase()}`} aria-label={`Filter ${title.toLowerCase()}`} />
      <div className={s.tableWrap}>
        <table className={s.t}>
          <thead><tr><th style={{ width: 30 }} />{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={cx(s.rowSel, sel === r.id && s.rowOn)} onClick={() => { lab.up((x) => { x.sel = r.id; x.tab = ""; lab.emit(x, `sel:${r.id}`); }); onSelect?.(r.id); }}>
                <td><span className={cx(s.radio, sel === r.id && s.radioOn)} /></td>
                {r.cells.map((c, i) => <td key={i}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Detail tabs under a selected resource. */
export function DetailTabs<D>({ lab, tabs, children }: { lab: Lab<D>; tabs: [string, string][]; children: (tab: string) => ReactNode }) {
  const tab = lab.s.tab || tabs[0][0];
  return (
    <div className={s.panel}>
      <div className={s.dtabs}>{tabs.map(([k, n]) => <button key={k} className={cx(tab === k && s.dtabOn)} onClick={() => lab.up((x) => { x.tab = k; })}>{n}</button>)}</div>
      {children(tab)}
    </div>
  );
}

export function DetailGrid({ pairs }: { pairs: [string, ReactNode][] }) {
  return <div className={s.dgrid}>{pairs.map(([k, v]) => <div key={k}><small>{k}</small>{v}</div>)}</div>;
}

export { s as styles };
