// The simulated network every VPC lesson shares, and a packet tracer that follows a connection hop by hop: security
// groups, network ACLs (both ways, ephemeral ports for replies), route tables (longest prefix wins), and gateways
// (internet, NAT, egress-only, peering, Transit Gateway, VPN, endpoints).

import type { Hop, TestResult } from "./engine";

export interface Route { dest: string; target: string }
export interface Rt { name: string; vpc: string; main: boolean; routes: Route[]; subnets: string[]; prop: string[] }
export interface SgRule { id: string; type: string; port?: string; src: string; desc?: string }
export interface Sg { name: string; desc: string; vpc: string; in: SgRule[]; out: SgRule[] }
export interface AclRule { num: number; type: string; port?: string; cidr: string; act: "Allow" | "Deny" }
export interface Acl { name: string; vpc: string; def: boolean; subnets: string[]; in: AclRule[]; out: AclRule[] }
export interface Inst { name: string; subnet: string; ip: string; sgs: string[]; publicIp?: string; ipv6?: string }
export interface Endpoint { name: string; vpc: string; service: string; type: "Gateway" | "Interface"; rts: string[]; subnets: string[]; sgs: string[]; privateDns: boolean; policy: string }
export interface Net {
  vpcs: Record<string, { name: string; cidr: string; ipv6?: string }>;
  subnets: Record<string, { name: string; vpc: string; cidr: string; az: string; autoIp: boolean; ipv6?: string }>;
  rts: Record<string, Rt>;
  igws: Record<string, { name: string; vpc: string | null }>;
  eigws: Record<string, { name: string; vpc: string }>;
  nats: Record<string, { name: string; subnet: string; eip: string; state: "Available" | "Deleted" }>;
  endpoints: Record<string, Endpoint>;
  pcxs: Record<string, { name: string; req: string; acc: string; status: "Pending acceptance" | "Active" }>;
  tgws: Record<string, { name: string }>;
  tgwAtts: Record<string, { name: string; tgw: string; vpc: string; subnets: string[] }>;
  tgwRts: Record<string, { name: string; tgw: string; assoc: string[]; prop: string[]; routes: { dest: string; att: string }[] }>;
  cgws: Record<string, { name: string; ip: string; asn: string }>;
  vgws: Record<string, { name: string; vpc: string | null }>;
  vpns: Record<string, { name: string; cgw: string; vgw: string; routing: "Static" | "Dynamic"; statics: string[] }>;
  resolverEps: Record<string, { name: string; dir: "INBOUND" | "OUTBOUND"; vpc: string; subnets: string[]; sg: string }>;
  resolverRules: Record<string, { name: string; domain: string; targets: string[]; ep: string; vpcs: string[] }>;
  sgs: Record<string, Sg>;
  acls: Record<string, Acl>;
  instances: Record<string, Inst>;
  /** The data center, if the lesson has one. */
  onprem?: { name: string; cidr: string; dx: "Available" | "Down" | "None" };
  /** An Availability Zone that is failing (for resilience missions). */
  azDown?: string;
  /** Gateway endpoint prefix lists. */
  pl?: Record<string, string>;
  /** Bucket policy of the lesson's bucket (VPC-4). */
  bucketPolicy?: string;
}

export const blankNet = (): Net => ({
  vpcs: {}, subnets: {}, rts: {}, igws: {}, eigws: {}, nats: {}, endpoints: {}, pcxs: {}, tgws: {}, tgwAtts: {}, tgwRts: {},
  cgws: {}, vgws: {}, vpns: {}, resolverEps: {}, resolverRules: {}, sgs: {}, acls: {}, instances: {},
  pl: { "pl-63a5400a": "com.amazonaws.us-east-1.s3", "pl-02cd2c6b": "com.amazonaws.us-east-1.dynamodb" },
});

// ---------- CIDR helpers ----------

