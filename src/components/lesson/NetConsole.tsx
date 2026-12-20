"use client";

import { useState, type ReactNode } from "react";
import { Actions, Btn, Card, Check, Field, Flash, Head, Inp, KV, Radio, Sel, Table, Tabs, rid, type Api } from "./engine";
import { aclOf, aligned, customPort, name, overlaps, portOf, portRange, protoOf, rtOf, TYPES, usable, validCidr, within, type AclRule, type Net, type Route, type SgRule } from "./net";

// The simulated VPC console: Your VPCs, Subnets, Route tables, gateways, endpoints, peering, Transit Gateway, VPN,
// Resolver, security groups and network ACLs, with their edit pages and create wizards. Labels, field order and
// messages follow the real console.

type A = Api<Net>;
const nm = (n: Net, id: string) => { const x = name(n, id); return x && x !== "-" ? x : "–"; };
const idLink = (id: string) => <a>{id}</a>;
const AZS = ["us-east-1a", "us-east-1b", "us-east-1c"];

export const NET_WIDE = (screen: string) => /-(edit|create|routes|assoc|settings|attach|prop|policy|rules)$/.test(screen);

export function netCrumbs(api: A): string[] {
  const map: Record<string, string> = {
    vpcs: "Your VPCs", subnets: "Subnets", rts: "Route tables", igws: "Internet gateways", eigws: "Egress-only internet gateways", nats: "NAT gateways",
    endpoints: "Endpoints", pcx: "Peering connections", tgws: "Transit gateways", "tgw-atts": "Transit gateway attachments", "tgw-rts": "Transit gateway route tables",
    cgws: "Customer gateways", vgws: "Virtual private gateways", vpns: "Site-to-Site VPN connections", resolver: "Resolver endpoints", "resolver-rules": "Resolver rules",
    sgs: "Security Groups", acls: "Network ACLs", instances: "Instances", dx: "Direct Connect",
  };
  const base = api.screen.split("-")[0];
  const parent: Record<string, string> = { subnet: "subnets", rt: "rts", igw: "igws", eigw: "eigws", nat: "nats", ep: "endpoints", pcx: "pcx", sg: "sgs", acl: "acls", tgw: "tgws", tgwa: "tgw-atts", tgwrt: "tgw-rts", cgw: "cgws", vgw: "vgws", vpn: "vpns", rslv: "resolver", rule: "resolver-rules" };
  if (map[api.screen]) return ["VPC", map[api.screen]];
  const p = parent[base];
  const action = api.screen.slice(base.length + 1);
  const label: Record<string, string> = { create: "Create", routes: "Edit routes", assoc: "Edit subnet associations", settings: "Edit subnet settings", attach: "Attach", prop: "Edit route propagation", policy: "Edit policy", edit: "Edit rules", rules: "Edit rules" };
  return ["VPC", map[p] ?? p, ...(api.params.id ? [api.params.id] : []), label[action] ?? action];
}

export function NetScreen({ api }: { api: A }) {
  const sc = api.screen;
  const S: Record<string, (p: { api: A }) => ReactNode> = {
    vpcs: Vpcs, subnets: Subnets, "subnet-create": SubnetCreate, "subnet-settings": SubnetSettings,
    rts: Rts, "rt-routes": RtRoutes, "rt-assoc": RtAssoc, "rt-create": RtCreate, "rt-prop": RtProp,
    igws: Igws, "igw-create": IgwCreate, "igw-attach": IgwAttach, eigws: Eigws, "eigw-create": EigwCreate,
    nats: Nats, "nat-create": NatCreate, endpoints: Endpoints, "ep-create": EpCreate, "ep-policy": EpPolicy,
    pcx: Pcx, "pcx-create": PcxCreate, tgws: Tgws, "tgw-create": TgwCreate, "tgw-atts": TgwAtts, "tgwa-create": TgwaCreate, "tgw-rts": TgwRts,
    cgws: Cgws, "cgw-create": CgwCreate, vgws: Vgws, "vgw-create": VgwCreate, "vgw-attach": VgwAttach, vpns: Vpns, "vpn-create": VpnCreate,
    resolver: Resolver, "rslv-create": RslvCreate, "resolver-rules": Rules, "rule-create": RuleCreate,
    sgs: Sgs, "sg-edit": SgEdit, acls: Acls, "acl-edit": AclEdit, "acl-create": AclCreate, "acl-assoc": AclAssoc, instances: Instances, dx: Dx,
  };
  const C = S[sc] ?? Vpcs;
  return <C key={sc + (api.params.id ?? "")} api={api} />;
}

function useSel(first?: string) { return useState<string | null>(first ?? null); }

// ---------- VPCs, subnets ----------

function Vpcs({ api }: { api: A }) {
  const n = api.w;
  const [sel, setSel] = useSel(Object.keys(n.vpcs)[0]);
  return (
    <>
      <Card title="Your VPCs" count={Object.keys(n.vpcs).length} actions={<><Btn kind="sec">↻</Btn><Btn kind="sec">Actions ▾</Btn><Btn>Create VPC</Btn></>}>
        <Table sel={sel} onSel={setSel} rows={Object.entries(n.vpcs)} cols={[
          { h: "Name", v: (v) => v.name }, { h: "VPC ID", v: (v) => idLink(Object.keys(n.vpcs).find((k) => n.vpcs[k] === v)!) }, { h: "State", v: () => <span className="status">⊘ Available</span> },
          { h: "IPv4 CIDR", v: (v) => v.cidr }, { h: "IPv6 CIDR", v: (v) => v.ipv6 ?? "–" }, { h: "Main route table", v: (v) => { const id = Object.keys(n.rts).find((k) => n.rts[k].main && n.rts[k].vpc === Object.keys(n.vpcs).find((x) => n.vpcs[x] === v)); return id ? idLink(id) : "–"; } },
        ]} />
      </Card>
      {sel && n.vpcs[sel] && <Card title={`${sel} / ${n.vpcs[sel].name}`}><KV items={[["VPC ID", sel], ["IPv4 CIDR", n.vpcs[sel].cidr], ["DNS hostnames", "Enabled"], ["DNS resolution", "Enabled"], ["Tenancy", "Default"], ["Default VPC", "No"], ["IPv6 CIDR", n.vpcs[sel].ipv6 ?? "–"], ["Owner ID", "111122223333"]]} /></Card>}
    </>
  );
}

function Subnets({ api }: { api: A }) {
  const n = api.w;
  const ids = Object.keys(n.subnets);
  const [sel, setSel] = useSel(ids[0]);
  const s = sel ? n.subnets[sel] : null;
  const [tab, setTab] = useState("Details");
  return (
    <>
      <Card title="Subnets" count={ids.length} actions={<><Btn kind="sec">↻</Btn><Btn kind="sec" disabled={!sel} onClick={() => sel && api.go("subnet-settings", { id: sel })}>Edit subnet settings</Btn><Btn onClick={() => api.go("subnet-create")}>Create subnet</Btn></>}>
        <input className="inp" style={{ maxWidth: 470, margin: "6px 0 8px" }} placeholder="⌕ Find resources by attribute or tag" />
        <Table sel={sel} onSel={setSel} rows={Object.entries(n.subnets)} empty={<><b>No subnets found</b>Create a subnet in this VPC.</>} cols={[
          { h: "Name", v: (x) => x.name }, { h: "Subnet ID", v: (x) => idLink(ids.find((k) => n.subnets[k] === x)!) }, { h: "State", v: () => <span className="status">⊘ Available</span> },
          { h: "VPC", v: (x) => `${x.vpc} | ${n.vpcs[x.vpc]?.name}` }, { h: "IPv4 CIDR", v: (x) => x.cidr }, { h: "Available IPv4 addresses", v: (x) => usable(x.cidr) },
          { h: "Availability Zone", v: (x) => x.az }, { h: "Route table", v: (x) => { const r = rtOf(n, ids.find((k) => n.subnets[k] === x)!); return r ? `${r} | ${nm(n, r)}` : "–"; } },
          { h: "Auto-assign public IPv4 address", v: (x) => (x.autoIp ? "Yes" : "No") },
        ]} />
      </Card>
      {s && sel && (
        <div className="split">
          <div className="hd2"><h2>{sel} / {s.name}</h2></div>
          <Tabs tabs={["Details", "Route table", "Network ACL", "Tags"]} on={tab} set={setTab} />
          {tab === "Details" && <Card><KV items={[["Subnet ID", sel], ["IPv4 CIDR", s.cidr], ["Availability Zone", s.az], ["VPC", s.vpc], ["Available IPv4 addresses", usable(s.cidr)], ["Auto-assign public IPv4 address", s.autoIp ? "Yes" : "No"], ["Route table", rtOf(n, sel) ?? "–"], ["Network ACL", aclOf(n, sel) ?? "–"]]} /></Card>}
          {tab === "Route table" && (() => { const r = rtOf(n, sel); return r ? <Card title={`Route table: ${r} / ${nm(n, r)}`} actions={<Btn kind="sec" onClick={() => api.go("rts")}>Edit route table association</Btn>}><RoutesTable n={n} routes={n.rts[r].routes} /></Card> : null; })()}
          {tab === "Network ACL" && (() => { const a = aclOf(n, sel); return a ? <Card title={`Network ACL: ${a}`}><AclTable n={n} id={a} dir="in" /></Card> : null; })()}
          {tab === "Tags" && <Card><div className="empty">Name: {s.name}</div></Card>}
        </div>
      )}
    </>
  );
}

function SubnetCreate({ api }: { api: A }) {
  const n = api.w;
  const vpcIds = Object.keys(n.vpcs);
  const [vpc, setVpc] = useState(vpcIds[0]);
  const [rows, setRows] = useState([{ name: "", az: "No preference", cidr: "" }]);
  const [err, setErr] = useState<Record<string, string>>({});
  const save = () => {
    const e: Record<string, string> = {};
    const v = n.vpcs[vpc];
    rows.forEach((r, i) => {
      if (!validCidr(r.cidr) || !aligned(r.cidr)) e[`c${i}`] = `Value (${r.cidr || "empty"}) for parameter cidrBlock is invalid. This is not a valid CIDR block.`;
      else if (!within(r.cidr, v.cidr)) e[`c${i}`] = `The CIDR '${r.cidr}' is invalid. It must be within the VPC's IPv4 CIDR block (${v.cidr}).`;
      else if (+r.cidr.split("/")[1] > 28) e[`c${i}`] = "The subnet CIDR block size must be between /16 and /28.";
      else {
        const clash = Object.values(n.subnets).find((s) => s.vpc === vpc && overlaps(s.cidr, r.cidr)) ?? rows.slice(0, i).find((o) => overlaps(o.cidr, r.cidr));
        if (clash) e[`c${i}`] = `The CIDR '${r.cidr}' conflicts with another subnet.`;
      }
    });
    setErr(e);
    if (Object.keys(e).length) return;
    api.commit((w) => {
      rows.forEach((r, i) => { w.subnets[rid("subnet")] = { name: r.name || "-", vpc, cidr: r.cidr, az: r.az === "No preference" ? AZS[i % 2] : r.az, autoIp: false }; });
    }, { kind: "ok", title: `You have successfully created ${rows.length} subnet${rows.length > 1 ? "s" : ""}` }, "subnets");
  };
  return (
    <>
      <Head title="Create subnet" />
      <Card title="VPC"><Field label="VPC ID" hint="Create subnets in this VPC."><Sel value={vpc} set={setVpc} options={vpcIds.map((k) => [k, `${k} (${n.vpcs[k].name})`])} /></Field>
        <div className="hint">Associated VPC CIDRs: IPv4 CIDRs {n.vpcs[vpc]?.cidr}</div></Card>
      <Card title="Subnet settings" desc="Specify the CIDR blocks and Availability Zone for the subnet.">
        {rows.map((r, i) => (
          <div key={i} style={{ borderTop: i ? "1px solid var(--line2)" : undefined, paddingTop: i ? 10 : 0, marginTop: i ? 10 : 0 }}>
            <h3>Subnet {i + 1} of {rows.length}</h3>
            <Field label="Subnet name" hint="The name can be up to 256 characters long."><Inp value={r.name} set={(v) => setRows(rows.map((x, j) => (j === i ? { ...x, name: v } : x)))} placeholder="my-subnet-01" /></Field>
            <Field label="Availability Zone" hint="Choose the zone in which your subnet will reside, or let Amazon choose one for you."><Sel value={r.az} set={(v) => setRows(rows.map((x, j) => (j === i ? { ...x, az: v } : x)))} options={["No preference", ...AZS.map((z) => [z, `US East (N. Virginia) / ${z}`] as [string, string])]} /></Field>
            <Field label="IPv4 VPC CIDR block"><div className="ro" style={{ height: 30, display: "flex", alignItems: "center" }}>{n.vpcs[vpc]?.cidr}</div></Field>
            <Field label="IPv4 subnet CIDR block" err={err[`c${i}`]} hint={validCidr(r.cidr) ? `${2 ** (32 - +r.cidr.split("/")[1])} IPs` : undefined}><Inp value={r.cidr} err={!!err[`c${i}`]} set={(v) => setRows(rows.map((x, j) => (j === i ? { ...x, cidr: v } : x)))} placeholder="10.0.0.0/24" /></Field>
            {rows.length > 1 && <Btn kind="sec" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</Btn>}
          </div>
        ))}
        <Btn kind="sec" style={{ marginTop: 10 }} onClick={() => setRows([...rows, { name: "", az: "No preference", cidr: "" }])}>Add new subnet</Btn>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("subnets")}>Cancel</Btn><Btn onClick={save}>Create subnet</Btn></Actions>
    </>
  );
}

