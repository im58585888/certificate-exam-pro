"use client";

import { useEffect, useRef, useState } from "react";
import type { LabMode } from "@/lib/lab/catalog";
import { ENDPOINT_META as META } from "./endpointContent";
import { cx, useLab, type Goal, type Lab } from "./core";
import { Crumb, DetailGrid, DetailTabs, HelpLink, Icon, LabShell, PageHeader, ResourceTable, styles as s } from "./LabShell";
import { LabMap, type MapInfo } from "./LabMap";

// SAA-C03 lab: S3 uploads from private subnets go through the NAT gateway and pay per-GB processing. The fix is a free
// S3 gateway endpoint associated with the private route table. Same setup in both modes; Troubleshoot adds the bill.

type Rt = "main" | "public" | "private";
interface Endpoint { id: string; type: "Gateway" | "Interface"; svc: string; rts: Rt[] }
interface EndState {
  endpoints: Endpoint[];
  wizard: { svc: string; rts: Rt[] } | null;
  manage: Rt[] | null;
  policy: boolean;
  shell: boolean;
  term: ["c" | "o" | "e", string][];
  uploads: number;
}

const RTS: Record<Rt, [id: string, name: string, used: string]> = {
  main: ["rtb-0a11d2", "main-rt", "subnets without an explicit association"],
  public: ["rtb-0b22e7", "public-rt", "public-a, public-b"],
  private: ["rtb-0c33f9", "private-app-rt", "private-app-a, private-app-b (the app servers)"],
};
const SERVICES: [key: string, name: string, type: Endpoint["type"]][] = [
  ["s3-gw", "com.amazonaws.us-east-1.s3", "Gateway"], ["s3-if", "com.amazonaws.us-east-1.s3", "Interface"],
  ["ddb-gw", "com.amazonaws.us-east-1.dynamodb", "Gateway"], ["ssm-if", "com.amazonaws.us-east-1.ssm", "Interface"], ["sqs-if", "com.amazonaws.us-east-1.sqs", "Interface"],
];
const mono = (t: string) => <span className={s.mono}>{t}</span>;
const gwOnPrivate = (d: EndState) => d.endpoints.some((e) => e.svc === "s3" && e.type === "Gateway" && e.rts.includes("private"));
const s3Iface = (d: EndState) => d.endpoints.some((e) => e.svc === "s3" && e.type === "Interface");
const offNat = (d: EndState) => gwOnPrivate(d) || s3Iface(d);

const initial = (): EndState => ({ endpoints: [], wizard: null, manage: null, policy: false, shell: false, term: [["o", "Starting session with SessionId: cloudadmin-5e1d07c4aa"]], uploads: 0 });

export function EndpointLab({ mode }: { mode: LabMode }) {
  const lab = useLab<EndState>(META, mode, initial);
  const { s: st } = lab;
  const d = st.d;
  const goals: Goal[] = [
    { done: offNat(d) && lab.has("verify"), text: "S3 uploads from the app servers skip the NAT gateway (verified with an upload)" },
    { done: lab.has("inet"), text: "The app servers can still reach the internet for patches (checked)" },
    { done: d.policy && gwOnPrivate(d), text: "Bonus: the bucket only accepts traffic through your endpoint", optional: true },
  ];
  const pages: Record<string, () => React.ReactNode> = {
    cost: () => <Cost lab={lab} />, rtbs: () => <RouteTables lab={lab} />, nat: () => <NatGateways lab={lab} />, endpoints: () => <Endpoints lab={lab} />,
    instances: () => <Instances lab={lab} />, s3: () => <Bucket lab={lab} />,
  };
  const context = () => [
    `Mode: ${st.mode === "guided" ? "Guided" : "Troubleshoot"}. Page open: ${st.page}${st.sel ? `, selected ${st.sel}` : ""}${d.wizard ? " (create endpoint wizard)" : ""}.`,
    `VPC endpoints now: ${d.endpoints.map((e) => `${e.id} ${e.svc} ${e.type}${e.type === "Gateway" ? ` on ${e.rts.map((r) => RTS[r][1]).join(", ") || "no route tables"}` : ""}`).join("; ") || "none"}.`,
    `Bucket policy requires endpoint: ${d.policy ? "yes" : "no"}.`,
    `Done so far: ${[...st.events].filter((e) => META.labels[e]).map((e) => META.labels[e]).join("; ") || "nothing yet"}. Hints used: ${st.hints}.`,
  ].join("\n");
  return (
    <LabShell
      lab={lab} goals={goals} page={(pages[st.page] ?? pages.cost)()} penalty={s3Iface(d) ? 10 : 0}
      map={<PathMap d={d} />} briefingVisual={<PathMap d={d} mini />}
      bottom={d.shell ? <Terminal lab={lab} /> : null}
      topExtra={<button className={s.tb} onClick={() => lab.up((x) => { x.d.shell = !x.d.shell; })}>&gt;_ Terminal</button>}
      context={context}
      services={[["Cost Explorer", "cost"], ["VPC", "endpoints"], ["EC2", "instances"], ["S3", "s3"], ["IAM", null], ["CloudWatch", null], ["DynamoDB", null]]}
      search={[[/endpoint|vpce|privatelink/i, "endpoints"], [/rout/i, "rtbs"], [/nat/i, "nat"], [/cost|bill|budget/i, "cost"], [/instance|ec2/i, "instances"], [/s3|bucket/i, "s3"]]}
    />
  );
}

