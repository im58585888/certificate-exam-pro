"use client";

import type { LabMode } from "@/lib/lab/catalog";
import { FRAUD_META as META } from "./fraudContent";
import { cx, useLab, type Goal, type Lab } from "./core";
import { DetailGrid, LabShell, ResourceTable, styles as s } from "./LabShell";

// AIF-C01 lab: a card-fraud classifier looks 99% accurate because fraud is 1% of transactions, but its threshold misses
// most fraud. Pick a threshold with recall ≥ 80% and precision ≥ 50%, deploy it, and track recall or F1.

type Metric = "accuracy" | "precision" | "recall" | "f1";
interface FraudState { evalTh: number; formTh: number; deployedTh: number; metric: Metric; formMetric: Metric; replayed: boolean }

const N = 10000, FRAUD = 100;
// Validation results per threshold: [true positives, false positives], out of 100 fraud and 9,900 legitimate.
const RESULTS: Record<string, [number, number]> = {
  "0.10": [98, 1400], "0.15": [97, 760], "0.20": [95, 420], "0.25": [93, 240], "0.30": [90, 150], "0.35": [87, 105], "0.40": [84, 70], "0.45": [80, 52],
  "0.50": [76, 38], "0.55": [72, 28], "0.60": [69, 20], "0.65": [65, 14], "0.70": [61, 10], "0.75": [57, 8], "0.80": [52, 6], "0.85": [47, 4], "0.90": [42, 3], "0.95": [38, 1],
};
const THS = Object.keys(RESULTS).map(Number);
const key = (th: number) => th.toFixed(2);
function stats(th: number) {
  const [tp, fp] = RESULTS[key(th)];
  const fn = FRAUD - tp, tn = N - FRAUD - fp;
  const precision = tp / (tp + fp), recall = tp / FRAUD;
  return { tp, fp, fn, tn, precision, recall, accuracy: (tp + tn) / N, f1: (2 * precision * recall) / (precision + recall), flagged: tp + fp };
}
const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;
const meets = (th: number) => { const k = stats(th); return { recall: k.recall >= 0.8, precision: k.precision >= 0.5 }; };
const METRICS: [Metric, string][] = [["accuracy", "Accuracy"], ["precision", "Precision"], ["recall", "Recall"], ["f1", "F1 score"]];

const initial = (mode: LabMode) => (): FraudState => {
  const th = mode === "trouble" ? 0.95 : 0.5;
  return { evalTh: th, formTh: th, deployedTh: th, metric: "accuracy", formMetric: "accuracy", replayed: false };
};

export function FraudLab({ mode }: { mode: LabMode }) {
  const lab = useLab<FraudState>(META, mode, initial(mode));
  const { s: st } = lab;
  const d = st.d;
  const m = meets(d.deployedTh);
  const goals: Goal[] = [
    { done: m.recall, text: "The live model catches at least 80% of fraud (recall ≥ 80%)" },
    { done: m.precision, text: "At least half of its alerts are real fraud (precision ≥ 50%)" },
    { done: d.metric === "recall" || d.metric === "f1", text: "The dashboard tracks a metric that shows missed fraud" },
  ];
  const pages: Record<string, () => React.ReactNode> = { monitor: () => <Monitor lab={lab} />, data: () => <Data lab={lab} />, eval: () => <Evaluation lab={lab} />, endpoint: () => <Endpoint lab={lab} /> };
  const k = stats(d.deployedTh);
  const context = () => [
    `Mode: ${st.mode === "guided" ? "Guided" : "Troubleshoot"}. Page open: ${st.page}.`,
    `Deployed threshold ${key(d.deployedTh)}: recall ${pct(k.recall)}, precision ${pct(k.precision)}, accuracy ${pct(k.accuracy, 1)}. Evaluation slider at ${key(d.evalTh)}. Dashboard metric: ${d.metric}.`,
    `Done so far: ${[...st.events].filter((e) => META.labels[e]).map((e) => META.labels[e]).join("; ") || "nothing yet"}. Hints used: ${st.hints}.`,
  ].join("\n");
  return (
    <LabShell lab={lab} goals={goals} page={(pages[st.page] ?? pages.monitor)()} context={context}
      briefingVisual={<Matrix th={d.deployedTh} title={`Live model at threshold ${key(d.deployedTh)}`} />}
      services={[["SageMaker AI", "eval"], ["Model monitor", "monitor"], ["Amazon Bedrock", null], ["Comprehend", null], ["S3", null], ["CloudWatch", null]]}
      search={[[/monitor|dashboard/i, "monitor"], [/data|balance/i, "data"], [/eval|matrix|threshold|precision|recall/i, "eval"], [/endpoint|deploy/i, "endpoint"]]} />
  );
}