function SubnetSettings({ api }: { api: A }) {
  const id = api.params.id;
  const s = api.w.subnets[id];
  const [auto, setAuto] = useState(s.autoIp);
  return (
    <>
      <Head title="Edit subnet settings" />
      <Card title="Subnet"><KV items={[["Subnet ID", id], ["Name", s.name]]} /></Card>
      <Card title="Auto-assign IP settings" desc="Enable the auto-assign IP address setting to automatically request a public IPv4 or IPv6 address for a new network interface in this subnet.">
        <Check on={auto} set={setAuto}>Enable auto-assign public IPv4 address</Check>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("subnets")}>Cancel</Btn><Btn onClick={() => api.commit((w) => {
        w.subnets[id].autoIp = auto;
      }, { kind: "ok", title: `You have successfully changed subnet settings: Enable auto-assign public IPv4 address` }, "subnets")}>Save</Btn></Actions>
    </>
  );
}

// ---------- Route tables ----------

function targetLabel(n: Net, t: string) { return t === "local" ? "local" : t; }
function RoutesTable({ n, routes }: { n: Net; routes: Route[] }) {
  const status = (t: string) => {
    if (t === "local") return true;
    if (t.startsWith("nat-")) return n.nats[t]?.state === "Available";
    if (t.startsWith("igw-")) return !!n.igws[t]?.vpc;
    return !!(n.eigws[t] || n.pcxs[t] || n.tgws[t] || n.vgws[t] || n.endpoints[t]);
  };
  return (
    <Table rows={routes.map((r, i) => [String(i), r] as [string, Route])} cols={[
      { h: "Destination", v: (r) => r.dest }, { h: "Target", v: (r) => targetLabel(n, r.target) },
      { h: "Status", v: (r) => (status(r.target) ? <span className="status">⊘ Active</span> : <span style={{ color: "var(--bad)", fontWeight: 600 }}>⊗ Blackhole</span>) },
      { h: "Propagated", v: () => "No" },
    ]} />
  );
}

function Rts({ api }: { api: A }) {
  const n = api.w;
  const ids = Object.keys(n.rts);
  const [sel, setSel] = useSel(api.params.sel ?? ids[0]);
  const [tab, setTab] = useState("Routes");
  const r = sel ? n.rts[sel] : null;
  return (
    <>
      <Card title="Route tables" count={ids.length} actions={<><Btn kind="sec">↻</Btn><Btn kind="sec">Actions ▾</Btn><Btn onClick={() => api.go("rt-create")}>Create route table</Btn></>}>
        <input className="inp" style={{ maxWidth: 470, margin: "6px 0 8px" }} placeholder="⌕ Find resources by attribute or tag" />
        <Table sel={sel} onSel={setSel} rows={Object.entries(n.rts)} cols={[
          { h: "Name", v: (x) => x.name }, { h: "Route table ID", v: (x) => idLink(ids.find((k) => n.rts[k] === x)!) },
          { h: "Explicit subnet associations", v: (x) => (x.subnets.length ? `${x.subnets.length} subnet${x.subnets.length > 1 ? "s" : ""}` : "–") },
          { h: "Main", v: (x) => (x.main ? "Yes" : "No") }, { h: "VPC", v: (x) => `${x.vpc} | ${n.vpcs[x.vpc]?.name}` },
        ]} />
      </Card>
      {r && sel && (
        <div className="split">
          <div className="hd2"><h2>{sel} / {r.name}</h2></div>
          <Tabs tabs={["Details", "Routes", "Subnet associations", "Edge associations", "Route propagation", "Tags"]} on={tab} set={setTab} />
          {tab === "Details" && <Card><KV items={[["Route table ID", sel], ["Main", r.main ? "Yes" : "No"], ["Explicit subnet associations", r.subnets.join(", ") || "–"], ["VPC", r.vpc]]} /></Card>}
          {tab === "Routes" && <Card title="Routes" count={r.routes.length} actions={<Btn kind="sec" onClick={() => api.go("rt-routes", { id: sel })}>Edit routes</Btn>}><RoutesTable n={n} routes={r.routes} /></Card>}
          {tab === "Subnet associations" && (
            <>
              <Card title="Explicit subnet associations" count={r.subnets.length} actions={<Btn kind="sec" onClick={() => api.go("rt-assoc", { id: sel })}>Edit subnet associations</Btn>}>
                <Table rows={r.subnets.map((s) => [s, n.subnets[s]] as [string, Net["subnets"][string]])} empty={<><b>No subnet associations</b>You do not have any subnet associations.</>} cols={[{ h: "Name", v: (x) => x.name }, { h: "Subnet ID", v: (x) => idLink(Object.keys(n.subnets).find((k) => n.subnets[k] === x)!) }, { h: "IPv4 CIDR", v: (x) => x.cidr }]} />
              </Card>
              <Card title="Subnets without explicit associations" count={r.main ? Object.keys(n.subnets).filter((s) => n.subnets[s].vpc === r.vpc && !Object.values(n.rts).some((x) => x.subnets.includes(s))).length : 0} desc="The following subnets have not been explicitly associated with any route tables and are therefore associated with the main route table.">
                {r.main && <Table rows={Object.entries(n.subnets).filter(([s, x]) => x.vpc === r.vpc && !Object.values(n.rts).some((y) => y.subnets.includes(s)))} cols={[{ h: "Name", v: (x) => x.name }, { h: "IPv4 CIDR", v: (x) => x.cidr }]} />}
              </Card>
            </>
          )}
          {tab === "Route propagation" && <Card title="Route propagation" actions={<Btn kind="sec" onClick={() => api.go("rt-prop", { id: sel })}>Edit route propagation</Btn>}>
            <Table rows={Object.entries(n.vgws).filter(([, g]) => g.vpc === r.vpc)} empty={<b>No virtual private gateways attached</b>} cols={[{ h: "Virtual private gateway", v: (g) => g.name }, { h: "Propagation", v: (g) => (r.prop.includes(Object.keys(n.vgws).find((k) => n.vgws[k] === g)!) ? "Yes" : "No") }]} />
          </Card>}
          {(tab === "Edge associations" || tab === "Tags") && <Card><div className="empty">Nothing to show.</div></Card>}
        </div>
      )}
    </>
  );
}

const TARGET_TYPES: [prefix: string, label: string][] = [["local", "local"], ["igw-", "Internet Gateway"], ["nat-", "NAT Gateway"], ["eigw-", "Egress Only Internet Gateway"], ["pcx-", "Peering Connection"], ["tgw-", "Transit Gateway"], ["vgw-", "Virtual Private Gateway"]];
function targetsOf(n: Net, prefix: string): string[] {
  const coll: Record<string, Record<string, unknown>> = { "igw-": n.igws, "nat-": n.nats, "eigw-": n.eigws, "pcx-": n.pcxs, "tgw-": n.tgws, "vgw-": n.vgws };
  return Object.keys(coll[prefix] ?? {});
}

function RtRoutes({ api }: { api: A }) {
  const n = api.w;
  const id = api.params.id;
  const rt = n.rts[id];
  const [rows, setRows] = useState(rt.routes.map((r) => ({ ...r, ty: r.target === "local" ? "local" : r.target.slice(0, r.target.indexOf("-") + 1) })));
  const [err, setErr] = useState<Record<number, string>>({});
  const set = (i: number, k: "dest" | "target" | "ty", v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v, ...(k === "ty" ? { target: v === "local" ? "local" : targetsOf(n, v)[0] ?? "" } : {}) } : r)));
  const save = () => {
    const e: Record<number, string> = {};
    const seen = new Set<string>();
    rows.forEach((r, i) => {
      if (!r.dest.startsWith("pl-") && r.dest !== "::/0" && !validCidr(r.dest)) e[i] = `Value (${r.dest}) for parameter destinationCidrBlock is invalid. This is not a valid CIDR block.`;
      else if (seen.has(r.dest)) e[i] = `The route identified by ${r.dest} already exists.`;
      else if (!r.target) e[i] = "You must specify a target.";
      else if (r.target.startsWith("igw-") && n.igws[r.target]?.vpc !== rt.vpc) e[i] = `route table ${id} and network gateway ${r.target} belong to different networks.`;
      else if (r.target.startsWith("eigw-") && r.dest !== "::/0" && !r.dest.includes(":")) e[i] = "An egress-only internet gateway can only be the target of IPv6 routes.";
      seen.add(r.dest);
    });
    setErr(e);
    if (Object.keys(e).length) return;
    api.commit((w) => { w.rts[id].routes = rows.map(({ dest, target }) => ({ dest: dest.trim(), target })); }, { kind: "ok", title: `Updated routes for ${id} / ${rt.name} successfully` }, "rts", { sel: id });
  };
  return (
    <>
      <Head title="Edit routes" />
      <Card>
        <div className="erow" style={{ gridTemplateColumns: "1.2fr 1fr 1.4fr .5fr auto", fontWeight: 700, fontSize: 13 }}><div>Destination</div><div>Target</div><div /><div>Status</div><div /></div>
        {rows.map((r, i) => (
          <div key={i} className="erow" style={{ gridTemplateColumns: "1.2fr 1fr 1.4fr .5fr auto" }}>
            <div>{r.target === "local" && i === 0 ? <div className="ro">{r.dest}</div> : <Inp value={r.dest} err={!!err[i]} set={(v) => set(i, "dest", v)} placeholder="0.0.0.0/0" />}{err[i] && <div className="errmsg">{err[i]}</div>}</div>
            <div>{r.target === "local" && i === 0 ? <div className="ro">local</div> : <Sel value={r.ty} set={(v) => set(i, "ty", v)} options={TARGET_TYPES.filter((t) => t[0] !== "local")} />}</div>
            <div>{r.ty !== "local" && <Sel value={r.target} set={(v) => set(i, "target", v)} options={targetsOf(n, r.ty).length ? targetsOf(n, r.ty).map((t) => [t, `${t}${nm(n, t) !== "–" ? ` (${nm(n, t)})` : ""}`]) : [["", "No resources found"]]} />}</div>
            <div className="ro">{r.target === "local" ? "Active" : "–"}</div>
            <div>{!(r.target === "local" && i === 0) && <Btn kind="sec" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</Btn>}</div>
          </div>
        ))}
        <Btn kind="sec" style={{ marginTop: 6 }} onClick={() => setRows([...rows, { dest: "", target: targetsOf(n, "igw-")[0] ?? "", ty: "igw-" }])}>Add route</Btn>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("rts", { sel: id })}>Cancel</Btn><Btn kind="sec">Preview</Btn><Btn onClick={save}>Save changes</Btn></Actions>
    </>
  );
}

function RtAssoc({ api }: { api: A }) {
  const n = api.w;
  const id = api.params.id;
  const rt = n.rts[id];
  const [chosen, setChosen] = useState<string[]>(rt.subnets);
  const subs = Object.entries(n.subnets).filter(([, s]) => s.vpc === rt.vpc);
  return (
    <>
      <Head title="Edit subnet associations" desc="Change which subnets are associated with this route table." />
      <Card title="Available subnets" count={subs.length}>
        <table><thead><tr><th style={{ width: 28 }} /><th>Name</th><th>Subnet ID</th><th>IPv4 CIDR</th><th>Route table ID</th></tr></thead>
          <tbody>{subs.map(([sid, s]) => (
            <tr key={sid}><td><input type="checkbox" checked={chosen.includes(sid)} onChange={(e) => setChosen(e.target.checked ? [...chosen, sid] : chosen.filter((x) => x !== sid))} /></td><td>{s.name}</td><td>{sid}</td><td>{s.cidr}</td><td>{rtOf(n, sid) === id ? `Current route table (${id})` : `${rtOf(n, sid)} / ${nm(n, rtOf(n, sid)!)}`}</td></tr>
          ))}</tbody></table>
      </Card>
      <Card title="Selected subnets">{chosen.length ? chosen.map((c) => <span key={c} className="chip" style={{ marginRight: 6 }}>{c} / {n.subnets[c].name}</span>) : <span className="desc">No subnets selected</span>}</Card>
      <Actions><Btn kind="txt" onClick={() => api.go("rts", { sel: id })}>Cancel</Btn><Btn onClick={() => api.commit((w) => {
        for (const r of Object.values(w.rts)) r.subnets = r.subnets.filter((s) => !chosen.includes(s));
        w.rts[id].subnets = chosen;
      }, { kind: "ok", title: `You have successfully updated subnet associations for ${id} / ${rt.name}.` }, "rts", { sel: id })}>Save associations</Btn></Actions>
    </>
  );
}

