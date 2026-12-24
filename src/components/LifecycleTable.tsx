"use client";

import { useState } from "react";
import type { StatusNote } from "@/lib/lifecycle";

export function LifecycleTable({ notes, checked }: { notes: StatusNote[]; checked: string }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [exam, setExam] = useState("");
  const filtered = notes.filter(n =>
    (!status || n.label === status) &&
    (!exam || Object.keys(n.exam ?? {}).includes(exam)) &&
    [n.service, n.text, ...Object.values(n.exam ?? {})].join(" ").toLowerCase().includes(search.trim().toLowerCase())
  );
  const field = "mt-1 w-full min-w-0 rounded-lg border border-line bg-white p-2";
  return (
    <section id="changes" className="mt-12 scroll-mt-20" aria-labelledby="changes-h">
      <h2 id="changes-h" className="text-2xl font-extrabold">AWS service changes by status and exam</h2>
      <p className="mt-2 text-sm text-soft">Lifecycle data checked {checked}. The exam filter shows entries with a study note for that exam.</p>
      <div className="my-4 grid gap-3 rounded-xl bg-brand-soft p-4 sm:grid-cols-2">
        <label className="sm:col-span-2">Search services and replacements
          <input type="search" placeholder="Try Kendra or DataSync" className={field} value={search} onChange={e => setSearch(e.target.value)} />
        </label>
        <label className="min-w-0">Status
          <select className={field} value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {Array.from(new Set(notes.map(n => n.label))).sort().map(s => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>Exam notes
          <select className={field} value={exam} onChange={e => setExam(e.target.value)}>
            <option value="">All exams</option>
            {["aif-c01", "clf-c02", "saa-c03"].map(s => <option value={s} key={s}>{s.toUpperCase()}</option>)}
          </select>
        </label>
      </div>
      <div className="flex items-center justify-between gap-3">
        <p role="status">{filtered.length} of {notes.length} changes</p>
        <button type="button" className="font-bold text-brand underline" onClick={() => { setSearch(""); setStatus(""); setExam(""); }}>Clear filters</button>
      </div>
      <div className="mt-4 grid gap-3">
        {filtered.map((n) => (
          <div id={n.id} key={n.id} className="card scroll-mt-20 p-4">
            <p className="font-extrabold">{n.service} <span className="pill ml-1 bg-warn-soft text-warn">{n.label}</span></p>
            <p className="mt-1 text-[15px] text-soft">{n.text}</p>
            {n.exam && Object.entries(n.exam).map(([slug, t]) => <p key={slug} className="mt-1 text-[15px]"><b>{slug.toUpperCase()}:</b> <span className="text-soft">{t}</span></p>)}
            <a href={n.source.url} className="mt-1 inline-block text-sm text-brand hover:underline" target="_blank" rel="noopener">Source: {n.source.title}</a>
          </div>
        ))}
      </div>
    </section>
  );
}
