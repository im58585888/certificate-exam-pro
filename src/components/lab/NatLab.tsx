"use client";

import { useEffect, useRef, useState } from "react";
import type { LabMode } from "@/lib/lab/catalog";
import { NAT_META as META } from "./content";
import { cx, useLab, type Goal, type Lab } from "./core";
import { Crumb, DetailGrid, DetailTabs, Icon, LabShell, PageHeader, ResourceTable, styles as s } from "./LabShell";

// SAA-C03 lab: private app servers can't reach the internet. Guided: the private route table never had a default route.
// Troubleshoot: a cleanup job deleted the NAT gateway the route pointed to, leaving a blackhole route.

type Target = "local" | "igw" | "nat" | "pcx" | "natold";
type Route = [dest: string, target: Target | ""];
type Hop = [name: string, detail: string, ok: boolean];
interface Reach { ok: boolean; stop: string; why: string; hops: Hop[]; at: string; pred?: string }
interface NatState {
  routes: Record<"a" | "b" | "c", Route[]>;
  editing: string | null;
  editRows: Route[];
  shell: boolean;
  host: string;
  term: ["c" | "o" | "e", string][];
  reach: Reach | null;
  predicting: boolean;
  predictKey: string | null;
  mapOpen: boolean;
  mapInfo: string | null;
}

const TGT: Record<Target, string> = { local: "local", igw: "igw-07a1b2c3", nat: "nat-03f9a1c2", pcx: "pcx-011bcd4e", natold: "nat-0b7e55aa" };
const RTB: Record<string, ["a" | "b" | "c", string, string, string]> = {
  "rtb-0a11d2": ["a", "main-rt", "Yes", "–"],
  "rtb-0b22e7": ["b", "public-rt", "No", "2 subnets"],
  "rtb-0c33f9": ["c", "private-app-rt", "No", "2 subnets"],
};
const INST = [["app-1", "i-0a1f3e27c", "10.0.11.24", "us-east-1a", "private-app-a"], ["app-2", "i-0b77d014e", "10.0.11.37", "us-east-1a", "private-app-a"], ["app-3", "i-0c4e9a51b", "10.0.12.15", "us-east-1b", "private-app-b"]];
const mono = (t: string) => <span className={s.mono}>{t}</span>;
const privTarget = (d: NatState) => d.routes.c.find((r) => r[0] === "0.0.0.0/0")?.[1] || null;

function initial(mode: LabMode) {
  return (): NatState => ({
    routes: {
      a: [["10.0.0.0/16", "local"]],
      b: [["10.0.0.0/16", "local"], ["0.0.0.0/0", "igw"]],
      c: mode === "trouble" ? [["10.0.0.0/16", "local"], ["0.0.0.0/0", "natold"]] : [["10.0.0.0/16", "local"]],
    },
    editing: null, editRows: [], shell: false, host: "app-1",
    term: [["o", "Starting session with SessionId: cloudadmin-0a7f3e9b2c"]],
    reach: null, predicting: false, predictKey: null, mapOpen: true, mapInfo: null,
  });
}

export function NatLab({ mode }: { mode: LabMode }) {
  const lab = useLab<NatState>(META, mode, initial(mode));
  const { s: st } = lab;
  const d = st.d;
  const t = privTarget(d);
  const goals: Goal[] = [
    { done: t === "nat" && (lab.has("verify") || lab.has("reach:ok")), text: "App servers reach the package repo on port 443 (verified)" },
    { done: t !== "igw", text: "App servers stay private (no route to the internet gateway, no public IPs)" },
  ];
  const pages: Record<string, () => React.ReactNode> = {
    dashboard: () => <Dashboard lab={lab} />, vpcs: () => <Vpcs lab={lab} />, subnets: () => <Subnets lab={lab} />, rtbs: () => <RouteTables lab={lab} />,
    igws: () => <Igws lab={lab} />, nat: () => <NatGateways lab={lab} />, sg: () => <SecurityGroups lab={lab} />, nacl: () => <Nacls lab={lab} />,
    reach: () => <Analyzer lab={lab} />, instances: () => <Instances lab={lab} />, trail: () => <Trail lab={lab} />,
  };
  const context = () => [
    `Mode: ${st.mode === "guided" ? "Guided" : "Troubleshoot"}. Page open: ${st.page}${st.sel ? `, selected ${st.sel}` : ""}${d.editing ? " (editing routes)" : ""}.`,
    `private-app-rt routes now: ${d.routes.c.map(([dest, tg]) => `${dest} → ${tg ? TGT[tg] : "?"}${tg === "natold" ? " (Blackhole)" : ""}`).join("; ")}.`,
    `Done so far: ${[...st.events].filter((e) => META.labels[e]).map((e) => META.labels[e]).join("; ") || "nothing yet"}.`,
    `Hints used: ${st.hints}.`,
  ].join("\n");

  return (
    <LabShell
      lab={lab}
      goals={goals}
      page={(pages[st.page] ?? pages.dashboard)()}
      map={<NetworkMap lab={lab} />}
      bottom={d.shell ? <Terminal lab={lab} /> : null}
      overlay={d.predicting ? <Predict lab={lab} /> : null}
      briefingVisual={<NetworkMap lab={lab} mini />}
      topExtra={<button className={s.tb} onClick={() => lab.up((x) => { x.d.shell = !x.d.shell; })}>&gt;_ Terminal</button>}
      context={context}
      services={[["VPC", "dashboard"], ["EC2", "instances"], ["CloudTrail", "trail"], ["Reachability Analyzer", "reach"], ["IAM", null], ["S3", null], ["RDS", null], ["CloudWatch", null], ["Route 53", null], ["CloudFront", null]]}
      search={[[/rout/i, "rtbs"], [/nat/i, "nat"], [/subnet/i, "subnets"], [/reach|analy/i, "reach"], [/instance|ec2/i, "instances"], [/trail|event/i, "trail"], [/security|\bsg/i, "sg"], [/acl/i, "nacl"], [/gateway|igw/i, "igws"], [/vpc/i, "dashboard"]]}
    />
  );
}

