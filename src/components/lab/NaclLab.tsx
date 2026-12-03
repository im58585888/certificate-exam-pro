"use client";

import type { LabMode } from "@/lib/lab/catalog";
import { NACL_META as META } from "./naclContent";
import { cx, useLab, type Goal, type Lab } from "./core";
import { Crumb, DetailGrid, DetailTabs, LabShell, PageHeader, ResourceTable, styles as s } from "./LabShell";
import { LabMap, type MapInfo } from "./LabMap";

// SAA-C03 lab: a custom network ACL on the web subnets lets requests in but drops the replies, because it's stateless
// and the outbound rules only allow port 443. Guided: the outbound rules are empty. Troubleshoot: a hardening change
// replaced "all traffic" with 443 only.

type Dir = "in" | "out";
interface Rule { n: string; port: string; cidr: string; action: "ALLOW" | "DENY" }
interface Run { ok: boolean; at: string; ms: number }
interface NaclState {
  acl: Record<Dir, Rule[]>;
  editing: Dir | null;
  editRows: Rule[];
  runs: Run[];
  running: boolean;
}

const CLIENT = "203.0.113.50";
const CLIENT_PORT = 51812;
const r = (n: number, port: string, action: Rule["action"] = "ALLOW", cidr = "0.0.0.0/0"): Rule => ({ n: String(n), port, cidr, action });
const mono = (t: string) => <span className={s.mono}>{t}</span>;

function portIn(spec: string, p: number) {
  if (/^all$/i.test(spec)) return true;
  const m = spec.match(/^(\d+)(?:-(\d+))?$/);
  if (!m) return false;
  return p >= Number(m[1]) && p <= Number(m[2] ?? m[1]);
}
const cidrIn = (cidr: string, ip: string) => cidr === "0.0.0.0/0" || (cidr === "10.0.0.0/16" && ip.startsWith("10.0."));
/** First match by rule number wins; nothing matched hits the final * DENY. Returns the deciding rule too. */
function decide(rules: Rule[], port: number, ip: string): [Rule["action"], Rule | null] {
  const hit = [...rules].sort((a, b) => Number(a.n) - Number(b.n)).find((x) => portIn(x.port, port) && cidrIn(x.cidr, ip));
  return hit ? [hit.action, hit] : ["DENY", null];
}
const status = (d: NaclState) => {
  const inOk = decide(d.acl.in, 443, CLIENT)[0] === "ALLOW";
  const [outAct, outRule] = decide(d.acl.out, CLIENT_PORT, CLIENT);
  const tight = [22, 3389, 3306, 8080].every((p) => decide(d.acl.in, p, CLIENT)[0] === "DENY");
  return { inOk, outOk: outAct === "ALLOW", outRule, tight, siteOk: inOk && outAct === "ALLOW" };
};

const initial = (mode: LabMode) => (): NaclState => ({
  acl: { in: [r(100, "443"), r(110, "80")], out: mode === "trouble" ? [r(100, "443")] : [] },
  editing: null, editRows: [], runs: [], running: false,
});

