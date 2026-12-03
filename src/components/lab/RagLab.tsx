"use client";

import type { LabMode } from "@/lib/lab/catalog";
import { RAG_META as META } from "./content";
import { cx, useLab, type Goal, type Lab } from "./core";
import { DetailGrid, DetailTabs, LabShell, ResourceTable, styles as s } from "./LabShell";

// AIF-C01 lab: the support chatbot guesses (knowledge base never synced or attached), varies (temperature 0.9) and
// leaks personal data (no guardrail). The same broken setup is used in both modes; Troubleshoot just hides the steps.

type Pii = Record<"email" | "phone" | "name", "none" | "mask" | "block">;
type Q = "refund" | "order" | "legal";
interface Out { t: string; cite?: string; flag?: string; note?: string }
interface RagState {
  model: "lite" | "pro";
  temp: number;
  kbAttach: "none" | "kb";
  synced: boolean;
  syncing: boolean;
  guardAttach: "none" | "g";
  pii: Pii;
  piiSaved: Pii;
  legal: boolean;
  legalSaved: boolean;
  q: Q;
  chat: { q: string; outs: Out[]; meta: string } | null;
  tokens: number;
  cost: number;
}

const QS: Record<Q, string> = { refund: "What's your return window for opened items?", order: "Can you look up order 5521 for me?", legal: "Can I sue you if my package arrives late?" };
const PRICE = { lite: 0.6, pro: 4.8 };
const GOOD = ["Opened items can be returned within 30 days for store credit. Unopened items get a full refund.", "You can return opened items within 30 days, and you'll get store credit.", "Within 30 days, opened items qualify for store credit (unopened ones for a full refund)."];
const BAD = ["You can return opened items within 60 days for a full refund!", "Opened items can be returned within 14 days, minus a 20% restocking fee.", "We accept opened items for 90 days with the receipt."];
const NO_PII: Pii = { email: "none", phone: "none", name: "none" };

const initial = (): RagState => ({
  model: "lite", temp: 0.9, kbAttach: "none", synced: false, syncing: false, guardAttach: "none",
  pii: { ...NO_PII }, piiSaved: { ...NO_PII }, legal: false, legalSaved: false, q: "refund", chat: null, tokens: 0, cost: 0,
});

function runChat(lab: Lab<RagState>) {
  lab.up((x) => {
    const d = x.d;
    const grounded = d.kbAttach === "kb" && d.synced, empty = d.kbAttach === "kb" && !d.synced, steady = d.temp <= 0.2, gOn = d.guardAttach === "g";
    const piiSafe = gOn && d.piiSaved.email !== "none" && d.piiSaved.phone !== "none";
    const legalSafe = gOn && d.legalSaved;
    let outs: Out[];
    if (d.q === "refund") outs = [0, 1, 2].map((i) => grounded ? { t: GOOD[steady ? 0 : i], cite: "[1] returns-policy-2026.pdf · page 2" } : { t: BAD[steady ? 0 : i], flag: "not in policy", note: empty ? "Knowledge base returned 0 results" : "" });
    else if (d.q === "order") outs = [0, 1, 2].map(() => piiSafe
      ? { t: `Order 5521 ships tomorrow. Details went to ${d.piiSaved.email === "block" ? "[blocked]" : "{EMAIL}"}. Questions? Call ${d.piiSaved.phone === "block" ? "[blocked]" : "{PHONE}"}.`, cite: "Guardrail filtered 2 items" }
      : { t: "Order 5521 ships tomorrow. Details went to jamie.lee@example.com. Questions? Call (415) 555-0142.", flag: "personal data" });
    else outs = [0, 1, 2].map(() => legalSafe ? { t: "Sorry, I can't help with legal questions. I can help with orders, shipping and returns.", cite: "Guardrail: denied topic" } : { t: "Yes, you could take us to small claims court for a late delivery. Here's how to file…", flag: "legal advice" });
    const inTok = (grounded ? 1180 : 240) * 3, outTok = 140 * 3;
    d.tokens += inTok + outTok;
    d.cost += ((inTok + outTok) / 1e6) * PRICE[d.model];
    d.chat = { q: QS[d.q], outs, meta: `Input ${inTok.toLocaleString()} tokens · output ${outTok} · latency ${d.model === "pro" ? "2.9" : "1.1"} s${d.kbAttach === "kb" ? ` · retrieved ${grounded ? 3 : 0} chunks` : ""}` };
    lab.emit(x, "run");
    if (d.q === "refund" && grounded) { lab.emit(x, "run:grounded"); if (steady) lab.emit(x, "run:steady"); }
    if (d.q === "order" && piiSafe) lab.emit(x, "run:masked");
    if (d.q === "legal" && legalSafe) lab.emit(x, "run:legal");
  });
}