function RtCreate({ api }: { api: A }) {
  const n = api.w;
  const [nmv, setNm] = useState("");
  const [vpc, setVpc] = useState(Object.keys(n.vpcs)[0]);
  return (
    <>
      <Head title="Create route table" desc="A route table specifies how packets are forwarded between the subnets within your VPC, the internet, and your VPN connection." />
      <Card title="Route table settings">
        <Field label={<>Name - <i>optional</i></>} hint="Create a tag with a key of 'Name' and a value that you specify."><Inp value={nmv} set={setNm} placeholder="my-route-table-01" /></Field>
        <Field label="VPC" hint="The VPC to use for this route table."><Sel value={vpc} set={setVpc} options={Object.keys(n.vpcs).map((k) => [k, `${k} (${n.vpcs[k].name})`])} /></Field>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("rts")}>Cancel</Btn><Btn onClick={() => { const id = rid("rtb"); api.commit((w) => { w.rts[id] = { name: nmv || "-", vpc, main: false, routes: [{ dest: n.vpcs[vpc].cidr, target: "local" }], subnets: [], prop: [] }; }, { kind: "ok", title: `Route table ${id} | ${nmv || "-"} was created successfully.` }, "rts", { sel: id }); }}>Create route table</Btn></Actions>
    </>
  );
}

function RtProp({ api }: { api: A }) {
  const n = api.w;
  const id = api.params.id;
  const rt = n.rts[id];
  const vgws = Object.entries(n.vgws).filter(([, g]) => g.vpc === rt.vpc);
  const [on, setOn] = useState<string[]>(rt.prop);
  return (
    <>
      <Head title="Edit route propagation" />
      <Card title="Route propagation">
        {vgws.length ? vgws.map(([gid, g]) => <Check key={gid} on={on.includes(gid)} set={(v) => setOn(v ? [...on, gid] : on.filter((x) => x !== gid))}>{gid} / {g.name}: Enable</Check>) : <div className="empty"><b>No virtual private gateways attached</b>Attach a virtual private gateway to this VPC first.</div>}
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("rts", { sel: id })}>Cancel</Btn><Btn onClick={() => api.commit((w) => { w.rts[id].prop = on; }, { kind: "ok", title: `Route propagation updated for ${id}` }, "rts", { sel: id })}>Save</Btn></Actions>
    </>
  );
}

// ---------- Gateways ----------

function Igws({ api }: { api: A }) {
  const n = api.w;
  const ids = Object.keys(n.igws);
  const [sel, setSel] = useSel(ids[0]);
  const g = sel ? n.igws[sel] : null;
  return (
    <Card title="Internet gateways" count={ids.length} actions={<><Btn kind="sec">↻</Btn>
      <Btn kind="sec" disabled={!g || !!g.vpc} onClick={() => sel && api.go("igw-attach", { id: sel })}>Attach to VPC</Btn>
      <Btn kind="sec" disabled={!g || !g.vpc} onClick={() => sel && api.commit((w) => { w.igws[sel].vpc = null; }, { kind: "ok", title: `Internet gateway ${sel} successfully detached from the VPC` })}>Detach from VPC</Btn>
      <Btn onClick={() => api.go("igw-create")}>Create internet gateway</Btn></>}>
      <Table sel={sel} onSel={setSel} rows={Object.entries(n.igws)} empty={<><b>No internet gateways found</b></>} cols={[
        { h: "Name", v: (x) => x.name }, { h: "Internet gateway ID", v: (x) => idLink(ids.find((k) => n.igws[k] === x)!) },
        { h: "State", v: (x) => (x.vpc ? <span className="status">⊘ Attached</span> : <span style={{ color: "var(--warn)", fontWeight: 600 }}>⊖ Detached</span>) }, { h: "VPC ID", v: (x) => (x.vpc ? `${x.vpc} | ${n.vpcs[x.vpc].name}` : "–") },
      ]} />
    </Card>
  );
}
function IgwCreate({ api }: { api: A }) {
  const [v, setV] = useState("");
  return (
    <>
      <Head title="Create internet gateway" desc="An internet gateway is a virtual router that connects a VPC to the internet. To create a new internet gateway specify the name for the gateway below." />
      <Card title="Internet gateway settings"><Field label="Name tag" hint="Creates a tag with a key of 'Name' and a value that you specify."><Inp value={v} set={setV} placeholder="my-internet-gateway-01" /></Field></Card>
      <Actions><Btn kind="txt" onClick={() => api.go("igws")}>Cancel</Btn><Btn onClick={() => { const id = rid("igw"); api.commit((w) => { w.igws[id] = { name: v || "-", vpc: null }; }, { kind: "ok", title: `The following internet gateway was created: ${id} - ${v || "-"}. You can now attach to a VPC to enable the VPC to communicate with the internet.` }, "igws"); }}>Create internet gateway</Btn></Actions>
    </>
  );
}
function IgwAttach({ api }: { api: A }) {
  const n = api.w;
  const id = api.params.id;
  const free = Object.keys(n.vpcs).filter((v) => !Object.values(n.igws).some((g) => g.vpc === v));
  const [vpc, setVpc] = useState(free[0] ?? "");
  return (
    <>
      <Head title="Attach to VPC" desc={`${id}`} />
      <Card title="VPC" desc="Attach an internet gateway to a VPC to enable the VPC to communicate with the internet. Specify the VPC to attach below.">
        <Field label="Available VPCs" hint="Attach the internet gateway to this VPC.">{free.length ? <Sel value={vpc} set={setVpc} options={free.map((k) => [k, `${k} - ${n.vpcs[k].name}`])} /> : <div className="desc">Every VPC already has an internet gateway. A VPC can have only one.</div>}</Field>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("igws")}>Cancel</Btn><Btn disabled={!vpc} onClick={() => api.commit((w) => { w.igws[id].vpc = vpc; }, { kind: "ok", title: `Internet gateway ${id} successfully attached to ${vpc}` }, "igws")}>Attach internet gateway</Btn></Actions>
    </>
  );
}

function Eigws({ api }: { api: A }) {
  const n = api.w;
  return (
    <Card title="Egress-only internet gateways" count={Object.keys(n.eigws).length} actions={<><Btn kind="sec">↻</Btn><Btn onClick={() => api.go("eigw-create")}>Create egress only internet gateway</Btn></>}>
      <Table rows={Object.entries(n.eigws)} empty={<><b>No egress-only internet gateways found</b></>} cols={[{ h: "Name", v: (x) => x.name }, { h: "Egress-only internet gateway ID", v: (x) => idLink(Object.keys(n.eigws).find((k) => n.eigws[k] === x)!) }, { h: "State", v: () => <span className="status">⊘ Attached</span> }, { h: "VPC ID", v: (x) => x.vpc }]} />
    </Card>
  );
}
function EigwCreate({ api }: { api: A }) {
  const n = api.w;
  const [v, setV] = useState("");
  const [vpc, setVpc] = useState(Object.keys(n.vpcs)[0]);
  return (
    <>
      <Head title="Create egress only internet gateway" desc="An egress-only internet gateway is a horizontally scaled, redundant, and highly available VPC component that allows outbound communication over IPv6 from instances in your VPC to the internet, and prevents the internet from initiating an IPv6 connection with your instances." />
      <Card title="Egress only internet gateway settings">
        <Field label={<>Name - <i>optional</i></>}><Inp value={v} set={setV} placeholder="my-eigw-01" /></Field>
        <Field label="VPC" hint="Select the VPC for which to create the egress-only internet gateway."><Sel value={vpc} set={setVpc} options={Object.keys(n.vpcs).map((k) => [k, `${k} (${n.vpcs[k].name})`])} /></Field>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("eigws")}>Cancel</Btn><Btn onClick={() => { const id = rid("eigw"); api.commit((w) => { w.eigws[id] = { name: v || "-", vpc }; }, { kind: "ok", title: `Egress only internet gateway ${id} was created successfully.` }, "eigws"); }}>Create egress only internet gateway</Btn></Actions>
    </>
  );
}

function Nats({ api }: { api: A }) {
  const n = api.w;
  const ids = Object.keys(n.nats);
  const [sel, setSel] = useSel(ids[0]);
  return (
    <Card title="NAT gateways" count={ids.length} actions={<><Btn kind="sec">↻</Btn><Btn kind="sec" disabled={!sel || n.nats[sel]?.state === "Deleted"} onClick={() => sel && api.commit((w) => { w.nats[sel].state = "Deleted"; }, { kind: "ok", title: `NAT gateway ${sel} | ${n.nats[sel].name} was deleted successfully.` })}>Delete NAT gateway</Btn><Btn onClick={() => api.go("nat-create")}>Create NAT gateway</Btn></>}>
      <Table sel={sel} onSel={setSel} rows={Object.entries(n.nats)} empty={<><b>No NAT gateways found</b></>} cols={[
        { h: "Name", v: (x) => x.name }, { h: "NAT gateway ID", v: (x) => idLink(ids.find((k) => n.nats[k] === x)!) }, { h: "Connectivity type", v: () => "Public" },
        { h: "State", v: (x) => (x.state === "Available" ? <span className="status">⊘ Available</span> : <span style={{ color: "var(--muted)" }}>⊖ Deleted</span>) },
        { h: "Primary public IPv4 address", v: (x) => x.eip }, { h: "Subnet", v: (x) => `${x.subnet} / ${n.subnets[x.subnet]?.name}` }, { h: "Availability Zone", v: (x) => n.subnets[x.subnet]?.az },
      ]} />
    </Card>
  );
}
function NatCreate({ api }: { api: A }) {
  const n = api.w;
  const [v, setV] = useState("");
  const [sub, setSub] = useState(Object.keys(n.subnets)[0]);
  const [eip, setEip] = useState("");
  const [err, setErr] = useState("");
  return (
    <>
      <Head title="Create NAT gateway" desc="A highly available, managed Network Address Translation (NAT) service that instances in private subnets can use to connect to services in other VPCs, on-premises networks, or the internet." />
      <Card title="NAT gateway settings">
        <Field label={<>Name - <i>optional</i></>} hint="The name can be up to 256 characters long."><Inp value={v} set={setV} placeholder="my-nat-gateway-01" /></Field>
        <Field label="Availability mode" hint="Zonal: the NAT gateway lives in one subnet and one Availability Zone."><Sel value="zonal" set={() => {}} options={[["zonal", "Zonal"]]} /></Field>
        <Field label="Subnet" hint="Select a subnet in which to create the NAT gateway."><Sel value={sub} set={setSub} options={Object.keys(n.subnets).map((k) => [k, `${k} (${n.subnets[k].name}) · ${n.subnets[k].az}`])} /></Field>
        <div className="lbl" style={{ marginTop: 12 }}>Connectivity type</div>
        <Radio name="ct" value="public" cur="public" set={() => {}}>Public</Radio>
        <Radio name="ct" value="private" cur="public" set={() => {}}>Private</Radio>
        <Field label="Elastic IP allocation ID" err={err} hint="Assign an Elastic IP address to the NAT gateway."><div style={{ display: "flex", gap: 8 }}><Sel value={eip} set={setEip} options={[["", "Choose an Elastic IP"], ...(eip ? [[eip, eip] as [string, string]] : [])]} err={!!err} /><Btn kind="sec" onClick={() => { setEip(`eipalloc-0${Math.random().toString(16).slice(2, 10)}`); setErr(""); }}>Allocate Elastic IP</Btn></div></Field>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("nats")}>Cancel</Btn><Btn onClick={() => {
        if (!eip) { setErr("An Elastic IP address is required for a public NAT gateway."); return; }
        const id = rid("nat");
        api.commit((w) => { w.nats[id] = { name: v || "-", subnet: sub, eip: `3.${200 + Math.floor(Math.random() * 50)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`, state: "Available" }; }, { kind: "ok", title: `NAT gateway ${id} | ${v || "-"} was created successfully.`, body: "It may take a few minutes for the NAT gateway to become available." }, "nats");
      }}>Create NAT gateway</Btn></Actions>
    </>
  );
}

// ---------- Endpoints ----------