export function NaclLab({ mode }: { mode: LabMode }) {
  const lab = useLab<NaclState>(META, mode, initial(mode));
  const { s: st } = lab;
  const d = st.d;
  const k = status(d);
  const goals: Goal[] = [
    { done: k.siteOk && lab.has("verify"), text: "Customers can load the website (website check passing)" },
    { done: k.tight, text: "Inbound traffic stays limited to web ports 80 and 443" },
  ];
  const pages: Record<string, () => React.ReactNode> = {
    check: () => <WebsiteCheck lab={lab} />, subnets: () => <Subnets lab={lab} />, nacl: () => <Nacls lab={lab} />, sg: () => <SecurityGroups lab={lab} />,
    flow: () => <FlowLogs lab={lab} />, instances: () => <Instances lab={lab} />, trail: () => <Trail lab={lab} />,
  };
  const fmt = (rules: Rule[]) => rules.map((x) => `${x.n}: ${x.port} ${x.cidr} ${x.action}`).join("; ") || "none";
  const context = () => [
    `Mode: ${st.mode === "guided" ? "Guided" : "Troubleshoot"}. Page open: ${st.page}${st.sel ? `, selected ${st.sel}` : ""}${d.editing ? ` (editing ${d.editing}bound rules)` : ""}.`,
    `acl-web inbound rules now: ${fmt(d.acl.in)}; then * DENY. Outbound rules now: ${fmt(d.acl.out)}; then * DENY.`,
    `Last website check: ${d.runs[0] ? (d.runs[0].ok ? "passed" : "timed out") : "not run yet"}.`,
    `Done so far: ${[...st.events].filter((e) => META.labels[e]).map((e) => META.labels[e]).join("; ") || "nothing yet"}. Hints used: ${st.hints}.`,
  ].join("\n");
  return (
    <LabShell
      lab={lab} goals={goals} page={(pages[st.page] ?? pages.check)()}
      map={<TrafficMap d={d} />} briefingVisual={<TrafficMap d={d} mini />}
      context={context}
      services={[["CloudWatch", "check"], ["VPC", "nacl"], ["EC2", "instances"], ["CloudTrail", "trail"], ["IAM", null], ["S3", null], ["Route 53", null], ["CloudFront", null]]}
      search={[[/acl|nacl/i, "nacl"], [/flow|log/i, "flow"], [/check|canary|synthetic|cloudwatch/i, "check"], [/security|\bsg/i, "sg"], [/subnet/i, "subnets"], [/instance|ec2/i, "instances"], [/trail|event/i, "trail"]]}
    />
  );
}

type P = { lab: Lab<NaclState> };

function WebsiteCheck({ lab }: P) {
  const d = lab.s.d;
  const run = () => {
    lab.up((x) => { x.d.running = true; });
    setTimeout(() => lab.up((x) => {
      const ok = status(x.d).siteOk;
      x.d.running = false;
      x.d.runs.unshift({ ok, at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }), ms: ok ? 180 : 10000 });
      lab.emit(x, ok ? "verify" : "canary:fail");
      x.flash = ok ? ["ok", "Website check passed: homepage loaded in 180 ms."] : ["bad", "Website check failed: connection to www.northwind-outfitters.example timed out after 10 s."];
    }), 900);
  };
  return (
    <>
      <Crumb>CloudWatch › Synthetics › Canaries › homepage-check</Crumb>
      <div className={s.panel}>
        <div className={s.ph}><h2>homepage-check</h2><div className={s.pa}><button className={s.btn} disabled={d.running} onClick={run} data-name="Run now button">{d.running ? "Running…" : "Run now"}</button></div></div>
        <DetailGrid pairs={[["Target", mono("https://www.northwind-outfitters.example/")], ["Runs from", "Outside the VPC, like a customer"], ["Schedule", "Every 5 minutes"], ["Timeout", "10 seconds"]]} />
      </div>
      <ResourceTable lab={lab} title="Recent runs" cols={["Time", "Result", "Duration", "Step"]}
        rows={(d.runs.length ? d.runs : lab.s.mode === "trouble" ? [{ ok: false, at: "22:45:00", ms: 10000 }, { ok: false, at: "22:40:00", ms: 10000 }, { ok: true, at: "22:35:00", ms: 176 }] : [])
          .map((x, i) => ({ id: `run${i}`, cells: [x.at, <span key="r" className={cx(s.pill, x.ok ? s.ok : s.bad)}>{x.ok ? "Passed" : "Failed"}</span>, x.ok ? `${x.ms} ms` : "Timed out (10 s)", x.ok ? "Load homepage ✓" : "Load homepage: connection timed out"] }))} />
      {!d.runs.length && lab.s.mode === "guided" && <p className={s.empty}>No runs since acl-web was attached. Click Run now.</p>}
    </>
  );
}

