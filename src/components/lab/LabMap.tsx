"use client";

import { useState, type ReactNode } from "react";
import { cx } from "./core";
import { styles as s } from "./LabShell";

// A small animated diagram for a lab: boxes and nodes, traffic that flows along paths, and a red ring where it stops.
// Click a node to read what it does and how the exam asks about it.

export interface MapNode { k: string; x: number; y: number; w: number; label: string; kind?: "key" | "ghost" | "net"; info?: string }
export interface MapBox { x: number; y: number; w: number; h: number; label?: string; kind: "vpc" | "az" | "pub" | "priv" }
export interface MapFlow { via: string[]; bad?: boolean; speed?: number }
export type MapInfo = Record<string, [title: string, text: string, exam?: string]>;

interface Props {
  title: ReactNode;
  height: number;
  boxes?: MapBox[];
  nodes: MapNode[];
  /** Dashed background links between nodes. */
  links?: string[][];
  flows: MapFlow[];
  fail?: string | null;
  info: MapInfo;
  okText?: string;
  badText?: string;
  mini?: boolean;
  extra?: ReactNode;
}

export function LabMap({ title, height, boxes = [], nodes, links = [], flows, fail, info, okText = "traffic flowing", badText = "traffic blocked", mini, extra }: Props) {
  const [open, setOpen] = useState(true);
  const [sel, setSel] = useState<string | null>(null);
  const at = Object.fromEntries(nodes.map((n) => [n.k, n]));
  const line = (keys: string[]) => "M" + keys.filter((k) => at[k]).map((k) => `${at[k].x},${at[k].y}`).join(" L");
  if (!mini && !open) return <div className={s.mapBar}><button className={cx(s.btn, s.link)} onClick={() => setOpen(true)}>▸ Show live map</button></div>;
  const pick = (k: string) => { if (!mini && info[k.split(":")[0]]) setSel((x) => (x === k.split(":")[0] ? null : k.split(":")[0])); };
  const svg = (
    <svg viewBox={`0 0 770 ${height}`} className={s.topo} role="img" aria-label={`Diagram: ${fail ? badText : okText}`}>
      {boxes.map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={b.kind === "vpc" ? 14 : 8} className={s[b.kind]} />
          {b.label && <text x={b.x + 10} y={b.y + 14} className={b.kind === "vpc" ? s.lbl : s.lbl2}>{b.label}</text>}
        </g>
      ))}
      {links.length > 0 && <path className={s.edge} d={links.map(line).join(" ")} />}
      {flows.map((f, i) => <path key={i} className={cx(s.live, f.bad && s.liveBad)} d={line(f.via)} />)}
      {fail && at[fail] && <circle cx={at[fail].x} cy={at[fail].y} r="16" className={s.fail} />}
      {nodes.map((n) => {
        const base = n.k.split(":")[0];
        return (
          <g key={n.k} className={cx(s.nd, n.kind === "key" && s.ndKey, n.kind === "ghost" && s.ndGhost, n.kind === "net" && s.ndNet, sel === base && s.ndSel)}
            data-name={info[base]?.[0] ?? n.label} role={info[base] && !mini ? "button" : undefined} tabIndex={info[base] && !mini ? 0 : -1}
            aria-label={info[base]?.[0] ?? n.label} onClick={() => pick(n.k)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") pick(n.k); }}>
            <rect x={n.x - n.w / 2} y={n.y - 13} width={n.w} height={26} rx={7} /><text x={n.x} y={n.y + 4}>{n.label}</text>
          </g>
        );
      })}
      {flows.map((f, j) => [0, 1, 2].map((i) => {
        const dur = (f.speed ?? 2.4) * (f.bad ? 0.6 : 1);
        return (
          <circle key={`${j}-${i}`} r="4.5" className={cx(s.pk, f.bad && s.pkBad)}>
            <animateMotion dur={`${dur}s`} begin={`-${((i * dur) / 3 + j * 0.2).toFixed(2)}s`} repeatCount="indefinite" path={line(f.via)} />
          </circle>
        );
      }))}
    </svg>
  );
  if (mini) return <div className={s.panel}>{svg}</div>;
  const i = sel ? info[sel] : null;
  return (
    <div className={s.panel}>
      <div className={s.ph}>
        <h2>{title}</h2>
        <div className={s.pa}>
          {extra}
          <span className={s.legend}><i style={{ background: fail ? "var(--bad)" : "var(--brand)" }} />{fail ? badText : okText}</span>
          <button className={cx(s.btn, s.link)} onClick={() => setOpen(false)}>Hide</button>
        </div>
      </div>
      {svg}
      <div className={cx(s.mapInfo, !i && s.mapMuted)}>
        {i ? <><b>{i[0]}</b><p>{i[1]}</p>{i[2] && <p className={s.examAngle}>🎯 Exam angle: {i[2]}</p>}</> : "Click anything on the map to see what it does, how it connects, and how the exam asks about it."}
      </div>
    </div>
  );
}