type P = { lab: Lab<EndState> };

function Bars({ bars, unit, labels }: { bars: number[]; unit: string; labels: [string, string, string] }) {
  const max = Math.max(...bars, 1);
  return (<><div className={s.chart} role="img" aria-label={`Chart in ${unit}`}>{bars.map((b, i) => <i key={i} style={{ height: (b / max) * 64 + 2 }} title={`${b} ${unit}`} />)}</div><div className={s.chartLbl}><span>{labels[0]}</span><span>{labels[1]}</span><span>{labels[2]}</span></div></>);
}

function Cost({ lab }: P) {
  const tr = lab.s.mode === "trouble";
  const daily = Array.from({ length: 14 }, (_, i) => (tr && i >= 2 ? (i === 13 && offNat(lab.s.d) && lab.has("verify") ? 26 : 214) : 26));
  const rows = tr
    ? [["NAT Gateway: data processing", "$3,872.40", "+2,950%"], ["EC2: instance hours", "$412.80", "+1%"], ["NAT Gateway: hours", "$32.40", "0%"], ["S3: requests and storage", "$61.20", "+84%"]]
    : [["EC2: instance hours", "$412.80", "+1%"], ["NAT Gateway: data processing", "$126.10", "+2%"], ["NAT Gateway: hours", "$32.40", "0%"], ["S3: requests and storage", "$18.90", "+3%"]];
  return (
    <>
      <Crumb>Billing › Cost Explorer</Crumb>
      <div className={s.panel}>
        <div className={s.ph}><h2>Daily cost, last 14 days</h2><span className={cx(s.pill, tr ? s.bad : s.gray)}>{tr ? "Forecast $6,240 · budget $2,000" : "Forecast $1,840 · budget $2,000"}</span></div>
        <Bars bars={daily} unit="USD" labels={["14 days ago", tr ? "the 3rd: export goes live" : "", "today"]} />
      </div>
      <ResourceTable lab={lab} title="Month to date by usage type" cols={["Usage type", "Cost", "vs last month"]} rows={rows.map((r, i) => ({ id: `c${i}`, cells: [r[0], <b key="c">{r[1]}</b>, r[2]] }))} />
    </>
  );
}

