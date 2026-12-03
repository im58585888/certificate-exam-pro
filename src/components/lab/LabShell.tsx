"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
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
  const [navOpen, setNavOpen] = useState(true);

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

  // "Ask Mia" help links queue a question; send it here, where the chat lives.
  useEffect(() => {
    if (!st.askQ) return;
    const q = st.askQ;
    lab.up((x) => { x.askQ = null; x.dtab = "mia"; x.helpOpen = true; });
    ask(q);
  }, [st.askQ, lab, ask]);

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
      <ConsoleTop
        home={`/lab?exam=${meta.exam}`}
        onSearch={runSearch}
        onSpark={() => lab.up((x) => { x.dtab = "mia"; x.helpOpen = true; })}
        menu={st.menu}
        setMenu={(m) => lab.up((x) => { x.menu = m; })}
        services={
          <>
            <h5>Services in this lab account</h5>
            <div className={s.svcGrid}>
              {p.services.map(([label, page]) => (
                <button key={label} onClick={() => { if (page) lab.go(page); else { lab.up((x) => { x.menu = null; }); lab.toast(`${label} isn't part of this scenario.`); } }}>{label}</button>
              ))}
            </div>
          </>
        }
        extra={<>{p.topExtra}<span className={cx(s.badgeMode, st.mode === "guided" ? s.badgeGuided : s.badgeTrouble, s.tbHide)}>{track.code} · {st.mode === "guided" ? "Guided" : "Troubleshoot"}</span></>}
        account={
          <>
            <h5>Northwind Outfitters · lab account</h5>
            <a href={labHref(meta.exam, meta.slug, st.mode === "guided" ? "trouble" : "guided")}>Switch to {st.mode === "guided" ? "Troubleshoot" : "Guided"} mode</a>
            <Link href={`/lab?exam=${meta.exam}`}>Back to Console Home</Link>
            <Link href="/">Leave Cloud Lab</Link>
          </>
        }
      />
      <CrumbBar navOpen={navOpen} onToggle={() => setNavOpen((o) => !o)} onLink={() => lab.go(meta.nav[0].items[0][0])} helpOpen={st.helpOpen} onHelp={() => lab.up((x) => { x.helpOpen = !x.helpOpen; })}>
      <div className={cx(s.wrap, !navOpen && s.navClosed, !st.helpOpen && s.helpClosed)} onClick={() => { if (st.menu) lab.up((x) => { x.menu = null; }); }}>
        <nav className={s.nav} data-pt-area aria-label={`${meta.svcName} pages`}>
          {meta.nav.map((g, gi) => (
            <div key={g.title}>
              {g.big ? <h5>{g.title}{gi === 0 && <button onClick={() => setNavOpen(false)} aria-label="Close navigation">‹</button>}</h5> : <h6>{g.title}</h6>}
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
              <MiaBanner onAsk={() => lab.up((x) => { x.dtab = "mia"; x.helpOpen = true; })} />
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
      </CrumbBar>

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
                  <div className={s.th}><span>{meta.ticket.id} · {meta.ticket.sev}</span><span className={cx(s.pill, st.done ? s.ok : s.warn)}>{st.done ? "Resolved" : "Open"}</span></div>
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
              <div className={s.th}><span>From {meta.ticket.from}</span><span className={cx(s.pill, s.redPill)}>{meta.ticket.sev} · open</span></div>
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
      <Crumb>{`${meta.svcName} › ${st.mode === "guided" ? "Lab complete" : `${meta.ticket.id} resolved`}`}</Crumb>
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

/** "Ask Mia" help link next to a heading, where the console puts its own help link. Opens Ask Mia with the question. */
export function HelpLink<D>({ lab, q }: { lab: Lab<D>; q: string }) {
  return <button type="button" className={s.help} onClick={() => lab.up((x) => { x.askQ = q; })}>Ask Mia</button>;
}

/** A page heading: title, optional count and description, help link, and the page's buttons on the right. */
export function PageHeader<D>({ lab, title, count, desc, help, actions }: { lab: Lab<D>; title: ReactNode; count?: number; desc?: ReactNode; help?: string; actions?: ReactNode }) {
  return (
    <div className={s.pageH}>
      <div>
        <h1>{title}{count != null && <span className={s.cnt}> ({count})</span>}{help && <HelpLink lab={lab} q={help} />}</h1>
        {desc && <p>{desc}</p>}
      </div>
      {actions && <div className={s.pa}>{actions}</div>}
    </div>
  );
}

/** A list page's resource table: big title with count, refresh, actions, a filter and pager, then rows you select. */
export function ResourceTable<D>({ lab, title, cols, rows, actions, onSelect }: {
  lab: Lab<D>; title: string; cols: string[]; rows: { id: string; cells: ReactNode[] }[]; actions?: ReactNode; onSelect?: (id: string) => void;
}) {
  const sel = lab.s.sel;
  return (
    <section className={s.list}>
      <div className={s.listH}>
        <h2>{title} <span className={s.cnt}>({rows.length})</span><HelpLink lab={lab} q={`What am I looking at in “${title}”, and what do the columns mean?`} /></h2>
        <div className={s.pa}>
          <span className={cx(s.updated, s.tbHide)}>Last updated<br />less than a minute ago</span>
          <button className={cx(s.btn, s.sec, s.iconBtn)} aria-label="Refresh" title="Refresh" onClick={() => lab.toast("Refreshed. Nothing new.")}><Icon d="refresh" /></button>
          {actions}
        </div>
      </div>
      <div className={s.tools}>
        <input className={s.filter} placeholder={`Find ${title.toLowerCase()} by attribute or tag`} aria-label={`Find ${title.toLowerCase()}`} />
        <span className={s.pager} aria-hidden="true"><span>‹</span><b>1</b><span>›</span><span className={s.gear}><Icon d="gear" /></span></span>
      </div>
      <div className={s.tableWrap}>
        <table className={s.t}>
          <thead><tr><th className={s.selCol}><span className={s.cbox} /></th>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={cx(s.rowSel, sel === r.id && s.rowOn)} onClick={() => { lab.up((x) => { x.sel = r.id; x.tab = ""; lab.emit(x, `sel:${r.id}`); }); onSelect?.(r.id); }}>
                <td className={s.selCol}><span className={cx(s.cbox, sel === r.id && s.cboxOn)} /></td>
                {r.cells.map((c, i) => <td key={i}>{c}</td>)}
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={cols.length + 1} className={s.noRows}>No {title.toLowerCase()} found</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** The split panel under a list: the selected resource's name, then its detail tabs. */
export function DetailTabs<D>({ lab, tabs, title, children }: { lab: Lab<D>; tabs: [string, string][]; title?: ReactNode; children: (tab: string) => ReactNode }) {
  const tab = lab.s.tab || tabs[0][0];
  return (
    <section className={s.split}>
      <span className={s.grip} aria-hidden="true" />
      <div className={s.splitH}>
        <h2>{title ?? lab.s.sel}</h2>
        <span className={s.splitIcons} aria-hidden="true"><Icon d="gear" /><span className={s.vsep} /><Icon d="down" /></span>
      </div>
      <div className={s.dtabs} role="tablist">{tabs.map(([k, n]) => <button key={k} role="tab" aria-selected={tab === k} className={cx(tab === k && s.dtabOn)} onClick={() => lab.up((x) => { x.tab = k; })}>{n}</button>)}</div>
      <div className={s.splitB}>{children(tab)}</div>
    </section>
  );
}

const BANNER_KEY = "cloudlab:mia-banner";
const noSub = () => () => {};

/** The help banner at the top of the console, like the console's own assistant banner. Dismissed for good with ×. */
function MiaBanner({ onAsk }: { onAsk: () => void }) {
  const dismissed = useSyncExternalStore(noSub, () => { try { return localStorage.getItem(BANNER_KEY) === "1"; } catch { return false; } }, () => true);
  const [closed, setClosed] = useState(false);
  if (dismissed || closed) return null;
  return (
    <div className={s.infoBar} role="status">
      <span className={s.infoIc}><Icon d="info" /></span>
      <div>
        <b>Cloud Lab now gives you personal help through Mia</b>
        <p>Click <b>Ask Mia</b> next to any heading, or point at anything on screen, and Mia explains it. In Troubleshoot mode she won&apos;t give away the fix.</p>
      </div>
      <button className={cx(s.btn, s.sec)} onClick={onAsk}>Ask Mia</button>
      <button className={s.infoX} aria-label="Dismiss" onClick={() => { try { localStorage.setItem(BANNER_KEY, "1"); } catch { /* storage blocked */ } setClosed(true); }}>×</button>
    </div>
  );
}

// ---------- Console chrome: header, breadcrumb bar ----------

const ICONS = {
  grid: "M3 3h4v4H3zM10 3h4v4h-4zM17 3h4v4h-4zM3 10h4v4H3zM10 10h4v4h-4zM17 10h4v4h-4zM3 17h4v4H3zM10 17h4v4h-4zM17 17h4v4h-4z",
  shell: "M3 4h18v16H3zM7 9l3 3-3 3M12 15h5",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 14H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 3V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 10h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.6 1z",
  menu: "M3 6h18M3 12h18M3 18h18",
  panel: "M3 4h18v16H3zM9 4v16",
  sparkle: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5h.01",
  refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7",
  feedback: "M4 4h16v11H9l-5 4zM9 9h6",
  share: "M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4",
  copy: "M8 8h12v12H8zM4 16V4h12",
  gearSm: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  down: "M6 9l6 6 6-6",
};
export function Icon({ d }: { d: keyof typeof ICONS }) {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[d]} /></svg>;
}

/** The console header: wordmark, services menu, search, icons, mode, region and account. Shared by the labs and Console Home. */
export function ConsoleTop({ home, onSearch, menu, setMenu, services, extra, account, onShell, onSpark }: {
  home: string; onSearch: (q: string) => void; menu: string | null; setMenu: (m: "svc" | "acct" | "help" | null) => void;
  services: ReactNode; extra?: ReactNode; account: ReactNode; onShell?: () => void; onSpark?: () => void;
}) {
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.altKey && e.code === "KeyS") { e.preventDefault(); box.current?.focus(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const toggle = (m: "svc" | "acct" | "help") => setMenu(menu === m ? null : m);
  return (
    <header className={s.top}>
      <Link href={home} className={s.logo}><i>◆</i> Cloud Lab</Link>
      <button className={cx(s.tb, s.tbIcon, s.tbHide)} aria-label="Ask Mia" title="Ask Mia" onClick={onSpark}><Icon d="sparkle" /></button>
      <span className={cx(s.tbSep, s.tbHide)} />
      <div style={{ position: "relative" }}>
        <button className={cx(s.tb, s.tbIcon)} onClick={() => toggle("svc")} aria-label="Services" title="Services"><Icon d="grid" /></button>
        {menu === "svc" && <div className={s.menu} style={{ left: 0 }}>{services}</div>}
      </div>
      <div className={s.search}>
        <input ref={box} placeholder="Search" aria-label="Search the console" onKeyDown={(e) => { if (e.key === "Enter") onSearch(e.currentTarget.value); }} />
        <span className={cx(s.kbd, s.tbHide)}>[Option+S]</span>
      </div>
      <div className={s.tright}>
        <button className={cx(s.tb, s.tbIcon, s.tbHide)} aria-label="CloudShell" title="CloudShell" onClick={onShell}><Icon d="shell" /></button>
        <Link href={home} className={cx(s.tb, s.tbIcon, s.tbHide)} aria-label="Open tickets" title="Open tickets"><Icon d="bell" /></Link>
        <button className={cx(s.tb, s.tbIcon, s.tbHide)} aria-label="Help" title="Help" onClick={() => toggle("help")}><Icon d="help" /></button>
        <button className={cx(s.tb, s.tbIcon, s.tbHide)} aria-label="Settings" title="Settings" onClick={() => toggle("help")}><Icon d="gear" /></button>
        {menu === "help" && (
          <div className={s.menu} style={{ right: 260 }}>
            <h5>Cloud Lab help</h5>
            <Link href={home}>Console Home and topics</Link>
            <Link href="/faq">FAQ</Link>
          </div>
        )}
        <span className={cx(s.tbSep, s.tbHide)} />
        {extra}
        <span className={cx(s.tb, s.tbHide)}>United States (N. Virginia) ▾</span>
        <div style={{ position: "relative" }}>
          <button className={cx(s.tb, s.tbAcct)} onClick={() => toggle("acct")}><span><b>CloudAdmin <span className={s.tbHide}>(4821-7730-1956)</span> ▾</b><small className={s.tbHide}>northwind-admin</small></span></button>
          {menu === "acct" && <div className={s.menu} style={{ right: 0 }}>{account}</div>}
        </div>
      </div>
    </header>
  );
}

const CrumbCtx = createContext<{ slot: HTMLElement | null; onLink?: () => void }>({ slot: null });

/** The bar under the header: navigation toggle and breadcrumbs. Pages render their <Crumb> into it. */
export function CrumbBar({ navOpen, onToggle, onLink, helpOpen, onHelp, children }: {
  navOpen: boolean; onToggle: () => void; onLink?: () => void; helpOpen?: boolean; onHelp?: () => void; children: ReactNode;
}) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <CrumbCtx.Provider value={{ slot, onLink }}>
      <div className={s.crumbBar}>
        <button className={cx(s.navToggle, navOpen && s.navToggleOn)} onClick={onToggle} aria-label={navOpen ? "Close navigation" : "Open navigation"} aria-expanded={navOpen}><Icon d="panel" /></button>
        <div className={s.crumbSlot} ref={setSlot} />
        <span className={s.crumbTools}>
          {onHelp && <button className={cx(s.navToggle, helpOpen && s.navToggleOn)} onClick={onHelp} aria-label={helpOpen ? "Close the help panel" : "Open the help panel"} aria-expanded={helpOpen} title="Help panel"><Icon d="info" /></button>}
          <span className={cx(s.navToggle, s.tbHide)} aria-hidden="true"><Icon d="feedback" /></span>
          <span className={cx(s.navToggle, s.tbHide)} aria-hidden="true"><Icon d="share" /></span>
        </span>
      </div>
      {children}
    </CrumbCtx.Provider>
  );
}

/** Console breadcrumbs from "A › B › C" text, shown in the bar under the header. Earlier parts are links. */
export function Crumb({ children }: { children: ReactNode }) {
  const { slot, onLink } = useContext(CrumbCtx);
  const parts = [children].flat().join("").split(" › ");
  const nav = (
    <nav className={s.crumb} aria-label="Breadcrumbs">
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && <span className={s.crumbSep} aria-hidden="true">/</span>}
          {i === parts.length - 1 ? <span className={s.crumbHere} aria-current="page">{p}</span> : <a className={s.crumbLink} onClick={onLink}>{p}</a>}
        </span>
      ))}
    </nav>
  );
  return slot ? createPortal(nav, slot) : null;
}

export function DetailGrid({ pairs }: { pairs: [string, ReactNode][] }) {
  return <div className={s.dgrid}>{pairs.map(([k, v]) => <div key={k}><small>{k}</small>{v}</div>)}</div>;
}

export { s as styles };
