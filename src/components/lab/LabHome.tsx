"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { isFreeLab, labHref, PROGRESS_KEY, TRACKS, type LabExam, type LabProgress, type Topic } from "@/lib/lab/catalog";
import { cx } from "./core";
import { ConsoleTop, Crumb, CrumbBar } from "./LabShell";
import s from "./lab.module.css";
import h from "./home.module.css";

// Console Home: a full-screen console. Pick a certification and a topic, then start one of the topic's scenarios in
// Guided or Troubleshoot mode. Laid out like a cloud console's home page and a service dashboard.

const EXAMS = Object.keys(TRACKS) as LabExam[];
const TOPIC_COLORS = ["#8c4fff", "#dd344c", "#e7157b", "#ed7100", "#7aa116", "#01a88d"];
export const topicSlug = (t: Topic) => t.name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Finished labs live in localStorage; read them as an external store so the server render (no progress) hydrates cleanly.
const subscribe = (cb: () => void) => { window.addEventListener("storage", cb); return () => window.removeEventListener("storage", cb); };
const readProgress = () => { try { return localStorage.getItem(PROGRESS_KEY) ?? "{}"; } catch { return "{}"; } };

export function LabHome({ initialExam, initialTopic, unlocked }: { initialExam: LabExam; initialTopic?: string; unlocked: boolean }) {
  const [exam, setExam] = useState<LabExam>(initialExam);
  const [topic, setTopic] = useState<string | null>(TRACKS[initialExam].topics.some((t) => topicSlug(t) === initialTopic) ? initialTopic! : null);
  const [menu, setMenu] = useState<"svc" | "acct" | "help" | null>(null);
  const [navOpen, setNavOpen] = useState(true);
  const raw = useSyncExternalStore(subscribe, readProgress, () => "{}");
  let progress: LabProgress = {};
  try { progress = JSON.parse(raw); } catch { /* ignore bad data */ }

  const tr = TRACKS[exam];
  const tp = tr.topics.find((t) => topicSlug(t) === topic) ?? null;
  const go = (e: LabExam, t: string | null) => {
    setExam(e); setTopic(t); setMenu(null);
    window.history.replaceState(null, "", `/lab?exam=${e}${t ? `&topic=${t}` : ""}`);
    document.querySelector(`.${s.main}`)?.scrollTo(0, 0);
  };
  const search = (q: string) => {
    const re = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    for (const e of EXAMS) for (const t of TRACKS[e].topics) {
      if (re.test(t.name) || t.services.some((x) => re.test(x)) || t.scenarios.some((x) => re.test(x.title) || re.test(x.services))) return go(e, topicSlug(t));
    }
  };
  const done = (slug?: string) => !!slug && (progress[slug]?.guided != null || progress[slug]?.trouble != null);

  return (
    <div className={s.lab} onClick={(e) => { if (menu && !(e.target as Element).closest(`.${s.top}`)) setMenu(null); }}>
      <ConsoleTop
        home={`/lab?exam=${exam}`} onSearch={search} menu={menu} setMenu={setMenu}
        services={
          <>
            <h5>{tr.code} topics</h5>
            <div className={s.svcGrid}>{tr.topics.map((t) => <button key={t.name} onClick={() => go(exam, topicSlug(t))}>{t.icon} {t.name}</button>)}</div>
          </>
        }
        extra={
          <label className={cx(h.exam, s.tbHide)}>
            <span>Exam</span>
            <select value={exam} onChange={(e) => go(e.target.value as LabExam, null)} aria-label="Certification">
              {EXAMS.map((e) => <option key={e} value={e}>{TRACKS[e].code} · {TRACKS[e].name}</option>)}
            </select>
          </label>
        }
        account={
          <>
            <h5>Northwind Outfitters · lab account</h5>
            <Link href={`/practice/${exam}`}>{tr.code} practice questions</Link>
            <Link href="/">Leave Cloud Lab</Link>
          </>
        }
      />
      <CrumbBar navOpen={navOpen} onToggle={() => setNavOpen((o) => !o)} onLink={() => go(exam, null)}>
        <div className={cx(s.wrap, h.wrap, !navOpen && h.closed)}>
          <nav className={s.nav} aria-label="Cloud Lab">
            <div>
              <h5>Cloud Lab<button onClick={() => setNavOpen(false)} aria-label="Close navigation">‹</button></h5>
              <button className={cx(!tp && s.navOn)} onClick={() => go(exam, null)}>Console Home</button>
            </div>
            {EXAMS.map((e) => (
              <div key={e}>
                <h6>{TRACKS[e].code} topics</h6>
                {TRACKS[e].topics.map((t) => (
                  <button key={t.name} className={cx(e === exam && t === tp && s.navOn)} onClick={() => go(e, topicSlug(t))}>{t.name}</button>
                ))}
              </div>
            ))}
            <div>
              <h6>Practice</h6>
              <Link className={h.navLink} href={`/practice/${exam}`}>{tr.code} question bank ↗</Link>
            </div>
          </nav>
          <main className={s.main}>
            {tp ? <TopicPage exam={exam} topic={tp} color={TOPIC_COLORS[tr.topics.indexOf(tp) % TOPIC_COLORS.length]} progress={progress} unlocked={unlocked} />
              : <Home exam={exam} progress={progress} done={done} open={(t) => go(exam, topicSlug(t))} unlocked={unlocked} />}
          </main>
        </div>
      </CrumbBar>
    </div>
  );
}