export const ip2n = (ip: string) => ip.split(".").reduce((a, b) => (a << 8) + +b, 0) >>> 0;
const mask = (bits: number) => (bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0);
export function validCidr(c: string) {
  const m = c.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
  return !!m && m.slice(1, 5).every((x) => +x < 256) && +m[5] <= 32;
}
export const isV6 = (c: string) => c.includes(":");
export function inCidr(ip: string, cidr: string) {
  if (isV6(ip) || isV6(cidr)) return isV6(ip) && isV6(cidr) && (cidr === "::/0" || ip.startsWith(cidr.split("::")[0]));
  if (!validCidr(cidr)) return false;
  const [n, b] = cidr.split("/");
  return (ip2n(ip) & mask(+b)) === (ip2n(n) & mask(+b));
}
export const bits = (cidr: string) => (isV6(cidr) ? +(cidr.split("/")[1] ?? 0) : +cidr.split("/")[1]);
export function overlaps(a: string, b: string) {
  if (!validCidr(a) || !validCidr(b)) return false;
  const m = Math.min(bits(a), bits(b));
  return (ip2n(a.split("/")[0]) & mask(m)) === (ip2n(b.split("/")[0]) & mask(m));
}
/** The CIDR is aligned to its prefix (10.0.1.0/24, not 10.0.1.5/24). */
export const aligned = (c: string) => validCidr(c) && (ip2n(c.split("/")[0]) & mask(bits(c))) === ip2n(c.split("/")[0]);
export const within = (inner: string, outer: string) => validCidr(inner) && validCidr(outer) && bits(inner) >= bits(outer) && inCidr(inner.split("/")[0], outer);
export const usable = (cidr: string) => 2 ** (32 - bits(cidr)) - 5;

// ---------- Rule types (security groups and network ACLs) ----------

export const TYPES: [name: string, proto: string, port: string | null][] = [
  ["Custom TCP", "TCP", null], ["Custom UDP", "UDP", null], ["Custom ICMP - IPv4", "ICMP", "All"], ["All TCP", "TCP", "0 - 65535"],
  ["All UDP", "UDP", "0 - 65535"], ["All traffic", "All", "All"], ["SSH", "TCP", "22"], ["SMTP", "TCP", "25"], ["DNS (UDP)", "UDP", "53"],
  ["DNS (TCP)", "TCP", "53"], ["HTTP", "TCP", "80"], ["HTTPS", "TCP", "443"], ["MYSQL/Aurora", "TCP", "3306"], ["PostgreSQL", "TCP", "5432"], ["RDP", "TCP", "3389"],
];
const TY = Object.fromEntries(TYPES.map((t) => [t[0], t]));
export const protoOf = (r: { type: string }) => TY[r.type]?.[1] ?? "TCP";
export const portOf = (r: { type: string; port?: string }) => (TY[r.type]?.[2] === null ? r.port ?? "" : TY[r.type]?.[2] ?? "");
export const customPort = (type: string) => TY[type]?.[2] === null;
export function portRange(r: { type: string; port?: string }): [number, number] | null {
  const p = portOf(r);
  if (p === "All") return [0, 65535];
  const m = String(p).match(/^(\d+)(?:\s*-\s*(\d+))?$/);
  if (!m) return null;
  const lo = +m[1], hi = +(m[2] ?? m[1]);
  return lo <= hi && hi <= 65535 ? [lo, hi] : null;
}
const portOk = (r: { type: string; port?: string }, port: number, proto: string) => {
  const pr = portRange(r);
  const p = protoOf(r);
  return !!pr && port >= pr[0] && port <= pr[1] && (p === "All" || p === proto);
};

// ---------- Lookups ----------

export const rtOf = (n: Net, subnet: string) => {
  const vpc = n.subnets[subnet]?.vpc;
  const id = Object.keys(n.rts).find((k) => n.rts[k].subnets.includes(subnet)) ?? Object.keys(n.rts).find((k) => n.rts[k].vpc === vpc && n.rts[k].main);
  return id ?? null;
};
export const aclOf = (n: Net, subnet: string) => {
  const vpc = n.subnets[subnet]?.vpc;
  return Object.keys(n.acls).find((k) => n.acls[k].subnets.includes(subnet)) ?? Object.keys(n.acls).find((k) => n.acls[k].vpc === vpc && n.acls[k].def) ?? null;
};
export const subnetOfIp = (n: Net, ip: string) => Object.keys(n.subnets).find((k) => inCidr(ip, n.subnets[k].cidr)) ?? null;
export const vpcOfIp = (n: Net, ip: string) => Object.keys(n.vpcs).find((k) => inCidr(ip, n.vpcs[k].cidr)) ?? null;
export const name = (n: Net, id: string): string => {
  for (const coll of [n.vpcs, n.subnets, n.rts, n.igws, n.eigws, n.nats, n.endpoints, n.pcxs, n.tgws, n.tgwAtts, n.vgws, n.cgws, n.vpns, n.sgs, n.acls, n.instances] as Record<string, { name: string }>[]) {
    if (coll[id]) return coll[id].name;
  }
  return id;
};
const label = (n: Net, id: string) => { const nm = name(n, id); return nm && nm !== id && nm !== "-" ? nm : id; };

