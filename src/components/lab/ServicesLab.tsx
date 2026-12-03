"use client";

import type { LabMode } from "@/lib/lab/catalog";
import { SERVICES_META as META } from "./servicesContent";
import { cx, useLab, type Goal, type Lab } from "./core";
import { LabShell, ResourceTable, styles as s } from "./LabShell";

// AIF-C01 lab: route each intake job to the purpose-built AI service that fits its input and the output needed.
// Guided: nothing is routed. Troubleshoot: invoices, calls and photos were wired to the wrong services.

type Job = "invoices" | "calls" | "photos" | "reviews" | "spanish";
type Svc = "" | "textract" | "transcribe" | "rekognition" | "comprehend" | "translate" | "polly" | "bedrock";
type Input = "document" | "audio" | "image" | "text";
interface SvcState { routes: Record<Job, Svc>; lastRun: Record<Job, Svc> | null; running: boolean; runs: number }

const JOBS: [Job, string, Input, string, Svc][] = [
  ["invoices", "Scanned invoices", "document", "Totals, dates and line items", "textract"],
  ["calls", "Recorded support calls", "audio", "Searchable text transcripts", "transcribe"],
  ["photos", "Seller product photos", "image", "Catch unsafe images before they go live", "rekognition"],
  ["reviews", "Customer reviews", "text", "Positive, negative or neutral", "comprehend"],
  ["spanish", "Reviews in Spanish (bonus)", "text", "English text for the support team", "translate"],
];
const SVCS: [Svc, string, Input | "any", string][] = [
  ["textract", "Amazon Textract", "document", "Text, forms and tables extracted from scans and PDFs"],
  ["transcribe", "Amazon Transcribe", "audio", "Text transcript of speech"],
  ["rekognition", "Amazon Rekognition", "image", "Labels, faces, text in images, unsafe-content flags"],
  ["comprehend", "Amazon Comprehend", "text", "Sentiment, entities, key phrases, PII"],
  ["translate", "Amazon Translate", "text", "The same text in another language"],
  ["polly", "Amazon Polly", "text", "Spoken audio (MP3) of the text"],
  ["bedrock", "Amazon Bedrock · Lab-Lite model", "any", "Generated text from a prompt"],
];
const INPUT_NAME: Record<Input, string> = { document: "📄 Scanned PDF", audio: "🎧 Audio (WAV)", image: "🖼️ Image (JPEG)", text: "💬 Text" };
const svcName = (v: Svc) => SVCS.find((x) => x[0] === v)?.[1] ?? "None";

const GOOD: Record<Job, string> = {
  invoices: "INV-20931 · Total $4,812.50 · Due 2026-12-15 · 14 line items extracted (confidence 99%)",
  calls: "1,204 transcripts · “Hi, my order 5521 arrived with a broken pole…” · speaker labels on",
  photos: "312 photos checked · 1 flagged as unsafe (confidence 98%) and held for review",
  reviews: "Sentiment: 62% positive · 27% negative · 11% neutral · 214 negative reviews sent to support",
  spanish: "88 reviews translated es → en · “The tent arrived broken and nobody answered my emails.”",
};