function NatGateways({ lab }: P) {
  const tr = lab.s.mode === "trouble";
  const fixed = offNat(lab.s.d) && lab.has("verify");
  const bars = Array.from({ length: 14 }, (_, i) => (tr && i >= 2 ? (i === 13 && fixed ? 0.3 : 4.4) : 0.3));
  return (
    <>
      <Crumb>VPC › NAT gateways</Crumb>
      <ResourceTable lab={lab} title="NAT gateways" cols={["Name", "NAT gateway ID", "State", "Subnet", "Primary public IPv4"]}
        rows={[{ id: "nat", cells: ["nat-public-a", mono("nat-03f9a1c2"), <><span className={s.dot} />Available</>, "public-a", "54.210.18.7"] }]} />
      {lab.s.sel === "nat" && (
        <DetailTabs lab={lab} title="nat-03f9a1c2 / nat-public-a" tabs={[["mon", "Monitoring"], ["details", "Details"]]}>
          {(tab) => tab === "details" ? <DetailGrid pairs={[["Connectivity", "Public"], ["Pricing", "$0.045 per hour + $0.045 per GB processed"], ["Sizes", "None: scales automatically up to 100 Gbps"]]} /> : (
            <><p style={{ padding: "12px 14px 0", fontWeight: 700 }}>Bytes processed per day (TB)</p><Bars bars={bars} unit="TB" labels={["14 days ago", "", "today"]} />
              <p className={s.empty}>Top destination: {tr && !fixed ? "52.216.0.0/15 (Amazon S3, us-east-1) · 96% of bytes" : "52.4.10.9 (packages.example-repo.com)"}</p></>
          )}
        </DetailTabs>
      )}
    </>
  );
}

function RouteTables({ lab }: P) {
  const d = lab.s.d;
  const sel = (Object.keys(RTS) as Rt[]).find((k) => RTS[k][0] === lab.s.sel);
  const routes = (k: Rt): [string, string, string][] => {
    const base: [string, string, string][] = [["10.0.0.0/16", "local", "Active"]];
    if (k === "public") base.push(["0.0.0.0/0", "igw-07a1b2c3", "Active"]);
    if (k === "private") base.push(["0.0.0.0/0", "nat-03f9a1c2", "Active"]);
    d.endpoints.filter((e) => e.type === "Gateway" && e.rts.includes(k)).forEach((e) => base.push([e.svc === "s3" ? "pl-63a5400a (com.amazonaws.us-east-1.s3)" : "pl-02cd2c6b (com.amazonaws.us-east-1.dynamodb)", e.id, "Active"]));
    return base;
  };
  return (
    <>
      <Crumb>VPC › Route tables</Crumb>
      <ResourceTable lab={lab} title="Route tables" cols={["Name", "Route table ID", "Used by"]} rows={(Object.keys(RTS) as Rt[]).map((k) => ({ id: RTS[k][0], cells: [RTS[k][1], mono(RTS[k][0]), RTS[k][2]] }))} />
      {sel && (
        <DetailTabs lab={lab} tabs={[["routes", "Routes"]]}>
          {() => <div className={s.tableWrap}><table className={s.t}><thead><tr><th>Destination</th><th>Target</th><th>Status</th></tr></thead>
            <tbody>{routes(sel).map(([dst, tgt, stt]) => <tr key={dst}><td className={s.mono}>{dst}</td><td className={s.mono}>{tgt}</td><td><span className={cx(s.pill, s.ok)}>{stt}</span></td></tr>)}</tbody></table>
            <p className={s.empty}>Routes for endpoints are added and removed by the endpoint itself.</p></div>}
        </DetailTabs>
      )}
    </>
  );
}