function Subnets({ lab }: P) {
  const rows = [["public-a", "subnet-0d21a9", "10.0.1.0/24", "us-east-1a", "acl-web"], ["public-b", "subnet-0d21b4", "10.0.2.0/24", "us-east-1b", "acl-web"], ["private-app-a", "subnet-07fe11", "10.0.11.0/24", "us-east-1a", "default"], ["private-app-b", "subnet-07fe12", "10.0.12.0/24", "us-east-1b", "default"]];
  return (<><Crumb>VPC › Subnets</Crumb><ResourceTable lab={lab} title="Subnets" cols={["Name", "Subnet ID", "IPv4 CIDR", "Availability Zone", "Network ACL"]}
    rows={rows.map((x) => ({ id: x[1], cells: [x[0], mono(x[1]), x[2], x[3], <a key="a" onClick={(e) => { e.stopPropagation(); lab.go("nacl"); lab.up((y) => { y.sel = x[4] === "acl-web" ? "acl-web" : "acl-def"; }); }}>{x[4]}</a>] }))} /></>);
}

function RuleTable({ rules, dir }: { rules: Rule[]; dir: Dir }) {
  return (
    <div className={s.tableWrap}><table className={s.t}>
      <thead><tr><th>Rule number</th><th>Type</th><th>Protocol</th><th>Port range</th><th>{dir === "in" ? "Source" : "Destination"}</th><th>Allow/Deny</th></tr></thead>
      <tbody>
        {[...rules].sort((a, b) => Number(a.n) - Number(b.n)).map((x) => (
          <tr key={x.n}><td>{x.n}</td><td>{typeName(x.port)}</td><td>{/^all$/i.test(x.port) ? "All" : "TCP (6)"}</td><td>{/^all$/i.test(x.port) ? "All" : x.port}</td><td className={s.mono}>{x.cidr}</td>
            <td><span className={cx(s.pill, x.action === "ALLOW" ? s.ok : s.bad)}>{x.action === "ALLOW" ? "Allow" : "Deny"}</span></td></tr>
        ))}
        <tr><td>*</td><td>All traffic</td><td>All</td><td>All</td><td className={s.mono}>0.0.0.0/0</td><td><span className={cx(s.pill, s.bad)}>Deny</span></td></tr>
      </tbody>
    </table></div>
  );
}

const TYPES: [key: string, label: string, port: string][] = [["https", "HTTPS (443)", "443"], ["http", "HTTP (80)", "80"], ["ssh", "SSH (22)", "22"], ["rdp", "RDP (3389)", "3389"], ["all", "All traffic", "All"], ["custom", "Custom TCP", ""]];
const typeKey = (port: string) => TYPES.find((t) => t[2] && t[2].toLowerCase() === port.toLowerCase())?.[0] ?? "custom";
const typeName = (port: string) => TYPES.find((t) => t[0] === typeKey(port))![1];

