"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import s from "./HeroConsole.module.css";

// Landing hero visual: a small, looping Cloud Lab scene. A ticket comes in, the private route table has a blackhole
// route, the learner points it at the NAT gateway, and the alarm clears. Decorative; the copy beside it carries meaning.

const PHASES = [
  { mia: "A blackhole route means its target is gone. What is 0.0.0.0/0 pointing at?", ok: false, edit: false },
  { mia: "Private subnets go out through a NAT gateway, never straight to the internet gateway.", ok: false, edit: true },
  { mia: "Fixed. On the exam: private subnet + internet updates = NAT gateway.", ok: true, edit: false },
];

export function HeroConsole() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((n) => (n + 1) % PHASES.length), 3400);
    return () => clearInterval(id);
  }, []);
  const p = PHASES[i];
  return (
    <div className={s.stage} aria-hidden="true">
      <div className={s.win}>
        <div className={s.top}>
          <b><i>◆</i> Cloud Lab</b>
          <span className={s.search}>Search</span>
          <span className={s.right}>N. Virginia ▾ <span>CloudAdmin ▾</span></span>
        </div>
        <div className={s.crumbs}><span className={s.toggle} /> <u>VPC</u> / <u>Route tables</u> / rtb-0c33f9</div>
        <div className={s.body}>
          <div className={s.nav}>
            <b>VPC</b>
            <span>Your VPCs</span><span>Subnets</span><span className={s.on}>Route tables</span><span>NAT gateways</span><span>Network ACLs</span>
          </div>
          <div className={s.main}>
            <div className={p.ok ? s.alarmOk : s.alarmBad}>
              <i />{p.ok ? <><b>OK</b> PatchJobFailures · all 3 servers patched</> : <><b>In alarm</b> PatchJobFailures · 3 of 3 servers failing</>}
            </div>
            <div className={s.h}>Routes <span>(2)</span><em className={p.edit ? s.btnPress : ""}>Edit routes</em></div>
            <table className={s.t}>
              <thead><tr><th>Destination</th><th>Target</th><th>Status</th></tr></thead>
              <tbody>
                <tr><td>10.0.0.0/16</td><td>local</td><td className={s.ok}>◉ Active</td></tr>
                <tr className={p.edit ? s.rowEdit : ""}>
                  <td>0.0.0.0/0</td>
                  <td>{p.edit ? <span className={s.sel}>NAT Gateway › nat-03f9a1c2</span> : <u>{p.ok ? "nat-03f9a1c2" : "nat-0b7e55aa"}</u>}</td>
                  <td className={p.ok ? s.ok : p.edit ? s.muted : s.bad}>{p.ok ? "◉ Active" : p.edit ? "–" : "⊗ Blackhole"}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <div className={s.ticket}>
        <small>INC-2041 · Sev 2 <em className={p.ok ? s.resolved : s.open}>{p.ok ? "Resolved" : "Open"}</em></small>
        <b>Patch job failing on all app servers</b>
        <span>From Priya Shah, Platform lead</span>
      </div>
      <div className={s.mia} key={i}>
        <Image src="/mia/avatar.webp" alt="" width={40} height={40} />
        <p>{p.mia}</p>
      </div>
    </div>
  );
}