/** Longest-prefix route for an IP (or a service) in a route table. */
export function lookup(n: Net, rtId: string, dest: Dest): Route | null {
  const rt = n.rts[rtId];
  let best: Route | null = null, bestBits = -1;
  const propagated: Route[] = n.onprem ? rt.prop.filter((g) => n.vgws[g]?.vpc === rt.vpc && (n.onprem!.dx === "Available" || Object.values(n.vpns).some((v) => v.vgw === g))).map((g) => ({ dest: n.onprem!.cidr, target: g })) : [];
  for (const r of [...rt.routes, ...propagated]) {
    let b = -1;
    if (r.dest.startsWith("pl-")) { if (dest.kind === "svc" && n.pl?.[r.dest]?.endsWith(dest.svc)) b = 33; }
    else if (dest.kind === "svc") { if (!isV6(r.dest) && inCidr(dest.ip, r.dest)) b = bits(r.dest); }
    else if (isV6(dest.ip) === isV6(r.dest) && inCidr(dest.ip, r.dest)) b = bits(r.dest);
    if (b > bestBits) { best = r; bestBits = b; }
  }
  return best;
}

// ---------- Tracer ----------

export type Dest = { kind: "ip"; ip: string; label: string } | { kind: "svc"; svc: "s3" | "dynamodb" | "sqs"; ip: string; label: string; bucket?: string };
export type Src = { kind: "inst"; id: string } | { kind: "ext"; ip: string; label: string };

const sgAllows = (n: Net, sgIds: string[], dir: "in" | "out", peer: { ip: string; sgs: string[] }, port: number, proto: string) =>
  sgIds.some((g) => n.sgs[g]?.[dir].some((r) => portOk(r, port, proto) && (r.src.startsWith("sg-") ? peer.sgs.includes(r.src) : r.src.startsWith("pl-") ? false : inCidr(peer.ip, r.src))));

function aclEval(n: Net, aclId: string, dir: "in" | "out", ip: string, port: number, proto: string) {
  const rules = [...n.acls[aclId][dir]].sort((a, b) => a.num - b.num);
  for (const r of rules) if (portOk(r, port, proto) && inCidr(ip, r.cidr)) return { ok: r.act === "Allow", rule: String(r.num) };
  return { ok: false, rule: "*" };
}
const aclName = (n: Net, id: string) => (n.acls[id].def ? "default" : label(n, id));

export interface TraceOpts { port: number; proto?: string; eph?: number; name?: string; expect?: boolean }