function Nacls({ lab }: P) {
  const { s: st } = lab;
  const d = st.d;
  if (d.editing) return <EditRules lab={lab} />;
  const sel = st.sel === "acl-web" || st.sel === "acl-def" ? st.sel : null;
  const edit = (dir: Dir) => lab.up((x) => { x.d.editing = dir; x.d.editRows = x.d.acl[dir].map((y) => ({ ...y })); });
  return (
    <>
      <Crumb>VPC › Network ACLs</Crumb>
      <ResourceTable lab={lab} title="Network ACLs" cols={["Name", "Network ACL ID", "Associated with", "Default", "Inbound rules", "Outbound rules"]}
        rows={[
          { id: "acl-web", cells: ["acl-web", mono("acl-0b5e2c71"), "2 subnets (public-a, public-b)", "No", `${d.acl.in.length + 1} rules`, `${d.acl.out.length + 1} rules`] },
          { id: "acl-def", cells: ["default", mono("acl-0f00a1"), "2 subnets (private-app-a, private-app-b)", "Yes", "2 rules", "2 rules"] },
        ]} />
      {sel && (
        <DetailTabs lab={lab} title={sel === "acl-web" ? "acl-0b5e2c71 / acl-web" : "acl-0f00a1 / default"} tabs={[["in", "Inbound rules"], ["out", "Outbound rules"], ["assoc", "Subnet associations"]]}>
          {(tab) => tab === "assoc" ? (
            <DetailGrid pairs={sel === "acl-web" ? [["public-a", mono("subnet-0d21a9 · 10.0.1.0/24")], ["public-b", mono("subnet-0d21b4 · 10.0.2.0/24")]] : [["private-app-a", mono("subnet-07fe11")], ["private-app-b", mono("subnet-07fe12")]]} />
          ) : (
            <div className={s.panel}>
              {sel === "acl-web" ? <div className={s.ph}><h2>{tab === "out" ? "Outbound" : "Inbound"} rules</h2><div className={s.pa}><button className={cx(s.btn, s.sec)} onClick={() => edit(tab === "out" ? "out" : "in")} data-name={`Edit ${tab === "out" ? "outbound" : "inbound"} rules button`}>Edit {tab === "out" ? "outbound" : "inbound"} rules</button></div></div> : <div className={s.ph}><h2>{tab === "out" ? "Outbound" : "Inbound"} rules</h2></div>}
              <RuleTable rules={sel === "acl-web" ? d.acl[tab === "out" ? "out" : "in"] : [r(100, "All")]} dir={tab === "out" ? "out" : "in"} />
            </div>
          )}
        </DetailTabs>
      )}
    </>
  );
}

