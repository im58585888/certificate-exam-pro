"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { WaitlistForm } from "@/components/WaitlistForm";
import { FREE_LABS, BUILT_LABS, labHref, TRACKS, type LabExam } from "@/lib/lab/catalog";
import { cx } from "./core";
import { ConsoleTop, Crumb, CrumbBar } from "./LabShell";
import s from "./lab.module.css";

// Shown instead of a premium lab when the learner doesn't have Cloud Lab yet. Styled as the console, so it still
// feels like the product, with the free lab one click away.

export function LabLocked({ exam, title, signedInEmail }: { exam: LabExam; title: string; signedInEmail?: string }) {
  const [menu, setMenu] = useState<"svc" | "acct" | "help" | null>(null);
  const [navOpen, setNavOpen] = useState(true);
  const tr = TRACKS[exam];
  const free = [...FREE_LABS].find((slug) => BUILT_LABS[slug]?.exam === exam);
  const home = `/lab?exam=${exam}`;
  return (
    <div className={s.lab}>
      <ConsoleTop home={home} onSearch={() => {}} menu={menu} setMenu={setMenu}
        services={<><h5>Cloud Lab</h5><Link href={home}>Console Home</Link></>}
        account={<><h5>Northwind Outfitters · lab account</h5><Link href={home}>Back to Console Home</Link><Link href="/">Leave Cloud Lab</Link></>} />
      <CrumbBar navOpen={navOpen} onToggle={() => setNavOpen((o) => !o)}>
        <div className={cx(s.wrap, s.lockWrap)}>
          <main className={s.main}>
            <Crumb>{`Console Home › ${title}`}</Crumb>
            <div className={s.lockBox}>
              <p className={s.lockKicker}>🔒 Cloud Lab · {tr.code}</p>
              <h1>{title}</h1>
              <p className={s.lockLead}>This lab is part of <b>Cloud Lab</b>, our hands-on AWS practice console. Get the ticket, work in a console built like the real one, find the root cause and fix it, with Mia coaching you.</p>
              <ul className={s.lockList}>
                <li>Every lab for SAA-C03 and AIF-C01, in Guided and Troubleshoot mode</li>
                <li>New labs as we build them</li>
                <li>Ask Mia about anything on screen</li>
                <li>No AWS account and no surprise bill. Everything is simulated.</li>
              </ul>
              <div className={s.lockGrid}>
                <div className={s.panel} style={{ padding: "18px 20px", margin: 0 }}>
                  <h2 className={s.lockH}>Cloud Lab is opening soon</h2>
                  <p className={s.lockNote}>Leave your email and we&apos;ll let you know the day it opens.</p>
                  <WaitlistForm signedInEmail={signedInEmail} source="cloud-lab" cta="Notify me when Cloud Lab opens" doneText="You're on the list. We'll email you the day Cloud Lab opens." />
                  {!signedInEmail && <p className={s.lockNote} style={{ marginTop: 10 }}>Already have a pass? <Link href={`/login?next=${encodeURIComponent(home)}`}>Sign in</Link> and every lab unlocks.</p>}
                </div>
                <div className={s.panel} style={{ padding: "18px 20px", margin: 0 }}>
                  <div className={s.mia}><Image src="/mia/thinking.webp" alt="" width={40} height={40} className={s.miaImg} /><p className={s.say}>Want to see how it feels first? One {tr.code} lab is free, both modes.</p></div>
                  {free && <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
                    <Link className={s.btn} href={labHref(exam, free, "guided")}>Try the free lab</Link>
                    <Link className={cx(s.btn, s.sec)} href={home}>See all labs</Link>
                  </div>}
                  {free && <p className={s.lockNote} style={{ marginTop: 10 }}>{BUILT_LABS[free].title}</p>}
                </div>
              </div>
            </div>
          </main>
        </div>
      </CrumbBar>
    </div>
  );
}