function Widget({ title, info, count, children, action }: { title: string; info?: string; count?: number; children: ReactNode; action?: ReactNode }) {
  return (
    <section className={cx(s.panel, h.w)}>
      <div className={h.wh}>
        <span className={h.drag} aria-hidden="true">⠿</span>
        <h2>{title}{count != null && <span className={s.cnt}> ({count})</span>}</h2>
        {info && <span className={s.info} title={info}>Info</span>}
        <span className={h.wa}>{action}<span className={h.kebab} aria-hidden="true">⋮</span></span>
      </div>
      <div className={h.wb}>{children}</div>
    </section>
  );
}

function Home({ exam, progress, done, open, unlocked }: { exam: LabExam; progress: LabProgress; done: (slug?: string) => boolean; open: (t: Topic) => void; unlocked: boolean }) {
  const tr = TRACKS[exam];
  const all = tr.topics.flatMap((t) => t.scenarios);
  const built = all.filter((x) => x.built);
  const finished = built.filter((x) => done(x.built)).length;
  const best = Math.max(0, ...built.flatMap((x) => Object.values(progress[x.built!] ?? {}) as number[]));
  const sev = (k: string) => tr.tickets.filter((t) => t[1] === k).length;

  return (
    <>
      <Crumb>Console Home</Crumb>
      <div className={h.hh}>
        <h1>Console Home <span className={s.info}>Info</span></h1>
        <div className={h.hha}>
          <span className={h.muted}>{tr.code} · {tr.name}</span>
        </div>
      </div>

      <div className={h.welcome}>
        <Image src="/mia/thinking.webp" alt="" width={44} height={44} />
        <div>
          <b>Welcome to Northwind Outfitters, CloudAdmin.</b>
          <p>You run the cloud for a made-up outdoor-gear shop. Pick a topic, then start a scenario. <b>Guided</b> walks you through the setup step by step. <b>Troubleshoot</b> gives you a broken system and a ticket, with no instructions. Everything is simulated, so you can break things safely.</p>
          {!unlocked && <p style={{ marginTop: 6 }}><b>Free lab:</b> {(() => { const f = tr.topics.flatMap((t) => t.scenarios).find((x) => x.built && isFreeLab(x.built)); return f ? <a href={labHref(exam, f.built!, "guided")}>{f.title}</a> : null; })()} · Every other lab is part of <b>Cloud Lab</b> 🔒</p>}
        </div>
      </div>

      <div className={h.grid}>
        <Widget title="Topics" count={tr.topics.length} info="Each topic has hands-on scenarios that match one area of the exam.">
          <ul className={h.topics}>
            {tr.topics.map((t, i) => {
              const ready = t.scenarios.filter((x) => x.built).length;
              return (
                <li key={t.name}>
                  <span className={h.ic} style={{ background: TOPIC_COLORS[i % TOPIC_COLORS.length] }} aria-hidden="true">{t.icon}</span>
                  <span className={h.tn}><a href={`/lab?exam=${exam}&topic=${topicSlug(t)}`} onClick={(e) => { e.preventDefault(); open(t); }}>{t.name}</a><small>{t.desc}</small></span>
                  <span className={h.tc}>{ready ? `${ready} of ${t.scenarios.length} ready` : "Coming soon"}</span>
                </li>
              );
            })}
          </ul>
        </Widget>

        <Widget title="Open tickets" info="Troubleshooting tickets from Northwind teams. Each one opens a scenario in Troubleshoot mode.">
          <div className={h.health}>
            <div><small>Open tickets</small><b>{tr.tickets.length}</b></div>
            <div><small>Sev 1</small><b className={sev("Sev 1") ? h.red : ""}>{sev("Sev 1")}</b></div>
            <div><small>Sev 2</small><b>{sev("Sev 2")}</b></div>
            <div><small>Sev 3</small><b>{sev("Sev 3")}</b></div>
          </div>
          <table className={cx(s.t, h.tt)}>
            <tbody>
              {tr.tickets.map(([id, sv, title, slug]) => (
                <tr key={id}>
                  <td><span className={cx(s.pill, sv === "Sev 3" ? s.warn : s.bad)}>{sv}</span></td>
                  <td className={h.wrapCell}><span className={s.mono}>{id}</span> {title}</td>
                  <td style={{ textAlign: "right" }}>{slug ? <Link className={cx(s.btn, s.sec, s.small)} href={labHref(exam, slug, "trouble")}>{!unlocked && !isFreeLab(slug) ? "🔒 " : ""}Investigate</Link> : <span className={cx(s.pill, s.gray)}>Coming soon</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Widget>

        <Widget title="Your progress" info="Saved in this browser.">
          <div className={h.big}>
            <div><small>Labs finished</small><b>{finished}<span> / {built.length}</span></b></div>
            <div><small>Best score</small><b>{finished ? best : "–"}<span>{finished ? " / 100" : ""}</span></b></div>
            <div><small>On the way</small><b>{all.length - built.length}<span> scenarios</span></b></div>
          </div>
          <h3 className={h.sub}>Labs by topic</h3>
          <ul className={h.bars}>
            {tr.topics.map((t) => {
              const n = t.scenarios.length, r = t.scenarios.filter((x) => x.built).length, f = t.scenarios.filter((x) => done(x.built)).length;
              return (
                <li key={t.name}>
                  <span>{t.name}</span>
                  <span className={h.bar} role="img" aria-label={`${t.name}: ${f} finished, ${r} ready, ${n} total`}>
                    <i style={{ width: `${(f / n) * 100}%`, background: "#00802f" }} />
                    <i style={{ width: `${((r - f) / n) * 100}%`, background: "#006ce0" }} />
                  </span>
                  <small>{f}/{n}</small>
                </li>
              );
            })}
          </ul>
          <p className={h.legend}><i style={{ background: "#00802f" }} />Finished <i style={{ background: "#006ce0" }} />Ready to play <i style={{ background: "#ebebf0" }} />Coming soon</p>
        </Widget>

        <Widget title="Lab account" info="This account is simulated. Nothing here touches a real cloud account.">
          <dl className={h.kv}>
            <div><dt>Company</dt><dd>Northwind Outfitters</dd></div>
            <div><dt>Your role</dt><dd>CloudAdmin</dd></div>
            <div><dt>Account ID</dt><dd className={s.mono}>4821-7730-1956</dd></div>
            <div><dt>Region</dt><dd>United States (N. Virginia)</dd></div>
            <div><dt>Real cloud charges</dt><dd><span className={cx(s.pill, s.ok)}>$0.00</span></dd></div>
          </dl>
        </Widget>
      </div>

      <section className={cx(s.panel, h.w)}>
        <div className={h.wh}><span className={h.drag} aria-hidden="true">⠿</span><h2>How a lab works</h2></div>
        <div className={h.how}>
          <div><b>1. Pick a topic</b><p>Each topic matches one area of the {tr.code} exam.</p></div>
          <div><b>2. Choose a mode</b><p><b>Guided</b>: Mia walks you through every step. <b>Troubleshoot</b>: a ticket, a broken system, no steps.</p></div>
          <div><b>3. Work in the console</b><p>Real-looking pages, tables and settings. Ask Mia about anything on screen.</p></div>
          <div><b>4. Get your debrief</b><p>Your score, the expert path, and exam-style questions on what you just did.</p></div>
        </div>
      </section>
    </>
  );
}

function TopicPage({ exam, topic, color, progress, unlocked }: { exam: LabExam; topic: Topic; color: string; progress: LabProgress; unlocked: boolean }) {
  const tr = TRACKS[exam];
  const slugs = topic.scenarios.map((x) => x.built).filter(Boolean);
  const tickets = tr.tickets.filter((t) => t[3] && slugs.includes(t[3]));
  const ready = topic.scenarios.filter((x) => x.built).length;
  return (
    <>
      <Crumb>{`Console Home › ${topic.name}`}</Crumb>
      <div className={h.hh}>
        <h1><span className={h.icBig} style={{ background: color }} aria-hidden="true">{topic.icon}</span>{topic.name} <span className={s.info}>Info</span></h1>
      </div>
      <p className={h.desc}>{topic.desc}. Part of {tr.code} · {tr.name}.</p>

      <section className={cx(s.panel, h.w)}>
        <div className={h.wh}><h2>Resources</h2><span className={s.info}>Info</span></div>
        <div className={h.res}>
          <div><small>Scenarios</small><b>{topic.scenarios.length}</b></div>
          <div><small>Ready to play</small><b>{ready}</b></div>
          <div><small>Open tickets</small><b>{tickets.length}</b></div>
          <div><small>Finished</small><b>{topic.scenarios.filter((x) => x.built && (progress[x.built]?.guided != null || progress[x.built]?.trouble != null)).length}</b></div>
        </div>
        <div className={h.svcs}><small>Services you&apos;ll use</small><div>{topic.services.map((x) => <span key={x} className={h.chip}>{x}</span>)}</div></div>
      </section>

      <section className={s.panel}>
        <div className={s.ph}><h2>Scenarios <span className={s.cnt}>({topic.scenarios.length})</span></h2></div>
        <div className={s.tools}>
          <input className={s.filter} placeholder="Find scenarios" aria-label="Find scenarios" />
          <span className={s.pager} aria-hidden="true"><span>‹</span><b>1</b><span>›</span><span className={s.gear}>⚙</span></span>
        </div>
        <div className={s.tableWrap}>
          <table className={cx(s.t, h.st)}>
            <thead><tr><th>Scenario</th><th>Services</th><th>Time</th><th>Status</th><th>Your best</th><th>Start</th></tr></thead>
            <tbody>
              {topic.scenarios.map((x) => {
                const p = x.built ? progress[x.built] : undefined;
                return (
                  <tr key={x.title} className={cx(!x.built && h.soon)}>
                    <td className={h.wrapCell}><b>{x.title}</b><small>{x.desc}</small></td>
                    <td className={h.wrapCell}>{x.services}</td>
                    <td>~{x.minutes} min</td>
                    <td>{!x.built ? <span className={cx(s.pill, s.gray)}>Coming soon</span> : isFreeLab(x.built) ? <span className={cx(s.pill, s.ok)}>Free</span> : unlocked ? <span className={cx(s.pill, s.ok)}>Available</span> : <span className={h.lock}>🔒 Cloud Lab</span>}</td>
                    <td>{p ? <span className={h.best}>{p.guided != null && <span>Guided {p.guided}</span>}{p.trouble != null && <span>Troubleshoot {p.trouble}</span>}</span> : "–"}</td>
                    <td>
                      {x.built ? (
                        <span className={h.start}>
                          <Link className={cx(s.btn, s.sec, s.small)} href={labHref(exam, x.built, "guided")}>Guided</Link>
                          <Link className={cx(s.btn, s.small)} href={labHref(exam, x.built, "trouble")}>Troubleshoot</Link>
                          {!unlocked && !isFreeLab(x.built) && <span className={h.lockIc} title="Part of Cloud Lab" aria-label="Part of Cloud Lab">🔒</span>}
                        </span>
                      ) : <span className={h.muted}>–</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <p className={h.muted} style={{ fontSize: 13 }}>New to this topic? Start with <b>Guided</b>. Then take the same scenario in <b>Troubleshoot</b> mode.</p>
    </>
  );
}