type P = { lab: Lab<FraudState> };

function Matrix({ th, title }: { th: number; title: string }) {
  const k = stats(th);
  return (
    <div className={s.panel} data-name="Confusion matrix">
      <div className={s.ph}><h2>{title}</h2></div>
      <div className={s.cm}>
        <span /><span>Model said: fraud</span><span>Model said: legit</span>
        <span>Actually fraud (100)</span>
        <div className={cx(s.cmCell, s.cmGood)}><b>{k.tp}</b><small>True positives · caught</small></div>
        <div className={cx(s.cmCell, k.fn > 20 && s.cmBad)}><b>{k.fn}</b><small>False negatives · missed</small></div>
        <span>Actually legit (9,900)</span>
        <div className={cx(s.cmCell, k.fp > k.tp && s.cmBad)}><b>{k.fp.toLocaleString()}</b><small>False positives · false alarms</small></div>
        <div className={cx(s.cmCell, s.cmGood)}><b>{k.tn.toLocaleString()}</b><small>True negatives</small></div>
      </div>
    </div>
  );
}

function Tiles({ th }: { th: number }) {
  const k = stats(th), m = meets(th);
  const tile = (name: string, v: string, note?: [boolean, string]) => (
    <div className={s.stat}><span>{name}</span><b>{v}</b>{note && <small className={s.target} style={{ color: note[0] ? "var(--ok)" : "var(--bad)" }}>{note[0] ? "✓" : "✗"} {note[1]}</small>}</div>
  );
  return (
    <div className={s.stats} style={{ marginBottom: 14 }}>
      {tile("Recall", pct(k.recall), [m.recall, "target ≥ 80%"])}
      {tile("Precision", pct(k.precision), [m.precision, "target ≥ 50%"])}
      {tile("F1 score", k.f1.toFixed(2))}
      {tile("Accuracy", pct(k.accuracy, 1))}
    </div>
  );
}