function Endpoints({ lab }: P) {
  const d = lab.s.d;
  if (d.wizard) return <CreateEndpoint lab={lab} />;
  const ep = d.endpoints.find((e) => e.id === lab.s.sel);
  const saveManage = () => lab.up((x) => {
    const e = x.d.endpoints.find((y) => y.id === x.sel)!;
    e.rts = [...x.d.manage!];
    x.d.manage = null;
    if (e.svc === "s3" && e.rts.includes("private")) lab.emit(x, "endpoint:gw");
    else if (e.svc === "s3") lab.emit(x, "endpoint:wrongrt");
    x.flash = ["ok", `Updated route tables for ${e.id}.`];
  });
  return (
    <>
      <Crumb>VPC › Endpoints</Crumb>
      <ResourceTable lab={lab} title="Endpoints" cols={["Endpoint ID", "Service name", "Type", "Status", "Route tables / subnets"]}
        rows={d.endpoints.map((e) => ({ id: e.id, cells: [mono(e.id), mono(`com.amazonaws.us-east-1.${e.svc}`), e.type, <><span className={s.dot} />Available</>, e.type === "Gateway" ? e.rts.map((r) => RTS[r][1]).join(", ") || "–" : "private-app-a, private-app-b"] }))}
        actions={<>
          <button className={cx(s.btn, s.sec)} disabled={!ep} onClick={() => lab.up((x) => { x.d.endpoints = x.d.endpoints.filter((y) => y.id !== x.sel); x.sel = null; x.flash = ["ok", "Endpoint deleted."]; })}>Delete endpoint</button>
          <button className={s.btn} data-name="Create endpoint button" onClick={() => lab.up((x) => { x.d.wizard = { svc: "", rts: [] }; })}>Create endpoint</button>
        </>} />
      {ep && (
        <DetailTabs lab={lab} title={ep.id} tabs={[["details", "Details"], ...(ep.type === "Gateway" ? [["rts", "Route tables"] as [string, string]] : [])]}>
          {(tab) => tab === "rts" && ep.type === "Gateway" ? (
            d.manage ? (
              <div style={{ padding: "8px 14px" }}>
                {(Object.keys(RTS) as Rt[]).map((k) => <label key={k} style={{ display: "flex", gap: 8, padding: "4px 0" }}><input type="checkbox" checked={d.manage!.includes(k)} onChange={(e) => lab.up((x) => { x.d.manage = e.target.checked ? [...x.d.manage!, k] : x.d.manage!.filter((y) => y !== k); })} /> {RTS[k][1]} <span style={{ color: "var(--muted)" }}>· used by {RTS[k][2]}</span></label>)}
                <div className={s.foot} style={{ padding: "8px 0" }}><span /><span><button className={cx(s.btn, s.link)} onClick={() => lab.up((x) => { x.d.manage = null; })}>Cancel</button> <button className={s.btn} onClick={saveManage}>Save</button></span></div>
              </div>
            ) : (
              <><div className={s.ph}><h2>Associated route tables</h2><button className={cx(s.btn, s.sec)} onClick={() => lab.up((x) => { x.d.manage = [...ep.rts]; })}>Manage route tables</button></div>
                <DetailGrid pairs={ep.rts.length ? ep.rts.map((r) => [RTS[r][1], `${RTS[r][0]} · used by ${RTS[r][2]}`]) : [["None", "This endpoint isn't used by any subnet yet"]]} /></>
            )
          ) : <DetailGrid pairs={[["Endpoint ID", mono(ep.id)], ["Type", ep.type], ["Service", ep.svc], ["Policy", "Full access (default)"], ["Pricing", ep.type === "Gateway" ? "No charge" : "$0.01 per hour per AZ + $0.01 per GB processed"]]} />}
        </DetailTabs>
      )}
    </>
  );
}

const CATEGORIES: [string, string][] = [
  ["AWS services", "Connect to services provided by Amazon with an Interface endpoint, or a Gateway endpoint"],
  ["PrivateLink Ready partner services", "Connect to SaaS services that have a Service Ready designation with an Interface endpoint"],
  ["Marketplace services", "Connect to SaaS services you have bought through the Marketplace with an Interface endpoint"],
  ["EC2 Instance Connect Endpoint", "An elastic network interface that lets you connect to resources in a private subnet"],
  ["Resources", "Connect to resources like Amazon RDS databases with a Resource endpoint"],
  ["Service networks", "Connect to VPC Lattice service networks with a Service network endpoint"],
  ["Endpoint services that use NLBs and GWLBs", "Find services shared with you by service name, behind a Network or Gateway Load Balancer"],
];

