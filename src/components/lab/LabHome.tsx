"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { labHref, PROGRESS_KEY, TRACKS, type LabExam, type LabProgress } from "@/lib/lab/catalog";
import { cx } from "./core";
import s from "./home.module.css";

// Console home: pick a certification track, see open tickets, browse topics and start a scenario in either mode.

const EXAMS = Object.keys(TRACKS) as LabExam[];

// Finished labs live in localStorage; read them as an external store so the server render (no progress) hydrates cleanly.
const subscribe = (cb: () => void) => { window.addEventListener("storage", cb); return () => window.removeEventListener("storage", cb); };
const readProgress = () => { try { return localStorage.getItem(PROGRESS_KEY) ?? "{}"; } catch { return "{}"; } };

export function LabHome({ initialExam }: { initialExam: LabExam }) {
  const [exam, setExam] = useState<LabExam>(initialExam);
  const [topicIx, setTopicIx] = useState(0);
  const raw = useSyncExternalStore(subscribe, readProgress, () => "{}");
  let progress: LabProgress = {};
  try { progress = JSON.parse(raw); } catch { /* ignore bad data */ }

  const tr = TRACKS[exam];
  const tp = tr.topics[topicIx] ?? tr.topics[0];
  const all = tr.topics.flatMap((t) => t.scenarios);
  const built = all.filter((x) => x.built);
  const finished = built.filter((x) => progress[x.built!]?.guided != null || progress[x.built!]?.trouble != null).length;
  const best = Math.max(0, ...built.flatMap((x) => Object.values(progress[x.built!] ?? {}) as number[]));
  const pickExam = (e: LabExam) => {
    setExam(e); setTopicIx(0);
    window.history.replaceState(null, "", `/lab?exam=${e}`);
  };

  return (
    <div className={s.home}>
      <div className={s.console}>
        <div className={s.bar}>
          <span className={s.logo}><i>◆</i> Cloud Lab</span>
          <span>· Northwind Outfitters</span>
          <small>Simulated console · no real cloud account or charges</small>
        </div>
        <div className={s.body}>
          <div className={s.hh}>
            <div>
              <h1>Console Home</h1>
              <p>Hands-on practice for your AWS exam. You&apos;re the cloud admin for <b>Northwind Outfitters</b>, a made-up outdoor-gear retailer.</p>
            </div>
            <div className={s.tracks} role="tablist" aria-label="Certification track">
              {EXAMS.map((e) => (
                <button key={e} role="tab" aria-selected={e === exam} className={cx(s.track, e === exam && s.trackOn)} onClick={() => pickExam(e)}>
                  <b>{TRACKS[e].code}</b><small>{TRACKS[e].name}</small>
                </button>
              ))}
            </div>
          </div>

          <div className={s.miaStrip}>
            <Image src="/mia/thinking.webp" alt="" width={40} height={40} />
            <span><b>Mia:</b> Start with <b>Guided</b>: I&apos;ll walk you through the setup and point out what the exam asks about. Then take the same scenario in <b>Troubleshoot</b> mode: a broken system, a ticket, and no instructions. Stuck? Ask me anything about the screen you&apos;re on.</span>
          </div>

          <div className={s.widgets}>
            <div className={s.w}>
              <h3>Open tickets <span className={s.badge}>{tr.tickets.length}</span></h3>
              {tr.tickets.map(([id, sev, title, slug]) => (
                <div key={id} className={s.tk}>
                  <span className={cx(s.pill, sev === "Sev 2" ? s.bad : s.warn)}>{sev}</span>
                  <span><b className={s.mono}>{id}</b> {title}</span>
                  {slug ? <Link className={cx(s.btn, s.sec, s.small)} href={labHref(exam, slug, "trouble")}>Investigate</Link>
                    : <span className={cx(s.pill, s.gray)}>Coming soon</span>}
                </div>
              ))}
            </div>
            <div className={s.w}>
              <h3>Your labs</h3>
              <div className={s.kv}><span>Labs finished</span><b>{finished} of {built.length} available</b></div>
              <div className={s.kv}><span>Best score</span><b>{finished ? `${best}/100` : "–"}</b></div>
              <div className={s.kv}><span>Scenarios on the way</span><b>{all.length - built.length}</b></div>
              <p className={s.note}>Saved in this browser.</p>
            </div>
            <div className={s.w}>
              <h3>Lab account</h3>
              <div className={s.kv}><span>Company</span><b>Northwind Outfitters</b></div>
              <div className={s.kv}><span>Your role</span><b>CloudAdmin</b></div>
              <div className={s.kv}><span>Real cloud charges</span><b style={{ color: "var(--ok)" }}>$0.00</b></div>
              <p className={s.note}>Everything here is simulated, so you can break things safely.</p>
            </div>
          </div>

          <div className={s.scen}>
            <div className={s.topics}>
              <h4>Topics</h4>
              {tr.topics.map((t, i) => {
                const ready = t.scenarios.filter((x) => x.built).length;
                return (
                  <button key={t.name} className={cx(s.topic, t === tp && s.topicOn)} aria-pressed={t === tp} onClick={() => setTopicIx(i)}>
                    <span className={s.ic}>{t.icon}</span>
                    <span><b>{t.name}</b><small>{t.scenarios.length} scenarios</small></span>
                    {ready > 0 && <span className={cx(s.pill, s.ok)}>{ready} ready</span>}
                  </button>
                );
              })}
            </div>
            <div className={s.tdet}>
              <h2>{tp.icon} {tp.name}</h2>
              <p className={s.tdesc}>{tp.desc}</p>
              <div className={s.chips}>{tp.services.map((x) => <span key={x} className={s.chip}>{x}</span>)}</div>
              <div className={s.modes}>
                <span><span className={cx(s.pill, s.ok)}>Guided</span> Mia walks you through the setup</span>
                <span><span className={cx(s.pill, s.bad)}>Troubleshoot</span> a ticket, no instructions, find the root cause</span>
              </div>
              {tp.scenarios.map((x) => {
                const p = x.built ? progress[x.built] : undefined;
                return (
                  <div key={x.title} className={s.srow}>
                    <div>
                      <b>{x.title}</b>
                      <p>{x.desc}</p>
                      <div className={s.meta}>
                        <span>{x.services}</span><span>· ~{x.minutes} min</span>
                        {x.built ? <span className={cx(s.pill, s.ok)}>Free</span> : <span className={cx(s.pill, s.gray)}>Coming soon</span>}
                        {p?.guided != null && <span className={cx(s.pill, s.ok)}>✓ Guided {p.guided}</span>}
                        {p?.trouble != null && <span className={cx(s.pill, s.ok)}>✓ Troubleshoot {p.trouble}</span>}
                      </div>
                    </div>
                    {x.built ? (
                      <div className={s.sbtn}>
                        <Link className={cx(s.btn, s.sec)} href={labHref(exam, x.built, "guided")}>Guided</Link>
                        <Link className={s.btn} href={labHref(exam, x.built, "trouble")}>Troubleshoot</Link>
                      </div>
                    ) : (
                      <div className={s.sbtn}><span className={cx(s.btn, s.sec, s.off)} aria-disabled="true">Guided</span><span className={cx(s.btn, s.off)} aria-disabled="true">Troubleshoot</span></div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