type P = { lab: Lab<NatState> };

function Dashboard({ lab }: P) {
  const cards: [page: string | null, label: string, count: string | number][] = [
    ["vpcs", "VPCs", 1], [null, "Endpoint Services", 0], ["subnets", "Subnets", 4], ["nat", "NAT Gateways", lab.s.mode === "trouble" ? "1 (+1 deleted)" : 1],
    ["rtbs", "Route Tables", 3], [null, "VPC Peering Connections", 1], ["igws", "Internet Gateways", 1], ["nacl", "Network ACLs", 1],
    [null, "Egress-only Internet Gateways", 0], ["sg", "Security Groups", 3], [null, "DHCP option sets", 1], ["instances", "Running Instances", 3],
  ];
  const ask = (q: string) => lab.up((x) => { x.askQ = q; });
  return (
    <>
      <Crumb>VPC dashboard</Crumb>
      <div className={s.dash}>
        <div>
          <div className={s.dashBtns}>
            <button className={s.btn} onClick={() => lab.toast("You don't need a new VPC for this. The problem is in northwind-prod.")}>Create VPC</button>
            <button className={cx(s.btn, s.sec)} onClick={() => lab.go("instances")}>Launch EC2 Instances</button>
          </div>
          <p className={s.dashNote}>Note: Your Instances will launch in the United States region.</p>
          <div className={s.rbr}>
            <div><h2>Resources by Region</h2><p>You are using the following Amazon VPC resources</p></div>
            <button onClick={() => lab.toast("Refreshed. Nothing new.")}><Icon d="refresh" /> Refresh Resources</button>
          </div>
          <div className={s.rcards}>
            {cards.map(([page, label, n]) => (
              <button key={label} className={s.rcard} onClick={() => page ? lab.go(page) : lab.toast(`${label} aren't part of this scenario.`)}>
                <div><b>{label}</b><span>N. Virginia<u>{n}</u></span></div>
                <small>› Regions</small>
              </button>
            ))}
          </div>
        </div>
        <div className={s.side}>
          <div className={s.panel}>
            <h3>Service Health</h3>
            <p><span className={cx(s.pill, s.ok)}>Amazon VPC is operating normally</span></p>
          </div>
          <div className={s.panel}>
            <h3>Settings</h3>
            {["Block Public Access", "Zones", "Console Experiments"].map((x) => <button key={x} className={s.sideLink} onClick={() => lab.toast(`${x} isn't part of this scenario.`)}>{x}</button>)}
          </div>
          <div className={s.panel}>
            <h3>Ask Mia</h3>
            {["What's the difference between a public and a private subnet?", "How does a route table decide where traffic goes?", "NAT gateway or internet gateway: when do I use each?"].map((q) => (
              <button key={q} className={s.sideLink} onClick={() => ask(q)}>{q}</button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function Vpcs({ lab }: P) {
  return (<><Crumb>VPC › Your VPCs</Crumb><ResourceTable lab={lab} title="Your VPCs" cols={["Name", "VPC ID", "State", "IPv4 CIDR", "Main route table", "DNS hostnames"]} rows={[{ id: "vpc", cells: ["northwind-prod", mono("vpc-0a7c41d2"), <><span className={s.dot} />Available</>, "10.0.0.0/16", mono("rtb-0a11d2"), "Enabled"] }]} /></>);
}

function Subnets({ lab }: P) {
  const rows = [["public-a", "subnet-0d21a9", "10.0.1.0/24", "us-east-1a", "rtb-0b22e7", "public-rt", "Yes"], ["public-b", "subnet-0d21b4", "10.0.2.0/24", "us-east-1b", "rtb-0b22e7", "public-rt", "Yes"], ["private-app-a", "subnet-07fe11", "10.0.11.0/24", "us-east-1a", "rtb-0c33f9", "private-app-rt", "No"], ["private-app-b", "subnet-07fe12", "10.0.12.0/24", "us-east-1b", "rtb-0c33f9", "private-app-rt", "No"]];
  const open = (rtb: string) => { lab.go("rtbs"); lab.up((x) => { x.sel = rtb; x.tab = "routes"; }); };
  return (<><Crumb>VPC › Subnets</Crumb><ResourceTable lab={lab} title="Subnets" cols={["Name", "Subnet ID", "IPv4 CIDR", "Availability Zone", "Route table", "Auto-assign public IPv4"]}
    rows={rows.map((r) => ({ id: r[1], cells: [r[0], mono(r[1]), r[2], r[3], <a key="rt" className={s.mono} onClick={(e) => { e.stopPropagation(); open(r[4]); }}>{r[4]} | {r[5]}</a>, r[6]] }))} /></>);
}

function RouteTables({ lab }: P) {
  const { s: st } = lab;
  if (st.d.editing) return <EditRoutes lab={lab} />;
  const rows = Object.entries(RTB).map(([id, [, n, main, sub]]) => ({ id, cells: [n, mono(id), sub, main, mono("vpc-0a7c41d2")] }));
  const sel = st.sel && RTB[st.sel] ? st.sel : null;
  return (
    <>
      <Crumb>VPC › Route tables</Crumb>
      <ResourceTable lab={lab} title="Route tables" cols={["Name", "Route table ID", "Explicit subnet associations", "Main", "VPC"]} rows={rows}
        actions={<><button className={cx(s.btn, s.sec)} disabled>Actions ▾</button><button className={s.btn} onClick={() => lab.toast("You don't need a new route table for this.")}>Create route table</button></>} />
      {sel && (
        <>
          <DetailTabs lab={lab} title={`${sel} / ${RTB[sel][1]}`} tabs={[["routes", "Routes"], ["assoc", "Subnet associations"], ["details", "Details"]]}>
            {(tab) => tab === "routes" ? (
              <div className={s.panel}>
                <div className={s.ph}><h2>Routes <span className={s.cnt}>({st.d.routes[RTB[sel][0]].length})</span></h2>
                  <div className={s.pa}><button className={cx(s.btn, s.sec)} onClick={() => lab.up((x) => { x.d.editing = sel; x.d.editRows = x.d.routes[RTB[sel][0]].map((r) => [...r] as Route); })}>Edit routes</button></div></div>
                <div className={s.tableWrap}><table className={s.t}><thead><tr><th>Destination</th><th>Target</th><th>Status</th><th>Propagated</th><th>Route Origin</th></tr></thead>
                  <tbody>{st.d.routes[RTB[sel][0]].map(([dest, tg]) => <tr key={dest}><td className={s.mono}>{dest}</td><td>{tg === "local" ? "local" : tg ? <a>{TGT[tg]}</a> : ""}</td><td>{tg === "natold" ? <span className={cx(s.pill, s.bad)}>Blackhole</span> : <span className={cx(s.pill, s.ok)}>Active</span>}</td><td>No</td><td>{tg === "local" ? "Create Route Table" : "Create Route"}</td></tr>)}</tbody></table></div>
              </div>
            ) : tab === "assoc" ? (
              <div className={s.tableWrap}><table className={s.t}><thead><tr><th>Name</th><th>Subnet ID</th><th>IPv4 CIDR</th></tr></thead><tbody>
                {RTB[sel][0] === "b" ? <><tr><td>public-a</td><td className={s.mono}>subnet-0d21a9</td><td>10.0.1.0/24</td></tr><tr><td>public-b</td><td className={s.mono}>subnet-0d21b4</td><td>10.0.2.0/24</td></tr></>
                  : RTB[sel][0] === "c" ? <><tr><td>private-app-a</td><td className={s.mono}>subnet-07fe11</td><td>10.0.11.0/24</td></tr><tr><td>private-app-b</td><td className={s.mono}>subnet-07fe12</td><td>10.0.12.0/24</td></tr></>
                  : <tr><td colSpan={3} className={s.empty}>No explicit associations. Subnets without one use the main route table.</td></tr>}
              </tbody></table></div>
            ) : <DetailGrid pairs={[["Route table ID", mono(sel)], ["Name", RTB[sel][1]], ["Main", RTB[sel][2]], ["VPC", mono("vpc-0a7c41d2")], ["Owner", "4821-7730-1956"], ["Explicit subnet associations", RTB[sel][3]]]} />}
          </DetailTabs>
        </>
      )}
    </>
  );
}

// Target types in the console's order. Only some have resources in this VPC.
const TARGET_TYPES: [type: string, label: string][] = [
  ["cgw", "Carrier Gateway"], ["eigw", "Egress Only Internet Gateway"], ["gwlbe", "Gateway Load Balancer Endpoint"], ["i", "Instance"],
  ["igw", "Internet Gateway"], ["nat", "NAT Gateway"], ["eni", "Network Interface"], ["pcx", "Peering Connection"], ["tgw", "Transit Gateway"], ["vgw", "Virtual Private Gateway"],
];
const typeOf = (tg: Target | ""): string => (tg === "natold" ? "nat" : tg);

function EditRoutes({ lab }: P) {
  const d = lab.s.d;
  const id = d.editing!;
  const [key, name] = RTB[id];
  const [pend, setPend] = useState<Record<number, string>>({});
  const setRow = (i: number, col: 0 | 1, v: string) => lab.up((x) => { x.d.editRows[i][col] = v as never; });
  const save = () => {
    if (d.editRows.some(([dest, tg]) => !dest.trim() || !tg)) return lab.toast("Every route needs a destination and a target.");
    const dests = d.editRows.map((r) => r[0].trim());
    if (new Set(dests).size !== dests.length) return lab.toast("Each destination can only appear once.");
    lab.up((x) => {
      x.d.routes[key] = x.d.editRows.map(([dest, tg]) => [dest.trim(), tg]);
      const target = key === "c" ? privTarget(x.d) : null;
      x.flash = target === "igw" ? ["bad", "Routes saved. Heads up: an internet gateway route makes these subnets public, and the app servers have no public IPs."]
        : target === "pcx" ? ["bad", "Routes saved. Heads up: a peering connection leads to another VPC, not to the internet."]
        : ["ok", `Updated routes for ${id} / ${name}.`];
      if (target === "nat") lab.emit(x, "route:nat");
      if (target === "igw") lab.emit(x, "route:igw");
      if (target === "pcx") lab.emit(x, "route:pcx");
      x.d.editing = null; x.sel = id; x.tab = "routes";
    });
  };
  const ids = (type: string, tg: Target | ""): [Target, string][] => type === "igw" ? [["igw", "igw-07a1b2c3"]]
    : type === "nat" ? [...(tg === "natold" ? [["natold", "nat-0b7e55aa (deleted)"] as [Target, string]] : []), ["nat", "nat-03f9a1c2"]]
    : type === "pcx" ? [["pcx", "pcx-011bcd4e"]] : [];
  const preview = () => {
    const before = d.routes[key].map(([a, b]) => `${a}→${b}`), after = d.editRows.map(([a, b]) => `${a.trim()}→${b}`);
    const added = after.filter((x) => !before.includes(x)).length, removed = before.filter((x) => !after.includes(x)).length;
    lab.toast(added || removed ? `Preview: ${added} route${added === 1 ? "" : "s"} added or changed, ${removed} removed.` : "Preview: no changes.");
  };
  return (
    <>
      <Crumb>VPC › Route tables › {id} › Edit routes</Crumb>
      <PageHeader lab={lab} title={`Edit routes: ${id}`} help="How do I pick the right target for a route?" />
      <div className={cx(s.panel, s.editPanel)}>
        <div className={cx(s.editRow, s.editHead)}><span>Destination</span><span>Target</span><span>Status</span><span>Propagated</span><span>Route Origin</span><span /></div>
        {d.editRows.map(([dest, tg], i) => {
          if (tg === "local") return (
            <div key={i} className={s.editRow}>
              <span style={{ paddingTop: 6 }}>{dest}</span>
              <div className={s.tgtStack}><select disabled aria-label="Target"><option>local</option></select><input type="text" className={s.searchSel} value="local" disabled aria-label="Target ID" /></div>
              <span style={{ paddingTop: 6 }}><span className={cx(s.pill, s.ok)}>Active</span></span><span style={{ paddingTop: 6 }}>No</span><span style={{ paddingTop: 6 }}>CreateRouteTable</span><span />
            </div>
          );
          const type = pend[i] ?? typeOf(tg);
          const opts = ids(type, tg);
          const saved = d.routes[key].some(([a, b]) => a === dest && b === tg);
          return (
            <div key={i} className={s.editRow}>
              <input type="text" className={s.searchSel} value={dest} placeholder="0.0.0.0/0" aria-label="Destination" data-name="Destination" onChange={(e) => setRow(i, 0, e.target.value)} />
              <div className={s.tgtStack}>
                <select value={type} aria-label="Target type" data-name="Target type" onChange={(e) => { const v = e.target.value; setPend((p) => ({ ...p, [i]: v })); setRow(i, 1, ""); }}>
                  <option value="">Choose a target type</option>
                  {TARGET_TYPES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                </select>
                {type && (opts.length ? (
                  <select className={s.searchSel} value={tg} aria-label="Target ID" data-name="Target ID" onChange={(e) => setRow(i, 1, e.target.value)}>
                    <option value="">Choose a resource</option>
                    {opts.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                  </select>
                ) : <small style={{ color: "var(--warn)" }}>There&apos;s no {TARGET_TYPES.find((x) => x[0] === type)?.[1].toLowerCase()} in this VPC. Pick a target type that has a resource here.</small>)}
              </div>
              <span style={{ paddingTop: 6 }}>{tg === "natold" ? <span className={cx(s.pill, s.bad)}>Blackhole</span> : saved ? <span className={cx(s.pill, s.ok)}>Active</span> : "–"}</span>
              <span style={{ paddingTop: 6 }}>No</span>
              <span style={{ paddingTop: 6 }}>{saved ? "CreateRoute" : "–"}</span>
              <button className={cx(s.btn, s.sec)} onClick={() => { setPend({}); lab.up((x) => { x.d.editRows.splice(i, 1); }); }}>Remove</button>
            </div>
          );
        })}
        <div className={s.editAdd}><button className={cx(s.btn, s.sec)} onClick={() => lab.up((x) => { x.d.editRows.push(["", ""]); })}>Add route</button></div>
      </div>
      <div className={s.formFoot}>
        <button className={cx(s.btn, s.link)} onClick={() => lab.up((x) => { x.d.editing = null; })}>Cancel</button>
        <button className={cx(s.btn, s.sec)} onClick={preview}>Preview</button>
        <button className={s.btn} onClick={save}>Save changes</button>
      </div>
      <p style={{ color: "var(--muted)", fontSize: 13 }}>Route table <b>{name}</b> is used by: {key === "c" ? "private-app-a, private-app-b" : key === "b" ? "public-a, public-b" : "subnets without an explicit association"}</p>
    </>
  );
}

function Igws({ lab }: P) {
  return (<><Crumb>VPC › Internet gateways</Crumb><ResourceTable lab={lab} title="Internet gateways" cols={["Name", "Internet gateway ID", "State", "VPC ID"]} rows={[{ id: "igw", cells: ["northwind-igw", mono("igw-07a1b2c3"), <><span className={s.dot} />Attached</>, mono("vpc-0a7c41d2")] }]} /></>);
}

function NatGateways({ lab }: P) {
  const tr = lab.s.mode === "trouble";
  const rows = [{ id: "nat-03f9a1c2", cells: ["nat-public-a", mono("nat-03f9a1c2"), <><span className={s.dot} />Available</>, "Public", "54.210.18.7", "10.0.1.84", "subnet-0d21a9 | public-a"] }];
  if (tr) rows.push({ id: "nat-0b7e55aa", cells: ["nat-public-b", mono("nat-0b7e55aa"), <><span className={cx(s.dot, s.dotGray)} />Deleted</>, "Public", "–", "–", "subnet-0d21b4 | public-b"] });
  const sel = lab.s.sel;
  const old = sel === "nat-0b7e55aa";
  const bars = old ? [40, 42, 38, 41, 39, 0, 0, 0, 0, 0, 0, 0] : tr ? [3, 2, 4, 3, 2, 2, 3, 2, 3, 2, 2, 3] : Array(12).fill(1);
  return (
    <>
      <Crumb>VPC › NAT gateways</Crumb>
      <ResourceTable lab={lab} title="NAT gateways" cols={["Name", "NAT gateway ID", "State", "Connectivity", "Primary public IPv4", "Primary private IPv4", "Subnet"]} rows={rows}
        actions={<button className={s.btn} onClick={() => lab.toast("You don't need a new NAT gateway for this.")}>Create NAT gateway</button>} />
      {sel && (
        <DetailTabs lab={lab} tabs={[["details", "Details"], ["mon", "Monitoring"]]}>
          {(tab) => tab === "mon" ? (
            <><p style={{ padding: "12px 14px 0", fontWeight: 700 }}>Bytes out to destination (last 12 hours)</p><div className={s.chart}>{bars.map((b, i) => <i key={i} style={{ height: b * 1.4 }} />)}</div><div className={s.chartLbl}><span>21:00</span><span>02:00</span><span>09:00</span></div></>
          ) : <DetailGrid pairs={[["NAT gateway ID", mono(sel)], ["State", old ? "Deleted · 01:55 today" : "Available"], ["Connectivity type", "Public"], ["Subnet", old ? "public-b (us-east-1b)" : "public-a (us-east-1a)"], ["Elastic IP", old ? "Released" : "54.210.18.7"], ["Estimated cost", old ? "–" : "~$33/month + $0.045 per GB"]]} />}
        </DetailTabs>
      )}
    </>
  );
}

function SecurityGroups({ lab }: P) {
  const rules: Record<string, string[][]> = { "sg-0app": [["TCP", "8080", "sg-0alb (northwind-alb)"]], "sg-0alb": [["TCP", "443", "0.0.0.0/0"], ["TCP", "80", "0.0.0.0/0"]], "sg-0def": [["All", "All", "sg-0def"]] };
  const sel = lab.s.sel && rules[lab.s.sel] ? lab.s.sel : null;
  return (
    <>
      <Crumb>VPC › Security groups</Crumb>
      <ResourceTable lab={lab} title="Security groups" cols={["Name", "Security group ID", "Description", "Inbound rules", "Outbound rules"]}
        rows={[["sg-app", "sg-0app", "App servers", "1 rule", "1 rule"], ["sg-alb", "sg-0alb", "Public load balancer", "2 rules", "1 rule"], ["default", "sg-0def", "Default VPC security group", "1 rule", "1 rule"]].map((r) => ({ id: r[1], cells: [r[0], mono(r[1]), r[2], r[3], r[4]] }))} />
      {sel && (
        <DetailTabs lab={lab} tabs={[["in", "Inbound rules"], ["out", "Outbound rules"]]}>
          {(tab) => <div className={s.tableWrap}><table className={s.t}><thead><tr><th>Type</th><th>Port range</th><th>{tab === "out" ? "Destination" : "Source"}</th></tr></thead>
            <tbody>{(tab === "out" ? [["All traffic", "All", "0.0.0.0/0"]] : rules[sel]).map((r) => <tr key={r.join()}>{r.map((c) => <td key={c}>{c}</td>)}</tr>)}</tbody></table></div>}
        </DetailTabs>
      )}
    </>
  );
}

function Nacls({ lab }: P) {
  return (<><Crumb>VPC › Network ACLs</Crumb><ResourceTable lab={lab} title="Network ACLs" cols={["Name", "Network ACL ID", "Associated with", "Default", "Inbound", "Outbound"]} rows={[{ id: "acl", cells: ["default", mono("acl-0f00a1"), "4 subnets", "Yes", "100: All traffic · ALLOW", "100: All traffic · ALLOW"] }]} /></>);
}

function analyze(d: NatState): Reach {
  const t = privTarget(d);
  const hops: Hop[] = [["Instance app-1", "10.0.11.24", true], ["Security group sg-app", "Outbound TCP 443 allowed", true], ["Network ACL acl-0f00a1", "Rule 100 allows all", true]];
  let ok = false, why = "";
  if (!t) { hops.push(["Route table rtb-0c33f9", "No route matches 52.4.10.9. Only the local route exists.", false]); why = "No route to the destination in rtb-0c33f9 (private-app-rt)."; }
  else if (t === "natold") { hops.push(["Route table rtb-0c33f9", "0.0.0.0/0 → nat-0b7e55aa is a blackhole", false]); why = "The route's target, nat-0b7e55aa, no longer exists."; }
  else if (t === "igw") { hops.push(["Route table rtb-0c33f9", "0.0.0.0/0 → igw-07a1b2c3", true], ["Internet gateway igw-07a1b2c3", "app-1 has no public IPv4 address", false]); why = "The instance has no public IP, so the internet gateway can't translate its address."; }
  else if (t === "pcx") { hops.push(["Route table rtb-0c33f9", "0.0.0.0/0 → pcx-011bcd4e", true], ["Peering pcx-011bcd4e", "The peered VPC can't be used to reach the internet", false]); why = "VPC peering isn't transitive. You can't reach the internet through another VPC."; }
  else { ok = true; hops.push(["Route table rtb-0c33f9", "0.0.0.0/0 → nat-03f9a1c2", true], ["NAT gateway nat-03f9a1c2", "10.0.11.24 → 54.210.18.7", true], ["Internet gateway igw-07a1b2c3", "Out to the internet", true], ["52.4.10.9:443", "Reachable", true]); }
  const stop = ok ? "ok" : !t || t === "natold" ? "rt" : t;
  return { ok, stop, why, hops, at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) };
}

function runAnalysis(lab: Lab<NatState>, pred?: string) {
  lab.up((x) => {
    x.d.predicting = false;
    x.d.predictKey = JSON.stringify(x.d.routes.c);
    x.d.reach = { ...analyze(x.d), pred };
    lab.emit(x, "reach");
    if (x.d.reach.ok) lab.emit(x, "reach:ok");
  });
}

const PRED_NAMES: Record<string, string> = { sg: "the security group", nacl: "the network ACL", rt: "the route table", nat: "the NAT gateway", igw: "the internet gateway", pcx: "the peering connection", ok: "it getting through" };

function Analyzer({ lab }: P) {
  const r = lab.s.d.reach;
  const start = () => {
    // Ask for a prediction whenever the network has changed since the last guess.
    if (lab.s.d.predictKey !== JSON.stringify(lab.s.d.routes.c)) lab.up((x) => { x.d.predicting = true; });
    else runAnalysis(lab);
  };
  let fb: { ok: boolean; text: string } | null = null;
  if (r?.pred) {
    if (r.stop === "ok") fb = r.pred === "ok" ? { ok: true, text: "🎯 You called it: the traffic gets through now." } : { ok: false, text: `You guessed ${PRED_NAMES[r.pred]}, but the traffic gets through now.` };
    else if (r.pred === "ok") fb = { ok: false, text: `You expected it to get through, but it stops at ${PRED_NAMES[r.stop]}.` };
    else fb = r.pred === r.stop ? { ok: true, text: `🎯 You called it: ${PRED_NAMES[r.stop]}.` } : { ok: false, text: `You guessed ${PRED_NAMES[r.pred]}, but it was ${PRED_NAMES[r.stop]}.${r.stop === "rt" ? " When traffic can't leave a subnet, check the route table before the NAT gateway." : ""}` };
  }
  return (
    <>
      <Crumb>Network analysis › Reachability Analyzer</Crumb>
      <h1>Reachability Analyzer</h1>
      <div className={s.panel}>
        <div className={s.ph}><h2>Create and analyze path</h2></div>
        <div className={s.form}>
          <label>Source type<select><option>Instances</option></select></label>
          <label>Source<select><option>app-1 (i-0a1f3e27c)</option></select></label>
          <label>Destination type<select><option>IP address</option></select></label>
          <label>Destination<input type="text" readOnly value="52.4.10.9 (packages.example-repo.com)" /></label>
          <label>Protocol<select><option>TCP</option></select></label>
          <label>Destination port<input type="text" readOnly value="443" /></label>
        </div>
        <div className={s.foot}><span /><button className={s.btn} onClick={start}>Create and analyze path</button></div>
      </div>
      {r && (
        <div className={s.panel}>
          <div className={s.ph}><h2>Analysis · {r.at}</h2><span className={cx(s.pill, r.ok ? s.ok : s.bad)}>{r.ok ? "Reachable" : "Not reachable"}</span></div>
          {fb && <div className={cx(s.predFb, fb.ok ? s.ok : s.warn)}>{fb.text}</div>}
          {!r.ok && <p style={{ padding: "0 14px 10px", color: "var(--bad)", fontWeight: 700 }}>Explanation: {r.why}</p>}
          <div className={s.path}>
            {r.hops.map(([n, det, ok], i) => (
              <span key={n} style={{ display: "contents" }}>
                {i > 0 && <span className={s.arrow}>→</span>}
                <div className={cx(s.hop, !ok && s.hopNo)}><b>{ok ? "✓" : "✗"} {n}</b>{det}</div>
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function Predict({ lab }: P) {
  const opts: [string, string][] = [["sg", "🛡️ Security group"], ["nacl", "📋 Network ACL"], ["rt", "🧭 Route table"], ["nat", "🔁 NAT gateway"], ["igw", "🚪 Internet gateway"], ["ok", "✅ It gets through"]];
  return (
    <div className={s.overlay}>
      <div className={s.predict} role="dialog" aria-modal="true" aria-labelledby="predict-title">
        <div className={s.mia}><p className={s.say}>Before you run it, make a guess. Guessing first makes the answer stick.</p></div>
        <h3 id="predict-title">Where will traffic from app-1 to the repo stop?</h3>
        <div className={s.popts}>{opts.map(([k, n]) => <button key={k} onClick={() => runAnalysis(lab, k)}>{n}</button>)}</div>
        <p style={{ marginTop: 12, textAlign: "right" }}><button className={cx(s.btn, s.link)} onClick={() => runAnalysis(lab)}>Skip, just run it</button></p>
      </div>
    </div>
  );
}

function Instances({ lab }: P) {
  const sel = lab.s.sel;
  const i = INST.find((x) => x[0] === sel);
  const patched = privTarget(lab.s.d) === "nat" && lab.has("verify");
  return (
    <>
      <Crumb>EC2 › Instances</Crumb>
      <ResourceTable lab={lab} title="Instances" cols={["Name", "Instance ID", "State", "Type", "Availability Zone", "Private IPv4", "Public IPv4", "Subnet"]}
        rows={INST.map(([n, id, ip, az, sub]) => ({ id: n, cells: [n, mono(id), <><span className={s.dot} />Running</>, "t3.small", az, ip, "–", sub] }))}
        actions={<><button className={cx(s.btn, s.sec)} disabled={!sel} onClick={() => lab.up((x) => { x.d.shell = true; x.d.host = sel ?? "app-1"; })}>Connect</button><button className={cx(s.btn, s.sec)} disabled>Instance state ▾</button></>} />
      {i && (
        <DetailTabs lab={lab} tabs={[["details", "Details"], ["net", "Networking"], ["sec", "Security"]]}>
          {(tab) => tab === "sec" ? <DetailGrid pairs={[["IAM role", "app-role"], ["Security groups", "sg-app"], ["Key pair", "none (Session Manager)"]]} />
            : tab === "net" ? <DetailGrid pairs={[["Private IPv4", i[2]], ["Public IPv4", "–"], ["Subnet", i[4]], ["VPC", "vpc-0a7c41d2"], ["Availability Zone", i[3]], ["Source/dest check", "On"]]} />
            : <DetailGrid pairs={[["Instance ID", i[1]], ["State", "Running"], ["Type", "t3.small"], ["Platform", "Linux (lab image)"], ["Launched", "Yesterday 16:02"], ["Patch status", patched ? <span className={cx(s.pill, s.ok)}>Up to date</span> : <span className={cx(s.pill, s.bad)}>14 updates pending</span>]]} />}
        </DetailTabs>
      )}
    </>
  );
}

function Trail({ lab }: P) {
  const ev = lab.s.mode === "trouble"
    ? [["Today 01:55:14", "ReleaseAddress", "deploy-bot", "ec2.amazonaws.com", "eipalloc-0e19"], ["Today 01:55:12", "DeleteNatGateway", "deploy-bot", "ec2.amazonaws.com", "nat-0b7e55aa"], ["Today 01:54:58", "ExecuteChangeSet", "deploy-bot", "cloudformation.amazonaws.com", "nat-cleanup-v2"], ["Yesterday 16:20", "CreateNatGateway", "priya.shah", "ec2.amazonaws.com", "nat-03f9a1c2"], ["Yesterday 16:02", "RunInstances", "deploy-bot", "ec2.amazonaws.com", "i-0a1f3e27c +2"]]
    : [["Today 09:10:02", "ConsoleLogin", "cloudadmin", "signin.amazonaws.com", "–"], ["Yesterday 16:20", "CreateNatGateway", "priya.shah", "ec2.amazonaws.com", "nat-03f9a1c2"], ["Yesterday 16:02", "RunInstances", "deploy-bot", "ec2.amazonaws.com", "i-0a1f3e27c +2"]];
  return (<><Crumb>CloudTrail › Event history</Crumb><ResourceTable lab={lab} title="Event history" cols={["Event time", "Event name", "User name", "Event source", "Resource"]} rows={ev.map((r, i) => ({ id: `e${i}`, cells: [r[0], <b key="n">{r[1]}</b>, r[2], r[3], mono(r[4])] }))} /></>);
}

// ---------- Terminal (Session Manager on an app server) ----------

function runCommand(x: { d: NatState }, cmd: string, emit: (e: string) => void) {
  const d = x.d;
  const ok = privTarget(d) === "nat";
  const w = cmd.trim().split(/\s+/);
  const out = (c: "o" | "e", t: string) => d.term.push([c, t]);
  d.term.push(["c", `sh-5.2$ ${cmd}`]);
  if (!cmd.trim()) return;
  if (w[0] === "clear") { d.term = []; return; }
  if (w[0] === "help") return out("o", "Try: curl https://packages.example-repo.com · sudo dnf update · ip route · ping 8.8.8.8 · hostname · clear");
  if (w[0] === "hostname") return out("o", `${d.host}.northwind.internal`);
  if (w[0] === "ip") return out("o", `default via 10.0.11.1 dev ens5 proto dhcp\n10.0.11.0/24 dev ens5 proto kernel scope link src ${INST.find((i) => i[0] === d.host)?.[2]}\n# The OS sends everything to the VPC router. What happens next depends on the subnet's route table.`);
  if (w[0] === "curl") { if (ok) { emit("verify"); return out("o", "HTTP/2 200\nserver: example-repo\ncontent-type: text/html"); } emit("shellfail"); return out("e", "curl: (28) Failed to connect to packages.example-repo.com port 443 after 30001 ms: Timeout was reached"); }
  if (w.includes("dnf") || w.includes("yum")) { if (ok) { emit("verify"); return out("o", "Last metadata expiration check: 0:00:02 ago.\nDependencies resolved.\nUpgrading: openssl, kernel, glibc, curl … (14 packages)\nComplete!"); } emit("shellfail"); return out("e", "Error: Failed to download metadata for repo 'northwind-base': Cannot download repomd.xml: Curl error (28): Timeout was reached"); }
  if (w[0] === "ping") { if (ok) return out("o", "64 bytes from 8.8.8.8: icmp_seq=1 ttl=56 time=1.9 ms\n64 bytes from 8.8.8.8: icmp_seq=2 ttl=56 time=1.8 ms"); emit("shellfail"); return out("e", "3 packets transmitted, 0 received, 100% packet loss"); }
  out("e", `sh: ${w[0]}: command not found (type help)`);
}

function Terminal({ lab }: P) {
  const d = lab.s.d;
  const [cmd, setCmd] = useState("");
  const body = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => { if (body.current) body.current.scrollTop = body.current.scrollHeight; }, [d.term.length]);
  const run = () => { lab.up((x) => runCommand(x, cmd, (e) => lab.emit(x, e))); setCmd(""); };
  return (
    <div className={s.term} data-name="Session Manager terminal">
      <div className={s.termH}><span>Session Manager · {d.host} ({INST.find((i) => i[0] === d.host)?.[1]})</span><button onClick={() => lab.up((x) => { x.d.shell = false; })} aria-label="Close terminal">×</button></div>
      <div className={s.termB} ref={body}>{d.term.map(([c, t], i) => <div key={i} className={c === "c" ? s.tc : c === "e" ? s.te : s.to}>{t}</div>)}</div>
      <form className={s.termIn} onSubmit={(e) => { e.preventDefault(); run(); }}>
        <span style={{ color: "#a996e8" }}>sh-5.2$</span>
        <input ref={input} value={cmd} onChange={(e) => setCmd(e.target.value)} autoComplete="off" spellCheck={false} placeholder="type help" aria-label="Terminal command" />
      </form>
    </div>
  );
}

// ---------- Live network map ----------

const MAPINFO: Record<string, [string, string | ((d: NatState) => string), string]> = {
  app: ["App servers app-1, app-2, app-3", "Private IPs only, no public IPs. They sit in private subnets so nothing on the internet can reach them.", "Keep application and database tiers in private subnets."],
  rt: ["Route table private-app-rt", (d) => { const t = privTarget(d); return `Decides where traffic from both private subnets goes. Right now 0.0.0.0/0 → ${t ? TGT[t] + (t === "natold" ? " (deleted, so it's a blackhole)" : "") : "nothing, so internet traffic is dropped"}.`; }, "Route tables decide where traffic goes. Security groups and network ACLs only allow or deny it."],
  nat: ["NAT gateway nat-03f9a1c2", "In public subnet public-a with an Elastic IP. Private servers can start connections out through it, but nothing can start a connection in.", "“Private instances need to download updates” → a NAT gateway in a public subnet. Run one per AZ for resilience."],
  old: ["NAT gateway nat-0b7e55aa (deleted)", "Was in public-b. Deleted at 01:55 by the nat-cleanup-v2 change set.", "A route whose target is deleted becomes a blackhole."],
  igw: ["Internet gateway igw-07a1b2c3", "The VPC's door to the internet. Only resources with a public IP can use it directly. The NAT gateway uses it on the private servers' behalf.", "A subnet is public because its route table sends 0.0.0.0/0 to an internet gateway."],
  alb: ["Application Load Balancer", "The public entry point for customers. It handles traffic coming in and plays no part in the servers' outbound traffic.", "Inbound and outbound paths are different. Don't mix them up."],
  net: ["Internet · packages.example-repo.com", "Where the security patches come from.", ""],
  pcx: ["Peering connection to vpc-analytics", "Connects two VPCs privately. Traffic can't continue through the other VPC to the internet.", "VPC peering isn't transitive."],
};
const PT: Record<string, [number, number]> = { a1: [120, 185], a2: [195, 185], a3: [430, 185], alb: [120, 106], rt: [320, 135], nat: [235, 106], old: [540, 106], igw: [575, 54], net: [700, 26], pcx: [705, 135] };
const line = (keys: string[]) => "M" + keys.map((k) => PT[k].join(",")).join(" L");

function NetworkMap({ lab, mini }: P & { mini?: boolean }) {
  const d = lab.s.d;
  const tr = lab.s.mode === "trouble";
  const t = privTarget(d);
  if (!mini && !d.mapOpen) return <div className={s.mapBar}><button className={cx(s.btn, s.link)} onClick={() => lab.up((x) => { x.d.mapOpen = true; })}>▸ Show live network map</button></div>;
  let path: string[], fail: string | null = null;
  if (t === "nat") path = ["rt", "nat", "igw", "net"];
  else if (t === "natold") { path = ["rt", "old"]; fail = "old"; }
  else if (t === "igw") { path = ["rt", "igw"]; fail = "igw"; }
  else if (t === "pcx") { path = ["rt", "pcx"]; fail = "pcx"; }
  else { path = ["rt"]; fail = "rt"; }
  const node = (k: string, at: string, w: number, label: string, cls?: string) => {
    const [x, y] = PT[at];
    return (
      <g key={`${k}-${at}`} className={cx(s.nd, cls, d.mapInfo === k && s.ndSel)} data-name={MAPINFO[k][0]} role="button" tabIndex={mini ? -1 : 0} aria-label={MAPINFO[k][0]}
        onClick={() => !mini && lab.up((xx) => { xx.d.mapInfo = xx.d.mapInfo === k ? null : k; })}
        onKeyDown={(e) => { if (!mini && (e.key === "Enter" || e.key === " ")) lab.up((xx) => { xx.d.mapInfo = xx.d.mapInfo === k ? null : k; }); }}>
        <rect x={x - w / 2} y={y - 13} width={w} height={26} rx={7} /><text x={x} y={y + 4}>{label}</text>
      </g>
    );
  };
  const svg = (
    <svg viewBox="0 0 770 225" className={s.topo} role="img" aria-label={`Network map: traffic from the app servers ${fail ? "is blocked" : "flows out through the NAT gateway"}`}>
      <rect x="12" y="66" width="618" height="152" rx="14" className={s.vpc} /><text x="24" y="82" className={s.lbl}>VPC northwind-prod · 10.0.0.0/16</text>
      <rect x="24" y="88" width="290" height="124" rx="10" className={s.az} /><rect x="328" y="88" width="290" height="124" rx="10" className={s.az} />
      <rect x="32" y="92" width="274" height="30" rx="7" className={s.pub} /><rect x="336" y="92" width="274" height="30" rx="7" className={s.pub} />
      <rect x="32" y="160" width="274" height="40" rx="7" className={s.priv} /><rect x="336" y="160" width="274" height="40" rx="7" className={s.priv} />
      <text x="38" y="102" className={s.lbl2}>public-a</text><text x="342" y="102" className={s.lbl2}>public-b</text>
      <text x="38" y="170" className={s.lbl2}>private-app-a</text><text x="342" y="170" className={s.lbl2}>private-app-b</text>
      <text x="300" y="209" className={s.lbl2} textAnchor="end">us-east-1a</text><text x="604" y="209" className={s.lbl2} textAnchor="end">us-east-1b</text>
      <path className={s.edge} d={`${line(["a1", "rt"])} ${line(["a3", "rt"])} ${line(["rt", "nat"])} ${line(["nat", "igw", "net"])}`} />
      {["a1", "a3"].map((src) => <path key={src} className={cx(s.live, fail && s.liveBad)} d={line([src, ...path])} />)}
      {fail && <circle cx={PT[fail][0]} cy={PT[fail][1]} r="16" className={s.fail} />}
      {node("alb", "alb", 58, "⚖️ ALB")}
      {node("nat", "nat", 128, "🔁 NAT nat-03f9", s.ndKey)}
      {tr && node("old", "old", 136, "✕ nat-0b7e (deleted)", s.ndGhost)}
      {node("app", "a1", 64, "🖥️ app-1")}{node("app", "a2", 64, "🖥️ app-2")}{node("app", "a3", 64, "🖥️ app-3")}
      {node("rt", "rt", 128, "🧭 private-app-rt", fail === "rt" ? undefined : s.ndKey)}
      {node("igw", "igw", 92, "🚪 IGW")}{node("net", "net", 110, "🌐 Internet", s.ndNet)}
      {t === "pcx" && node("pcx", "pcx", 104, "vpc-analytics", s.ndGhost)}
      {["a1", "a3"].map((src, j) => [0, 1, 2].map((i) => (
        <circle key={`${src}${i}`} r="4.5" className={cx(s.pk, fail && s.pkBad)}>
          <animateMotion dur={`${fail ? 1.5 : 2.6}s`} begin={`-${(i * (fail ? 0.5 : 0.87) + j * 0.25).toFixed(2)}s`} repeatCount="indefinite" path={line([src, ...path])} />
        </circle>
      )))}
    </svg>
  );
  if (mini) return <div className={s.panel}>{svg}</div>;
  const info = d.mapInfo ? MAPINFO[d.mapInfo] : null;
  return (
    <div className={s.panel}>
      <div className={s.ph}>
        <h2>Live network map <span className={s.cnt}>· app servers → packages.example-repo.com</span></h2>
        <div className={s.pa}>
          <span className={s.legend}><i style={{ background: fail ? "var(--bad)" : "var(--brand)" }} />{fail ? "traffic blocked" : "traffic flowing"}</span>
          <button className={cx(s.btn, s.link)} onClick={() => lab.up((x) => { x.d.mapOpen = false; })}>Hide</button>
        </div>
      </div>
      {svg}
      <div className={cx(s.mapInfo, !info && s.mapMuted)}>
        {info ? (
          <>
            <b>{info[0]}</b>
            <p>{typeof info[1] === "function" ? info[1](d) : info[1]}</p>
            {info[2] && <p className={s.examAngle}>🎯 Exam angle: {info[2]}</p>}
          </>
        ) : "Click anything on the map to see what it does, how it connects, and how the exam asks about it."}
      </div>
    </div>
  );
}
