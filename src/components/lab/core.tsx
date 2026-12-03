"use client";

import { Fragment, useState, useSyncExternalStore, type ReactNode } from "react";
import type { LabExam, LabMode } from "@/lib/lab/catalog";

// The lab engine shared by every scenario: one mutable store per lab (so handlers can read and change state the way a
// console does), event tracking for steps, goals and the debrief timeline, and the content types a scenario provides.

/** Text with light markup: **bold**, *italic*, `code`, and [[phrase|exam-lens note]]. */
export type Rich = string;

export interface Step { ev: string; page: string; text: Rich; say: Rich }
export interface QuizQ { q: string; o: string[]; a: number; why: string }
export interface KbEntry { re: RegExp; t: Rich; exam?: string }
export interface Goal { done: boolean; text: string; optional?: boolean }

export interface LabMeta {
  slug: string;
  exam: LabExam;
  code: string;
  title: string;
  svcName: string;
  minutes: number;
  ticket: { id: string; sev: string; title: string; body: Rich; from: string };
  task: Rich;
  domain: string;
  practise: string[];
  alarm: Record<LabMode, [name: string, failing: string, ok: string]>;
  cheer: Record<LabMode, [who: string, message: string]>;
  expert: string;
  labels: Record<string, string>;
  steps: Step[];
  stepDone?: (i: number, has: (e: string) => boolean) => boolean;
  hints: string[];
  learn: Rich[];
  quiz: QuizQ[];
  rootCause: { question: string; multi: boolean; options: [string, string][]; right: string[]; wrongNote: string };
  kb: KbEntry[];
  chips: Record<string, string[]>;
  launch: string[];
  nav: { title: string; big?: boolean; items: [page: string, label: string][] }[];
  firstPage: string;
  greeting: Record<LabMode, string>;
  /** Events that are detours (shown in red on the debrief timeline). */
  misses?: RegExp;
  /** Debrief note when the scenario's cost penalty applies. */
  penaltyNote?: string;
}

export type MiaMsg = { who: "me"; text: string } | { who: "mia"; text: string; exam?: string; hint?: boolean; ai?: boolean };

export interface Core<D> {
  mode: LabMode;
  page: string;
  sel: string | null;
  tab: string;
  flash: ["ok" | "bad", string] | null;
  pulse: string | null;
  events: Set<string>;
  log: [time: string, text: string, miss: boolean][];
  hints: number;
  t0: number;
  launched: number;
  briefing: boolean;
  done: boolean;
  time: string;
  resolving: boolean;
  rcPenalty: number;
  rcNote: string;
  lens: boolean;
  quizAns: Record<number, number>;
  celebrated: boolean;
  cheer: [string, string] | null;
  dtab: "lab" | "mia";
  pointing: boolean;
  mia: MiaMsg[];
  miaBusy: boolean;
  toast: string | null;
  menu: "svc" | "acct" | "help" | null;
  /** A question queued for Ask Mia by an "Ask Mia" help link. */
  askQ: string | null;
  /** The help panel (ticket, goals, Ask Mia) on the right is open. */
  helpOpen: boolean;
  d: D;
}

class Store<T> {
  private listeners = new Set<() => void>();
  private version = 0;
  constructor(public s: T) {}
  subscribe = (l: () => void) => { this.listeners.add(l); return () => { this.listeners.delete(l); }; };
  snapshot = () => this.version;
  update = (fn: (s: T) => void) => { fn(this.s); this.version++; this.listeners.forEach((l) => l()); };
}

export interface Lab<D> {
  s: Core<D>;
  meta: LabMeta;
  up: (fn: (s: Core<D>) => void) => void;
  has: (e: string) => boolean;
  emit: (s: Core<D>, e: string) => void;
  go: (page: string) => void;
  toast: (msg: string) => void;
  elapsed: () => string;
}

export function elapsedSince(t0: number) {
  const sec = Math.max(0, Math.floor((Date.now() - t0) / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}

export function useLab<D>(meta: LabMeta, mode: LabMode, initial: () => D): Lab<D> {
  const [store] = useState(() => new Store<Core<D>>({
    mode, page: meta.firstPage, sel: null, tab: "", flash: null, pulse: null, events: new Set(), log: [], hints: 0, t0: 0,
    launched: Date.now(), briefing: true, done: false, time: "", resolving: false, rcPenalty: 0, rcNote: "", lens: false,
    quizAns: {}, celebrated: false, cheer: null, dtab: "lab", pointing: false, mia: [{ who: "mia", text: meta.greeting[mode] }],
    miaBusy: false, toast: null, menu: null, askQ: null, helpOpen: true, d: initial(),
  }));
  useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  const s = store.s;
  const emit = (st: Core<D>, e: string) => {
    if (st.events.has(e)) return;
    st.events.add(e);
    const label = meta.labels[e];
    if (label && !st.briefing) st.log.push([elapsedSince(st.t0), label, !!meta.misses?.test(e)]);
  };
  const toast = (msg: string) => {
    store.update((st) => { st.toast = msg; });
    setTimeout(() => store.update((st) => { if (st.toast === msg) st.toast = null; }), 2800);
  };
  return {
    s, meta, emit, toast,
    up: store.update,
    has: (e) => s.events.has(e),
    go: (page) => store.update((st) => {
      st.page = page; st.sel = null; st.tab = ""; st.flash = null; st.menu = null;
      if (st.pulse === page) st.pulse = null;
      emit(st, `page:${page}`);
    }),
    elapsed: () => elapsedSince(s.t0),
  };
}

// ---------- Rich text ----------

const TOKEN = /(\[\[[^\]|]+\|[^\]]+\]\]|\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g;
const LENS = /\[\[([^\]|]+)\|([^\]]+)\]\]/g;

/** Renders Rich markup. With `lens`, exam-lens phrases are highlighted and numbered; otherwise they read as plain text. */
export function RichText({ text, lens = false, lensClass }: { text: Rich; lens?: boolean; lensClass?: string }) {
  let n = 0;
  return (
    <>
      {text.split(TOKEN).map((part, i) => {
        if (!part) return null;
        const l = part.match(/^\[\[([^\]|]+)\|([^\]]+)\]\]$/);
        if (l) return lens ? <mark key={i} className={lensClass}>{l[1]}<sup>{++n}</sup></mark> : <Fragment key={i}>{l[1]}</Fragment>;
        if (part.startsWith("**") && part.endsWith("**")) return <b key={i}>{part.slice(2, -2)}</b>;
        if (part.startsWith("`") && part.endsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
        if (/^\*[^*].*\*$/.test(part)) return <i key={i}>{part.slice(1, -1)}</i>;
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

export const lensNotes = (text: Rich) => [...text.matchAll(LENS)].map((m) => [m[1], m[2]] as const);
export const plainText = (text: Rich) => text.replace(LENS, "$1").replace(/\*\*|`/g, "");

export function cx(...names: (string | false | null | undefined)[]) {
  return names.filter(Boolean).join(" ");
}

export type { ReactNode };