/** Follow a connection from src to dest and back. */
export function trace(n: Net, src: Src, dest: Dest, o: TraceOpts): TestResult {
  const proto = o.proto ?? "TCP", eph = o.eph ?? 51544, port = o.port;
  const hops: Hop[] = [];
  const add = (label: string, ok: boolean, why?: string, skip?: boolean) => { hops.push({ label, ok, why, skip }); return ok; };
  const res = (ok: boolean): TestResult => ({ name: o.name ?? "", ok, hops, expect: o.expect });
  const ext = src.kind === "ext";
  const si = src.kind === "inst" ? n.instances[src.id] : null;
  const destInst = dest.kind === "ip" ? Object.entries(n.instances).find(([, i]) => i.ip === dest.ip || i.publicIp === dest.ip || i.ipv6 === dest.ip) : undefined;

  // Inbound from outside the VPC to an instance (internet users or the data center).
  if (ext) {
    if (!destInst) return res(add("No such host", false, "Nothing answers at that address."));
    const [, di] = destInst;
    const sub = n.subnets[di.subnet], vpc = sub.vpc;
    const fromInternet = !vpcOfIp(n, src.ip) && !(n.onprem && inCidr(src.ip, n.onprem.cidr));
    if (fromInternet) {
      const igw = Object.keys(n.igws).find((k) => n.igws[k].vpc === vpc);
      if (!add("Internet gateway", !!igw, "No internet gateway is attached to this VPC.")) return res(false);
      if (!add("Public IP", !!di.publicIp, `${di.name} has no public IPv4 address, so it can't be reached from the internet.`)) return res(false);
    }
    const acl = aclOf(n, di.subnet)!;
    let a = aclEval(n, acl, "in", src.ip, port, proto);
    if (!add(`NACL in (${aclName(n, acl)})`, a.ok, `Network ACL ${acl} inbound rule ${a.rule} ${a.ok ? "allows" : "denies"} ${proto} ${port} from ${src.ip}.`)) return res(false);
    if (!add(`SG in (${di.sgs.map((g) => label(n, g)).join(", ")})`, sgAllows(n, di.sgs, "in", { ip: src.ip, sgs: [] }, port, proto), `No security group rule on ${di.name} allows ${proto} ${port} from ${src.ip}.`)) return res(false);
    add(di.name, true);
    add("SG out (stateful)", true, undefined, true);
    a = aclEval(n, acl, "out", src.ip, eph, proto);
    if (!add(`NACL out (${aclName(n, acl)})`, a.ok, `Network ACLs are stateless. The reply goes to port ${eph} on ${src.ip}, and outbound rule ${a.rule} of ${acl} ${a.ok ? "allows" : "denies"} it.`)) return res(false);
    const rt = rtOf(n, di.subnet)!;
    const r = lookup(n, rt, { kind: "ip", ip: src.ip, label: "" });
    const vgwOk = (g: string) => n.vgws[g]?.vpc === vpc && (n.onprem?.dx === "Available" || Object.values(n.vpns).some((v) => v.vgw === g && (v.routing === "Dynamic" || v.statics.some((c) => inCidr(src.ip, c)))));
    const back = fromInternet ? !!r && r.target.startsWith("igw-") && n.igws[r.target]?.vpc === vpc : !!r && ((r.target.startsWith("vgw-") && vgwOk(r.target)) || r.target.startsWith("tgw-"));
    if (!add(`Route back (${label(n, rt)})`, back, `Route table ${label(n, rt)} has no route back to ${src.ip}${fromInternet ? " through the internet gateway" : ""}.`)) return res(false);
    add(src.label, true);
    return res(true);
  }

  // Outbound from an instance.
  const s = si!;
  const sSub = n.subnets[s.subnet];
  const sVpc = sSub.vpc;
  if (!add(`SG out (${s.sgs.map((g) => label(n, g)).join(", ")})`, sgAllows(n, s.sgs, "out", { ip: dest.ip, sgs: destInst?.[1].sgs ?? [] }, port, proto), `The security group on ${s.name} has no outbound rule for ${proto} ${port}.`)) return res(false);
  if (n.azDown && sSub.az === n.azDown) return res(add(`AZ ${n.azDown}`, false, `${n.azDown} is down.`));

  // Interface endpoint DNS: with private DNS on, the service name resolves to the endpoint's ENIs in this VPC.
  if (dest.kind === "svc" && dest.svc === "sqs") {
    const ep = Object.entries(n.endpoints).find(([, e]) => e.vpc === sVpc && e.type === "Interface" && e.service.endsWith("sqs"));
    if (ep && ep[1].privateDns) {
      const [eid, e] = ep;
      add(`DNS → ${label(n, eid)} (private IP)`, true);
      if (!add("Endpoint subnet", e.subnets.some((x) => n.subnets[x].az === sSub.az) || e.subnets.length > 0, "The endpoint has no subnets.")) return res(false);
      if (!add(`Endpoint SG (${e.sgs.map((g) => label(n, g)).join(", ") || "none"})`, sgAllows(n, e.sgs, "in", { ip: s.ip, sgs: s.sgs }, 443, "TCP"), `The endpoint's security group doesn't allow HTTPS 443 from ${s.name}.`)) return res(false);
      add("Amazon SQS (private)", true);
      return res(true);
    }
    add(ep ? "DNS → public SQS IP (private DNS off)" : "DNS → public SQS IP", true);
  }

  const crossSubnet = !(dest.kind === "ip" && destInst && destInst[1].subnet === s.subnet);
  const sAcl = aclOf(n, s.subnet)!;
  if (crossSubnet) {
    const a = aclEval(n, sAcl, "out", dest.ip, port, proto);
    if (!add(`NACL out (${aclName(n, sAcl)})`, a.ok, `Network ACL ${sAcl} outbound rule ${a.rule} ${a.ok ? "allows" : "denies"} ${proto} ${port} to ${dest.ip}.`)) return res(false);
  }
  const sRt = rtOf(n, s.subnet);
  if (!sRt) return res(add("Route table", false, "The subnet has no route table."));
  const r = lookup(n, sRt, dest);
  if (!add(`Route (${label(n, sRt)}): ${r ? `${r.dest} → ${r.target === "local" ? "local" : label(n, r.target)}` : "no match"}`, !!r, `Route table ${label(n, sRt)} has no route that matches ${dest.kind === "svc" ? dest.label : dest.ip}.`)) return res(false);
  const t = r!.target;
  const privateDest = dest.kind === "ip" && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(dest.ip);
  if (privateDest && (t.startsWith("igw-") || t.startsWith("nat-") || t.startsWith("eigw-"))) return res(add(dest.label, false, `${dest.ip} is a private address, so it isn't reachable over the internet. It needs a route through a VPN, Direct Connect, peering or a transit gateway.`));

  const replyIn = (fromIp: string) => {
    if (!crossSubnet) return true;
    const a = aclEval(n, sAcl, "in", fromIp, eph, proto);
    return add(`NACL in (${aclName(n, sAcl)})`, a.ok, `The reply to port ${eph} is checked by inbound rule ${a.rule} of ${sAcl}, which ${a.ok ? "allows" : "denies"} it.`);
  };
  const toInstance = (dId: string, viaVpcCheck?: () => boolean) => {
    const di = n.instances[dId];
    if (n.azDown && n.subnets[di.subnet].az === n.azDown) return add(di.name, false, `${di.name} is in ${n.azDown}, which is down.`);
    const dAcl = aclOf(n, di.subnet)!;
    const same = di.subnet === s.subnet;
    if (!same) {
      const a = aclEval(n, dAcl, "in", s.ip, port, proto);
      if (!add(`NACL in (${aclName(n, dAcl)})`, a.ok, `Network ACL ${dAcl} inbound rule ${a.rule} ${a.ok ? "allows" : "denies"} ${proto} ${port} from ${s.ip}.`)) return false;
    }
    const sameVpc = n.subnets[di.subnet].vpc === sVpc;
    if (!add(`SG in (${di.sgs.map((g) => label(n, g)).join(", ")})`, sgAllows(n, di.sgs, "in", { ip: s.ip, sgs: sameVpc ? s.sgs : [] }, port, proto), `No security group rule on ${di.name} allows ${proto} ${port} from ${s.ip}${s.sgs.length ? ` (${s.sgs.map((g) => label(n, g)).join(", ")})` : ""}.${sameVpc ? "" : " Security group references don't work across this connection; use CIDR ranges."}`)) return false;
    add(di.name, true);
    add("SG out (stateful)", true, undefined, true);
    if (!same) {
      const a = aclEval(n, dAcl, "out", s.ip, eph, proto);
      if (!add(`NACL out (${aclName(n, dAcl)})`, a.ok, `Network ACLs are stateless. The reply goes to port ${eph} on ${s.ip}, and outbound rule ${a.rule} of ${dAcl} ${a.ok ? "allows" : "denies"} it.`)) return false;
    }
    if (viaVpcCheck && !viaVpcCheck()) return false;
    return replyIn(di.ip);
  };

  if (t === "local") {
    if (!destInst) return res(add(dest.label, false, "Nothing answers at that address."));
    return res(toInstance(destInst[0]));
  }
  if (t.startsWith("igw-")) {
    if (!add("Internet gateway", n.igws[t]?.vpc === sVpc, `Internet gateway ${t} isn't attached to this VPC.`)) return res(false);
    if (isV6(dest.ip)) {
      if (!add("IPv6 address", !!s.ipv6, `${s.name} has no IPv6 address.`)) return res(false);
    } else if (!add("Public IP", !!s.publicIp, `${s.name} has no public IP. An internet gateway only works for instances with public addresses; private instances need a NAT gateway.`)) return res(false);
    add(dest.label, true);
    return res(replyIn(dest.ip));
  }
  if (t.startsWith("eigw-")) {
    if (!add("Egress-only internet gateway", n.eigws[t]?.vpc === sVpc, "That egress-only internet gateway isn't in this VPC.")) return res(false);
    if (!add("IPv6 address", !!s.ipv6 && isV6(dest.ip), "Egress-only internet gateways carry IPv6 traffic only.")) return res(false);
    add(dest.label, true);
    return res(replyIn(dest.ip));
  }
  if (t.startsWith("nat-")) {
    const nat = n.nats[t];
    if (!add(`NAT gateway (${nat ? label(n, t) : t})`, !!nat && nat.state === "Available", `The route points to ${t}, which ${nat ? "was deleted" : "doesn't exist"}. The route is a blackhole.`)) return res(false);
    const nSub = n.subnets[nat.subnet];
    if (n.azDown && nSub.az === n.azDown) return res(add(`AZ ${nSub.az}`, false, `The NAT gateway is in ${nSub.az}, which is down. A NAT gateway is zonal: put one in each AZ and route each AZ's private subnets to their own.`));
    const nRt = rtOf(n, nat.subnet)!;
    const nr = lookup(n, nRt, dest);
    if (!add("NAT subnet is public", !!nr && nr.target.startsWith("igw-") && n.igws[nr.target]?.vpc === sVpc, `The NAT gateway sits in ${label(n, nat.subnet)}, whose route table has no 0.0.0.0/0 route to an internet gateway. A NAT gateway must be in a public subnet.`)) return res(false);
    if (isV6(dest.ip)) return res(add(dest.label, false, "NAT gateways don't carry IPv6 traffic to the internet."));
    add("Internet gateway", true);
    add(dest.label, true);
    return res(replyIn(dest.ip));
  }
  if (t.startsWith("vpce-")) {
    const e = n.endpoints[t];
    if (!add(`Gateway endpoint (${e ? label(n, t) : t})`, !!e, "That endpoint no longer exists.")) return res(false);
    const okPolicy = e.policy === "full" || (dest.kind === "svc" && !!dest.bucket && e.policy.split(",").includes(dest.bucket));
    if (!add("Endpoint policy", okPolicy, `The endpoint policy doesn't allow access to ${dest.kind === "svc" && dest.bucket ? dest.bucket : "that resource"}.`)) return res(false);
    add(dest.label, true);
    return res(true);
  }
  if (t.startsWith("pcx-")) {
    const p = n.pcxs[t];
    if (!add(`Peering (${p ? label(n, t) : t})`, !!p && p.status === "Active", `Peering connection ${t} is ${p ? p.status.toLowerCase() : "missing"}. The accepter must accept the request.`)) return res(false);
    const peer = p.req === sVpc ? p.acc : p.acc === sVpc ? p.req : null;
    if (!add("Destination in peer VPC", !!peer && inCidr(dest.ip, n.vpcs[peer].cidr), `${dest.ip} isn't in the peer VPC. Peering isn't transitive: traffic can't pass through a peered VPC to reach a third network.`)) return res(false);
    if (!destInst) return res(add(dest.label, false, "Nothing answers at that address."));
    return res(toInstance(destInst[0], () => {
      const dRt = rtOf(n, destInst[1].subnet)!;
      const br = lookup(n, dRt, { kind: "ip", ip: s.ip, label: "" });
      return add(`Route back (${label(n, dRt)})`, !!br && br.target === t, `The peer's route table ${label(n, dRt)} has no route to ${n.vpcs[sVpc].cidr} through ${t}. Peering needs routes on both sides.`);
    }));
  }
  if (t.startsWith("tgw-")) {
    const att = Object.keys(n.tgwAtts).find((k) => n.tgwAtts[k].tgw === t && n.tgwAtts[k].vpc === sVpc);
    if (!add("Transit gateway attachment", !!att, `${label(n, sVpc)} has no attachment to ${label(n, t)}.`)) return res(false);
    const trt = Object.keys(n.tgwRts).find((k) => n.tgwRts[k].assoc.includes(att!));
    if (!add("TGW route table association", !!trt, `Attachment ${att} isn't associated with a transit gateway route table, so the transit gateway doesn't know where to send its traffic.`)) return res(false);
    const tr = tgwLookup(n, trt!, dest.ip);
    if (!add(`TGW route (${label(n, trt!)})`, !!tr, `Transit gateway route table ${label(n, trt!)} has no route to ${dest.ip}. Propagate the destination attachment or add a static route.`)) return res(false);
    if (tr!.startsWith("vpn-")) { add(n.onprem?.name ?? "Data center", true); return res(replyIn(dest.ip)); }
    const dVpc = n.tgwAtts[tr!].vpc;
    if (!destInst || n.subnets[destInst[1].subnet].vpc !== dVpc) return res(add(dest.label, false, "Nothing answers at that address."));
    return res(toInstance(destInst[0], () => {
      const dRt = rtOf(n, destInst[1].subnet)!;
      const br = lookup(n, dRt, { kind: "ip", ip: s.ip, label: "" });
      if (!add(`Route back (${label(n, dRt)})`, !!br && br.target === t, `${label(n, dRt)} has no route to ${n.vpcs[sVpc].cidr} through the transit gateway.`)) return false;
      const dTrt = Object.keys(n.tgwRts).find((k) => n.tgwRts[k].assoc.includes(tr!));
      return add("TGW return route", !!dTrt && tgwLookup(n, dTrt, s.ip) === att, `The destination attachment's route table has no route back to ${n.vpcs[sVpc].cidr}. Propagate ${label(n, sVpc)}'s attachment too.`);
    }));
  }
  if (t.startsWith("vgw-")) {
    const g = n.vgws[t];
    if (!add("Virtual private gateway", !!g && g.vpc === sVpc, `Virtual private gateway ${t} isn't attached to this VPC.`)) return res(false);
    const onp = n.onprem;
    if (onp?.dx === "Available") { add("Direct Connect", true); add(onp.name, true); return res(replyIn(dest.ip)); }
    const vpn = Object.entries(n.vpns).find(([, v]) => v.vgw === t);
    if (!add("VPN connection", !!vpn, onp?.dx === "Down" ? "Direct Connect is down and there's no VPN connection to fail over to." : "There's no VPN connection on this virtual private gateway.")) return res(false);
    const v = vpn![1];
    if (!add("VPN routes", v.routing === "Dynamic" || v.statics.some((c) => inCidr(dest.ip, c)), `The VPN connection uses static routing but has no static route for ${dest.ip}.`)) return res(false);
    add(`Tunnels UP (${label(n, v.cgw)})`, true);
    add(onp?.name ?? "Data center", true);
    return res(replyIn(dest.ip));
  }
  return res(add(`Target ${t}`, false, `The route target ${t} doesn't exist. The route is a blackhole.`));
}