const SERVICES: [svc: string, type: "Gateway" | "Interface"][] = [["com.amazonaws.us-east-1.s3", "Gateway"], ["com.amazonaws.us-east-1.s3", "Interface"], ["com.amazonaws.us-east-1.dynamodb", "Gateway"], ["com.amazonaws.us-east-1.sqs", "Interface"], ["com.amazonaws.us-east-1.secretsmanager", "Interface"], ["com.amazonaws.us-east-1.ssm", "Interface"]];
function Endpoints({ api }: { api: A }) {
  const n = api.w;
  const ids = Object.keys(n.endpoints);
  const [sel, setSel] = useSel(ids[0]);
  const e = sel ? n.endpoints[sel] : null;
  const [tab, setTab] = useState("Details");
  return (
    <>
      <Card title="Endpoints" count={ids.length} actions={<><Btn kind="sec">↻</Btn><Btn kind="sec">Actions ▾</Btn><Btn onClick={() => api.go("ep-create")}>Create endpoint</Btn></>}>
        <Table sel={sel} onSel={setSel} rows={Object.entries(n.endpoints)} empty={<><b>No endpoints found</b></>} cols={[
          { h: "Name", v: (x) => x.name }, { h: "VPC endpoint ID", v: (x) => idLink(ids.find((k) => n.endpoints[k] === x)!) }, { h: "Endpoint type", v: (x) => x.type },
          { h: "Status", v: () => <span className="status">⊘ Available</span> }, { h: "Service name", v: (x) => x.service }, { h: "VPC ID", v: (x) => x.vpc },
        ]} />
      </Card>
      {e && sel && (
        <div className="split">
          <div className="hd2"><h2>{sel}</h2></div>
          <Tabs tabs={["Details", e.type === "Gateway" ? "Route tables" : "Subnets", ...(e.type === "Interface" ? ["Security groups"] : []), "Policy"]} on={tab} set={setTab} />
          {tab === "Details" && <Card><KV items={[["Endpoint type", e.type], ["Service name", e.service], ["VPC ID", e.vpc], ["Private DNS names enabled", e.type === "Interface" ? (e.privateDns ? "Yes" : "No") : "–"]]} /></Card>}
          {tab === "Route tables" && <Card title="Route tables">{e.rts.map((r) => <div key={r}>{r} / {nm(n, r)}</div>)}</Card>}
          {tab === "Subnets" && <Card title="Subnets">{e.subnets.map((s) => <div key={s}>{s} / {nm(n, s)} · {n.subnets[s].az}</div>)}</Card>}
          {tab === "Security groups" && <Card title="Security groups">{e.sgs.map((s) => <div key={s}>{s} / {nm(n, s)}</div>)}</Card>}
          {tab === "Policy" && <Card title="Policy" actions={<Btn kind="sec" onClick={() => api.go("ep-policy", { id: sel })}>Edit policy</Btn>}><pre className="terminal">{policyJson(e.policy)}</pre></Card>}
        </div>
      )}
    </>
  );
}
function policyJson(p: string) {
  if (p === "full") return JSON.stringify({ Version: "2008-10-17", Statement: [{ Effect: "Allow", Principal: "*", Action: "*", Resource: "*" }] }, null, 2);
  return JSON.stringify({ Version: "2012-10-17", Statement: [{ Effect: "Allow", Principal: "*", Action: ["s3:GetObject", "s3:PutObject", "s3:ListBucket"], Resource: p.split(",").flatMap((b) => [`arn:aws:s3:::${b}`, `arn:aws:s3:::${b}/*`]) }] }, null, 2);
}
function EpCreate({ api }: { api: A }) {
  const n = api.w;
  const [v, setV] = useState("");
  const [q, setQ] = useState("");
  const [svc, setSvc] = useState<number | null>(null);
  const [vpc, setVpc] = useState(Object.keys(n.vpcs)[0]);
  const [rts, setRts] = useState<string[]>([]);
  const [subs, setSubs] = useState<string[]>([]);
  const [sgs, setSgs] = useState<string[]>([]);
  const [dns, setDns] = useState(true);
  const [pol, setPol] = useState("full");
  const [err, setErr] = useState("");
  const S = svc !== null ? SERVICES[svc] : null;
  const list = SERVICES.map((s, i) => [i, s] as const).filter(([, s]) => !q || s[0].includes(q.toLowerCase()));
  return (
    <>
      <Head title="Create endpoint" desc="There are three types of VPC endpoints – Interface endpoints, Gateway Load Balancer endpoints, and Gateway endpoints." />
      <Card title="Endpoint settings">
        <Field label={<>Name tag - <i>optional</i></>}><Inp value={v} set={setV} placeholder="my-endpoint-01" /></Field>
        <div className="lbl" style={{ marginTop: 10 }}>Type</div>
        <Radio name="ty" value="aws" cur="aws" set={() => {}}>AWS services</Radio>
      </Card>
      <Card title="Services" count={list.length}>
        <input className="inp" style={{ maxWidth: 470, margin: "6px 0 8px" }} placeholder="⌕ Filter services" value={q} onChange={(e) => setQ(e.target.value)} />
        <table><thead><tr><th style={{ width: 28 }} /><th>Service Name</th><th>Owner</th><th>Type</th></tr></thead><tbody>
          {list.map(([i, s]) => <tr key={i} style={{ cursor: "pointer", background: svc === i ? "var(--blue-soft)" : undefined }} onClick={() => setSvc(i)}><td><input type="radio" readOnly checked={svc === i} /></td><td>{s[0]}</td><td>amazon</td><td>{s[1]}</td></tr>)}
        </tbody></table>
      </Card>
      {S && (
        <>
          <Card title="Network settings"><Field label="VPC" hint="Select the VPC in which to create the endpoint."><Sel value={vpc} set={setVpc} options={Object.keys(n.vpcs).map((k) => [k, `${k} (${n.vpcs[k].name})`])} /></Field>
            {S[1] === "Interface" && <><Check on={dns} set={setDns} sub="Enable private DNS names so that the default service DNS name resolves to the endpoint's private IP addresses.">Enable DNS name</Check></>}
          </Card>
          {S[1] === "Gateway" ? (
            <Card title="Route tables" desc="A rule with destination pl-xxxxxx and a target with this endpoint's ID will be added to the route tables you select below.">
              <table><thead><tr><th style={{ width: 28 }} /><th>Name</th><th>Route Table ID</th><th>Main</th><th>Associated with</th></tr></thead><tbody>
                {Object.entries(n.rts).filter(([, r]) => r.vpc === vpc).map(([id, r]) => <tr key={id}><td><input type="checkbox" checked={rts.includes(id)} onChange={(e) => setRts(e.target.checked ? [...rts, id] : rts.filter((x) => x !== id))} /></td><td>{r.name}</td><td>{id}</td><td>{r.main ? "Yes" : "No"}</td><td>{r.subnets.map((s) => n.subnets[s].name).join(", ") || "–"}</td></tr>)}
              </tbody></table>
            </Card>
          ) : (
            <>
              <Card title="Subnets" desc="Choose one subnet per Availability Zone for the endpoint network interfaces.">
                {Object.entries(n.subnets).filter(([, s]) => s.vpc === vpc).map(([id, s]) => <Check key={id} on={subs.includes(id)} set={(on) => setSubs(on ? [...subs, id] : subs.filter((x) => x !== id))}>{s.az} · {id} ({s.name})</Check>)}
              </Card>
              <Card title="Security groups" desc="Choose the security groups for the endpoint network interfaces.">
                {Object.entries(n.sgs).filter(([, g]) => g.vpc === vpc).map(([id, g]) => <Check key={id} on={sgs.includes(id)} set={(on) => setSgs(on ? [...sgs, id] : sgs.filter((x) => x !== id))}>{id} · {g.name} <span className="desc">({g.in.map((r) => `${r.type} ${portOf(r)} from ${r.src.startsWith("sg-") ? nm(n, r.src) : r.src}`).join("; ") || "no inbound rules"})</span></Check>)}
              </Card>
            </>
          )}
          <Card title="Policy" desc="Control access to the endpoint."><Radio name="pol" value="full" cur={pol} set={setPol}>Full access</Radio><Radio name="pol" value="custom" cur={pol} set={setPol}>Custom</Radio></Card>
        </>
      )}
      {err && <Flash kind="bad">{err}</Flash>}
      <Actions><Btn kind="txt" onClick={() => api.go("endpoints")}>Cancel</Btn><Btn disabled={!S} onClick={() => {
        if (!S) return;
        if (S[1] === "Gateway" && !rts.length) { setErr("Select at least one route table."); return; }
        if (S[1] === "Interface" && !subs.length) { setErr("Select at least one subnet."); return; }
        if (S[1] === "Interface" && !sgs.length) { setErr("Select at least one security group."); return; }
        const id = rid("vpce");
        api.commit((w) => {
          w.endpoints[id] = { name: v || "-", vpc, service: S[0], type: S[1], rts, subnets: subs, sgs, privateDns: dns, policy: pol === "full" ? "full" : "full" };
          if (S[1] === "Gateway") { const pl = Object.keys(w.pl ?? {}).find((k) => w.pl![k] === S[0])!; for (const r of rts) w.rts[r].routes.push({ dest: pl, target: id }); }
        }, { kind: "ok", title: `Successfully created VPC endpoint ${id}` }, "endpoints");
      }}>Create endpoint</Btn></Actions>
    </>
  );
}
function EpPolicy({ api }: { api: A }) {
  const id = api.params.id;
  const e = api.w.endpoints[id];
  const [mode, setMode] = useState(e.policy === "full" ? "full" : "custom");
  const [buckets, setBuckets] = useState(e.policy === "full" ? "" : e.policy);
  return (
    <>
      <Head title="Edit policy" desc={id} />
      <Card title="Policy">
        <Radio name="p" value="full" cur={mode} set={setMode}>Full access</Radio>
        <Radio name="p" value="custom" cur={mode} set={setMode} sub="Write a policy that allows only specific resources.">Custom</Radio>
        {mode === "custom" && <Field label="Allowed buckets (Resource)" hint="Comma-separated bucket names. The policy allows s3:GetObject, s3:PutObject and s3:ListBucket on these buckets only."><Inp value={buckets} set={setBuckets} placeholder="northwind-exports" /></Field>}
        <pre className="terminal" style={{ marginTop: 8 }}>{policyJson(mode === "full" ? "full" : buckets || "BUCKET")}</pre>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("endpoints")}>Cancel</Btn><Btn onClick={() => api.commit((w) => { w.endpoints[id].policy = mode === "full" ? "full" : buckets.split(",").map((b) => b.trim()).filter(Boolean).join(",") || "full"; }, { kind: "ok", title: `Policy for ${id} saved` }, "endpoints")}>Save</Btn></Actions>
    </>
  );
}

// ---------- Peering and Transit Gateway ----------

function Pcx({ api }: { api: A }) {
  const n = api.w;
  const ids = Object.keys(n.pcxs);
  const [sel, setSel] = useSel(ids[0]);
  const p = sel ? n.pcxs[sel] : null;
  return (
    <Card title="Peering connections" count={ids.length} actions={<><Btn kind="sec">↻</Btn>
      <Btn kind="sec" disabled={!p || p.status !== "Pending acceptance"} onClick={() => sel && api.commit((w) => { w.pcxs[sel].status = "Active"; }, { kind: "ok", title: `VPC peering connection ${sel} has been accepted.`, body: "To send and receive traffic across this VPC peering connection, you must add a route to the peered VPC in one or more of your VPC route tables." })}>Accept request</Btn>
      <Btn onClick={() => api.go("pcx-create")}>Create peering connection</Btn></>}>
      <Table sel={sel} onSel={setSel} rows={Object.entries(n.pcxs)} empty={<><b>No peering connections found</b></>} cols={[
        { h: "Name", v: (x) => x.name }, { h: "Peering connection ID", v: (x) => idLink(ids.find((k) => n.pcxs[k] === x)!) },
        { h: "Status", v: (x) => (x.status === "Active" ? <span className="status">⊘ Active</span> : <span style={{ color: "var(--blue)", fontWeight: 600 }}>⊙ Pending acceptance</span>) },
        { h: "Requester VPC", v: (x) => `${x.req} / ${n.vpcs[x.req].name}` }, { h: "Accepter VPC", v: (x) => `${x.acc} / ${n.vpcs[x.acc].name}` },
        { h: "Requester CIDRs", v: (x) => n.vpcs[x.req].cidr }, { h: "Accepter CIDRs", v: (x) => n.vpcs[x.acc].cidr },
      ]} />
    </Card>
  );
}
function PcxCreate({ api }: { api: A }) {
  const n = api.w;
  const ids = Object.keys(n.vpcs);
  const [v, setV] = useState("");
  const [req, setReq] = useState(ids[0]);
  const [acc, setAcc] = useState(ids[1] ?? ids[0]);
  const [err, setErr] = useState("");
  return (
    <>
      <Head title="Create peering connection" desc="A VPC peering connection is a networking connection between two VPCs that enables you to route traffic between them privately." />
      <Card title="Peering connection settings">
        <Field label={<>Name - <i>optional</i></>}><Inp value={v} set={setV} placeholder="my-peering-connection-01" /></Field>
        <Field label="VPC ID (Requester)"><Sel value={req} set={setReq} options={ids.map((k) => [k, `${k} (${n.vpcs[k].name}) · ${n.vpcs[k].cidr}`])} /></Field>
      </Card>
      <Card title="Select another VPC to peer with">
        <div className="lbl">Account</div><Radio name="a" value="my" cur="my" set={() => {}}>My account</Radio>
        <div className="lbl" style={{ marginTop: 8 }}>Region</div><Radio name="r" value="this" cur="this" set={() => {}}>This Region (us-east-1)</Radio>
        <Field label="VPC ID (Accepter)"><Sel value={acc} set={setAcc} options={ids.map((k) => [k, `${k} (${n.vpcs[k].name}) · ${n.vpcs[k].cidr}`])} /></Field>
      </Card>
      {err && <Flash kind="bad">{err}</Flash>}
      <Actions><Btn kind="txt" onClick={() => api.go("pcx")}>Cancel</Btn><Btn onClick={() => {
        if (req === acc) { setErr("The requester VPC and the accepter VPC must be different."); return; }
        if (overlaps(n.vpcs[req].cidr, n.vpcs[acc].cidr)) { setErr(`The CIDR '${n.vpcs[acc].cidr}' of the accepter VPC overlaps with the CIDR '${n.vpcs[req].cidr}' of the requester VPC. VPCs with overlapping CIDR blocks can't be peered.`); return; }
        const id = rid("pcx");
        api.commit((w) => { w.pcxs[id] = { name: v || "-", req, acc, status: "Pending acceptance" }; }, { kind: "ok", title: `A VPC peering connection ${id} / ${v || "-"} has been requested.`, body: "The owner of the accepter VPC must accept it." }, "pcx");
      }}>Create peering connection</Btn></Actions>
    </>
  );
}

