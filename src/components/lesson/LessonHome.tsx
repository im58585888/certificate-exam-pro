"use client";

import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";
import { WaitlistForm } from "@/components/WaitlistForm";
import { FREE_LESSONS, LAB_EXAM_CODE, LESSON_PROGRESS_KEY, LESSON_TRACKS, LESSONS, isFreeLesson, lessonHref, type LabExam } from "@/lib/lab/lessons";
import css from "./console.module.css";
import { cx } from "./engine";

// Cloud Lab home (/lab) and the screen shown instead of a premium lesson. Same console chrome as the lessons.

const subscribe = (cb: () => void) => { window.addEventListener("storage", cb); return () => window.removeEventListener("storage", cb); };
const read = () => { try { return localStorage.getItem(LESSON_PROGRESS_KEY) ?? "{}"; } catch { return "{}"; } };
function useDone(): Record<string, number[]> {
  const raw = useSyncExternalStore(subscribe, read, () => "{}");
  try { return JSON.parse(raw); } catch { return {}; }
}

function Chrome({ crumbs, nav, children }: { crumbs: ReactNode[]; nav?: ReactNode; children: ReactNode }) {
  return (
    <div className={css.root}>
      <div className="top">
        <span className="mark"><Link href="/lab"><svg viewBox="0 0 20 20" aria-hidden><rect x="2" y="2" width="16" height="16" rx="4" fill="#16191f" /><path d="M6 10.5l2.6 2.6L14 7.7" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" /></svg></Link><Link href="/lab">CloudLab</Link></span>
        <span className="sp" />
        <Link className="ico" href="/practice/saa-c03" title="Practice questions" style={{ width: "auto", fontSize: 13 }}>Practice questions</Link>
        <Link className="ico" href="/" title="Leave Cloud Lab" style={{ width: "auto", fontSize: 13 }}>Leave Cloud Lab</Link>
        <span className="region">US East (N. Virginia) ▾</span>
        <span className="acct">learner ▾<small>Lab account 1111-2222-3333</small></span>
      </div>
      <div className="crumbbar">
        <span className="ico" style={{ width: 22 }}>▤</span>
        {crumbs.map((c, i) => <span key={i}>{c}{i < crumbs.length - 1 && <> <span className="sep">/</span></>}</span>)}
      </div>
      <div className="shell home">
        <nav className="side">{nav}</nav>
        <main className="main"><div className="inner">{children}</div></main>
      </div>
      <div className="foot"><span>▣ CloudShell</span><span>Feedback</span><span className="sp" /><span>Cloud Lab simulated console · not affiliated with any cloud provider</span></div>
    </div>
  );
}

function Nav({ on }: { on?: string }) {
  return (
    <>
      <h4>Cloud Lab <span>‹</span></h4>
      <div className={cx("it", !on && "on")}><Link href="/lab">Console Home</Link></div>
      {LESSON_TRACKS.map((t) => (
        <div key={t.id}>
          <div className="grp">⌄ {t.name}</div>
          {LESSONS.filter((l) => l.track === t.id).map((l) => <div key={l.id} className={cx("it", on === l.id && "on")}><Link href={lessonHref(l.id)}>{l.id.toUpperCase()} · {l.title}</Link></div>)}
        </div>
      ))}
      <div className="grp">⌄ Coming soon</div>
      <div className="it">AIF-C01 lessons</div>
    </>
  );
}