export function tgwLookup(n: Net, trt: string, ip: string): string | null {
  const t = n.tgwRts[trt];
  const routes: { dest: string; att: string }[] = [...t.routes];
  for (const a of t.prop) {
    if (a.startsWith("vpn-")) { if (n.onprem) routes.push({ dest: n.onprem.cidr, att: a }); continue; }
    const att = n.tgwAtts[a];
    if (att) routes.push({ dest: n.vpcs[att.vpc].cidr, att: a });
  }
  let best: string | null = null, bb = -1;
  for (const r of routes) if (inCidr(ip, r.dest) && bits(r.dest) > bb) { best = r.att; bb = bits(r.dest); }
  return best;
}

export const internet: Dest = { kind: "ip", ip: "151.101.1.69", label: "Internet (updates server)" };
export const internet6: Dest = { kind: "ip", ip: "2600:9000:2a00::1", label: "Internet (IPv6)" };
export const toInst = (n: Net, id: string): Dest => ({ kind: "ip", ip: n.instances[id].ip, label: n.instances[id].name });

/** A short text summary of the network for Ask Mia. */
export function describeNet(n: Net) {
  const lines: string[] = [];
  for (const [id, r] of Object.entries(n.rts)) lines.push(`${r.name} (${id})${r.main ? " main" : ""}: ${r.routes.map((x) => `${x.dest}→${x.target}`).join(", ")}; subnets ${r.subnets.map((s) => n.subnets[s]?.name).join(", ") || "none"}`);
  for (const [id, s] of Object.entries(n.subnets)) lines.push(`subnet ${s.name} ${s.cidr} ${s.az}${s.autoIp ? " auto-public-IP" : ""} (${id})`);
  for (const [id, g] of Object.entries(n.sgs)) lines.push(`SG ${g.name} (${id}) in: ${g.in.map((r) => `${r.type} ${portOf(r)} from ${r.src}`).join("; ") || "none"}`);
  for (const [id, a] of Object.entries(n.acls)) lines.push(`NACL ${a.name} (${id})${a.def ? " default" : ""} in: ${a.in.map((r) => `${r.num} ${r.type} ${portOf(r)} ${r.cidr} ${r.act}`).join("; ")} | out: ${a.out.map((r) => `${r.num} ${r.type} ${portOf(r)} ${r.cidr} ${r.act}`).join("; ")}`);
  return lines.join("\n").slice(0, 1400);
}