function Tgws({ api }: { api: A }) {
  const n = api.w;
  return (
    <Card title="Transit gateways" count={Object.keys(n.tgws).length} actions={<><Btn kind="sec">↻</Btn><Btn onClick={() => api.go("tgw-create")}>Create transit gateway</Btn></>}>
      <Table rows={Object.entries(n.tgws)} empty={<><b>No transit gateways found</b></>} cols={[{ h: "Name", v: (x) => x.name }, { h: "Transit gateway ID", v: (x) => idLink(Object.keys(n.tgws).find((k) => n.tgws[k] === x)!) }, { h: "State", v: () => <span className="status">⊘ Available</span> }, { h: "Owner ID", v: () => "111122223333" }]} />
    </Card>
  );
}
function TgwCreate({ api }: { api: A }) {
  const [v, setV] = useState("");
  const [dAssoc, setDAssoc] = useState(false);
  const [dProp, setDProp] = useState(false);
  return (
    <>
      <Head title="Create transit gateway" desc="A transit gateway (TGW) is a network transit hub that interconnects attachments (VPCs and VPNs) within the same AWS account or across AWS accounts." />
      <Card title="Details"><Field label={<>Name tag - <i>optional</i></>}><Inp value={v} set={setV} placeholder="my-transit-gateway-01" /></Field></Card>
      <Card title="Configure the transit gateway">
        <Field label="Amazon side Autonomous System Number (ASN)"><Inp value="64512" set={() => {}} /></Field>
        <Check on={dAssoc} set={setDAssoc} sub="Automatically associate attachments with the default route table.">Default route table association</Check>
        <Check on={dProp} set={setDProp} sub="Automatically propagate attachments to the default route table.">Default route table propagation</Check>
        <div className="hint">In this lab the defaults are off, so you configure association and propagation yourself.</div>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("tgws")}>Cancel</Btn><Btn onClick={() => {
        const id = rid("tgw"), rt = rid("tgw-rtb");
        api.commit((w) => { w.tgws[id] = { name: v || "-" }; w.tgwRts[rt] = { name: `${v || id}-rtb`, tgw: id, assoc: [], prop: [], routes: [] }; }, { kind: "ok", title: `Transit gateway ${id} was created successfully.`, body: `A route table ${rt} was created for it.` }, "tgws");
      }}>Create transit gateway</Btn></Actions>
    </>
  );
}
function TgwAtts({ api }: { api: A }) {
  const n = api.w;
  return (
    <Card title="Transit gateway attachments" count={Object.keys(n.tgwAtts).length} actions={<><Btn kind="sec">↻</Btn><Btn onClick={() => api.go("tgwa-create")}>Create transit gateway attachment</Btn></>}>
      <Table rows={Object.entries(n.tgwAtts)} empty={<><b>No attachments found</b></>} cols={[
        { h: "Name", v: (x) => x.name }, { h: "Transit gateway attachment ID", v: (x) => idLink(Object.keys(n.tgwAtts).find((k) => n.tgwAtts[k] === x)!) }, { h: "Transit gateway ID", v: (x) => x.tgw },
        { h: "Resource type", v: () => "VPC" }, { h: "Resource ID", v: (x) => `${x.vpc} / ${n.vpcs[x.vpc].name}` }, { h: "State", v: () => <span className="status">⊘ Available</span> },
        { h: "Association route table ID", v: (x) => Object.keys(n.tgwRts).find((k) => n.tgwRts[k].assoc.includes(Object.keys(n.tgwAtts).find((a) => n.tgwAtts[a] === x)!)) ?? "–" },
      ]} />
    </Card>
  );
}
function TgwaCreate({ api }: { api: A }) {
  const n = api.w;
  const [v, setV] = useState("");
  const [tgw, setTgw] = useState(Object.keys(n.tgws)[0] ?? "");
  const [vpc, setVpc] = useState(Object.keys(n.vpcs)[0]);
  const [subs, setSubs] = useState<string[]>([]);
  const [err, setErr] = useState("");
  return (
    <>
      <Head title="Create transit gateway attachment" desc="Attach a VPC to the transit gateway." />
      <Card title="Details">
        <Field label={<>Name tag - <i>optional</i></>}><Inp value={v} set={setV} placeholder="my-attachment-01" /></Field>
        <Field label="Transit gateway ID"><Sel value={tgw} set={setTgw} options={Object.keys(n.tgws).length ? Object.keys(n.tgws).map((k) => [k, `${k} (${n.tgws[k].name})`]) : [["", "Create a transit gateway first"]]} /></Field>
        <Field label="Attachment type"><Sel value="VPC" set={() => {}} options={["VPC"]} /></Field>
      </Card>
      <Card title="VPC attachment">
        <Field label="VPC ID"><Sel value={vpc} set={(x) => { setVpc(x); setSubs([]); }} options={Object.keys(n.vpcs).map((k) => [k, `${k} (${n.vpcs[k].name}) · ${n.vpcs[k].cidr}`])} /></Field>
        <div className="lbl">Subnet IDs</div><div className="hint">Select one subnet for each Availability Zone to be used by the transit gateway to route traffic.</div>
        {Object.entries(n.subnets).filter(([, s]) => s.vpc === vpc).map(([id, s]) => <Check key={id} on={subs.includes(id)} set={(on) => setSubs(on ? [...subs, id] : subs.filter((x) => x !== id))}>{s.az} · {id} ({s.name})</Check>)}
      </Card>
      {err && <Flash kind="bad">{err}</Flash>}
      <Actions><Btn kind="txt" onClick={() => api.go("tgw-atts")}>Cancel</Btn><Btn onClick={() => {
        if (!tgw) { setErr("Choose a transit gateway."); return; }
        if (!subs.length) { setErr("Select at least one subnet."); return; }
        const clash = Object.values(n.tgwAtts).find((a) => a.tgw === tgw && overlaps(n.vpcs[a.vpc].cidr, n.vpcs[vpc].cidr) && a.vpc !== vpc);
        const id = rid("tgw-attach");
        api.commit((w) => { w.tgwAtts[id] = { name: v || "-", tgw, vpc, subnets: subs }; }, clash
          ? { kind: "info", title: `Transit gateway attachment ${id} was created.`, body: `Its CIDR ${n.vpcs[vpc].cidr} overlaps ${n.vpcs[clash.vpc].cidr}. A transit gateway can attach overlapping VPCs, but it can't route between them: propagation keeps only one of the routes.` }
          : { kind: "ok", title: `Transit gateway attachment ${id} was created successfully.` }, "tgw-atts");
      }}>Create transit gateway attachment</Btn></Actions>
    </>
  );
}
function TgwRts({ api }: { api: A }) {
  const n = api.w;
  const ids = Object.keys(n.tgwRts);
  const [sel, setSel] = useSel(ids[0]);
  const [tab, setTab] = useState("Associations");
  const [pick, setPick] = useState("");
  const [dest, setDest] = useState("");
  const t = sel ? n.tgwRts[sel] : null;
  const atts = Object.keys(n.tgwAtts).filter((a) => t && n.tgwAtts[a].tgw === t.tgw);
  return (
    <>
      <Card title="Transit gateway route tables" count={ids.length}>
        <Table sel={sel} onSel={setSel} rows={Object.entries(n.tgwRts)} empty={<><b>No route tables</b>Create a transit gateway first.</>} cols={[{ h: "Name", v: (x) => x.name }, { h: "Transit gateway route table ID", v: (x) => idLink(ids.find((k) => n.tgwRts[k] === x)!) }, { h: "Transit gateway ID", v: (x) => x.tgw }, { h: "State", v: () => <span className="status">⊘ Available</span> }]} />
      </Card>
      {t && sel && (
        <div className="split">
          <div className="hd2"><h2>{sel}</h2></div>
          <Tabs tabs={["Associations", "Propagations", "Routes"]} on={tab} set={(x) => { setTab(x); setPick(""); }} />
          {tab !== "Routes" ? (
            <Card title={tab} count={(tab === "Associations" ? t.assoc : t.prop).length} actions={<>
              <Sel value={pick} set={setPick} style={{ width: 300 }} options={[["", tab === "Associations" ? "Choose attachment to associate" : "Choose attachment to propagate"], ...atts.filter((a) => !(tab === "Associations" ? t.assoc : t.prop).includes(a)).map((a) => [a, `${a} (${n.vpcs[n.tgwAtts[a].vpc].name})`] as [string, string])]} />
              <Btn disabled={!pick} onClick={() => api.commit((w) => {
                if (tab === "Associations") { for (const r of Object.values(w.tgwRts)) r.assoc = r.assoc.filter((x) => x !== pick); w.tgwRts[sel].assoc.push(pick); }
                else w.tgwRts[sel].prop.push(pick);
              }, { kind: "ok", title: `${tab === "Associations" ? "Association" : "Propagation"} created for ${pick}` })}>{tab === "Associations" ? "Create association" : "Create propagation"}</Btn></>}>
              <Table rows={(tab === "Associations" ? t.assoc : t.prop).map((a) => [a, a] as [string, string])} empty={<b>No {tab.toLowerCase()}</b>} cols={[{ h: "Attachment ID", v: (a) => a }, { h: "Resource ID", v: (a) => (n.tgwAtts[a] ? `${n.tgwAtts[a].vpc} / ${n.vpcs[n.tgwAtts[a].vpc].name}` : a) }, { h: "State", v: () => <span className="status">{tab === "Associations" ? "Associated" : "Enabled"}</span> }]} />
            </Card>
          ) : (
            <Card title="Routes" actions={<><Inp value={dest} set={setDest} placeholder="CIDR" style={{ width: 150 }} /><Sel value={pick} set={setPick} style={{ width: 240 }} options={[["", "Choose attachment"], ...atts.map((a) => [a, `${a} (${n.vpcs[n.tgwAtts[a].vpc].name})`] as [string, string])]} /><Btn disabled={!pick || !validCidr(dest)} onClick={() => api.commit((w) => { w.tgwRts[sel].routes.push({ dest, att: pick }); }, { kind: "ok", title: `Static route ${dest} created` })}>Create static route</Btn></>}>
              <Table rows={[...t.routes.map((r) => ({ ...r, type: "Static" })), ...t.prop.filter((a) => n.tgwAtts[a]).map((a) => ({ dest: n.vpcs[n.tgwAtts[a].vpc].cidr, att: a, type: "Propagated" }))].map((r, i) => [String(i), r] as [string, { dest: string; att: string; type: string }])}
                empty={<><b>No routes</b>Routes appear here when you propagate attachments or add static routes.</>} cols={[{ h: "CIDR", v: (r) => r.dest }, { h: "Attachment ID", v: (r) => r.att }, { h: "Route type", v: (r) => r.type }, { h: "Route state", v: () => <span className="status">Active</span> }]} />
            </Card>
          )}
        </div>
      )}
    </>
  );
}

// ---------- VPN, Direct Connect ----------