function EditRules({ lab }: P) {
  const d = lab.s.d;
  const dir = d.editing!;
  const set = (i: number, patch: Partial<Rule>) => lab.up((x) => { Object.assign(x.d.editRows[i], patch); });
  const save = () => {
    const rows = d.editRows;
    if (rows.some((x) => !/^\d+$/.test(x.n) || Number(x.n) < 1 || Number(x.n) > 32766)) return lab.toast("Rule numbers must be whole numbers from 1 to 32766.");
    if (new Set(rows.map((x) => Number(x.n))).size !== rows.length) return lab.toast("Each rule needs its own rule number.");
    const bad = rows.find((x) => !/^all$/i.test(x.port) && !(/^\d+(-\d+)?$/.test(x.port) && x.port.split("-").every((p) => Number(p) <= 65535) && Number(x.port.split("-")[0]) <= Number(x.port.split("-").at(-1))));
    if (bad) return lab.toast("Port range must be one port (443) or a range (1024-65535).");
    lab.up((x) => {
      x.d.acl[dir] = rows.map((y) => ({ ...y, port: /^all$/i.test(y.port) ? "All" : y.port }));
      x.d.editing = null; x.sel = "acl-web"; x.tab = dir;
      const k = status(x.d);
      if (dir === "out" && k.outOk) lab.emit(x, k.outRule && /^all$/i.test(k.outRule.port) ? "out:all" : "out:eph");
      if (!k.tight) lab.emit(x, "in:wide");
      x.flash = !k.tight ? ["bad", "Saved. Heads up: the inbound rules now let in more than web traffic, which undoes part of the hardening."]
        : ["ok", `Saved ${dir === "in" ? "inbound" : "outbound"} rules for acl-web.`];
    });
  };
  return (
    <>
      <Crumb>VPC › Network ACLs › acl-web › Edit {dir === "in" ? "inbound" : "outbound"} rules</Crumb>
      <PageHeader lab={lab} title={`Edit ${dir === "in" ? "inbound" : "outbound"} rules: acl-0b5e2c71`} help="How does a network ACL decide which rule applies?"
        desc="Rules are evaluated in order, starting with the lowest numbered rule. The first rule that matches decides." />
      <div className={cx(s.panel, s.editPanel)}>
        <div className={cx(s.aclRow, s.editHead)}><span>Rule number</span><span>Type</span><span>Port range</span><span>{dir === "in" ? "Source" : "Destination"}</span><span>Allow/Deny</span><span /></div>
        {d.editRows.map((x, i) => (
          <div key={i} className={s.aclRow}>
            <input type="text" value={x.n} aria-label="Rule number" onChange={(e) => set(i, { n: e.target.value.trim() })} />
            <select value={typeKey(x.port)} aria-label="Type" onChange={(e) => set(i, { port: TYPES.find((t) => t[0] === e.target.value)![2] })}>
              {TYPES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            <input type="text" value={/^all$/i.test(x.port) ? "All" : x.port} disabled={typeKey(x.port) !== "custom"} placeholder="e.g. 1024-65535" aria-label="Port range" onChange={(e) => set(i, { port: e.target.value.trim() })} />
            <select value={x.cidr} aria-label={dir === "in" ? "Source" : "Destination"} onChange={(e) => set(i, { cidr: e.target.value })}>
              <option value="0.0.0.0/0">0.0.0.0/0 (anywhere)</option><option value="10.0.0.0/16">10.0.0.0/16 (this VPC)</option>
            </select>
            <select value={x.action} aria-label="Allow or deny" onChange={(e) => set(i, { action: e.target.value as Rule["action"] })}>
              <option value="ALLOW">Allow</option><option value="DENY">Deny</option>
            </select>
            <button className={cx(s.btn, s.sec)} onClick={() => lab.up((y) => { y.d.editRows.splice(i, 1); })}>Remove</button>
          </div>
        ))}
        <div className={s.aclRow} style={{ color: "var(--muted)" }}><span>*</span><span>All traffic</span><span>All</span><span>0.0.0.0/0</span><span>Deny</span><span /></div>
        <div className={s.editAdd}>
          <button className={cx(s.btn, s.sec)} onClick={() => lab.up((y) => { const next = Math.max(90, ...y.d.editRows.map((z) => Number(z.n) || 0)) + 10; y.d.editRows.push(r(next, "", "ALLOW")); })}>Add new rule</button>
        </div>
      </div>
      <div className={s.formFoot}>
        <button className={cx(s.btn, s.link)} onClick={() => lab.up((y) => { y.d.editing = null; })}>Cancel</button>
        <button className={cx(s.btn, s.sec)} onClick={() => lab.toast("Preview: the rules above replace the current ones when you save.")}>Preview</button>
        <button className={s.btn} onClick={save}>Save changes</button>
      </div>
    </>
  );
}

function SecurityGroups({ lab }: P) {
  const sel = lab.s.sel === "sg-web" ? "sg-web" : null;
  return (
    <>
      <Crumb>VPC › Security groups</Crumb>
      <ResourceTable lab={lab} title="Security groups" cols={["Name", "Security group ID", "Description", "Inbound rules", "Outbound rules"]}
        rows={[{ id: "sg-web", cells: ["sg-web", mono("sg-0web4c1"), "Storefront web servers", "2 rules", "1 rule"] }, { id: "sg-def", cells: ["default", mono("sg-0def"), "Default VPC security group", "1 rule", "1 rule"] }]} />
      {sel && (
        <DetailTabs lab={lab} tabs={[["in", "Inbound rules"], ["out", "Outbound rules"]]}>
          {(tab) => <div className={s.tableWrap}><table className={s.t}><thead><tr><th>Type</th><th>Port range</th><th>{tab === "out" ? "Destination" : "Source"}</th></tr></thead>
            <tbody>{(tab === "out" ? [["All traffic", "All", "0.0.0.0/0"]] : [["HTTPS", "443", "0.0.0.0/0"], ["HTTP", "80", "0.0.0.0/0"]]).map((x) => <tr key={x.join()}>{x.map((c) => <td key={c}>{c}</td>)}</tr>)}</tbody></table>
            <p className={s.empty}>Last modified 3 weeks ago.</p></div>}
        </DetailTabs>
      )}
    </>
  );
}

function FlowLogs({ lab }: P) {
  const k = status(lab.s.d);
  const rows: [string, string, string, number, number, boolean][] = [
    ["22:51:04", "203.0.113.50", "10.0.1.20", CLIENT_PORT, 443, k.inOk],
    ...(k.inOk ? [["22:51:04", "10.0.1.20", "203.0.113.50", 443, CLIENT_PORT, k.outOk] as [string, string, string, number, number, boolean]] : []),
    ["22:51:09", "198.51.100.7", "10.0.2.31", 60233, 443, k.inOk],
    ...(k.inOk ? [["22:51:09", "10.0.2.31", "198.51.100.7", 443, 60233, k.outOk] as [string, string, string, number, number, boolean]] : []),
    ["22:51:12", "45.33.12.9", "10.0.1.20", 40655, 3389, decide(lab.s.d.acl.in, 3389, "45.33.12.9")[0] === "ALLOW"],
  ];
  return (
    <>
      <Crumb>VPC › Flow logs › public subnets (newest first)</Crumb>
      <ResourceTable lab={lab} title="Flow log records" cols={["Time", "Interface", "Source", "Destination", "Src port", "Dst port", "Protocol", "Action"]}
        rows={rows.map(([t, src, dst, sp, dp, ok], i) => ({ id: `f${i}`, cells: [t, mono(src.startsWith("10.0.2") || dst.startsWith("10.0.2") ? "eni-0b2 (web-2)" : "eni-0a1 (web-1)"), mono(src), mono(dst), sp, dp, "TCP", <span key="a" className={cx(s.pill, ok ? s.ok : s.bad)}>{ok ? "ACCEPT" : "REJECT"}</span>] }))} />
      <p style={{ color: "var(--muted)", fontSize: 12.5 }}>Each line is one direction of one connection. Records show metadata only, never packet contents.</p>
    </>
  );
}

function Instances({ lab }: P) {
  return (<><Crumb>EC2 › Instances</Crumb><ResourceTable lab={lab} title="Instances" cols={["Name", "Instance ID", "State", "Type", "Private IPv4", "Public IPv4", "Subnet", "Security group"]}
    rows={[["web-1", "i-0e1a7c2f", "10.0.1.20", "54.84.12.30", "public-a"], ["web-2", "i-0e2b8d3a", "10.0.2.31", "54.84.12.41", "public-b"]].map(([n, id, ip, pub, sub]) => ({ id: n, cells: [n, mono(id), <><span className={s.dot} />Running</>, "t3.medium", ip, pub, sub, "sg-web"] }))} />
    <p style={{ color: "var(--muted)", fontSize: 12.5 }}>CPU 3% · memory 41% · status checks 2/2 passed on both servers.</p></>);
}

function Trail({ lab }: P) {
  const ev = lab.s.mode === "trouble"
    ? [["Today 22:40:12", "ReplaceNetworkAclEntry", "sec-hardening", "acl-0b5e2c71 · egress rule 100: All traffic → TCP 443"], ["Today 22:40:09", "CreateNetworkAclEntry", "sec-hardening", "acl-0b5e2c71 · ingress rule 110: TCP 80"], ["Today 22:40:05", "ReplaceNetworkAclEntry", "sec-hardening", "acl-0b5e2c71 · ingress rule 100: All traffic → TCP 443"], ["3 weeks ago", "CreateNetworkAcl", "alex.kim", "acl-0b5e2c71 (acl-web)"]]
    : [["Today 09:12:40", "ReplaceNetworkAclAssociation", "alex.kim", "public-a, public-b → acl-0b5e2c71"], ["Today 09:12:31", "CreateNetworkAclEntry", "alex.kim", "acl-0b5e2c71 · ingress rule 110: TCP 80"], ["Today 09:12:22", "CreateNetworkAclEntry", "alex.kim", "acl-0b5e2c71 · ingress rule 100: TCP 443"], ["Today 09:11:58", "CreateNetworkAcl", "alex.kim", "acl-0b5e2c71 (acl-web)"]];
  return (<><Crumb>CloudTrail › Event history</Crumb><ResourceTable lab={lab} title="Event history" cols={["Event time", "Event name", "User name", "Resource"]} rows={ev.map((x, i) => ({ id: `e${i}`, cells: [x[0], <b key="n">{x[1]}</b>, x[2], mono(x[3])] }))} /></>);
}

const INFO: MapInfo = {
  cust: ["A customer's browser", `Connects from its own random ephemeral port (here ${CLIENT_PORT}) to port 443 on the web server. Every reply has to come back to that port.`, "Client ports are ephemeral: 1024–65535."],
  igw: ["Internet gateway", "The VPC's door to the internet. It passes traffic both ways and doesn't filter anything.", "An internet gateway never blocks traffic. Look at route tables, network ACLs and security groups."],
  nacl: ["Network ACL acl-web", "Checks every packet entering and leaving the public subnets, separately in each direction. It doesn't remember connections.", "Stateless: return traffic needs its own rule."],
  sg: ["Security group sg-web", "Checks traffic at each web server. It remembers connections, so replies to allowed requests always go back out.", "Stateful: replies are automatic."],
  web: ["Web servers web-1 and web-2", "Healthy and serving pages. If a request reaches them, they answer.", ""],
};

function TrafficMap({ d, mini }: { d: NaclState; mini?: boolean }) {
  const k = status(d);
  const req = k.inOk ? ["cust", "igw", "nacl:in", "sg:in", "web"] : ["cust", "igw", "nacl:in"];
  const res = k.outOk ? ["web", "sg:out", "nacl:out", "igw:out", "cust:out"] : ["web", "sg:out", "nacl:out"];
  return (
    <LabMap mini={mini} height={200} info={INFO} okText="pages loading" badText={k.inOk ? "replies dropped" : "requests dropped"}
      title={<>Live traffic · customer ↔ storefront <span className={s.cnt}>· request on top, reply below</span></>}
      fail={!k.inOk ? "nacl:in" : !k.outOk ? "nacl:out" : null}
      boxes={[{ x: 290, y: 20, w: 465, h: 170, kind: "pub", label: "public subnets · acl-web applies to everything in here" }]}
      links={[["cust", "igw", "nacl:in", "sg:in", "web"], ["web", "sg:out", "nacl:out", "igw:out", "cust:out"]]}
      flows={[{ via: req, bad: !k.inOk }, ...(k.inOk ? [{ via: res, bad: !k.outOk }] : [])]}
      nodes={[
        { k: "cust", x: 70, y: 60, w: 110, label: "👤 Customer :443 →", kind: "net" }, { k: "cust:out", x: 70, y: 150, w: 110, label: `← :${CLIENT_PORT}`, kind: "net" },
        { k: "igw", x: 210, y: 60, w: 80, label: "🚪 IGW" }, { k: "igw:out", x: 210, y: 150, w: 80, label: "🚪 IGW" },
        { k: "nacl:in", x: 370, y: 60, w: 118, label: "📋 acl-web · in", kind: "key" }, { k: "nacl:out", x: 370, y: 150, w: 118, label: "📋 acl-web · out", kind: "key" },
        { k: "sg:in", x: 530, y: 60, w: 100, label: "🛡️ sg-web" }, { k: "sg:out", x: 530, y: 150, w: 100, label: "🛡️ sg-web" },
        { k: "web", x: 680, y: 105, w: 110, label: "🖥️ web-1, web-2" },
      ]}
    />
  );
}