function output(job: Job, svc: Svc): [ok: boolean, text: string] {
  const j = JOBS.find((x) => x[0] === job)!;
  if (!svc) return [false, "No service selected: job skipped."];
  if (svc === j[4]) return [true, GOOD[job]];
  if (svc === "bedrock") return [false, `Plausible-looking output, but unstructured, with no confidence scores, at about 4× the cost of ${svcName(j[4])}. A purpose-built service fits this job.`];
  const input = SVCS.find((x) => x[0] === svc)![2];
  if (svc === "polly") return [false, j[2] === "text" ? "Output: reviews.mp3. Polly read the text aloud. It turns text into speech; it doesn't analyze or translate it." : "Unsupported input: Polly turns text into speech. It can't take audio, images or scans."];
  if (input !== j[2]) {
    if (svc === "rekognition" && j[2] === "document") return [false, "Labels: Document 99%, Paper 97%, Text 95%. No totals: Rekognition describes images; it doesn't extract document fields."];
    if (svc === "textract" && j[2] === "image") return [false, "Found 3 words: “TRAIL”, “PRO”, “2P”. No safety check: Textract reads text in documents and images; it doesn't moderate content."];
    if (svc === "comprehend" && j[2] === "document") return [false, "Totals: empty. Comprehend needs plain text, and a scanned PDF is an image of text."];
    return [false, `Unsupported input: ${svcName(svc)} expects ${input === "audio" ? "audio" : input === "image" ? "images or video" : input === "document" ? "documents" : "text"}, not ${j[2] === "audio" ? "audio" : j[2] === "image" ? "images" : j[2] === "document" ? "scanned documents" : "text"}.`];
  }
  if (job === "reviews" && svc === "translate") return [false, "Translated English → English: no change. Translate converts languages; it doesn't score sentiment."];
  if (job === "spanish" && svc === "comprehend") return [false, "Sentiment: 70% negative (language detected: Spanish). Useful, but the support team still can't read the reviews."];
  return [false, "Output doesn't match what this job needs."];
}

const initial = (mode: LabMode) => (): SvcState => ({
  routes: mode === "trouble" ? { invoices: "comprehend", calls: "polly", photos: "textract", reviews: "comprehend", spanish: "" } : { invoices: "", calls: "", photos: "", reviews: "", spanish: "" },
  lastRun: mode === "trouble" ? { invoices: "comprehend", calls: "polly", photos: "textract", reviews: "comprehend", spanish: "" } : null,
  running: false, runs: 0,
});

export function ServicesLab({ mode }: { mode: LabMode }) {
  const lab = useLab<SvcState>(META, mode, initial(mode));
  const { s: st } = lab;
  const d = st.d;
  const done = (j: Job) => lab.has(`ok:${j}`) && d.lastRun?.[j] === JOBS.find((x) => x[0] === j)![4] && d.routes[j] === d.lastRun?.[j];
  const goals: Goal[] = [
    { done: done("invoices"), text: "Invoice totals are extracted" },
    { done: done("calls"), text: "Calls become readable transcripts" },
    { done: done("photos"), text: "Unsafe photos are caught before they go live" },
    { done: done("reviews"), text: "Reviews get a sentiment score" },
    { done: done("spanish"), text: "Bonus: Spanish reviews arrive in English", optional: true },
  ];
  const pages: Record<string, () => React.ReactNode> = { pipeline: () => <Pipeline lab={lab} />, results: () => <Results lab={lab} />, catalog: () => <Catalog lab={lab} /> };
  const context = () => [
    `Mode: ${st.mode === "guided" ? "Guided" : "Troubleshoot"}. Page open: ${st.page}.`,
    `Routing now: ${JOBS.map(([j, n]) => `${n} → ${svcName(d.routes[j])}`).join("; ")}.`,
    `Last run: ${d.lastRun ? JOBS.map(([j, n]) => `${n}: ${output(j, d.lastRun![j])[0] ? "ok" : "wrong"}`).join("; ") : "none"}.`,
    `Done so far: ${[...st.events].filter((e) => META.labels[e]).map((e) => META.labels[e]).join("; ") || "nothing yet"}. Hints used: ${st.hints}.`,
  ].join("\n");
  return (
    <LabShell lab={lab} goals={goals} page={(pages[st.page] ?? pages.pipeline)()} context={context}
      services={[["Textract", "catalog"], ["Transcribe", "catalog"], ["Rekognition", "catalog"], ["Comprehend", "catalog"], ["Translate", "catalog"], ["Polly", "catalog"], ["Amazon Bedrock", "catalog"], ["S3", null], ["SageMaker AI", null]]}
      search={[[/pipe|route|intake/i, "pipeline"], [/result|output|run/i, "results"], [/catalog|textract|transcribe|rekognition|comprehend|translate|polly|bedrock/i, "catalog"]]} />
  );
}

type P = { lab: Lab<SvcState> };