export function LessonHome({ unlocked }: { unlocked: boolean }) {
  const done = useDone();
  const total = LESSONS.reduce((n, l) => n + l.missions.length, 0);
  const fin = LESSONS.reduce((n, l) => n + (done[l.id]?.length ?? 0), 0);
  const free = LESSONS.find((l) => isFreeLesson(l.id));
  return (
    <Chrome crumbs={["Cloud Lab", "Console Home"]} nav={<Nav />}>
      <h1>Console Home <span className="info">Info</span></h1>
      <p className="desc" style={{ marginTop: 2 }}>SAA-C03 · Solutions Architect Associate</p>
      <div className="card" style={{ display: "flex", gap: 14, alignItems: "flex-start", marginTop: 14 }}>
        <Image src="/mia/thinking.webp" alt="" width={44} height={44} style={{ borderRadius: 99 }} />
        <div style={{ fontSize: 14 }}>
          <b>Welcome to Northwind Outfitters.</b>
          <p style={{ margin: "4px 0 0" }}>You run the cloud for a made-up outdoor-gear shop, in a console built like the real one. Each lesson is 2–4 short missions: <b>predict</b> what happens, <b>do it</b> in the console, <b>see it</b> work, <b>break it</b> on purpose, then <b>remember</b> the facts the exam asks about. Nothing here touches a real cloud account.</p>
          {!unlocked && free && <p style={{ margin: "6px 0 0" }}><b>Free lesson:</b> <Link href={lessonHref(free.id)}>{free.id.toUpperCase()} · {free.title}</Link> · Every other lesson is part of Cloud Lab 🔒</p>}
        </div>
      </div>
      <div style={{ display: "flex", gap: 24, margin: "16px 0 4px", fontSize: 13 }}>
        <div><div className="hint" style={{ margin: 0 }}>Lessons</div><b style={{ fontSize: 22 }}>{LESSONS.length}</b></div>
        <div><div className="hint" style={{ margin: 0 }}>Missions done</div><b style={{ fontSize: 22 }}>{fin}<span style={{ fontWeight: 400, fontSize: 14 }}> / {total}</span></b></div>
        <div><div className="hint" style={{ margin: 0 }}>Saved</div><b style={{ fontSize: 14 }}>in this browser</b></div>
      </div>
      {LESSON_TRACKS.map((t) => (
        <div key={t.id} className="card" style={{ marginTop: 14 }}>
          <h2 style={{ fontSize: 18 }}>{t.name} <span className="desc" style={{ fontWeight: 400 }}>· {t.service}</span></h2>
          {LESSONS.filter((l) => l.track === t.id).map((l) => {
            const d = done[l.id] ?? [];
            const open = unlocked || isFreeLesson(l.id);
            return (
              <div key={l.id} className="lessonRow">
                <span className="lid">{l.id.toUpperCase()}</span>
                <div>
                  <Link href={lessonHref(l.id)} style={{ fontWeight: 700 }}>{open ? "" : "🔒 "}{l.title}</Link>
                  {isFreeLesson(l.id) && !unlocked && <span className="badge ok" style={{ marginLeft: 8 }}>Free</span>}
                  <div className="desc">{l.summary}</div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                    {l.missions.map((m, i) => <Link key={i} href={lessonHref(l.id, i + 1)} className={cx("badge", d.includes(i + 1) && "ok")}>{d.includes(i + 1) ? "✓ " : ""}{i + 1}. {m.title}</Link>)}
                  </div>
                </div>
                <span className="badge">{d.length ? `${d.length} of ${l.missions.length} done` : `${l.missions.length} missions`}</span>
              </div>
            );
          })}
        </div>
      ))}
      <div className="card" style={{ marginTop: 14 }}>
        <h2 style={{ fontSize: 18 }}>AIF-C01 <span className="desc" style={{ fontWeight: 400 }}>· AI Practitioner</span></h2>
        <p className="desc" style={{ marginTop: 4 }}>Hands-on lessons for AIF-C01 are coming. Until then, practise with the <Link href="/practice/aif-c01">AIF-C01 question bank</Link>.</p>
      </div>
    </Chrome>
  );
}

const preview: Record<string, string> = {
  "vpc-1": "Two subnets share a VPC. Only one should have a direct internet route. Trace the route table association for each subnet, then check the gateway attachment and the public address of the test instance.",
  "vpc-3": "An application accepts a request but the reply times out. Follow the return packet. Security groups track connections, while a network ACL needs a matching rule for the response traffic.",
  "vpc-4": "An application needs to read S3 without sending traffic through a NAT gateway. Compare a gateway endpoint route with the private network interfaces and DNS configuration of an interface endpoint.",
  "vpc-5": "VPC A peers with B and B peers with C. A cannot reach C through B because peering is not transitive. Trace the routes needed to connect spokes through a transit gateway.",
  "vpc-6": "A branch office needs a backup path to AWS and a way to resolve private names. Test routing and DNS separately so a failed lookup does not hide a healthy connection.",
  "s3-1": "A file disappears from a versioned bucket after a delete request. Look for a delete marker and identify the previous version before deciding how to restore it.",
  "s3-2": "A team archives logs after a week but reads them frequently during audits. Compare retrieval charges and minimum storage durations with the monthly storage savings before adding a lifecycle rule.",
  "s3-3": "A customer needs temporary access to a single receipt. Keep public access blocked and compare a presigned URL with a policy that would expose the entire bucket.",
  "s3-4": "A bucket has default encryption but the audit requires a particular KMS key. Check which requests can override the default and how the bucket policy enforces the key requirement.",
  "s3-5": "A replication rule copies new uploads but older records are missing at the destination. Compare live replication with Batch Replication and decide which versions require retention.",
  "s3-6": "A large upload fails near completion. Split the object into parts so a retry sends only the failed parts. Compare this with accelerating transfers over a long network path.",
};