function Monitor({ lab }: P) {
  const d = lab.s.d;
  const tr = lab.s.mode === "trouble";
  const weekly = (metric: Metric) => {
    // Threshold history: 0.5 for weeks 1-4, then 0.95 (Troubleshoot) for weeks 5-8; the last point is the live threshold.
    const ths = tr ? [0.5, 0.5, 0.5, 0.5, 0.95, 0.95, 0.95, d.deployedTh] : [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, d.deployedTh];
    return ths.map((th) => stats(th)[metric]);
  };
  const vals = weekly(d.metric);
  return (
    <>
      <div className={s.crumb}>SageMaker AI › Model monitor › fraud-scorer</div>
      <div className={s.panel}>
        <div className={s.ph}><h2>{METRICS.find((x) => x[0] === d.metric)![1]}, last 8 weeks</h2><b>{pct(vals.at(-1)!, d.metric === "accuracy" ? 1 : 0)}</b></div>
        <div className={s.chart} role="img" aria-label="Weekly metric chart">{vals.map((v, i) => <i key={i} style={{ height: Math.max(4, v * 64) }} title={pct(v, 1)} />)}</div>
        <div className={s.chartLbl}><span>8 weeks ago</span><span>{tr ? "threshold raised" : ""}</span><span>this week</span></div>
      </div>
      <div className={s.panel}>
        <div className={s.ph}><h2>Monitor settings</h2></div>
        <div className={s.form}>
          <label>Tracked metric
            <select value={d.formMetric} data-name="Tracked metric picker" onChange={(e) => lab.up((x) => { x.d.formMetric = e.target.value as Metric; })}>
              {METRICS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
            </select>
          </label>
          <label>Alarm when below<input type="text" readOnly value={d.formMetric === "accuracy" ? "95%" : d.formMetric === "precision" ? "50%" : d.formMetric === "recall" ? "80%" : "0.60"} /></label>
        </div>
        <div className={s.foot}><span style={{ color: "var(--muted)", fontSize: 12.5 }}>Fraud labels arrive from chargebacks, so this updates weekly.</span>
          <button className={s.btn} onClick={() => lab.up((x) => { x.d.metric = x.d.formMetric; if (x.d.metric === "recall" || x.d.metric === "f1") lab.emit(x, "metric"); x.flash = ["ok", `Model monitor now tracks ${METRICS.find((y) => y[0] === x.d.metric)![1]}.`]; })}>Save settings</button></div>
      </div>
    </>
  );
}

function Data({ lab }: P) {
  return (
    <>
      <div className={s.crumb}>SageMaker AI › Datasets</div>
      <ResourceTable lab={lab} title="Datasets" cols={["Name", "Rows", "Label", "Last updated"]} rows={[{ id: "ds", cells: ["card-transactions (validation)", "10,000", "is_fraud", "Last month"] }]} />
      {lab.s.sel === "ds" && (
        <div className={s.panel}>
          <div className={s.ph}><h2>Class balance</h2></div>
          <div className={s.balance} role="img" aria-label="99% legitimate, 1% fraud"><i style={{ width: "99%", background: "var(--link)" }} /><i style={{ width: "1%", background: "var(--bad)", minWidth: 4 }} /></div>
          <DetailGrid pairs={[["Legitimate", "9,900 (99%)"], ["Fraud", "100 (1%)"], ["Features", "amount, merchant category, country, hour, card age, 14 more"], ["Note", "A model that flagged nothing would be 99% accurate on this data"]]} />
        </div>
      )}
    </>
  );
}

function Evaluation({ lab }: P) {
  const d = lab.s.d;
  return (
    <>
      <div className={s.crumb}>SageMaker AI › Models › fraud-xgb-v3 › Evaluation</div>
      <div className={s.panel}>
        <div className={s.ph}><h2>Decision threshold</h2></div>
        <label className={s.slider} data-name="Threshold slider">Flag as fraud when score ≥
          <input type="range" min={0.1} max={0.95} step={0.05} value={d.evalTh} onChange={(e) => lab.up((x) => { x.d.evalTh = Number(e.target.value); lab.emit(x, "th:look"); })} />
          <span className={s.mono}>{key(d.evalTh)}</span>
        </label>
        <p style={{ padding: "0 14px 12px", color: "var(--muted)", fontSize: 12.5 }}>Trying thresholds here changes nothing live. The deployed threshold is {key(d.deployedTh)}.</p>
      </div>
      <Tiles th={d.evalTh} />
      <Matrix th={d.evalTh} title={`Confusion matrix · validation set at ${key(d.evalTh)}`} />
      <p style={{ color: "var(--muted)", fontSize: 12.5 }}>{stats(d.evalTh).flagged.toLocaleString()} transactions flagged for review at this threshold.</p>
    </>
  );
}

function Endpoint({ lab }: P) {
  const d = lab.s.d;
  const k = stats(d.deployedTh);
  const update = () => lab.up((x) => {
    x.d.deployedTh = x.d.formTh;
    const mm = meets(x.d.deployedTh);
    lab.emit(x, mm.recall && mm.precision ? "deploy:ok" : !mm.precision ? "deploy:flood" : "deploy:miss");
    x.d.replayed = false;
    x.flash = [mm.recall && mm.precision ? "ok" : "bad", `fraud-scorer updated: threshold ${key(x.d.deployedTh)}.${!mm.precision ? " Heads up: fewer than half its alerts would be real fraud." : !mm.recall ? " Heads up: it still misses more than 20% of fraud." : ""}`];
  });
  return (
    <>
      <div className={s.crumb}>SageMaker AI › Endpoints › fraud-scorer</div>
      <ResourceTable lab={lab} title="Endpoints" cols={["Name", "Model", "Status", "Threshold", "Instance"]} rows={[{ id: "ep", cells: ["fraud-scorer", "fraud-xgb-v3", <><span className={s.dot} />InService</>, key(d.deployedTh), "ml.m5.large × 2"] }]} />
      <div className={s.panel}>
        <div className={s.ph}><h2>Update threshold</h2></div>
        <div className={s.form}>
          <label>Decision threshold
            <select value={key(d.formTh)} data-name="Endpoint threshold picker" onChange={(e) => lab.up((x) => { x.d.formTh = Number(e.target.value); })}>
              {THS.map((th) => <option key={th} value={key(th)}>{key(th)}</option>)}
            </select>
          </label>
        </div>
        <div className={s.foot}><span style={{ color: "var(--muted)", fontSize: 12.5 }}>Takes effect immediately. The model isn&apos;t retrained.</span><button className={s.btn} onClick={update}>Update endpoint</button></div>
      </div>
      <div className={s.panel}>
        <div className={s.ph}><h2>Last week, replayed at the live threshold</h2><button className={cx(s.btn, s.sec)} onClick={() => lab.up((x) => { x.d.replayed = true; })}>Replay</button></div>
        {d.replayed ? <DetailGrid pairs={[["Fraud caught", `${k.tp} of 100`], ["Fraud missed", `${k.fn} (≈ $${(k.fn * 660).toLocaleString()} in chargebacks)`], ["Alerts for the team to review", `${k.flagged.toLocaleString()} (${pct(k.precision)} real)`]]} />
          : <p className={s.empty}>Replay last week&apos;s transactions to see what this threshold would have caught.</p>}
      </div>
    </>
  );
}