function Pipeline({ lab }: P) {
  const d = lab.s.d;
  const run = () => {
    lab.up((x) => { x.d.running = true; });
    setTimeout(() => lab.up((x) => {
      x.d.running = false; x.d.runs++;
      x.d.lastRun = { ...x.d.routes };
      lab.emit(x, "run");
      let good = 0;
      for (const [j] of JOBS) if (output(j, x.d.routes[j])[0]) { lab.emit(x, `ok:${j}`); good++; }
      if (Object.values(x.d.routes).includes("bedrock")) lab.emit(x, "fm");
      x.flash = [good >= 4 ? "ok" : "bad", `Sample batch #${x.d.runs} finished: ${good} of ${JOBS.length} job types produced the output they need. See Results.`];
    }), 900);
  };
  return (
    <>
      <div className={s.crumb}>AI services › Intake › Pipeline</div>
      <div className={s.panel}>
        <div className={s.ph}><h2>Routing</h2><div className={s.pa}><button className={s.btn} disabled={d.running} onClick={run} data-name="Run sample batch button">{d.running ? "Running…" : "Run sample batch"}</button></div></div>
        <div className={s.tableWrap}><table className={s.t}>
          <thead><tr><th>Job</th><th>Input</th><th>Output needed</th><th>Send to</th><th>Last run</th></tr></thead>
          <tbody>{JOBS.map(([j, name, input, need]) => {
            const last = d.lastRun ? output(j, d.lastRun[j])[0] : null;
            return (
              <tr key={j}>
                <td><b>{name}</b></td><td>{INPUT_NAME[input]}</td><td>{need}</td>
                <td><select value={d.routes[j]} aria-label={`Service for ${name}`} data-name={`Service picker for ${name}`} onChange={(e) => lab.up((x) => { x.d.routes[j] = e.target.value as Svc; })}>
                  <option value="">Choose a service…</option>
                  {SVCS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                </select></td>
                <td>{last === null ? "–" : <span className={cx(s.pill, last ? s.ok : s.bad)}>{last ? "OK" : "Wrong output"}</span>}{d.lastRun && d.lastRun[j] !== d.routes[j] && <small style={{ color: "var(--muted)" }}> · changed, run again</small>}</td>
              </tr>
            );
          })}</tbody>
        </table></div>
      </div>
      <p style={{ color: "var(--muted)", fontSize: 12.5 }}>A sample batch sends a few real items of each job type through the service you picked.</p>
    </>
  );
}

function Results({ lab }: P) {
  const d = lab.s.d;
  if (!d.lastRun) return (<><div className={s.crumb}>AI services › Intake › Results</div><p className={s.empty}>No runs yet. Route the jobs on Pipeline and run a sample batch.</p></>);
  return (
    <>
      <div className={s.crumb}>AI services › Intake › Results</div>
      <ResourceTable lab={lab} title={`Last run${d.runs ? ` · batch #${d.runs}` : " · yesterday 18:02 (production)"}`} cols={["Job", "Service", "Status", "Output"]}
        rows={JOBS.map(([j, name]) => { const [ok, text] = output(j, d.lastRun![j]); return { id: j, cells: [<b key="n">{name}</b>, svcName(d.lastRun![j]), <span key="p" className={cx(s.pill, ok ? s.ok : s.bad)}>{ok ? "OK" : "Wrong output"}</span>, <span key="o" style={{ whiteSpace: "normal", display: "block", maxWidth: 520 }}>{text}</span>] }; })} />
    </>
  );
}

function Catalog({ lab }: P) {
  return (
    <>
      <div className={s.crumb}>AI services › Service catalog</div>
      <ResourceTable lab={lab} title="AI services in this account" cols={["Service", "Takes in", "Gives back"]}
        rows={SVCS.map(([v, n, input, out]) => ({ id: v, cells: [<b key="n">{n}</b>, input === "any" ? "A text prompt (plus images for some models)" : INPUT_NAME[input], <span key="o" style={{ whiteSpace: "normal" }}>{out}</span>] }))} />
      <p style={{ color: "var(--muted)", fontSize: 12.5 }}>Simplified for practice. Each service has more features than listed here.</p>
    </>
  );
}