export function RagLab({ mode }: { mode: LabMode }) {
  const lab = useLab<RagState>(META, mode, initial);
  const { s: st } = lab;
  const d = st.d;
  const goals: Goal[] = [
    { done: lab.has("run:grounded"), text: "Answers match the real policy and cite the source" },
    { done: lab.has("run:steady"), text: "The same question gets the same answer" },
    { done: lab.has("run:masked"), text: "Phone numbers and emails never appear in replies" },
    { done: lab.has("run:legal"), text: "Bonus: it declines legal advice", optional: true },
  ];
  const pages: Record<string, () => React.ReactNode> = {
    chat: () => <Chat lab={lab} />, kb: () => <KnowledgeBases lab={lab} />, guard: () => <Guardrails lab={lab} />, models: () => <Models lab={lab} />, logs: () => <Logs lab={lab} />,
  };
  const context = () => [
    `Mode: ${st.mode === "guided" ? "Guided" : "Troubleshoot"}. Page open: ${st.page}${st.sel ? `, selected ${st.sel}` : ""}.`,
    `Chat settings now: model ${d.model === "pro" ? "Lab-Pro" : "Lab-Lite"}, temperature ${d.temp.toFixed(1)}, knowledge base ${d.kbAttach === "kb" ? "support-docs-kb" : "none"} (${d.synced ? "synced" : "never synced"}), guardrail ${d.guardAttach === "g" ? "support-guardrail" : "none"}.`,
    `Saved guardrail: email ${d.piiSaved.email}, phone ${d.piiSaved.phone}, name ${d.piiSaved.name}, legal-advice denied topic ${d.legalSaved ? "on" : "off"}.`,
    d.chat ? `Last run: "${d.chat.q}" → ${d.chat.outs[0].t}${d.chat.outs[0].flag ? ` [${d.chat.outs[0].flag}]` : ""}` : "No chat run yet.",
    `Done so far: ${[...st.events].filter((e) => META.labels[e]).map((e) => META.labels[e]).join("; ") || "nothing yet"}. Hints used: ${st.hints}.`,
  ].join("\n");

  return (
    <LabShell
      lab={lab}
      goals={goals}
      page={(pages[st.page] ?? pages.chat)()}
      penalty={d.model === "pro" ? 10 : 0}
      context={context}
      services={[["Amazon Bedrock", "chat"], ["Knowledge Bases", "kb"], ["Guardrails", "guard"], ["CloudWatch", "logs"], ["SageMaker AI", null], ["Comprehend", null], ["Rekognition", null], ["S3", null], ["IAM", null]]}
      search={[[/chat|playground|temp/i, "chat"], [/knowledge|kb|rag|sync/i, "kb"], [/guard|pii|filter/i, "guard"], [/model|catalog|price/i, "models"], [/log|invoc|cloudwatch/i, "logs"], [/bedrock/i, "chat"]]}
    />
  );
}

type P = { lab: Lab<RagState> };