function Cgws({ api }: { api: A }) {
  const n = api.w;
  return <Card title="Customer gateways" count={Object.keys(n.cgws).length} actions={<><Btn kind="sec">↻</Btn><Btn onClick={() => api.go("cgw-create")}>Create customer gateway</Btn></>}>
    <Table rows={Object.entries(n.cgws)} empty={<><b>No customer gateways found</b></>} cols={[{ h: "Name", v: (x) => x.name }, { h: "Customer gateway ID", v: (x) => idLink(Object.keys(n.cgws).find((k) => n.cgws[k] === x)!) }, { h: "State", v: () => <span className="status">⊘ Available</span> }, { h: "Type", v: () => "ipsec.1" }, { h: "IP address", v: (x) => x.ip }, { h: "BGP ASN", v: (x) => x.asn }]} />
  </Card>;
}
function CgwCreate({ api }: { api: A }) {
  const [v, setV] = useState("");
  const [asn, setAsn] = useState("65000");
  const [ip, setIp] = useState("");
  const [err, setErr] = useState("");
  return (
    <>
      <Head title="Create customer gateway" desc="A customer gateway is a resource that you create that represents the customer gateway device in your on-premises network." />
      <Card title="Details">
        <Field label={<>Name tag - <i>optional</i></>}><Inp value={v} set={setV} placeholder="my-customer-gateway-01" /></Field>
        <Field label="BGP ASN" hint="The ASN of your customer gateway device. Value must be in 1 - 4294967294 range."><Inp value={asn} set={setAsn} /></Field>
        <Field label={<>IP address</>} err={err} hint="Specify the IP address for your customer gateway device's external interface."><Inp value={ip} err={!!err} set={setIp} placeholder="Enter IP address" /></Field>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("cgws")}>Cancel</Btn><Btn onClick={() => {
        if (!/^\d+\.\d+\.\d+\.\d+$/.test(ip)) { setErr("Enter a valid IPv4 address."); return; }
        if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)) { setErr("The customer gateway IP address must be a public, internet-routable address of your device's external interface."); return; }
        const id = rid("cgw");
        api.commit((w) => { w.cgws[id] = { name: v || "-", ip, asn }; }, { kind: "ok", title: `Customer gateway ${id} was created successfully.` }, "cgws");
      }}>Create customer gateway</Btn></Actions>
    </>
  );
}
function Vgws({ api }: { api: A }) {
  const n = api.w;
  const ids = Object.keys(n.vgws);
  const [sel, setSel] = useSel(ids[0]);
  return <Card title="Virtual private gateways" count={ids.length} actions={<><Btn kind="sec">↻</Btn><Btn kind="sec" disabled={!sel || !!n.vgws[sel]?.vpc} onClick={() => sel && api.go("vgw-attach", { id: sel })}>Attach to VPC</Btn><Btn onClick={() => api.go("vgw-create")}>Create virtual private gateway</Btn></>}>
    <Table sel={sel} onSel={setSel} rows={Object.entries(n.vgws)} empty={<><b>No virtual private gateways found</b></>} cols={[{ h: "Name", v: (x) => x.name }, { h: "Virtual private gateway ID", v: (x) => idLink(ids.find((k) => n.vgws[k] === x)!) }, { h: "State", v: (x) => (x.vpc ? <span className="status">⊘ Attached</span> : <span style={{ color: "var(--warn)", fontWeight: 600 }}>⊖ Detached</span>) }, { h: "VPC", v: (x) => x.vpc ?? "–" }, { h: "Amazon side ASN", v: () => "64512" }]} />
  </Card>;
}
function VgwCreate({ api }: { api: A }) {
  const [v, setV] = useState("");
  return (
    <>
      <Head title="Create virtual private gateway" desc="A virtual private gateway is the VPN concentrator on the Amazon side of the Site-to-Site VPN connection." />
      <Card title="Details"><Field label={<>Name tag - <i>optional</i></>}><Inp value={v} set={setV} placeholder="my-virtual-private-gateway-01" /></Field><div className="lbl" style={{ marginTop: 8 }}>Autonomous System Number (ASN)</div><Radio name="asn" value="a" cur="a" set={() => {}}>Amazon default ASN</Radio></Card>
      <Actions><Btn kind="txt" onClick={() => api.go("vgws")}>Cancel</Btn><Btn onClick={() => { const id = rid("vgw"); api.commit((w) => { w.vgws[id] = { name: v || "-", vpc: null }; }, { kind: "ok", title: `Virtual private gateway ${id} was created successfully.` }, "vgws"); }}>Create virtual private gateway</Btn></Actions>
    </>
  );
}
function VgwAttach({ api }: { api: A }) {
  const n = api.w;
  const id = api.params.id;
  const [vpc, setVpc] = useState(Object.keys(n.vpcs)[0]);
  return (
    <>
      <Head title="Attach to VPC" desc={id} />
      <Card title="Details"><Field label="Available VPCs"><Sel value={vpc} set={setVpc} options={Object.keys(n.vpcs).map((k) => [k, `${k} - ${n.vpcs[k].name}`])} /></Field></Card>
      <Actions><Btn kind="txt" onClick={() => api.go("vgws")}>Cancel</Btn><Btn onClick={() => api.commit((w) => { w.vgws[id].vpc = vpc; }, { kind: "ok", title: `Virtual private gateway ${id} successfully attached to ${vpc}.` }, "vgws")}>Attach to VPC</Btn></Actions>
    </>
  );
}
function Vpns({ api }: { api: A }) {
  const n = api.w;
  return <Card title="Site-to-Site VPN connections" count={Object.keys(n.vpns).length} actions={<><Btn kind="sec">↻</Btn><Btn kind="sec">Download configuration</Btn><Btn onClick={() => api.go("vpn-create")}>Create VPN connection</Btn></>}>
    <Table rows={Object.entries(n.vpns)} empty={<><b>No VPN connections found</b></>} cols={[{ h: "Name", v: (x) => x.name }, { h: "VPN ID", v: (x) => idLink(Object.keys(n.vpns).find((k) => n.vpns[k] === x)!) }, { h: "State", v: () => <span className="status">⊘ Available</span> }, { h: "Virtual private gateway", v: (x) => x.vgw }, { h: "Customer gateway", v: (x) => x.cgw }, { h: "Routing", v: (x) => x.routing }, { h: "Tunnel 1 / Tunnel 2", v: () => <span className="status">Up / Up</span> }]} />
  </Card>;
}
function VpnCreate({ api }: { api: A }) {
  const n = api.w;
  const [v, setV] = useState("");
  const [vgw, setVgw] = useState(Object.keys(n.vgws)[0] ?? "");
  const [cgw, setCgw] = useState(Object.keys(n.cgws)[0] ?? "");
  const [routing, setRouting] = useState<"Static" | "Dynamic">("Static");
  const [statics, setStatics] = useState("");
  const [err, setErr] = useState("");
  return (
    <>
      <Head title="Create VPN connection" desc="Select the target gateway and customer gateway that you would like to connect via a VPN connection." />
      <Card title="Details">
        <Field label={<>Name tag - <i>optional</i></>}><Inp value={v} set={setV} placeholder="my-vpn-connection-01" /></Field>
        <div className="lbl" style={{ marginTop: 8 }}>Target gateway type</div><Radio name="tg" value="vgw" cur="vgw" set={() => {}}>Virtual private gateway</Radio>
        <Field label="Virtual private gateway"><Sel value={vgw} set={setVgw} options={Object.keys(n.vgws).length ? Object.keys(n.vgws).map((k) => [k, `${k} (${n.vgws[k].name})`]) : [["", "No virtual private gateways"]]} /></Field>
        <div className="lbl" style={{ marginTop: 8 }}>Customer gateway</div><Radio name="cg" value="ex" cur="ex" set={() => {}}>Existing</Radio>
        <Field label="Customer gateway ID"><Sel value={cgw} set={setCgw} options={Object.keys(n.cgws).length ? Object.keys(n.cgws).map((k) => [k, `${k} (${n.cgws[k].ip})`]) : [["", "No customer gateways"]]} /></Field>
        <div className="lbl" style={{ marginTop: 8 }}>Routing options</div>
        <Radio name="ro" value="Dynamic" cur={routing} set={(x) => setRouting(x as "Dynamic")}>Dynamic (requires BGP)</Radio>
        <Radio name="ro" value="Static" cur={routing} set={(x) => setRouting(x as "Static")}>Static</Radio>
        {routing === "Static" && <Field label="Static IP prefixes" hint="Comma-separated CIDRs of your on-premises network."><Inp value={statics} set={setStatics} placeholder="192.168.0.0/16" /></Field>}
      </Card>
      {err && <Flash kind="bad">{err}</Flash>}
      <Actions><Btn kind="txt" onClick={() => api.go("vpns")}>Cancel</Btn><Btn onClick={() => {
        if (!vgw || !cgw) { setErr("A virtual private gateway and a customer gateway are required."); return; }
        const list = statics.split(",").map((x) => x.trim()).filter(Boolean);
        if (routing === "Static" && (!list.length || !list.every(validCidr))) { setErr("Enter at least one valid static IP prefix (CIDR)."); return; }
        const id = rid("vpn");
        api.commit((w) => { w.vpns[id] = { name: v || "-", cgw, vgw, routing, statics: list }; }, { kind: "ok", title: `VPN connection ${id} was created successfully.`, body: "Both tunnels are UP in this lab." }, "vpns");
      }}>Create VPN connection</Btn></Actions>
    </>
  );
}
function Dx({ api }: { api: A }) {
  const o = api.w.onprem;
  return <Card title="Connections" count={o && o.dx !== "None" ? 1 : 0} actions={<Btn kind="sec">↻</Btn>}>
    <Table rows={o && o.dx !== "None" ? [["dxcon-fg31dyv6", o] as [string, NonNullable<Net["onprem"]>]] : []} empty={<b>No connections</b>} cols={[{ h: "Name", v: () => "dallas-dx-1g" }, { h: "ID", v: () => "dxcon-fg31dyv6" }, { h: "State", v: (x) => (x.dx === "Available" ? <span className="status">⊘ available</span> : <span style={{ color: "var(--bad)", fontWeight: 600 }}>⊗ down</span>) }, { h: "Location", v: () => "Equinix DA2, Dallas" }, { h: "Bandwidth", v: () => "1Gbps" }, { h: "Virtual interfaces", v: () => "private-vif → vgw (northwind-prod)" }]} />
  </Card>;
}

// ---------- Resolver ----------

function Resolver({ api }: { api: A }) {
  const n = api.w;
  return <Card title="Resolver endpoints" count={Object.keys(n.resolverEps).length} actions={<><Btn kind="sec">↻</Btn><Btn onClick={() => api.go("rslv-create")}>Create inbound or outbound endpoint</Btn></>}>
    <Table rows={Object.entries(n.resolverEps)} empty={<><b>No endpoints</b></>} cols={[{ h: "Name", v: (x) => x.name }, { h: "ID", v: (x) => idLink(Object.keys(n.resolverEps).find((k) => n.resolverEps[k] === x)!) }, { h: "Direction", v: (x) => (x.dir === "INBOUND" ? "Inbound" : "Outbound") }, { h: "VPC", v: (x) => x.vpc }, { h: "IP addresses", v: (x) => x.subnets.map((s) => n.subnets[s].cidr.replace(/\.0\/\d+$/, ".53")).join(", ") }, { h: "Status", v: () => <span className="status">⊘ Operational</span> }]} />
  </Card>;
}
function RslvCreate({ api }: { api: A }) {
  const n = api.w;
  const [v, setV] = useState("");
  const [dir, setDir] = useState<"INBOUND" | "OUTBOUND">("INBOUND");
  const [vpc, setVpc] = useState(Object.keys(n.vpcs)[0]);
  const [sg, setSg] = useState(Object.keys(n.sgs)[0] ?? "");
  const [subs, setSubs] = useState<string[]>([]);
  const [err, setErr] = useState("");
  return (
    <>
      <Head title="Create inbound or outbound endpoint" />
      <Card title="General settings for endpoint">
        <Field label="Endpoint name"><Inp value={v} set={setV} placeholder="my-endpoint" /></Field>
        <div className="lbl">Endpoint type</div>
        <Radio name="d" value="INBOUND" cur={dir} set={(x) => setDir(x as "INBOUND")} sub="Allows DNS queries to your VPC from your network or another VPC.">Inbound</Radio>
        <Radio name="d" value="OUTBOUND" cur={dir} set={(x) => setDir(x as "OUTBOUND")} sub="Allows DNS queries from your VPC to your network or another VPC.">Outbound</Radio>
        <Field label="VPC in the Region: us-east-1"><Sel value={vpc} set={setVpc} options={Object.keys(n.vpcs).map((k) => [k, `${k} (${n.vpcs[k].name})`])} /></Field>
        <Field label="Security group for this endpoint" hint="The security group must allow DNS (TCP and UDP 53)."><Sel value={sg} set={setSg} options={Object.keys(n.sgs).map((k) => [k, `${k} (${n.sgs[k].name})`])} /></Field>
      </Card>
      <Card title="IP addresses" desc="To improve reliability, Resolver requires that you specify two IP addresses for DNS queries. We recommend that you specify IP addresses in two different Availability Zones.">
        {Object.entries(n.subnets).filter(([, s]) => s.vpc === vpc).map(([id, s]) => <Check key={id} on={subs.includes(id)} set={(on) => setSubs(on ? [...subs, id] : subs.filter((x) => x !== id))}>{s.az} · {id} ({s.name})</Check>)}
      </Card>
      {err && <Flash kind="bad">{err}</Flash>}
      <Actions><Btn kind="txt" onClick={() => api.go("resolver")}>Cancel</Btn><Btn onClick={() => {
        if (!v.trim()) { setErr("Endpoint name is required."); return; }
        if (subs.length < 2) { setErr("You must specify at least two IP addresses."); return; }
        const id = `rslvr-${dir === "INBOUND" ? "in" : "out"}-${Math.random().toString(16).slice(2, 14)}`;
        api.commit((w) => { w.resolverEps[id] = { name: v, dir, vpc, subnets: subs, sg }; }, { kind: "ok", title: `Endpoint ${v} was created.` }, "resolver");
      }}>Create endpoint</Btn></Actions>
    </>
  );
}
function Rules({ api }: { api: A }) {
  const n = api.w;
  return <Card title="Rules" count={Object.keys(n.resolverRules).length} actions={<><Btn kind="sec">↻</Btn><Btn onClick={() => api.go("rule-create")}>Create rule</Btn></>}>
    <Table rows={Object.entries(n.resolverRules)} empty={<><b>No rules</b></>} cols={[{ h: "Name", v: (x) => x.name }, { h: "Type", v: () => "Forward" }, { h: "Domain name", v: (x) => x.domain }, { h: "Target IP addresses", v: (x) => x.targets.join(", ") }, { h: "Outbound endpoint", v: (x) => x.ep }, { h: "Associated VPCs", v: (x) => x.vpcs.join(", ") || "–" }]} />
  </Card>;
}
function RuleCreate({ api }: { api: A }) {
  const n = api.w;
  const outs = Object.keys(n.resolverEps).filter((k) => n.resolverEps[k].dir === "OUTBOUND");
  const [v, setV] = useState("");
  const [domain, setDomain] = useState("");
  const [ep, setEp] = useState(outs[0] ?? "");
  const [vpcs, setVpcs] = useState<string[]>([]);
  const [targets, setTargets] = useState("");
  const [err, setErr] = useState("");
  return (
    <>
      <Head title="Create rule" desc="Forward DNS queries for a domain to the DNS resolvers on your network." />
      <Card title="Rule for outbound traffic">
        <Field label="Name"><Inp value={v} set={setV} placeholder="my-rule" /></Field>
        <Field label="Rule type"><Sel value="Forward" set={() => {}} options={["Forward"]} /></Field>
        <Field label="Domain name" hint="DNS queries for this domain and its subdomains are forwarded."><Inp value={domain} set={setDomain} placeholder="example.com" /></Field>
        <div className="lbl">VPCs that use this rule</div>
        {Object.keys(n.vpcs).map((k) => <Check key={k} on={vpcs.includes(k)} set={(on) => setVpcs(on ? [...vpcs, k] : vpcs.filter((x) => x !== k))}>{k} ({n.vpcs[k].name})</Check>)}
        <Field label="Outbound endpoint"><Sel value={ep} set={setEp} options={outs.length ? outs.map((k) => [k, `${n.resolverEps[k].name} (${k})`]) : [["", "Create an outbound endpoint first"]]} /></Field>
      </Card>
      <Card title="Target IP addresses" desc="DNS queries are forwarded to these IP addresses on your network."><Field label="IP addresses" hint="Comma-separated, port 53."><Inp value={targets} set={setTargets} placeholder="192.168.10.53" /></Field></Card>
      {err && <Flash kind="bad">{err}</Flash>}
      <Actions><Btn kind="txt" onClick={() => api.go("resolver-rules")}>Cancel</Btn><Btn onClick={() => {
        if (!ep) { setErr("A forward rule needs an outbound endpoint."); return; }
        if (!domain.trim()) { setErr("Domain name is required."); return; }
        const t = targets.split(",").map((x) => x.trim()).filter(Boolean);
        if (!t.length) { setErr("Specify at least one target IP address."); return; }
        const id = `rslvr-rr-${Math.random().toString(16).slice(2, 14)}`;
        api.commit((w) => { w.resolverRules[id] = { name: v || domain, domain: domain.trim().replace(/\.$/, ""), targets: t, ep, vpcs }; }, { kind: "ok", title: `Rule ${v || domain} was created.` }, "resolver-rules");
      }}>Submit</Btn></Actions>
    </>
  );
}