export function LessonLocked({ exam, id, title, signedInEmail }: { exam: LabExam; id: string; title: string; signedInEmail?: string }) {
  const free = LESSONS.find((l) => FREE_LESSONS.has(l.id) && l.exam === exam);
  const here = lessonHref(id);
  const lesson = LESSONS.find(l => l.id === id);
  return (
    <Chrome crumbs={[<Link key="h" href="/lab">Cloud Lab</Link>, title]} nav={<Nav on={id} />}>
      <p className="desc" style={{ fontWeight: 700 }}>🔒 Cloud Lab · {LAB_EXAM_CODE[exam]}</p>
      <h1>{title}</h1>
      {lesson && (
        <section className="card" style={{ maxWidth: 760, marginTop: 14, padding: 18 }}>
          <h2 style={{ fontSize: 17 }}>Lesson preview · {lesson.track.toUpperCase()}</h2>
          <p style={{ margin: "8px 0", lineHeight: 1.6 }}>{preview[id] ?? lesson.summary}</p>
          <ol style={{ listStyle: "decimal", paddingLeft: 22, lineHeight: 1.7, marginBottom: 12 }}>
            {lesson.missions.map(m => <li key={m.title}>{m.title}</li>)}
          </ol>
          <Link href={`/aws/${lesson.track}`}>Review the {lesson.track.toUpperCase()} cheat sheet</Link> · <Link href="/exams/saa-c03/free-questions">Free SAA-C03 questions</Link>
        </section>
      )}
      <p style={{ maxWidth: 720, fontSize: 14.5, marginTop: 6 }}>This lesson is part of <b>Cloud Lab</b>, our hands-on practice console. Work through short missions in a console built like the real one, and see exactly why each setting matters, with Mia coaching you.</p>
      <ul style={{ fontSize: 14, lineHeight: 1.7, listStyle: "disc", paddingLeft: 22, margin: "8px 0" }}>
        <li>Every networking and S3 lesson for SAA-C03</li>
        <li>New lessons as we build them</li>
        <li>Ask Mia about anything on screen</li>
        <li>No cloud account and no surprise bill. Everything is simulated.</li>
      </ul>
      <div className="twocol" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 10 }}>
        <div className="card">
          <h2 style={{ fontSize: 17 }}>Cloud Lab is opening soon</h2>
          <p className="desc" style={{ margin: "4px 0 10px" }}>Leave your email and we&apos;ll let you know the day it opens.</p>
          <WaitlistForm signedInEmail={signedInEmail} source="cloud-lab" cta="Notify me when Cloud Lab opens" doneText="You're on the list. We'll email you the day Cloud Lab opens." />
          {!signedInEmail && <p className="desc" style={{ marginTop: 10 }}>Already have a pass? <Link href={`/login?next=${encodeURIComponent(here)}`}>Sign in</Link> and every lesson unlocks.</p>}
        </div>
        <div className="card">
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}><Image src="/mia/thinking.webp" alt="" width={40} height={40} style={{ borderRadius: 99 }} /><p style={{ margin: 0, fontSize: 14 }}>Want to see how it feels first? One {LAB_EXAM_CODE[exam]} lesson is free.</p></div>
          {free && <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
            <Link className="btn" href={lessonHref(free.id)}>Try the free lesson</Link>
            <Link className="btn sec" href="/lab">See all lessons</Link>
          </div>}
          {free && <p className="desc" style={{ marginTop: 10 }}>{free.id.toUpperCase()} · {free.title}</p>}
        </div>
      </div>
    </Chrome>
  );
}