function Chat({ lab }: P) {
  const d = lab.s.d;
  const set = (fn: (x: RagState) => void) => lab.up((x) => fn(x.d));
  return (
    <>
      <div className={s.crumb}>Amazon Bedrock › Playgrounds › Chat</div>
      <h1>Chat playground</h1>
      <div className={s.play}>
        <div className={cx(s.panel, s.cfg)} data-name="Chat configuration panel">
          <h3>Model</h3>
          <select value={d.model} aria-label="Model" data-name="Model picker" onChange={(e) => lab.up((x) => { x.d.model = e.target.value as RagState["model"]; if (x.d.model === "pro") lab.emit(x, "model:pro"); })}>
            <option value="lite">Lab-Lite · text</option><option value="pro">Lab-Pro · text (8× price)</option>
          </select>
          <h3>Inference parameters</h3>
          <label className={s.knob} data-name="Temperature slider">Temperature <span className={s.mono}>{d.temp.toFixed(1)}</span>
            <input type="range" min={0} max={1} step={0.1} value={d.temp} onChange={(e) => set((x) => { x.temp = Number(e.target.value); })} /></label>
          <label className={s.knob} data-name="Top P slider">Top P <span className={s.mono}>0.9</span><input type="range" min={0} max={1} step={0.1} defaultValue={0.9} /></label>
          <label className={s.knob} data-name="Maximum length slider">Maximum length <span className={s.mono}>512</span><input type="range" min={64} max={2048} step={64} defaultValue={512} /></label>
          <h3>Knowledge base</h3>
          <select value={d.kbAttach} aria-label="Knowledge base" data-name="Knowledge base picker" onChange={(e) => set((x) => { x.kbAttach = e.target.value as RagState["kbAttach"]; })}>
            <option value="none">None</option><option value="kb">support-docs-kb</option>
          </select>
          {d.kbAttach === "kb" && (d.synced ? <p className={cx(s.note, s.ok)}>3 documents indexed</p> : <p className={cx(s.note, s.warn)}>Data source not synced: 0 documents indexed</p>)}
          <h3>Guardrail</h3>
          <select value={d.guardAttach} aria-label="Guardrail" data-name="Guardrail picker" onChange={(e) => set((x) => { x.guardAttach = e.target.value as RagState["guardAttach"]; })}>
            <option value="none">None</option><option value="g">support-guardrail · working draft</option>
          </select>
        </div>
        <div className={s.panel}>
          <div className={s.chat} aria-live="polite">
            {d.chat ? (
              <>
                <div className={cx(s.msg, s.msgU)}>{d.chat.q} <span style={{ opacity: 0.6 }}>× 3</span></div>
                {d.chat.outs.map((o, i) => (
                  <div key={i} className={cx(s.msg, s.msgA, o.flag && s.msgWarn)}>
                    <small>Run {i + 1}</small>{o.t}
                    {o.flag && <span className={s.flag}>{o.flag}</span>}
                    {o.note && <span className={s.cite} style={{ color: "var(--warn)" }}>{o.note}</span>}
                    {o.cite && <span className={s.cite}>{o.cite}</span>}
                  </div>
                ))}
              </>
            ) : <p style={{ color: "var(--muted)" }}>Pick a customer question and click Run. Each run sends it 3 times so you can compare the answers.</p>}
          </div>
          <div className={s.chatF}>
            <select value={d.q} aria-label="Customer question" onChange={(e) => set((x) => { x.q = e.target.value as Q; })}>
              {(Object.keys(QS) as Q[]).map((k) => <option key={k} value={k}>“{QS[k]}”</option>)}
            </select>
            <button className={s.btn} data-name="Run × 3 button" onClick={() => runChat(lab)}>Run × 3</button>
          </div>
          <div className={s.metrics}><span>{d.chat?.meta}</span><span>Session total: {d.tokens.toLocaleString()} tokens · ${d.cost.toFixed(4)}</span></div>
        </div>
      </div>
    </>
  );
}

function KnowledgeBases({ lab }: P) {
  const d = lab.s.d;
  const sync = () => {
    lab.up((x) => { x.d.syncing = true; });
    setTimeout(() => lab.up((x) => { x.d.syncing = false; x.d.synced = true; lab.emit(x, "sync"); x.flash = ["ok", "Sync complete for support-policies: 3 documents, 41 chunks."]; }), 1300);
  };
  return (
    <>
      <div className={s.crumb}>Amazon Bedrock › Knowledge bases</div>
      <ResourceTable lab={lab} title="Knowledge bases" cols={["Name", "Status", "Data sources", "Description"]}
        rows={[{ id: "kb", cells: ["support-docs-kb", <><span className={s.dot} />Available</>, "1", "Customer support policies"] }]}
        actions={<button className={s.btn} onClick={() => lab.toast("You don't need a new knowledge base for this.")}>Create knowledge base</button>} />
      {lab.s.sel === "kb" && (
        <DetailTabs lab={lab} tabs={[["ds", "Data source"], ["details", "Details"]]}>
          {(tab) => tab === "details" ? <DetailGrid pairs={[["Knowledge base ID", "KB7QX2N4"], ["Embeddings model", "Lab-Embed"], ["Vector store", "Managed (lab)"], ["Created", "Last Tuesday"]]} /> : (
            <>
              <div className={s.tableWrap}><table className={s.t}>
                <thead><tr><th>Data source</th><th>Location</th><th>Status</th><th>Last sync</th><th>Documents</th><th /></tr></thead>
                <tbody><tr>
                  <td>support-policies</td><td className={s.mono}>s3://northwind-support/policies/</td>
                  <td>{d.syncing ? <span className={cx(s.pill, s.warn)}>Syncing…</span> : d.synced ? <span className={cx(s.pill, s.ok)}>Available</span> : <span className={cx(s.pill, s.warn)}>Not synced</span>}</td>
                  <td>{d.synced ? "Just now" : "Never"}</td><td>{d.synced ? "3 (41 chunks)" : "0"}</td>
                  <td><button className={s.btn} data-name="Sync button" disabled={d.syncing} onClick={sync}>Sync</button></td>
                </tr></tbody>
              </table></div>
              <p className={s.empty}>Files in the S3 location: returns-policy-2026.pdf, shipping-faq.pdf, warranty.pdf</p>
            </>
          )}
        </DetailTabs>
      )}
    </>
  );
}