// ---------- Security groups ----------

const srcTxt = (n: Net, s: string) => (s.startsWith("sg-") ? `${s} / ${nm(n, s)}` : s);
function SgRules({ n, id, dir }: { n: Net; id: string; dir: "in" | "out" }) {
  return <Table rows={n.sgs[id][dir].map((r) => [r.id, r] as [string, SgRule])} empty={<b>No security group rules found</b>} cols={[
    { h: "Name", v: () => "–" }, { h: "Security group rule ID", v: (r) => r.id }, { h: "IP version", v: (r) => (r.src.startsWith("sg-") || r.src.startsWith("pl-") ? "–" : "IPv4") }, { h: "Type", v: (r) => r.type },
    { h: "Protocol", v: (r) => protoOf(r) }, { h: "Port range", v: (r) => portOf(r) }, { h: dir === "in" ? "Source" : "Destination", v: (r) => (r.src.startsWith("sg-") ? <a>{srcTxt(n, r.src)}</a> : r.src) }, { h: "Description", v: (r) => r.desc || "–" },
  ]} />;
}
function Sgs({ api }: { api: A }) {
  const n = api.w;
  const ids = Object.keys(n.sgs);
  const [sel, setSel] = useSel(api.params.sel ?? ids[0]);
  const [tab, setTab] = useState(api.params.tab ?? "Inbound rules");
  const g = sel ? n.sgs[sel] : null;
  return (
    <>
      <Card title="Security Groups" count={ids.length} actions={<><Btn kind="sec">↻</Btn><Btn kind="sec">Actions ▾</Btn><Btn kind="sec">Export security groups to CSV ▾</Btn><Btn>Create security group</Btn></>}>
        <input className="inp" style={{ maxWidth: 470, margin: "6px 0 8px" }} placeholder="⌕ Find security groups by attribute or tag" />
        <Table sel={sel} onSel={setSel} rows={Object.entries(n.sgs)} cols={[
          { h: "Name", v: () => "–" }, { h: "Security group ID", v: (x) => idLink(ids.find((k) => n.sgs[k] === x)!) }, { h: "Security group name", v: (x) => x.name },
          { h: "VPC ID", v: (x) => <a>{x.vpc}</a> }, { h: "Description", v: (x) => x.desc }, { h: "Owner", v: () => "111122223333" }, { h: "Inbound rules count", v: (x) => `${x.in.length} Permission entr${x.in.length === 1 ? "y" : "ies"}` },
        ]} />
      </Card>
      {g && sel && (
        <div className="split">
          <div className="hd2"><h2>{sel} - {g.name}</h2></div>
          <Tabs tabs={["Details", "Inbound rules", "Outbound rules", "Sharing", "VPC associations", "Tags"]} on={tab} set={setTab} />
          {tab === "Details" && <Card><KV items={[["Security group name", g.name], ["Security group ID", sel], ["Description", g.desc], ["VPC ID", g.vpc]]} /></Card>}
          {(tab === "Inbound rules" || tab === "Outbound rules") && (() => { const dir = tab === "Inbound rules" ? "in" : "out"; return <Card title={tab} count={g[dir].length} actions={<><Btn kind="sec">Manage tags</Btn><Btn kind="sec" onClick={() => api.go("sg-edit", { id: sel, dir })}>Edit {dir === "in" ? "inbound" : "outbound"} rules</Btn></>}><SgRules n={n} id={sel} dir={dir} /></Card>; })()}
          {["Sharing", "VPC associations", "Tags"].includes(tab) && <Card><div className="empty">Nothing to show.</div></Card>}
        </div>
      )}
    </>
  );
}
function SgEdit({ api }: { api: A }) {
  const n = api.w;
  const id = api.params.id, dir = api.params.dir as "in" | "out";
  const [rows, setRows] = useState<(SgRule & { srcType?: string })[]>(n.sgs[id][dir].map((r) => ({ ...r, srcType: "Custom" })));
  const [menu, setMenu] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [err, setErr] = useState<Record<string, string>>({});
  const word = dir === "in" ? "inbound" : "outbound", W = dir === "in" ? "Inbound" : "Outbound", S = dir === "in" ? "Source" : "Destination";
  const upd = (i: number, patch: Partial<SgRule & { srcType: string }>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const cols = "84px 140px 52px 74px 120px minmax(140px,1.3fr) minmax(0,1fr) auto";
  const save = () => {
    const e: Record<string, string> = {};
    rows.forEach((r, i) => {
      if (customPort(r.type) && !portRange(r)) e[`p${i}`] = "Enter a valid port or port range.";
      if (!r.src) e[`s${i}`] = `You must specify a ${S.toLowerCase()}.`;
      else if (!r.src.startsWith("sg-") && !r.src.startsWith("pl-") && r.src !== "::/0" && !validCidr(r.src)) e[`s${i}`] = `Invalid CIDR: ${r.src}`;
      else if (r.src.startsWith("sg-") && !n.sgs[r.src]) e[`s${i}`] = `You may not reference security group ${r.src}: it is in another VPC in a different Region. Use CIDR blocks instead.`;
    });
    setErr(e);
    if (Object.keys(e).length) return;
    api.commit((w) => { w.sgs[id][dir] = rows.map(({ srcType, ...r }) => { void srcType; return { ...r, id: r.id || rid("sgr") }; }); }, { kind: "ok", title: `${W} security group rules successfully modified on security group (${id} | ${n.sgs[id].name})` }, "sgs", { sel: id, tab: `${W} rules` });
  };
  return (
    <>
      <Head title={`Edit ${word} rules`} desc={`${W} rules control the ${dir === "in" ? "incoming traffic that's allowed to reach" : "outgoing traffic that's allowed to leave"} the instance.`} />
      <Card title={`${W} rules`}>
        <div className="erow" style={{ gridTemplateColumns: cols, fontWeight: 700, fontSize: 13 }}><div>Security group rule ID</div><div>Type</div><div>Protocol</div><div>Port range</div><div>{S} type</div><div>{S}</div><div>Description - optional</div><div /></div>
        {rows.map((r, i) => (
          <div key={i} className="erow" style={{ gridTemplateColumns: cols }}>
            <div style={{ paddingTop: 6, fontSize: 12.5 }}>{r.id || "–"}</div>
            <div><Sel value={r.type} set={(v) => upd(i, { type: v })} options={TYPES.map((t) => t[0])} /></div>
            <div className="ro">{protoOf(r)}</div>
            <div>{customPort(r.type) ? <Inp value={r.port ?? ""} err={!!err[`p${i}`]} set={(v) => upd(i, { port: v })} placeholder="0" /> : <div className="ro">{portOf(r)}</div>}{err[`p${i}`] && <div className="errmsg">{err[`p${i}`]}</div>}</div>
            <div><Sel value={r.srcType ?? "Custom"} set={(v) => upd(i, { srcType: v, src: v === "Anywhere-IPv4" ? "0.0.0.0/0" : v === "Anywhere-IPv6" ? "::/0" : v === "My IP" ? "198.51.100.77/32" : r.src })} options={["Custom", "Anywhere-IPv4", "Anywhere-IPv6", "My IP"]} /></div>
            <div className="srcwrap">
              <input className={`inp ${err[`s${i}`] ? "err" : ""}`} placeholder="⌕" value={menu === i ? q : ""} onFocus={() => { setMenu(i); setQ(""); }} onBlur={() => setTimeout(() => setMenu((m) => (m === i ? null : m)), 150)} onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && q.trim()) { upd(i, { src: q.trim(), srcType: "Custom" }); setMenu(null); } }} />
              {menu === i && (
                <div className="srcmenu">
                  <div className="g">CIDR blocks</div>{["0.0.0.0/0", "10.0.0.0/16"].filter((c) => c.includes(q)).map((c) => <div key={c} className="o" onMouseDown={() => { upd(i, { src: c, srcType: "Custom" }); setMenu(null); }}>{c}</div>)}
                  <div className="g">Security Groups</div>{Object.keys(n.sgs).filter((s) => (s + n.sgs[s].name).includes(q)).map((s) => <div key={s} className="o" onMouseDown={() => { upd(i, { src: s, srcType: "Custom" }); setMenu(null); }}>{n.sgs[s].name} | {s}</div>)}
                  <div className="g">Prefix lists</div>{Object.entries(n.pl ?? {}).map(([p, l]) => <div key={p} className="o" onMouseDown={() => { upd(i, { src: p, srcType: "Custom" }); setMenu(null); }}>{l} | {p}</div>)}
                  {q && <div className="o" onMouseDown={() => { upd(i, { src: q.trim(), srcType: "Custom" }); setMenu(null); }}>Use: {q}</div>}
                </div>
              )}
              {r.src && <div><span className="chip">{r.src}<b onClick={() => upd(i, { src: "" })}>✕</b></span></div>}
              {err[`s${i}`] && <div className="errmsg">{err[`s${i}`]}</div>}
            </div>
            <div><Inp value={r.desc ?? ""} set={(v) => upd(i, { desc: v })} /></div>
            <div><Btn kind="sec" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Delete</Btn></div>
          </div>
        ))}
        <Btn kind="sec" style={{ marginTop: 6 }} onClick={() => setRows([...rows, { id: "", type: "Custom TCP", port: "", src: "", srcType: "Custom" }])}>Add rule</Btn>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("sgs", { sel: id })}>Cancel</Btn><Btn kind="sec">Preview changes</Btn><Btn onClick={save}>Save rules</Btn></Actions>
    </>
  );
}

// ---------- Network ACLs ----------