function CreateEndpoint({ lab }: P) {
  const w = lab.s.d.wizard!;
  const svc = SERVICES.find((x) => x[0] === w.svc);
  const [q, setQ] = useState("");
  const shown = SERVICES.filter(([, n, type]) => `${n} ${type}`.toLowerCase().includes(q.trim().toLowerCase()));
  const create = () => {
    if (!svc) return lab.toast("Pick a service first.");
    if (svc[2] === "Gateway" && !w.rts.length) return lab.toast("Pick at least one route table for a gateway endpoint.");
    lab.up((x) => {
      const id = `vpce-0${(x.d.endpoints.length + 5).toString(16)}e5a${svc[2] === "Gateway" ? "71" : "c3"}`;
      const name = svc[0].split("-")[0] === "ddb" ? "dynamodb" : svc[0].split("-")[0];
      x.d.endpoints.push({ id, type: svc[2], svc: name, rts: svc[2] === "Gateway" ? [...w.rts] : [] });
      x.d.wizard = null; x.sel = id; x.tab = "";
      if (name === "s3" && svc[2] === "Interface") lab.emit(x, "endpoint:iface");
      if (name === "s3" && svc[2] === "Gateway") lab.emit(x, w.rts.includes("private") ? "endpoint:gw" : "endpoint:wrongrt");
      x.flash = ["ok", `Created ${id} (${svc[1]}, ${svc[2]}).`];
    });
  };
  return (
    <>
      <Crumb>VPC › Endpoints › Create endpoint</Crumb>
      <PageHeader lab={lab} title="Create endpoint" help="What's the difference between a gateway endpoint and an interface endpoint?"
        desc="Create the type of VPC endpoint that supports the service, service network or resource to which you want to connect." />
      <section className={s.panel}>
        <div className={s.ph}><h2>Endpoint settings</h2></div>
        <div className={s.secBody}>
          <p>Specify a name and select the type of endpoint.</p>
          <label className={s.field}><b>Name tag - <i>optional</i></b><small>Creates a tag with a key of &apos;Name&apos; and a value that you specify.</small><input type="text" placeholder="my-endpoint-01" /></label>
          <div className={s.field} style={{ maxWidth: "none" }}><b>Type <HelpLink lab={lab} q="Which endpoint type category should I pick here?" /></b><small>Select a category</small>
            <div className={s.tiles} role="radiogroup" aria-label="Endpoint type">
              {CATEGORIES.map(([n, desc], i) => (
                <button key={n} role="radio" aria-checked={i === 0} className={cx(s.tile, i === 0 && s.tileOn)} onClick={() => { if (i) lab.toast(`${n} aren't part of this scenario.`); }}>
                  <span className={cx(s.rdo, i === 0 && s.rdoOn)} /><span><b style={{ fontWeight: 400 }}>{n}</b><small>{desc}</small></span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className={s.panel}>
        <div className={s.note2}><Icon d="info" />Showing services available in service region: United States (N. Virginia) (us-east-1)</div>
      </section>
      <section className={s.panel}>
        <div className={s.ph}><h2>Services <span className={s.cnt}>({shown.length})</span></h2></div>
        <div className={s.tools}>
          <input className={s.filter} placeholder="Filter resources" aria-label="Filter services" value={q} onChange={(e) => setQ(e.target.value)} />
          <span className={s.pager} aria-hidden="true"><span>‹</span><b>1</b><span>›</span><span className={s.gear}><Icon d="gear" /></span></span>
        </div>
        <div className={s.tableWrap}><table className={s.t}><thead><tr><th className={s.selCol} /><th>Service Name</th><th>Owner</th><th>Type</th></tr></thead>
          <tbody>{shown.map(([k, n, type]) => (
            <tr key={k} className={cx(s.rowSel, w.svc === k && s.rowOn)} onClick={() => lab.up((x) => { x.d.wizard!.svc = k; })}>
              <td className={s.selCol}><span className={cx(s.rdo, w.svc === k && s.rdoOn)} style={{ display: "inline-block" }} role="radio" aria-checked={w.svc === k} aria-label={`${n} ${type}`} /></td><td>{n}</td><td>amazon</td><td>{type}</td>
            </tr>
          ))}{!shown.length && <tr><td colSpan={4} className={s.noRows}>No services match “{q}”</td></tr>}</tbody></table></div>
      </section>
      <section className={s.panel}>
        <div className={s.ph}><h2>Network settings</h2></div>
        <div className={s.secBody}>
          <p>Select the VPC in which to create the endpoint</p>
          <label className={s.field}><b>VPC</b><small>Create the VPC endpoint in the VPC in the same Region from which you will access a resource.</small>
            <select disabled={!svc} defaultValue="vpc">{svc ? <option value="vpc">vpc-0a7c41d2 (northwind-prod)</option> : <option value="vpc">Select a VPC</option>}</select></label>
        </div>
      </section>
      {svc?.[2] === "Gateway" && (
        <section className={s.panel}>
          <div className={s.ph}><h2>Route tables <span className={s.cnt}>({w.rts.length}/3)</span><HelpLink lab={lab} q="Which route tables should a gateway endpoint be added to?" /></h2></div>
          <p style={{ padding: "0 20px 10px", color: "var(--soft)" }}>A route to the service is added to each route table you select. No charge for gateway endpoints.</p>
          <div className={s.tableWrap}><table className={s.t}><thead><tr><th className={s.selCol} /><th>Route table ID</th><th>Name</th><th>Associated with</th></tr></thead>
            <tbody>{(Object.keys(RTS) as Rt[]).map((k) => {
              const on = w.rts.includes(k);
              const toggle = () => lab.up((x) => { const ww = x.d.wizard!; ww.rts = on ? ww.rts.filter((y) => y !== k) : [...ww.rts, k]; });
              return (
                <tr key={k} className={cx(s.rowSel, on && s.rowOn)} onClick={toggle}>
                  <td className={s.selCol}><span className={cx(s.cbox, on && s.cboxOn)} role="checkbox" aria-checked={on} aria-label={RTS[k][1]} /></td>
                  <td>{RTS[k][0]}</td><td>{RTS[k][1]}</td><td>{RTS[k][2]}</td>
                </tr>
              );
            })}</tbody></table></div>
        </section>
      )}
      {svc?.[2] === "Interface" && (
        <section className={s.panel}><div className={s.ph}><h2>Subnets</h2></div>
          <p style={{ padding: "0 20px 16px" }}>A network interface will be created in <b>private-app-a</b> and <b>private-app-b</b>, with private DNS on. <span style={{ color: "var(--warn)", fontWeight: 700 }}>Charged $0.01 per hour per AZ plus $0.01 per GB processed.</span></p></section>
      )}
      <div className={s.formFoot}>
        <button className={cx(s.btn, s.link)} onClick={() => lab.up((x) => { x.d.wizard = null; })}>Cancel</button>
        <button className={s.btn} onClick={create}>Create endpoint</button>
      </div>
    </>
  );
}

function Instances({ lab }: P) {
  const sel = lab.s.sel;
  return (
    <><Crumb>EC2 › Instances</Crumb>
      <ResourceTable lab={lab} title="Instances" cols={["Name", "Instance ID", "State", "Private IPv4", "Public IPv4", "Subnet"]}
        rows={[["app-1", "i-0a1f3e27c", "10.0.11.24", "private-app-a"], ["app-2", "i-0b77d014e", "10.0.11.37", "private-app-a"], ["app-3", "i-0c4e9a51b", "10.0.12.15", "private-app-b"]].map(([n, id, ip, sub]) => ({ id: n, cells: [n, mono(id), <><span className={s.dot} />Running</>, ip, "–", sub] }))}
        actions={<button className={cx(s.btn, s.sec)} disabled={!sel} onClick={() => lab.up((x) => { x.d.shell = true; })}>Connect</button>} />
      <p style={{ color: "var(--muted)", fontSize: 12.5 }}>The nightly export runs on all three servers at 01:00 and uploads about 4 TB to s3://northwind-exports/.</p></>
  );
}

const POLICY = (vpce: string) => `{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "OnlyThroughOurEndpoint",
    "Effect": "Deny",
    "Principal": "*",
    "Action": "s3:*",
    "Resource": ["arn:aws:s3:::northwind-exports", "arn:aws:s3:::northwind-exports/*"],
    "Condition": { "StringNotEquals": { "aws:SourceVpce": "${vpce}" } }
  }]
}`;

function Bucket({ lab }: P) {
  const d = lab.s.d;
  const gw = d.endpoints.find((e) => e.svc === "s3" && e.type === "Gateway" && e.rts.includes("private"));
  return (
    <>
      <Crumb>S3 › Buckets</Crumb>
      <ResourceTable lab={lab} title="Buckets" cols={["Name", "Region", "Access", "Size"]} rows={[{ id: "b", cells: ["northwind-exports", "us-east-1", "Bucket and objects not public", lab.s.mode === "trouble" ? "61.8 TB" : "1.2 TB"] }]} />
      {lab.s.sel === "b" && (
        <DetailTabs lab={lab} title="northwind-exports" tabs={[["perm", "Permissions"], ["props", "Properties"]]}>
          {(tab) => tab === "props" ? <DetailGrid pairs={[["Storage class", "S3 Standard (unchanged since creation)"], ["Versioning", "Off"], ["Encryption", "SSE-S3"]]} /> : (
            <div style={{ padding: "8px 14px 14px" }}>
              <b>Bucket policy</b>
              {d.policy && gw ? <pre className={s.mono} style={{ background: "#faf9fc", border: "1px solid var(--line2)", borderRadius: 8, padding: 10, marginTop: 6, whiteSpace: "pre-wrap" }}>{POLICY(gw.id)}</pre>
                : <p style={{ color: "var(--muted)", marginTop: 4 }}>No bucket policy. Access is controlled by IAM only.</p>}
              <div style={{ marginTop: 8, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                {!d.policy ? <button className={s.btn} disabled={!gw} onClick={() => lab.up((x) => { x.d.policy = true; lab.emit(x, "policy"); x.flash = ["ok", "Bucket policy saved: requests must come through your gateway endpoint."]; })}>Only allow access through our VPC endpoint</button>
                  : <button className={cx(s.btn, s.sec)} onClick={() => lab.up((x) => { x.d.policy = false; })}>Remove policy</button>}
                {!gw && <span style={{ color: "var(--muted)", fontSize: 12.5 }}>Needs an S3 gateway endpoint on the app servers&apos; route table first.</span>}
              </div>
            </div>
          )}
        </DetailTabs>
      )}
    </>
  );
}

function runCommand(x: { d: EndState }, cmd: string, emit: (e: string) => void) {
  const d = x.d;
  const w = cmd.trim().split(/\s+/);
  const out = (c: "o" | "e", t: string) => d.term.push([c, t]);
  d.term.push(["c", `sh-5.2$ ${cmd}`]);
  if (!cmd.trim()) return;
  if (w[0] === "clear") { d.term = []; return; }
  if (w[0] === "help") return out("o", "Try: aws s3 cp /data/export s3://northwind-exports/ --recursive · aws s3 ls s3://northwind-exports · curl https://packages.example-repo.com · sudo dnf update · clear");
  if (w[0] === "hostname") return out("o", "app-1.northwind.internal");
  if (w[0] === "aws" && w[1] === "s3") {
    const gw = gwOnPrivate(d), iface = s3Iface(d);
    if (w[2] === "ls") return out("o", "2026-12-02 01:14:07  412 GiB export-2026-12-02.parquet\n2026-12-03 01:13:52  409 GiB export-2026-12-03.parquet");
    if (w[2] === "cp" || w[2] === "sync") {
      d.uploads++;
      if (gw || iface) {
        emit("verify");
        return out("o", `upload: /data/export/part-0001.parquet to s3://northwind-exports/part-0001.parquet\n… 512 files, 41.2 GiB · Completed\n# lab: path → private-app-rt → ${gw ? "pl-63a5400a route → gateway endpoint" : "interface endpoint (private IP in your subnet)"} → S3 · NAT gateway processed 0 GB`);
      }
      if (d.policy) return out("e", "upload failed: An error occurred (AccessDenied) when calling the PutObject operation: Access Denied");
      emit("shell:nat");
      return out("o", "upload: /data/export/part-0001.parquet to s3://northwind-exports/part-0001.parquet\n… 512 files, 41.2 GiB · Completed\n# lab: path → private-app-rt → 0.0.0.0/0 route → nat-03f9a1c2 → internet gateway → S3 · NAT gateway processed 41.2 GB ($1.85)");
    }
  }
  if (w[0] === "curl" || w.includes("dnf")) { emit("inet"); return out("o", w[0] === "curl" ? "HTTP/2 200\nserver: example-repo" : "Dependencies resolved.\nNothing to do.\nComplete!"); }
  out("e", `sh: ${w[0]}: command not found (type help)`);
}

function Terminal({ lab }: P) {
  const d = lab.s.d;
  const [cmd, setCmd] = useState("");
  const body = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => { if (body.current) body.current.scrollTop = body.current.scrollHeight; }, [d.term.length]);
  return (
    <div className={s.term} data-name="Session Manager terminal">
      <div className={s.termH}><span>Session Manager · app-1 (i-0a1f3e27c)</span><button onClick={() => lab.up((x) => { x.d.shell = false; })} aria-label="Close terminal">×</button></div>
      <div className={s.termB} ref={body}>{d.term.map(([c, t], i) => <div key={i} className={c === "c" ? s.tc : c === "e" ? s.te : s.to}>{t}</div>)}</div>
      <form className={s.termIn} onSubmit={(e) => { e.preventDefault(); lab.up((x) => runCommand(x, cmd, (ev) => lab.emit(x, ev))); setCmd(""); }}>
        <span style={{ color: "#a996e8" }}>sh-5.2$</span>
        <input ref={input} value={cmd} onChange={(e) => setCmd(e.target.value)} autoComplete="off" spellCheck={false} placeholder="type help" aria-label="Terminal command" />
      </form>
    </div>
  );
}

const INFO: MapInfo = {
  app: ["App servers app-1, app-2, app-3", "Private subnets, no public IPs. Every night they upload about 4 TB to S3.", "Private instances reach AWS services through a NAT gateway or a VPC endpoint."],
  rt: ["Route table private-app-rt", "Picks the most specific matching route. Without an endpoint, S3's addresses only match 0.0.0.0/0, which goes to the NAT gateway.", "Longest prefix wins: a prefix-list route beats 0.0.0.0/0."],
  nat: ["NAT gateway nat-03f9a1c2", "Charges $0.045 for every GB it processes. Fine for patches, expensive for terabytes of S3 uploads.", "High NAT costs from S3 or DynamoDB traffic → gateway endpoints."],
  igw: ["Internet gateway", "Carries the NAT gateway's traffic out of the VPC.", ""],
  vpce: ["S3 gateway endpoint", "Adds a route for S3's prefix list to the route tables you pick. Traffic stays on the AWS network. No charge.", "Gateway endpoints exist only for S3 and DynamoDB."],
  s3: ["Amazon S3 · northwind-exports", "Regional service outside your VPC. Reachable through the internet path or a VPC endpoint.", ""],
  web: ["packages.example-repo.com", "Patch repo on the internet. Still reached through the NAT gateway.", ""],
};

function PathMap({ d, mini }: { d: EndState; mini?: boolean }) {
  const off = offNat(d);
  const ep = d.endpoints.some((e) => e.svc === "s3" && (e.type === "Interface" || e.rts.includes("private")));
  return (
    <LabMap mini={mini} height={215} info={INFO} okText="S3 traffic on the endpoint" badText="S3 traffic paying NAT charges"
      title={<>Live map · app servers → S3 <span className={s.cnt}>· nightly export, ~4 TB</span></>}
      fail={off ? null : "nat"}
      boxes={[{ x: 12, y: 14, w: 520, h: 190, kind: "vpc", label: "VPC northwind-prod" }, { x: 26, y: 120, w: 270, h: 70, kind: "priv", label: "private subnets" }, { x: 330, y: 30, w: 190, h: 60, kind: "pub", label: "public-a" }]}
      links={[["app", "rt", "nat", "igw", "s3"], ["rt", "vpce", "s3"], ["igw", "web"]]}
      flows={[off ? { via: ["app", "rt", "vpce", "s3"] } : { via: ["app", "rt", "nat", "igw", "s3"], bad: true }, { via: ["app", "rt", "nat", "igw", "web"], speed: 3.4 }]}
      nodes={[
        { k: "app", x: 100, y: 160, w: 120, label: "🖥️ app-1, 2, 3" }, { k: "rt", x: 250, y: 160, w: 120, label: "🧭 private-app-rt", kind: "key" },
        { k: "nat", x: 425, y: 64, w: 120, label: "🔁 NAT nat-03f9" }, { k: "igw", x: 590, y: 64, w: 80, label: "🚪 IGW" },
        { k: "vpce", x: 440, y: 170, w: 150, label: ep ? "🔒 S3 gateway endpoint" : "(no endpoint yet)", kind: ep ? "key" : "ghost" },
        { k: "s3", x: 690, y: 170, w: 120, label: "🪣 Amazon S3", kind: "net" }, { k: "web", x: 700, y: 24, w: 120, label: "🌐 patch repo", kind: "net" },
      ]}
    />
  );
}