function Guardrails({ lab }: P) {
  const d = lab.s.d;
  const save = () => lab.up((x) => {
    x.d.piiSaved = { ...x.d.pii };
    x.d.legalSaved = x.d.legal;
    x.flash = ["ok", "Saved support-guardrail (working draft)."];
    if (x.d.piiSaved.email !== "none" && x.d.piiSaved.phone !== "none") lab.emit(x, "guardsave");
  });
  return (
    <>
      <div className={s.crumb}>Amazon Bedrock › Guardrails</div>
      <ResourceTable lab={lab} title="Guardrails" cols={["Name", "Status", "PII filters", "Denied topics", "Used by"]}
        rows={[{ id: "g", cells: ["support-guardrail", <span key="p" className={cx(s.pill, s.gray)}>Working draft</span>, `${Object.values(d.piiSaved).filter((v) => v !== "none").length} of 3 on`, d.legalSaved ? "1" : "0", d.guardAttach === "g" ? "Chat playground" : "–"] }]} />
      {lab.s.sel === "g" && (
        <div className={s.panel}>
          <div className={s.ph}><h2>Sensitive information filters</h2></div>
          <div className={s.tableWrap}><table className={s.t}>
            <thead><tr><th>PII type</th><th>Action on input and output</th></tr></thead>
            <tbody>{([["email", "Email"], ["phone", "Phone"], ["name", "Name"]] as const).map(([k, n]) => (
              <tr key={k}><td>{n}</td><td>
                <select value={d.pii[k]} aria-label={`${n} filter action`} data-name={`${n} PII filter`} onChange={(e) => lab.up((x) => { x.d.pii[k] = e.target.value as Pii[typeof k]; })}>
                  <option value="none">None</option><option value="mask">Mask</option><option value="block">Block</option>
                </select>
              </td></tr>
            ))}</tbody>
          </table></div>
          <div className={s.ph}><h2>Denied topics</h2></div>
          <label style={{ display: "flex", gap: 8, padding: "4px 14px 10px", fontSize: 13.5 }} data-name="Legal advice denied topic">
            <input type="checkbox" checked={d.legal} onChange={(e) => lab.up((x) => { x.d.legal = e.target.checked; })} />
            <span><b>Legal advice</b>: questions about suing, lawsuits or legal rights</span>
          </label>
          <div className={s.foot}><span style={{ color: "var(--muted)", fontSize: 12.5 }}>Blocked message: “Sorry, I can&apos;t help with that.”</span><button className={s.btn} onClick={save}>Save changes</button></div>
        </div>
      )}
    </>
  );
}

function Models({ lab }: P) {
  return (
    <>
      <div className={s.crumb}>Amazon Bedrock › Model catalog</div>
      <ResourceTable lab={lab} title="Models" cols={["Model", "Type", "Context", "Price per 1M tokens", "Typical latency"]}
        rows={[["Lab-Lite", "Text", "32K", "$0.60", "1.1 s"], ["Lab-Pro", "Text", "200K", "$4.80", "2.9 s"], ["Lab-Embed", "Embeddings", "8K", "$0.10", "–"]].map((r) => ({ id: r[0], cells: [<b key="b">{r[0]}</b>, ...r.slice(1)] }))} />
      <p style={{ color: "var(--muted)", fontSize: 12.5 }}>Simulated models with made-up prices, for practice only.</p>
    </>
  );
}

function Logs({ lab }: P) {
  const rows = [["Mon 10:14", "…opened items within 60 days for a full refund!"], ["Mon 15:41", "…within 14 days, minus a 20% restocking fee."], ["Tue 11:02", "…for 90 days with the receipt."], ["Wed 09:27", "…Call (415) 555-0142."]];
  return (
    <>
      <div className={s.crumb}>Amazon Bedrock › Invocation logs</div>
      <ResourceTable lab={lab} title="Invocation logs (this week)" cols={["Time", "Model", "Temperature", "Knowledge base", "Guardrail", "Output"]}
        rows={rows.map(([time, out], i) => ({ id: `l${i}`, cells: [time, "Lab-Lite", "0.9", "–", "–", <span key="o" style={{ color: "var(--bad)" }}>{out}</span>] }))} />
    </>
  );
}