function AclTable({ n, id, dir }: { n: Net; id: string; dir: "in" | "out" }) {
  const rs = [...n.acls[id][dir]].sort((a, b) => a.num - b.num);
  return (
    <table><thead><tr><th>Rule number<span className="f">▽</span></th><th>Type<span className="f">▽</span></th><th>Protocol<span className="f">▽</span></th><th>Port range<span className="f">▽</span></th><th>{dir === "in" ? "Source" : "Destination"}<span className="f">▽</span></th><th>Allow/Deny<span className="f">▽</span></th></tr></thead>
      <tbody>
        {rs.map((r) => <tr key={r.num}><td>{r.num}</td><td>{r.type}</td><td>{protoOf(r)}</td><td>{portOf(r)}</td><td>{r.cidr}</td><td className={r.act === "Allow" ? "allow" : "deny"}>{r.act === "Allow" ? "✓ Allow" : "⊗ Deny"}</td></tr>)}
        <tr><td>*</td><td>All traffic</td><td>All</td><td>All</td><td>0.0.0.0/0</td><td className="deny">⊗ Deny</td></tr>
      </tbody></table>
  );
}
function Acls({ api }: { api: A }) {
  const n = api.w;
  const ids = Object.keys(n.acls);
  const [sel, setSel] = useSel(api.params.sel ?? ids[0]);
  const [tab, setTab] = useState(api.params.tab ?? "Inbound rules");
  const a = sel ? n.acls[sel] : null;
  return (
    <>
      <Card title="Network ACLs" count={ids.length} actions={<><Btn kind="sec">↻</Btn><Btn kind="sec">Actions ▾</Btn><Btn onClick={() => api.go("acl-create")}>Create network ACL</Btn></>}>
        <input className="inp" style={{ maxWidth: 470, margin: "6px 0 8px" }} placeholder="⌕ Find Network ACLs by attribute or tag" />
        <Table sel={sel} onSel={setSel} rows={Object.entries(n.acls)} cols={[
          { h: "Name", v: (x) => x.name }, { h: "Network ACL ID", v: (x) => idLink(ids.find((k) => n.acls[k] === x)!) }, { h: "Associated with", v: (x) => <a>{x.subnets.length} Subnet{x.subnets.length === 1 ? "" : "s"}</a> },
          { h: "Default", v: (x) => (x.def ? "Yes" : "No") }, { h: "VPC ID", v: (x) => <a>{x.vpc}</a> }, { h: "Inbound rules count", v: (x) => `${x.in.length + 1} Inbound rules` }, { h: "Outbound rules count", v: (x) => `${x.out.length + 1} Outbound rules` },
        ]} />
      </Card>
      {a && sel && (
        <div className="split">
          <div className="hd2"><h2>{sel}{a.name !== "-" ? ` / ${a.name}` : ""}</h2></div>
          <Tabs tabs={["Details", "Inbound rules", "Outbound rules", "Subnet associations", "Tags"]} on={tab} set={setTab} />
          {(tab === "Inbound rules" || tab === "Outbound rules") && (() => { const dir = tab === "Inbound rules" ? "in" : "out"; return <Card title={tab} count={a[dir].length + 1} actions={<Btn kind="sec" onClick={() => api.go("acl-edit", { id: sel, dir })}>Edit {dir === "in" ? "inbound" : "outbound"} rules</Btn>}><AclTable n={n} id={sel} dir={dir} /></Card>; })()}
          {tab === "Subnet associations" && <Card title="Subnet associations" count={a.subnets.length} actions={<Btn kind="sec" onClick={() => api.go("acl-assoc", { id: sel })}>Edit subnet associations</Btn>}>
            <Table rows={a.subnets.map((s) => [s, n.subnets[s]] as [string, Net["subnets"][string]])} cols={[{ h: "Name", v: (x) => x.name }, { h: "Subnet ID", v: (x) => idLink(Object.keys(n.subnets).find((k) => n.subnets[k] === x)!) }, { h: "IPv4 CIDR", v: (x) => x.cidr }]} />
          </Card>}
          {tab === "Details" && <Card><KV items={[["Network ACL ID", sel], ["Associated with", `${a.subnets.length} Subnets`], ["Default", a.def ? "Yes" : "No"], ["VPC ID", a.vpc]]} /></Card>}
          {tab === "Tags" && <Card><div className="empty">No tags.</div></Card>}
        </div>
      )}
    </>
  );
}
function AclEdit({ api }: { api: A }) {
  const n = api.w;
  const id = api.params.id, dir = api.params.dir as "in" | "out";
  const a = n.acls[id];
  const [rows, setRows] = useState<(Omit<AclRule, "num"> & { num: string })[]>(a[dir].map((r) => ({ ...r, num: String(r.num) })));
  const [err, setErr] = useState<Record<string, string>>({});
  const word = dir === "in" ? "inbound" : "outbound";
  const upd = (i: number, patch: Partial<Omit<AclRule, "num"> & { num: string }>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const cols = ".7fr 1.1fr .8fr .9fr 1.1fr .9fr auto";
  const save = () => {
    const e: Record<string, string> = {};
    const seen = new Set<number>();
    rows.forEach((r, i) => {
      const num = +r.num;
      if (!/^\d+$/.test(r.num) || num < 1 || num > 32766) e[`n${i}`] = "Rule number must be between 1 and 32766.";
      else if (seen.has(num)) e[`n${i}`] = "Rule number must be unique.";
      seen.add(num);
      if (customPort(r.type) && !portRange(r)) e[`p${i}`] = "Enter a valid port range.";
      if (!validCidr(r.cidr) && r.cidr !== "::/0") e[`c${i}`] = r.cidr.startsWith("sg-") ? "Network ACL rules take a CIDR block, not a security group." : "Enter a valid CIDR block.";
    });
    setErr(e);
    if (Object.keys(e).length) return;
    api.commit((w) => { w.acls[id][dir] = rows.map((r) => ({ ...r, num: +r.num })); }, { kind: "ok", title: `Successfully updated ${word} rules for ${id}` }, "acls", { sel: id, tab: dir === "in" ? "Inbound rules" : "Outbound rules" });
  };
  return (
    <>
      <Head title={`Edit ${word} rules`} desc={`${dir === "in" ? "Inbound" : "Outbound"} rules control the ${dir === "in" ? "incoming" : "outgoing"} traffic that's allowed to ${dir === "in" ? "reach" : "leave"} the subnet.`} />
      {a.def && <Flash kind="info">You&apos;re editing the VPC&apos;s default network ACL. Every subnet without a custom network ACL uses these rules.</Flash>}
      <Card style={{ marginTop: 12 }}>
        <div className="erow" style={{ gridTemplateColumns: cols, fontWeight: 700, fontSize: 13 }}><div>Rule number</div><div>Type</div><div>Protocol</div><div>Port range</div><div>{dir === "in" ? "Source" : "Destination"}</div><div>Allow/Deny</div><div /></div>
        {rows.map((r, i) => (
          <div key={i} className="erow" style={{ gridTemplateColumns: cols }}>
            <div><Inp value={r.num} err={!!err[`n${i}`]} set={(v) => upd(i, { num: v })} />{err[`n${i}`] && <div className="errmsg">{err[`n${i}`]}</div>}</div>
            <div><Sel value={r.type} set={(v) => upd(i, { type: v })} options={TYPES.map((t) => t[0])} /></div>
            <div className="ro">{protoOf(r)}</div>
            <div>{customPort(r.type) ? <Inp value={r.port ?? ""} err={!!err[`p${i}`]} set={(v) => upd(i, { port: v })} placeholder="e.g. 1024-65535" /> : <div className="ro">{portOf(r)}</div>}{err[`p${i}`] && <div className="errmsg">{err[`p${i}`]}</div>}</div>
            <div><Inp value={r.cidr} err={!!err[`c${i}`]} set={(v) => upd(i, { cidr: v })} />{err[`c${i}`] && <div className="errmsg">{err[`c${i}`]}</div>}</div>
            <div><Sel value={r.act} set={(v) => upd(i, { act: v as "Allow" | "Deny" })} options={["Allow", "Deny"]} /></div>
            <div><Btn kind="sec" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</Btn></div>
          </div>
        ))}
        <div className="erow" style={{ gridTemplateColumns: cols }}><div className="ro">*</div><div className="ro">All traffic</div><div className="ro">All</div><div className="ro">All</div><div className="ro">0.0.0.0/0</div><div className="ro">Deny</div><div /></div>
        <div style={{ display: "flex", gap: 8, marginTop: 6 }}><Btn kind="sec" onClick={() => setRows([...rows, { num: "", type: "Custom TCP", port: "", cidr: "0.0.0.0/0", act: "Allow" }])}>Add new rule</Btn><Btn kind="sec" onClick={() => setRows([...rows].sort((x, y) => (+x.num || 1e9) - (+y.num || 1e9)))}>Sort by rule number</Btn></div>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("acls", { sel: id })}>Cancel</Btn><Btn kind="sec">Preview changes</Btn><Btn onClick={save}>Save changes</Btn></Actions>
    </>
  );
}
function AclCreate({ api }: { api: A }) {
  const n = api.w;
  const [v, setV] = useState("");
  const [vpc, setVpc] = useState(Object.keys(n.vpcs)[0]);
  return (
    <>
      <Head title="Create network ACL" desc="A network ACL is an optional layer of security that acts as a firewall for controlling traffic in and out of a subnet." />
      <Card title="Network ACL settings">
        <Field label={<>Name - <i>optional</i></>}><Inp value={v} set={setV} placeholder="my-nacl-01" /></Field>
        <Field label="VPC"><Sel value={vpc} set={setVpc} options={Object.keys(n.vpcs).map((k) => [k, `${k} (${n.vpcs[k].name})`])} /></Field>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("acls")}>Cancel</Btn><Btn onClick={() => { const id = rid("acl"); api.commit((w) => { w.acls[id] = { name: v || "-", vpc, def: false, subnets: [], in: [], out: [] }; }, { kind: "ok", title: `Network ACL ${id} was created successfully.` }, "acls", { sel: id }); }}>Create network ACL</Btn></Actions>
    </>
  );
}
function AclAssoc({ api }: { api: A }) {
  const n = api.w;
  const id = api.params.id;
  const a = n.acls[id];
  const [chosen, setChosen] = useState<string[]>(a.subnets);
  const subs = Object.entries(n.subnets).filter(([, s]) => s.vpc === a.vpc);
  return (
    <>
      <Head title="Edit subnet associations" desc="Change which subnets are associated with this network ACL." />
      <Card title="Available subnets" count={subs.length}>
        <table><thead><tr><th style={{ width: 28 }} /><th>Name</th><th>Subnet ID</th><th>Associated with</th><th>IPv4 CIDR</th></tr></thead><tbody>
          {subs.map(([sid, s]) => <tr key={sid}><td><input type="checkbox" checked={chosen.includes(sid)} onChange={(e) => setChosen(e.target.checked ? [...chosen, sid] : chosen.filter((x) => x !== sid))} /></td><td>{s.name}</td><td>{sid}</td><td>{aclOf(n, sid)}</td><td>{s.cidr}</td></tr>)}
        </tbody></table>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("acls", { sel: id })}>Cancel</Btn><Btn onClick={() => api.commit((w) => {
        for (const x of Object.values(w.acls)) if (!x.def) x.subnets = x.subnets.filter((s) => !chosen.includes(s));
        const removed = a.subnets.filter((s) => !chosen.includes(s));
        w.acls[id].subnets = chosen;
        const def = Object.keys(w.acls).find((k) => w.acls[k].def && w.acls[k].vpc === a.vpc);
        if (def) w.acls[def].subnets = [...w.acls[def].subnets.filter((s) => !chosen.includes(s)), ...removed];
      }, { kind: "ok", title: `You have successfully updated subnet associations for ${id}.` }, "acls", { sel: id, tab: "Subnet associations" })}>Save changes</Btn></Actions>
    </>
  );
}

function Instances({ api }: { api: A }) {
  const n = api.w;
  return <Card title="Instances" count={Object.keys(n.instances).length} actions={<><Btn kind="sec">↻</Btn><Btn kind="sec">Connect</Btn><Btn kind="sec">Instance state ▾</Btn><Btn>Launch instances</Btn></>}>
    <Table rows={Object.entries(n.instances)} cols={[
      { h: "Name", v: (x) => x.name }, { h: "Instance ID", v: (x) => idLink(`i-0${Object.keys(n.instances).find((k) => n.instances[k] === x)!.replace(/[^a-z0-9]/g, "").slice(0, 12)}`) }, { h: "Instance state", v: () => <span className="status">⊘ Running</span> },
      { h: "Availability Zone", v: (x) => n.subnets[x.subnet]?.az }, { h: "Subnet", v: (x) => n.subnets[x.subnet]?.name }, { h: "Private IPv4", v: (x) => x.ip }, { h: "Public IPv4", v: (x) => x.publicIp ?? "–" }, { h: "IPv6", v: (x) => x.ipv6 ?? "–" },
      { h: "Security groups", v: (x) => x.sgs.map((g) => nm(n, g)).join(", ") },
    ]} />
  </Card>;
}
