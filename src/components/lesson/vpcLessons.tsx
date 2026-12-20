"use client";

import { useState } from "react";
import { Actions, Btn, Card, Flash, Head, type Api, type LessonDef, type Mission, type TestResult } from "./engine";
import { NET_WIDE, NetScreen, netCrumbs } from "./NetConsole";
import { blankNet, describeNet, internet, internet6, lookup, rtOf, toInst, trace, type Dest, type Net } from "./net";

// The six networking lessons. Every mission builds its own starting network, grades the network after each saved
// change, and can trace connections through it.

const VPC = "vpc-0a1b2c3d4e5f60718";
const IGW = "igw-07a1b2c3d4e5f6a7b";
const USER = { kind: "ext" as const, ip: "198.51.100.20", label: "Customer" };
const ATTACKER = { kind: "ext" as const, ip: "203.0.113.7", label: "Attacker" };

function vpc(n: Net, id: string, name: string, cidr: string, ipv6?: string) { n.vpcs[id] = { name, cidr, ...(ipv6 ? { ipv6 } : {}) }; return id; }
function sub(n: Net, id: string, name: string, cidr: string, az: string, v = VPC, autoIp = false, ipv6?: string) { n.subnets[id] = { name, vpc: v, cidr, az, autoIp, ...(ipv6 ? { ipv6 } : {}) }; return id; }
function rt(n: Net, id: string, name: string, extra: [string, string][], subnets: string[], main = false, v = VPC) {
  n.rts[id] = { name, vpc: v, main, routes: [{ dest: n.vpcs[v].cidr, target: "local" }, ...(n.vpcs[v].ipv6 ? [{ dest: n.vpcs[v].ipv6!, target: "local" }] : []), ...extra.map(([dest, target]) => ({ dest, target }))], subnets, prop: [] };
  return id;
}
function defAcl(n: Net, v = VPC, id = "acl-0331c78b67948ac8a") {
  n.acls[id] = { name: "-", vpc: v, def: true, subnets: [], in: [{ num: 100, type: "All traffic", cidr: "0.0.0.0/0", act: "Allow" }, { num: 101, type: "All traffic", cidr: "::/0", act: "Allow" }], out: [{ num: 100, type: "All traffic", cidr: "0.0.0.0/0", act: "Allow" }, { num: 101, type: "All traffic", cidr: "::/0", act: "Allow" }] };
}
function sg(n: Net, id: string, name: string, desc: string, inRules: [type: string, src: string, port?: string][], v = VPC) {
  n.sgs[id] = { name, desc, vpc: v, in: inRules.map(([type, src, port], i) => ({ id: `sgr-0${id.slice(3, 9)}${i}`, type, src, ...(port ? { port } : {}) })), out: [{ id: `sgr-0${id.slice(3, 9)}o`, type: "All traffic", src: "0.0.0.0/0" }, { id: `sgr-0${id.slice(3, 9)}6`, type: "All traffic", src: "::/0" }] };
  return id;
}
/** Default ACLs list the subnets that have no custom ACL (for display only). */
function finish(n: Net) {
  for (const a of Object.values(n.acls)) if (a.def) a.subnets = Object.keys(n.subnets).filter((s) => n.subnets[s].vpc === a.vpc && !Object.values(n.acls).some((x) => !x.def && x.subnets.includes(s)));
  return n;
}
const inst = (n: Net, id: string, name: string, subnet: string, ip: string, sgs: string[], publicIp?: string, ipv6?: string) => { n.instances[id] = { name, subnet, ip, sgs, ...(publicIp ? { publicIp } : {}), ...(ipv6 ? { ipv6 } : {}) }; };
const T = (n: Net, src: Parameters<typeof trace>[1], dest: Dest, port: number, name: string, expect?: boolean) => trace(n, src, dest, { port, name, expect });
const hasRoute = (n: Net, rtId: string, dest: string, pref: string) => n.rts[rtId]?.routes.some((r) => r.dest === dest && r.target.startsWith(pref));
const clone = (n: Net): Net => JSON.parse(JSON.stringify(n));

/** A brand-new instance launched into a subnet: it gets a public IP only if the subnet auto-assigns one. */
function launched(n: Net, subnet: string): [Net, string] {
  const c = clone(n);
  const id = `test-${subnet}`;
  const base = c.subnets[subnet].cidr.split("/")[0].split(".");
  c.sgs["sg-test"] = { name: "launch-wizard-1", desc: "test", vpc: c.subnets[subnet].vpc, in: [], out: [{ id: "x", type: "All traffic", src: "0.0.0.0/0" }, { id: "y", type: "All traffic", src: "::/0" }] };
  inst(c, id, `new instance in ${c.subnets[subnet].name}`, subnet, `${base[0]}.${base[1]}.${base[2]}.50`, ["sg-test"], c.subnets[subnet].autoIp ? "54.80.12.34" : undefined);
  return [c, id];
}
const fromNew = (n: Net, subnet: string, expect?: boolean): TestResult => { const [c, id] = launched(n, subnet); return T(c, { kind: "inst", id }, internet, 443, `New instance in ${n.subnets[subnet].name} → internet`, expect); };

function def(id: string, nav: LessonDef<Net>["nav"], missions: Mission<Net>[], extra?: { Screen?: LessonDef<Net>["Screen"]; crumbs?: LessonDef<Net>["crumbs"] }): LessonDef<Net> {
  return { id, service: "VPC dashboard", nav, missions, Screen: extra?.Screen ?? NetScreen, crumbs: extra?.crumbs ?? netCrumbs, wide: NET_WIDE, describe: describeNet };
}
const NAV_CORE: [string, string][] = [["vpcs", "Your VPCs"], ["subnets", "Subnets"], ["rts", "Route tables"], ["igws", "Internet gateways"]];

// ---------- VPC-1 ----------

function emptyVpc() { const n = blankNet(); vpc(n, VPC, "northwind-prod", "10.0.0.0/16"); rt(n, "rtb-0main9f8e7d6c5b4a", "-", [], [], true); defAcl(n); return n; }
function fourSubnets(n: Net) {
  sub(n, "subnet-0pub1a", "public-a", "10.0.1.0/24", "us-east-1a"); sub(n, "subnet-0pub1b", "public-b", "10.0.2.0/24", "us-east-1b");
  sub(n, "subnet-0prv1a", "private-a", "10.0.11.0/24", "us-east-1a"); sub(n, "subnet-0prv1b", "private-b", "10.0.12.0/24", "us-east-1b");
  return n;
}

export const VPC1 = def("vpc-1", [["Virtual private cloud", [...NAV_CORE, ["instances", "Instances"]]], ["Security", [["acls", "Network ACLs"]]]], [
  {
    who: "Platform team · ticket NET-101",
    ticket: "VPC `northwind-prod` (10.0.0.0/16) is empty. Create four subnets: a **public** and a **private** subnet in **us-east-1a** and in **us-east-1b**. Name them with \"public\" or \"private\". Each needs room for at least **250** servers.",
    setup: emptyVpc, screen: "subnets",
    predict: { q: "How many IP addresses can you use in a /24 subnet?", opts: [["256", false], ["254", false], ["251", true]], right: "Right. A /24 has 256 addresses, and AWS reserves 5 in every subnet: network, VPC router, DNS, future use, and broadcast.", wrong: "Not quite. AWS reserves 5 addresses in every subnet, not 2." },
    tasks: ["Create at least four subnets in northwind-prod", "A public and a private subnet in both us-east-1a and us-east-1b", "Every subnet has at least 250 usable addresses"],
    grade: (n) => {
      const s = Object.values(n.subnets);
      const has = (re: RegExp, az: string) => s.some((x) => re.test(x.name) && x.az === az);
      const big = s.length > 0 && s.every((x) => 2 ** (32 - +x.cidr.split("/")[1]) - 5 >= 250);
      return { checks: [s.length >= 4, ["us-east-1a", "us-east-1b"].every((az) => has(/public/i, az) && has(/private/i, az)), big], msg: s.length && !big ? "A /25 gives 123 usable addresses. You need a /24 (251) or larger." : undefined };
    },
    see: "Four subnets across two Availability Zones, each with 251 usable addresses. Nothing is public yet: a subnet's name doesn't make it public, its route table does.",
    brk: { text: "A teammate tries to add `10.0.1.128/25` as a \"small extra subnet\".", button: "Try it", apply: (api) => api.setFlash({ kind: "bad", title: "The CIDR '10.0.1.128/25' conflicts with another subnet." }), result: "Subnets in a VPC can't overlap. 10.0.1.128/25 sits inside public-a (10.0.1.0/24). Plan CIDRs up front, and leave gaps for growth." },
    remember: ["Every subnet loses **5 addresses** to AWS: a /24 gives 251, a /28 (the smallest) gives 11.", "A subnet lives in **one Availability Zone**. Spread tiers across at least two AZs.", "Subnets can't overlap and must sit inside the VPC's CIDR (/16 to /28)."],
  },
  {
    who: "Platform team · ticket NET-102",
    ticket: "The web servers will run in **public-a** and **public-b**. New instances there must get a public IP and reach the internet. The private subnets must stay private.",
    setup: () => finish(fourSubnets(emptyVpc())), screen: "igws",
    predict: { q: "You create an internet gateway and attach it to the VPC. Is public-a public now?", opts: [["Yes, attaching the gateway is enough", false], ["No. Its route table needs 0.0.0.0/0 → the internet gateway, and instances need public IPs", true], ["No. You also need a NAT gateway", false]], right: "Right. A subnet is public because of its route table, and an instance needs a public IP to use the internet gateway.", wrong: "Not quite. Attaching the gateway does nothing until a route table points traffic at it." },
    tasks: ["Attach an internet gateway to northwind-prod", "public-a and public-b route 0.0.0.0/0 to it", "New instances in public subnets get a public IPv4 address", "Private subnets have no route to the internet gateway"],
    grade: (n) => {
      const igw = Object.keys(n.igws).find((k) => n.igws[k].vpc === VPC);
      const pub = ["subnet-0pub1a", "subnet-0pub1b"], prv = ["subnet-0prv1a", "subnet-0prv1b"];
      const routed = (s: string) => { const r = rtOf(n, s); return !!r && !!igw && hasRoute(n, r, "0.0.0.0/0", "igw-"); };
      return { checks: [!!igw, pub.every(routed), pub.every((s) => n.subnets[s].autoIp), prv.every((s) => !routed(s))], msg: prv.some(routed) ? "A private subnet now routes to the internet gateway. Did you add the route to the main route table? Subnets without an explicit association use it." : undefined };
    },
    tests: (n) => [fromNew(n, "subnet-0pub1a"), fromNew(n, "subnet-0pub1b"), fromNew(n, "subnet-0prv1a", false)],
    see: "Instances launched in public-a and public-b get a public IP and a route out through the internet gateway. private-a and private-b still have no way in or out.",
    brk: { text: "To let a database in private-a download patches, a teammate turns on auto-assign public IP for private-a and associates it with the public route table.", button: "Apply the change", apply: (api) => { const n = api.w; n.subnets["subnet-0prv1a"].autoIp = true; const pr = rtOf(n, "subnet-0pub1a"); if (pr && !n.rts[pr].main) { for (const r of Object.values(n.rts)) r.subnets = r.subnets.filter((s) => s !== "subnet-0prv1a"); n.rts[pr].subnets.push("subnet-0prv1a"); } }, result: "private-a is now a public subnet. Anything launched there gets a public address and a path from the internet. The right fix for outbound patching is a NAT gateway (lesson VPC-2)." },
    remember: ["A subnet is **public** when its route table sends 0.0.0.0/0 to an **attached internet gateway**. A VPC has at most one internet gateway.", "Instances also need a **public IPv4 address** (auto-assign on the subnet, or an Elastic IP). Auto-assign only applies to new instances.", "Keep the main route table private, and associate public subnets with a separate public route table."],
  },
  {
    who: "Security scan · finding SEC-77",
    ticket: "A script created subnets **db-a** and **db-b** without route table associations, and the scan says they have a route to the internet. Fix it without taking the website (public-a, public-b) offline.",
    setup: () => {
      const n = fourSubnets(emptyVpc());
      n.igws[IGW] = { name: "prod-igw", vpc: VPC };
      n.rts["rtb-0main9f8e7d6c5b4a"].routes.push({ dest: "0.0.0.0/0", target: IGW });
      rt(n, "rtb-0public1234abcd", "public-rt", [["0.0.0.0/0", IGW]], ["subnet-0pub1a"]);
      rt(n, "rtb-0private5678ef", "private-rt", [], ["subnet-0prv1a", "subnet-0prv1b"]);
      sub(n, "subnet-0db1a", "db-a", "10.0.21.0/24", "us-east-1a"); sub(n, "subnet-0db1b", "db-b", "10.0.22.0/24", "us-east-1b");
      n.subnets["subnet-0pub1a"].autoIp = n.subnets["subnet-0pub1b"].autoIp = true;
      n.subnets["subnet-0db1a"].autoIp = true;
      return finish(n);
    },
    screen: "rts",
    predict: { q: "Which route table does a subnet use when nobody associated it with one?", opts: [["None, so it has no routes", false], ["The VPC's main route table", true], ["The route table created most recently", false]], right: "Right. Subnets without an explicit association silently use the main route table, so an internet route there makes every new subnet public.", wrong: "Not quite. Every subnet uses a route table; without an explicit association it's the main one." },
    tasks: ["The main route table has no route to the internet gateway", "db-a and db-b can't reach the internet", "public-a and public-b still reach the internet"],
    grade: (n) => {
      const main = Object.keys(n.rts).find((k) => n.rts[k].main && n.rts[k].vpc === VPC)!;
      const t = [fromNew(n, "subnet-0db1a"), fromNew(n, "subnet-0db1b"), fromNew(n, "subnet-0pub1a"), fromNew(n, "subnet-0pub1b")];
      return { checks: [!hasRoute(n, main, "0.0.0.0/0", "igw-"), !t[0].ok && !t[1].ok, t[2].ok && t[3].ok], msg: t[2].ok && !t[3].ok ? "public-b went offline. It had no explicit association, so it was relying on the main route table too. Associate it with public-rt." : undefined };
    },
    tests: (n) => [fromNew(n, "subnet-0db1a", false), fromNew(n, "subnet-0db1b", false), fromNew(n, "subnet-0pub1a"), fromNew(n, "subnet-0pub1b")],
    see: "The main route table is private again, so any subnet created without an association starts private. Both public subnets are explicitly associated with public-rt.",
    brk: { text: "Someone \"tidies up\" by making public-rt the VPC's main route table.", button: "Apply the change", apply: (api) => { for (const r of Object.values(api.w.rts)) r.main = false; api.w.rts["rtb-0public1234abcd"].main = true; }, result: "db-a and db-b have no explicit association, so they now use public-rt and reach the internet again. Keep the main route table private." },
    remember: ["Subnets with **no explicit association** use the **main route table**.", "Keep the main route table private. Give public subnets an explicit association with a public route table.", "Route tables decide public vs private; a subnet's name means nothing to AWS."],
  },
]);

// ---------- VPC-2 ----------

function twoTier(): Net {
  const n = fourSubnets(emptyVpc());
  n.subnets["subnet-0prv1a"].name = "app-a"; n.subnets["subnet-0prv1b"].name = "app-b";
  n.igws[IGW] = { name: "prod-igw", vpc: VPC };
  rt(n, "rtb-0public1234abcd", "public-rt", [["0.0.0.0/0", IGW]], ["subnet-0pub1a", "subnet-0pub1b"]);
  rt(n, "rtb-0private5678ef", "private-rt", [], ["subnet-0prv1a", "subnet-0prv1b"]);
  n.subnets["subnet-0pub1a"].autoIp = n.subnets["subnet-0pub1b"].autoIp = true;
  sg(n, "sg-0b1c2d3e4f5a6b7c8", "app-sg", "App tier", [["Custom TCP", "10.0.0.0/16", "8080"]]);
  inst(n, "app1", "app-1", "subnet-0prv1a", "10.0.11.15", ["sg-0b1c2d3e4f5a6b7c8"]);
  inst(n, "app2", "app-2", "subnet-0prv1b", "10.0.12.31", ["sg-0b1c2d3e4f5a6b7c8"]);
  return finish(n);
}
const NAV2: LessonDef<Net>["nav"] = [["Virtual private cloud", [["vpcs", "Your VPCs"], ["subnets", "Subnets"], ["rts", "Route tables"], ["igws", "Internet gateways"], ["eigws", "Egress-only internet gateways"], ["nats", "NAT gateways"], ["instances", "Instances"]]]];
const natAvail = (n: Net, sub?: string) => Object.keys(n.nats).filter((k) => n.nats[k].state === "Available" && (!sub || n.nats[k].subnet === sub));
const isPublic = (n: Net, s: string) => { const r = rtOf(n, s); return !!r && hasRoute(n, r, "0.0.0.0/0", "igw-"); };

export const VPC2 = def("vpc-2", NAV2, [
  {
    who: "On-call page · INC-2041",
    ticket: "app-1 and app-2 run in private subnets with no public IPs, and the nightly patch job can't reach the internet. Give them outbound internet access. Nobody on the internet should be able to connect in.",
    setup: twoTier, screen: "nats",
    predict: { q: "Where does the NAT gateway go?", opts: [["In each private app subnet, next to the servers", false], ["In a public subnet, and the private route table points 0.0.0.0/0 at it", true], ["Anywhere in the VPC: it's a regional service", false]], right: "Right. The NAT gateway itself needs a route to the internet gateway, so it lives in a public subnet.", wrong: "Not quite. A NAT gateway forwards traffic to the internet gateway, so it must sit in a subnet that can reach it." },
    tasks: ["A NAT gateway in a public subnet", "private-rt sends 0.0.0.0/0 to the NAT gateway", "app-1 and app-2 reach the internet"],
    grade: (n) => {
      const good = natAvail(n).filter((k) => isPublic(n, n.nats[k].subnet));
      const t = [T(n, { kind: "inst", id: "app1" }, internet, 443, ""), T(n, { kind: "inst", id: "app2" }, internet, 443, "")];
      const r = lookup(n, "rtb-0private5678ef", internet);
      const bad = natAvail(n).find((k) => !isPublic(n, n.nats[k].subnet));
      return { checks: [good.length > 0, !!r && r.target.startsWith("nat-") && good.includes(r.target), t.every((x) => x.ok)], msg: bad && !good.length ? `${bad} is in ${n.subnets[n.nats[bad].subnet].name}, which has no route to the internet gateway. Create the NAT gateway in a public subnet.` : r?.target.startsWith("igw-") ? "The servers have no public IPs, so an internet gateway route can't work for them." : undefined };
    },
    tests: (n) => [T(n, { kind: "inst", id: "app1" }, internet, 443, "app-1 → internet"), T(n, { kind: "inst", id: "app2" }, internet, 443, "app-2 → internet")],
    see: "Both servers reach the internet through the NAT gateway, which translates their private addresses to its Elastic IP. Connections can't start from the internet.",
    brk: { text: "To cut the NAT bill, someone points private-rt's 0.0.0.0/0 route at the internet gateway.", button: "Apply the change", apply: (api) => { const r = api.w.rts["rtb-0private5678ef"].routes.find((x) => x.dest === "0.0.0.0/0"); if (r) r.target = IGW; }, result: "Patching fails. An internet gateway only works for instances with public IP addresses; private servers need NAT." },
    remember: ["A **NAT gateway** lets private instances start outbound IPv4 connections; nothing can connect in.", "It must sit in a **public subnet** and needs an **Elastic IP**.", "Charged per hour **and per GB processed**. Traffic to S3 or DynamoDB can skip it with a free gateway endpoint (VPC-4)."],
  },
  {
    who: "Incident review · PIR-19",
    ticket: "During last month's us-east-1a outage, **app-2 in us-east-1b** lost internet access too. Make each AZ independent so one AZ failing doesn't cut off the other.",
    setup: () => { const n = twoTier(); n.nats["nat-03f9a1c2b4d5e6f70"] = { name: "nat-a", subnet: "subnet-0pub1a", eip: "54.210.18.7", state: "Available" }; n.rts["rtb-0private5678ef"].routes.push({ dest: "0.0.0.0/0", target: "nat-03f9a1c2b4d5e6f70" }); return n; },
    screen: "nats",
    predict: { q: "Both app subnets route to one NAT gateway in us-east-1a. What happens when us-east-1a fails?", opts: [["Nothing. NAT gateways fail over across AZs automatically", false], ["app-2 in us-east-1b loses internet too, because the NAT gateway is zonal", true], ["Only inbound traffic is affected", false]], right: "Right. A NAT gateway is redundant within its AZ, not across AZs.", wrong: "Not quite. A NAT gateway lives in one AZ and doesn't move when that AZ fails." },
    tasks: ["A NAT gateway in a public subnet in each AZ", "app-b routes to the NAT gateway in us-east-1b", "app-2 keeps internet access when us-east-1a is down"],
    grade: (n) => {
      const inAz = (az: string) => natAvail(n).filter((k) => n.subnets[n.nats[k].subnet].az === az && isPublic(n, n.nats[k].subnet));
      const rb = rtOf(n, "subnet-0prv1b");
      const r = rb ? lookup(n, rb, internet) : null;
      const down = clone(n); down.azDown = "us-east-1a";
      return { checks: [inAz("us-east-1a").length > 0 && inAz("us-east-1b").length > 0, !!r && inAz("us-east-1b").includes(r.target), T(down, { kind: "inst", id: "app2" }, internet, 443, "").ok], msg: inAz("us-east-1b").length && r && !inAz("us-east-1b").includes(r.target) ? "The second NAT gateway exists, but app-b still uses private-rt, which points at nat-a. Give app-b its own route table." : undefined };
    },
    tests: (n) => { const down = clone(n); down.azDown = "us-east-1a"; return [T(n, { kind: "inst", id: "app1" }, internet, 443, "app-1 → internet"), T(n, { kind: "inst", id: "app2" }, internet, 443, "app-2 → internet"), T(down, { kind: "inst", id: "app2" }, internet, 443, "app-2 → internet (us-east-1a down)")]; },
    see: "Each AZ now has its own NAT gateway and its own private route table. If us-east-1a fails, us-east-1b carries on.",
    brk: { text: "Finance asks to delete the second NAT gateway to save about $32 a month.", button: "Delete it", apply: (api) => { const n = api.w; for (const k of natAvail(n)) if (n.subnets[n.nats[k].subnet].az === "us-east-1b") n.nats[k].state = "Deleted"; }, result: "app-b's route now points at a deleted NAT gateway: a blackhole. Routes don't fail over on their own. One NAT gateway per AZ is the price of AZ independence." },
    remember: ["NAT gateways are **zonal**. For high availability, put **one in each AZ** and route each AZ's private subnets to the NAT gateway in the same AZ.", "That needs **one private route table per AZ**.", "A route to a deleted NAT gateway becomes a **blackhole**."],
  },
  {
    who: "Partner integration · ticket INT-55",
    ticket: "app-1 must call a partner API that is **IPv6-only**. The VPC and app subnets already have IPv6. app-1 must not be reachable from the internet over IPv6.",
    setup: () => {
      const n = twoTier();
      n.vpcs[VPC].ipv6 = "2600:1f18:4a3::/56";
      n.subnets["subnet-0prv1a"].ipv6 = "2600:1f18:4a3:11::/64";
      n.instances.app1.ipv6 = "2600:1f18:4a3:11::15";
      n.nats["nat-03f9a1c2b4d5e6f70"] = { name: "nat-a", subnet: "subnet-0pub1a", eip: "54.210.18.7", state: "Available" };
      n.rts["rtb-0private5678ef"].routes.push({ dest: "2600:1f18:4a3::/56", target: "local" }, { dest: "0.0.0.0/0", target: "nat-03f9a1c2b4d5e6f70" });
      n.sgs["sg-0b1c2d3e4f5a6b7c8"].in.push({ id: "sgr-0v6", type: "HTTPS", src: "::/0" });
      return n;
    },
    screen: "eigws",
    predict: { q: "Why not send IPv6 traffic through the NAT gateway?", opts: [["NAT gateways are too slow for IPv6", false], ["IPv6 addresses are already public, and NAT gateways don't carry IPv6 to the internet. An egress-only internet gateway gives outbound-only IPv6", true], ["IPv6 doesn't need a gateway at all", false]], right: "Right. Every IPv6 address is globally unique, so there's nothing to translate. The egress-only internet gateway lets connections out and blocks connections in.", wrong: "Not quite. IPv6 addresses are public by design; what you need is a gateway that only allows connections started from inside." },
    tasks: ["Create an egress-only internet gateway for northwind-prod", "private-rt sends ::/0 to it", "app-1 reaches the IPv6 internet", "The internet can't connect to app-1 over IPv6"],
    grade: (n) => {
      const r = lookup(n, "rtb-0private5678ef", internet6);
      const out = T(n, { kind: "inst", id: "app1" }, internet6, 443, "");
      return { checks: [Object.values(n.eigws).some((e) => e.vpc === VPC), !!r && r.target.startsWith("eigw-"), out.ok, !(r && r.target.startsWith("igw-"))], msg: r?.target.startsWith("igw-") ? "That works outbound, but an internet gateway route also lets the internet connect in over IPv6." : undefined };
    },
    tests: (n) => {
      const r = lookup(n, "rtb-0private5678ef", internet6);
      const inbound: TestResult = { name: "Internet → app-1 over IPv6", expect: false, ok: !!r && r.target.startsWith("igw-"), hops: [{ label: "Internet (IPv6)", ok: true }, r?.target.startsWith("igw-") ? { label: "Internet gateway → app-1", ok: true } : { label: r?.target.startsWith("eigw-") ? "Egress-only gateway blocks inbound" : "No inbound path", ok: false, why: r?.target.startsWith("eigw-") ? "Egress-only internet gateways only allow connections started from inside the VPC." : "There's no route that lets the internet reach app-1 over IPv6." }] };
      return [T(n, { kind: "inst", id: "app1" }, internet6, 443, "app-1 → IPv6 partner API"), inbound];
    },
    see: "app-1 reaches the IPv6 partner API through the egress-only internet gateway. Connections started from the internet are dropped.",
    brk: { text: "Someone changes ::/0 on private-rt to point at the internet gateway, \"because it's simpler\".", button: "Apply the change", apply: (api) => { const r = api.w.rts["rtb-0private5678ef"].routes.find((x) => x.dest === "::/0"); if (r) r.target = IGW; else api.w.rts["rtb-0private5678ef"].routes.push({ dest: "::/0", target: IGW }); }, result: "app-1 is now reachable from the whole internet over IPv6 (its security group allows HTTPS from ::/0). With IPv6 there's no NAT to hide behind." },
    remember: ["**Egress-only internet gateway**: outbound-only for **IPv6** (the IPv6 equivalent of a NAT gateway), free, route **::/0** to it.", "NAT gateways handle **IPv4**. IPv6 addresses are public, so an internet gateway route makes instances reachable.", "Security groups still apply on top of any gateway."],
  },
]);

// ---------- VPC-3 ----------

const WEB_SG = "sg-0a7b8c9d0e1f2a3b4", APP_SG = "sg-0b1c2d3e4f5a6b7c8", DB_SG = "sg-0c9d8e7f6a5b4c3d2", PUB_ACL = "acl-0f2e3d4c5b6a79801", DB_ACL = "acl-0e5d6c7b8a9f01234";
function threeTier(m: number): Net {
  const n = emptyVpc();
  sub(n, "subnet-0pub1a", "public-a", "10.0.1.0/24", "us-east-1a", VPC, true); sub(n, "subnet-0app1a", "app-a", "10.0.2.0/24", "us-east-1a"); sub(n, "subnet-0db1a", "db-a", "10.0.3.0/24", "us-east-1a");
  n.igws[IGW] = { name: "prod-igw", vpc: VPC };
  rt(n, "rtb-0public1234abcd", "public-rt", [["0.0.0.0/0", IGW]], ["subnet-0pub1a"]);
  rt(n, "rtb-0private5678ef", "private-rt", [], ["subnet-0app1a", "subnet-0db1a"]);
  sg(n, "sg-0d4e1f2a3b4c5d6e7", "default", "default VPC security group", [["All traffic", "sg-0d4e1f2a3b4c5d6e7"]]);
  sg(n, WEB_SG, "web-sg", "Web tier", [["HTTPS", "0.0.0.0/0"]]);
  sg(n, APP_SG, "app-sg", "App tier", [["Custom TCP", WEB_SG, "8080"]]);
  sg(n, DB_SG, "db-sg", "Database tier", [["PostgreSQL", m === 4 ? APP_SG : "10.0.0.0/16"]]);
  n.acls[PUB_ACL] = { name: "public-nacl", vpc: VPC, def: false, subnets: ["subnet-0pub1a"], in: [{ num: 100, type: "HTTPS", cidr: "0.0.0.0/0", act: "Allow" }, ...(m >= 2 ? [{ num: 110, type: "Custom TCP", port: "1024-65535", cidr: "10.0.0.0/16", act: "Allow" as const }] : [])], out: m >= 2 ? [{ num: 100, type: "Custom TCP", port: "1024-65535", cidr: "0.0.0.0/0", act: "Allow" }] : [] };
  if (m === 4) n.acls[DB_ACL] = { name: "db-nacl", vpc: VPC, def: false, subnets: ["subnet-0db1a"], in: [], out: [] };
  inst(n, "web", "web-1", "subnet-0pub1a", "10.0.1.10", [WEB_SG], "54.88.10.20");
  inst(n, "app", "app-1", "subnet-0app1a", "10.0.2.15", [APP_SG]);
  inst(n, "db", "orders-db", "subnet-0db1a", "10.0.3.20", [DB_SG]);
  return finish(n);
}
const web443 = (n: Net, src = USER, expect?: boolean) => T(n, src, toInst(n, "web"), 443, `${src.label} → web-1 : 443`, expect);
const db5432 = (n: Net, from: "app" | "web", expect?: boolean) => T(n, { kind: "inst", id: from }, toInst(n, "db"), 5432, `${from === "app" ? "app-1" : "web-1"} → orders-db : 5432`, expect);

export const VPC3 = def("vpc-3", [["Virtual private cloud", [["vpcs", "Your VPCs"], ["subnets", "Subnets"], ["rts", "Route tables"], ["instances", "Instances"]]], ["Security", [["acls", "Network ACLs"], ["sgs", "Security groups"]]]], [
  {
    who: "On-call page · INC-4471",
    ticket: "After the security team added a custom network ACL (`public-nacl`) to the public subnet, nobody can load the website over HTTPS. `web-sg` allows HTTPS from anywhere. Fix it without opening anything you don't need.",
    setup: () => threeTier(1), screen: "acls",
    predict: { q: "web-sg has no rule that allows the HTTPS responses back out. Is that the problem?", opts: [["Yes. Add an outbound HTTPS rule to web-sg", false], ["No. Security groups are stateful, but network ACLs aren't: the NACL must allow the replies", true], ["No. The internet gateway is blocking the replies", false]], right: "Right. A security group remembers the connection and lets the reply out. A network ACL checks every packet both ways, and this one has no outbound rules at all.", wrong: "Not quite. Security groups automatically allow replies to allowed requests. Look at what checks traffic in both directions." },
    tasks: ["Customers get HTTPS responses", "Don't change web-sg", "Keep the NACL's outbound rule as narrow as replies need"],
    grade: (n) => { const ok = web443(n).ok; const wide = n.acls[PUB_ACL].out.some((r) => r.act === "Allow" && r.type === "All traffic"); return { checks: [ok, JSON.stringify(n.sgs[WEB_SG]) === JSON.stringify(threeTier(1).sgs[WEB_SG]), ok && !wide], msg: ok && wide ? "It works, but \"All traffic\" outbound is wider than needed. Replies only need the ephemeral ports 1024–65535." : undefined }; },
    tests: (n) => [web443(n)],
    see: "Customers load the site again. The request comes in on 443, and the reply goes out to the customer's random ephemeral port.",
    brk: { text: "Someone \"tightens\" public-nacl: the outbound rule becomes HTTPS (443) only, \"because the site only uses 443\".", button: "Apply the change", apply: (api) => { api.w.acls[PUB_ACL].out = [{ num: 100, type: "HTTPS", cidr: "0.0.0.0/0", act: "Allow" }]; }, result: "The site is down again. The server replies **from** port 443 **to** the customer's ephemeral port (here 51544). Outbound NACL rules need the ephemeral range 1024–65535." },
    remember: ["**Security groups are stateful**: replies to allowed traffic are allowed automatically.", "**Network ACLs are stateless**: allow the request on one side and the reply on the other.", "Replies go to the client's **ephemeral ports (1024–65535)**, so outbound NACL rules must allow that range."],
  },
  {
    who: "Security team · SEC-912",
    ticket: "One IP address, `203.0.113.7`, is hammering the login page. Block it at the subnet edge. Everyone else must still reach the site.",
    setup: () => threeTier(2), screen: "acls",
    predict: { q: "Where can you write a rule that **denies** one IP address?", opts: [["In web-sg: add a deny rule for 203.0.113.7/32", false], ["In the network ACL: a Deny rule numbered lower than the Allow rule", true], ["In either. Both support allow and deny rules", false]], right: "Right. Security groups only have allow rules. Network ACLs have Allow and Deny, checked from the lowest number up; the first match wins.", wrong: "Not quite. Look at the edit pages: one of them has no Allow/Deny column." },
    tasks: ["The attacker is blocked", "Customers still load the site"],
    grade: (n) => { const a = !web443(n, ATTACKER).ok, u = web443(n).ok; const late = n.acls[PUB_ACL].in.find((r) => r.act === "Deny" && r.cidr.startsWith("203.0.113") && r.num > 100); return { checks: [a, u], msg: late && !a ? `Your Deny rule is number ${late.num}, but rule 100 (Allow HTTPS from 0.0.0.0/0) matches first. Network ACLs stop at the first matching rule.` : undefined }; },
    tests: (n) => [web443(n, ATTACKER, false), web443(n)],
    see: "The attacker's packets are dropped at the subnet edge by the Deny rule, before rule 100 can allow them.",
    brk: { text: "A teammate moves the block to the NACL's **outbound** rules instead, as rule 90.", button: "Apply the change", apply: (api) => { const a = api.w.acls[PUB_ACL]; a.in = a.in.filter((r) => !r.cidr.startsWith("203.0.113")); a.out.push({ num: 90, type: "All traffic", cidr: "203.0.113.7/32", act: "Deny" }); }, result: "The attacker's requests still reach the server and use its CPU; only the replies are dropped. Block unwanted sources on **inbound** rules." },
    remember: ["Security groups have **allow rules only**. To deny a specific IP, use a network ACL (or AWS WAF for HTTP).", "NACL rules are checked **from the lowest number up**, and the first match wins. Put Deny rules before broader Allow rules.", "Every NACL ends with the **\\*** rule, which denies anything not matched."],
  },
  {
    who: "Audit finding · AUD-58",
    ticket: "`db-sg` allows PostgreSQL from the whole VPC (10.0.0.0/16), so even the web servers could connect to the database. Only the app servers should, including any new ones Auto Scaling launches in other subnets.",
    setup: () => threeTier(3), screen: "sgs",
    predict: { q: "What's the most robust way to say \"only the app servers\" in db-sg?", opts: [["Allow 10.0.2.0/24, the app subnet", false], ["Allow traffic whose source is the security group app-sg", true], ["Allow each app server's private IP as a /32", false]], right: "Right. A security group can reference another security group: any instance with app-sg attached is allowed, wherever it runs.", wrong: "That works today, but breaks when the app tier scales into another subnet or IPs change. Security groups can reference other security groups." },
    tasks: ["app-1 can reach orders-db on 5432", "web-1 can't reach orders-db", "Use a security group reference, not a CIDR"],
    grade: (n) => { const a = db5432(n, "app").ok, w = !db5432(n, "web").ok; const ref = n.sgs[DB_SG].in.some((r) => r.src === APP_SG); return { checks: [a, w, ref], msg: a && w && !ref ? "It works today, but a CIDR breaks when the app tier scales into another subnet. Reference app-sg instead." : undefined }; },
    tests: (n) => [db5432(n, "app"), db5432(n, "web", false)],
    see: "Any instance with app-sg can reach the database on 5432; nothing else can, whatever its IP.",
    brk: { text: "Someone adds a second db-sg rule: PostgreSQL from Anywhere-IPv4 (0.0.0.0/0), \"just for a quick test\".", button: "Apply the change", apply: (api) => { api.w.sgs[DB_SG].in.push({ id: "sgr-0tmp", type: "PostgreSQL", src: "0.0.0.0/0" }); }, result: "Now every source can reach the database, including web-1. Security group rules only add access: the most permissive rule wins." },
    remember: ["A security group rule can use **another security group as its source**: any instance with that group is allowed, whatever its IP or subnet.", "Security group rules are **additive**: the most permissive rule wins.", "Across an inter-Region peering connection you can't reference the peer's security groups; use CIDR ranges."],
  },
  {
    who: "Change ticket · CHG-207",
    ticket: "A teammate created a custom network ACL `db-nacl` and associated it with the database subnet. Now the app can't reach the database at all. Make db-nacl allow only PostgreSQL from the app subnet (10.0.2.0/24), plus the replies.",
    setup: () => threeTier(4), screen: "acls",
    predict: { q: "What does a brand-new custom network ACL allow by default?", opts: [["Everything, like the default network ACL", false], ["Nothing. Only the * rule that denies all traffic", true], ["All traffic inside the VPC", false]], right: "Right. The VPC's default network ACL allows everything, but a custom one starts with only the * Deny rule in each direction.", wrong: "Not quite. Only the default network ACL allows all traffic. A new custom one denies everything." },
    tasks: ["app-1 can reach orders-db on 5432", "Inbound allows only 5432 from 10.0.2.0/24", "Outbound allows the replies to 10.0.2.0/24"],
    grade: (n) => { const a = db5432(n, "app").ok; const A = n.acls[DB_ACL]; const inOk = A.in.filter((r) => r.act === "Allow").every((r) => portOf2(r) === "5432" && r.cidr === "10.0.2.0/24"); const outOk = A.out.some((r) => r.act === "Allow" && r.cidr === "10.0.2.0/24"); return { checks: [a, a && inOk, outOk] }; },
    tests: (n) => [db5432(n, "app"), db5432(n, "web", false)],
    see: "db-nacl lets in PostgreSQL from the app subnet only, and lets the replies back out to the app subnet's ephemeral ports.",
    brk: { text: "A teammate tries to tighten db-nacl by typing `sg-0b1c2d3e4f5a6b7c8` (app-sg) as the inbound source.", button: "Try it", apply: (api) => { api.go("acls", { sel: DB_ACL }); api.setFlash({ kind: "bad", title: "Network ACL rules take a CIDR block, not a security group." }); }, result: "The console refuses it: **network ACL rules only take CIDR blocks**. Only security groups can reference other security groups." },
    remember: ["The **default** NACL allows all traffic. A **new custom** NACL denies everything until you add rules.", "Each subnet is associated with exactly one NACL. A NACL can serve many subnets.", "NACLs work at the **subnet** level; security groups at the **instance (ENI)** level."],
  },
]);
function portOf2(r: { type: string; port?: string }) { return r.type === "PostgreSQL" ? "5432" : r.type === "Custom TCP" ? (r.port ?? "").trim() : ""; }

// ---------- VPC-4 ----------

const S3 = (bucket: string): Dest => ({ kind: "svc", svc: "s3", ip: "52.217.13.70", label: `Amazon S3 (${bucket})`, bucket });
const SQS: Dest = { kind: "svc", svc: "sqs", ip: "52.46.130.10", label: "Amazon SQS" };
function privApp(nat = true): Net {
  const n = twoTier();
  if (nat) { n.nats["nat-03f9a1c2b4d5e6f70"] = { name: "nat-a", subnet: "subnet-0pub1a", eip: "54.210.18.7", state: "Available" }; n.rts["rtb-0private5678ef"].routes.push({ dest: "0.0.0.0/0", target: "nat-03f9a1c2b4d5e6f70" }); }
  return n;
}
const NAV4: LessonDef<Net>["nav"] = [["Virtual private cloud", [["vpcs", "Your VPCs"], ["subnets", "Subnets"], ["rts", "Route tables"], ["nats", "NAT gateways"], ["instances", "Instances"]]], ["PrivateLink and Lattice", [["endpoints", "Endpoints"]]], ["Security", [["sgs", "Security groups"]]]];
const s3Path = (n: Net) => lookup(n, "rtb-0private5678ef", S3("northwind-exports"));

function BucketPolicy({ api }: { api: Api<Net> }) {
  const ep = Object.keys(api.w.endpoints).find((k) => api.w.endpoints[k].service.endsWith("s3")) ?? "vpce-1a2b3c4d";
  const [text, setText] = useState(api.w.bucketPolicy ?? "");
  const [err, setErr] = useState("");
  const example = JSON.stringify({ Version: "2012-10-17", Statement: [{ Sid: "Access-to-specific-VPCE-only", Effect: "Deny", Principal: "*", Action: "s3:*", Resource: ["arn:aws:s3:::northwind-exports", "arn:aws:s3:::northwind-exports/*"], Condition: { StringNotEquals: { "aws:SourceVpce": "vpce-EXAMPLE" } } }] }, null, 2);
  return (
    <>
      <Head title="Edit bucket policy" desc="northwind-exports · The bucket policy, written in JSON, provides access to the objects stored in the bucket. Bucket policies don't apply to objects owned by other accounts." />
      <Card title="Bucket ARN"><code>arn:aws:s3:::northwind-exports</code></Card>
      <Card title="Policy" actions={<><Btn kind="sec" onClick={() => setText(example)}>Policy examples</Btn><Btn kind="sec">Policy generator</Btn></>}>
        <textarea className="inp" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} placeholder="{ }" />
        <div className="hint">Your endpoint ID: <code>{ep}</code></div>
      </Card>
      {err && <Flash kind="bad" title="Policy has invalid JSON">{err}</Flash>}
      <Actions><Btn kind="txt" onClick={() => api.go("endpoints")}>Cancel</Btn><Btn onClick={() => {
        try { JSON.parse(text || "{}"); } catch (e) { setErr((e as Error).message); return; }
        api.commit((w) => { w.bucketPolicy = text; }, { kind: "ok", title: "Successfully edited bucket policy." }, "bucket-policy");
      }}>Save changes</Btn></Actions>
    </>
  );
}
/** Does the bucket policy deny requests that don't come through endpoint `ep`? */
function denyOutsideVpce(policy: string | undefined, ep: string) {
  try {
    const p = JSON.parse(policy ?? "");
    return (Array.isArray(p.Statement) ? p.Statement : [p.Statement]).some((s: { Effect?: string; Condition?: Record<string, Record<string, string | string[]>> }) =>
      s.Effect === "Deny" && Object.entries(s.Condition ?? {}).some(([op, kv]) => /^StringNotEquals/.test(op) && [kv["aws:SourceVpce"] ?? kv["aws:sourceVpce"]].flat().includes(ep)));
  } catch { return false; }
}

export const VPC4 = def("vpc-4", [...NAV4, ["Amazon S3", [["bucket-policy", "Bucket policy: northwind-exports"]]]], [
  {
    who: "Finance ticket · FIN-240",
    ticket: "The nightly export uploads about **4 TB** from app-1 to S3 bucket `northwind-exports`, all through the NAT gateway at $0.045/GB (~$180 a night). Keep S3 traffic off the NAT gateway. The servers still need the internet for patches.",
    setup: () => privApp(), screen: "endpoints",
    predict: { q: "Which endpoint should you use for S3 traffic from inside the VPC, at the lowest cost?", opts: [["An interface endpoint (PrivateLink) for S3", false], ["A gateway endpoint for S3: it adds a route and costs nothing", true], ["A second NAT gateway in the other AZ", false]], right: "Right. Gateway endpoints exist for S3 and DynamoDB only, and they're free. They work by adding a prefix-list route to your route tables.", wrong: "An interface endpoint works, but it costs per hour and per GB. For S3 inside the VPC, the gateway endpoint is free." },
    tasks: ["Create a gateway endpoint for S3", "Associate it with the private route table", "app-1's S3 traffic uses the endpoint, not the NAT gateway", "app-1 still reaches the internet for patches"],
    grade: (n) => { const gw = Object.values(n.endpoints).find((e) => e.type === "Gateway" && e.service.endsWith("s3")); const p = s3Path(n); const iface = Object.values(n.endpoints).some((e) => e.type === "Interface" && e.service.endsWith("s3")); return { checks: [!!gw, !!gw && gw.rts.includes("rtb-0private5678ef"), !!p && p.target.startsWith("vpce-"), T(n, { kind: "inst", id: "app1" }, internet, 443, "").ok], msg: gw && !gw.rts.includes("rtb-0private5678ef") ? "The endpoint exists, but the app servers' route table (private-rt) doesn't have its route." : iface && !gw ? "An interface endpoint for S3 costs per hour and per GB. The free gateway endpoint does the job here." : undefined }; },
    tests: (n) => [T(n, { kind: "inst", id: "app1" }, S3("northwind-exports"), 443, "app-1 → S3"), T(n, { kind: "inst", id: "app1" }, internet, 443, "app-1 → internet (patches)")],
    see: "S3 traffic now matches the endpoint's prefix-list route (pl-63a5400a), which is more specific than 0.0.0.0/0, so it skips the NAT gateway. About $180 a night saved.",
    brk: { text: "Someone \"cleans up\" the endpoint so it's associated with public-rt only.", button: "Apply the change", apply: (api) => { const n = api.w; n.rts["rtb-0private5678ef"].routes = n.rts["rtb-0private5678ef"].routes.filter((r) => !r.dest.startsWith("pl-")); for (const e of Object.values(n.endpoints)) e.rts = e.rts.filter((r) => r !== "rtb-0private5678ef"); }, result: "The export goes back through the NAT gateway, and the bill comes back. A gateway endpoint only helps subnets whose route table has its route." },
    remember: ["**Gateway endpoints**: S3 and DynamoDB only, **free**, work through a **prefix-list route** in chosen route tables; same Region only.", "**Interface endpoints** (PrivateLink): most services (and S3 too), an ENI per subnet, charged per hour and per GB, reachable from on-premises.", "The prefix-list route is more specific than 0.0.0.0/0, so it wins over the NAT route."],
  },
  {
    who: "Compliance ticket · CMP-31",
    ticket: "Compliance removed the NAT gateway: the app subnets must have **no internet path**. app-1 still needs to call **Amazon SQS** at its normal endpoint name. Endpoint security group `endpoint-sg` already exists.",
    setup: () => { const n = privApp(false); sg(n, "sg-0e7f8a9b0c1d2e3f4", "endpoint-sg", "For interface endpoints", []); return n; },
    screen: "endpoints",
    predict: { q: "The interface endpoint's network interfaces have a security group. What must it allow?", opts: [["Outbound 443 to SQS", false], ["Inbound HTTPS 443 from the app servers", true], ["Nothing: endpoints ignore security groups", false]], right: "Right. To the endpoint, the app servers are clients connecting in on 443.", wrong: "Not quite. The endpoint's ENIs receive the connections, so their security group needs an inbound rule." },
    tasks: ["Create an interface endpoint for SQS in the app subnets", "Private DNS names are enabled", "The endpoint's security group allows HTTPS from the app servers", "app-1 reaches SQS privately"],
    grade: (n) => { const e = Object.values(n.endpoints).find((x) => x.type === "Interface" && x.service.endsWith("sqs")); const t = T(n, { kind: "inst", id: "app1" }, SQS, 443, ""); return { checks: [!!e && e.subnets.some((s) => /app/.test(n.subnets[s].name)), !!e?.privateDns, !!e && t.hops.every((h) => !/Endpoint SG/.test(h.label) || h.ok) && t.hops.some((h) => /Endpoint SG/.test(h.label)), t.ok] }; },
    tests: (n) => [T(n, { kind: "inst", id: "app1" }, SQS, 443, "app-1 → SQS (sqs.us-east-1.amazonaws.com)")],
    see: "With private DNS on, sqs.us-east-1.amazonaws.com resolves to the endpoint's private IPs inside the VPC, so app-1 reaches SQS with no internet path and no code change.",
    brk: { text: "Someone turns off private DNS on the endpoint \"to avoid DNS conflicts\".", button: "Apply the change", apply: (api) => { for (const e of Object.values(api.w.endpoints)) if (e.service.endsWith("sqs")) e.privateDns = false; }, result: "The default name now resolves to SQS's public IPs, and with no NAT gateway the calls time out. Without private DNS, apps must use the endpoint-specific DNS name." },
    remember: ["**Interface endpoints** put ENIs with private IPs in your subnets. Their **security group must allow 443 inbound** from clients.", "**Private DNS** makes the normal service name resolve to the endpoint, so code doesn't change.", "Choose one subnet per AZ for availability."],
  },
  {
    who: "Data loss prevention · DLP-8",
    ticket: "App servers must reach **only** `northwind-exports` through the S3 endpoint (no personal buckets), and `northwind-exports` must **reject requests that don't come through the endpoint**.",
    setup: () => { const n = privApp(); const ep = "vpce-0c1d2e3f4a5b6c7d8"; n.endpoints[ep] = { name: "s3-gw", vpc: VPC, service: "com.amazonaws.us-east-1.s3", type: "Gateway", rts: ["rtb-0private5678ef"], subnets: [], sgs: [], privateDns: false, policy: "full" }; n.rts["rtb-0private5678ef"].routes.push({ dest: "pl-63a5400a", target: ep }); return n; },
    screen: "endpoints",
    predict: { q: "Which control stops app servers from copying data to someone else's bucket through the endpoint?", opts: [["The bucket policy on northwind-exports", false], ["The VPC endpoint policy", true], ["A security group rule", false]], right: "Right. The endpoint policy limits what can be reached through the endpoint. The bucket policy controls who can reach your bucket. You need both.", wrong: "Not quite. Your bucket policy can't control access to someone else's bucket. The endpoint policy filters what goes through the endpoint." },
    tasks: ["The endpoint policy allows only northwind-exports", "app-1 can still reach northwind-exports", "app-1 can't reach other buckets through the endpoint", "The bucket policy denies requests not from the endpoint (aws:SourceVpce)"],
    grade: (n) => { const e = n.endpoints["vpce-0c1d2e3f4a5b6c7d8"]; const ok = T(n, { kind: "inst", id: "app1" }, S3("northwind-exports"), 443, "").ok; const other = T(n, { kind: "inst", id: "app1" }, S3("personal-dropbox-2231"), 443, "").ok; return { checks: [!!e && e.policy !== "full" && e.policy.split(",").every((b) => b === "northwind-exports"), ok, !other, denyOutsideVpce(n.bucketPolicy, "vpce-0c1d2e3f4a5b6c7d8")], msg: n.bucketPolicy && !denyOutsideVpce(n.bucketPolicy, "vpce-0c1d2e3f4a5b6c7d8") ? "The bucket policy needs a Deny statement with StringNotEquals on aws:SourceVpce set to your endpoint ID." : undefined }; },
    tests: (n) => {
      const outside: TestResult = { name: "Laptop on the internet → northwind-exports", expect: false, ok: !denyOutsideVpce(n.bucketPolicy, "vpce-0c1d2e3f4a5b6c7d8"), hops: [{ label: "Internet", ok: true }, denyOutsideVpce(n.bucketPolicy, "vpce-0c1d2e3f4a5b6c7d8") ? { label: "Bucket policy: explicit Deny", ok: false, why: "The request didn't come through vpce-0c1d2e3f4a5b6c7d8, so the bucket policy denies it." } : { label: "Bucket policy allows", ok: true }] };
      return [T(n, { kind: "inst", id: "app1" }, S3("northwind-exports"), 443, "app-1 → northwind-exports"), T(n, { kind: "inst", id: "app1" }, S3("personal-dropbox-2231"), 443, "app-1 → personal-dropbox-2231", false), outside];
    },
    see: "Traffic through the endpoint can only reach northwind-exports, and northwind-exports refuses anything that didn't come through the endpoint.",
    brk: { text: "To unblock a developer, someone sets the endpoint policy back to Full access.", button: "Apply the change", apply: (api) => { api.w.endpoints["vpce-0c1d2e3f4a5b6c7d8"].policy = "full"; }, result: "The app servers can now copy data to any bucket in the world through the endpoint. The bucket policy only protects your bucket, not where your data can go." },
    remember: ["**Endpoint policy**: what can be reached **through** the endpoint (which buckets, which actions).", "**Bucket policy** with `aws:SourceVpce` (or `aws:SourceVpc`): which network paths can reach **your** bucket.", "Data perimeter questions usually need both."],
  },
], {
  Screen: ({ api }) => (api.screen === "bucket-policy" ? <BucketPolicy key="bp" api={api} /> : <NetScreen api={api} />),
  crumbs: (api) => (api.screen === "bucket-policy" ? ["Amazon S3", "Buckets", "northwind-exports", "Edit bucket policy"] : netCrumbs(api)),
});

// ---------- VPC-5 ----------

const SHOP = "vpc-0aa11shop000000001", ANA = "vpc-0bb22analytics0002", SHARED = "vpc-0cc33shared000003", LEGACY = "vpc-0dd44legacy000004";
function manyVpcs(): Net {
  const n = blankNet();
  const add = (v: string, name: string, cidr: string, s: string, rtid: string, acl: string, sgId: string, ip: string, iname: string, iid: string) => {
    vpc(n, v, name, cidr); sub(n, s, `${name}-a`, cidr.replace(/\.0\.0\/\d+$/, ".1.0/24").replace(/\.128\.0\/20$/, ".129.0/24"), "us-east-1a", v); rt(n, rtid, `${name}-rt`, [], [s], true, v); defAcl(n, v, acl);
    sg(n, sgId, `${name}-sg`, `${name} servers`, [["All TCP", "10.0.0.0/8"]], v); inst(n, iid, iname, s, ip, [sgId]);
  };
  add(SHOP, "shop", "10.0.0.0/16", "subnet-0shop1", "rtb-0shop1", "acl-0shop1", "sg-0shop1", "10.0.1.10", "app-1", "app");
  add(ANA, "analytics", "10.1.0.0/16", "subnet-0ana1", "rtb-0ana1", "acl-0ana1", "sg-0ana1", "10.1.1.10", "etl-1", "etl");
  add(SHARED, "shared", "10.2.0.0/16", "subnet-0shr1", "rtb-0shr1", "acl-0shr1", "sg-0shr1", "10.2.1.10", "tools-1", "tools");
  vpc(n, LEGACY, "legacy", "10.0.128.0/20");
  return finish(n);
}
const NAV5: LessonDef<Net>["nav"] = [["Virtual private cloud", [["vpcs", "Your VPCs"], ["subnets", "Subnets"], ["rts", "Route tables"], ["pcx", "Peering connections"], ["instances", "Instances"]]], ["Transit gateways", [["tgws", "Transit gateways"], ["tgw-atts", "Transit gateway attachments"], ["tgw-rts", "Transit gateway route tables"]]]];
const conn = (n: Net, a: string, b: string, expect?: boolean) => T(n, { kind: "inst", id: a }, toInst(n, b), 5432, `${n.instances[a].name} → ${n.instances[b].name} : 5432`, expect);
const peer = (n: Net, id: string, req: string, acc: string, routes = true) => { n.pcxs[id] = { name: `${n.vpcs[req].name}-${n.vpcs[acc].name}`, req, acc, status: "Active" }; if (routes) { n.rts[`rtb-0${n.vpcs[req].name === "shop" ? "shop" : n.vpcs[req].name === "analytics" ? "ana" : "shr"}1`].routes.push({ dest: n.vpcs[acc].cidr, target: id }); n.rts[`rtb-0${n.vpcs[acc].name === "shop" ? "shop" : n.vpcs[acc].name === "analytics" ? "ana" : "shr"}1`].routes.push({ dest: n.vpcs[req].cidr, target: id }); } };

export const VPC5 = def("vpc-5", NAV5, [
  {
    who: "Analytics team · ticket DATA-14",
    ticket: "etl-1 in VPC **analytics** (10.1.0.0/16) needs to read the orders database replica on app-1 in VPC **shop** (10.0.0.0/16), port 5432. Connect the two VPCs privately.",
    setup: manyVpcs, screen: "pcx",
    predict: { q: "You create a peering connection and the other side accepts it. Can the VPCs talk now?", opts: [["Yes, peering connects them right away", false], ["No. Each VPC's route table needs a route to the other VPC's CIDR through the peering connection", true], ["No. You also need an internet gateway", false]], right: "Right. Accepting creates the link; routes on both sides send traffic over it.", wrong: "Not quite. Peering doesn't add routes for you." },
    tasks: ["An active peering connection between shop and analytics", "shop routes 10.1.0.0/16 to it", "analytics routes 10.0.0.0/16 to it", "etl-1 reaches app-1 on 5432"],
    grade: (n) => { const p = Object.keys(n.pcxs).find((k) => n.pcxs[k].status === "Active" && [n.pcxs[k].req, n.pcxs[k].acc].sort().join() === [SHOP, ANA].sort().join()); return { checks: [!!p, !!p && hasRoute(n, "rtb-0shop1", "10.1.0.0/16", p), !!p && hasRoute(n, "rtb-0ana1", "10.0.0.0/16", p), conn(n, "etl", "app").ok] }; },
    tests: (n) => [conn(n, "etl", "app")],
    see: "Traffic between shop and analytics now stays on the AWS network over the peering connection, with routes on both sides.",
    brk: { text: "The team wants to peer shop with the **legacy** VPC (10.0.128.0/20) too.", button: "Try it", apply: (api) => { api.go("pcx"); api.setFlash({ kind: "bad", title: "The CIDR '10.0.128.0/20' of the accepter VPC overlaps with the CIDR '10.0.0.0/16' of the requester VPC.", body: "VPCs with overlapping CIDR blocks can't be peered." }); }, result: "VPCs with **overlapping CIDRs can't be peered**. Plan non-overlapping ranges across every VPC and the data center." },
    remember: ["Peering: **request → accept → routes on both sides**.", "No **overlapping CIDRs**. Works across accounts and Regions.", "Security groups can reference peer security groups only within the same Region."],
  },
  {
    who: "Shop team · ticket SHOP-77",
    ticket: "app-1 in **shop** must reach tools-1 in **shared** (10.2.0.0/16) on 5432. shop is peered with analytics, and analytics is peered with shared. Someone added a route in shop for 10.2.0.0/16 through the shop–analytics peering, and it doesn't work.",
    setup: () => { const n = manyVpcs(); peer(n, "pcx-0sa1", SHOP, ANA); peer(n, "pcx-0as2", ANA, SHARED); n.rts["rtb-0shop1"].routes.push({ dest: "10.2.0.0/16", target: "pcx-0sa1" }); return n; },
    screen: "pcx",
    predict: { q: "Why doesn't the route through analytics work?", opts: [["The route needs a higher priority", false], ["Peering isn't transitive: traffic can't pass through one peered VPC to reach another", true], ["Analytics' security group blocks it", false]], right: "Right. A peering connection only carries traffic between its two VPCs.", wrong: "Not quite. It's not about priority or security groups; peering itself won't forward traffic onward." },
    tasks: ["app-1 reaches tools-1 on 5432", "Without sending traffic through analytics"],
    grade: (n) => { const t = conn(n, "app", "tools"); const via = lookup(n, "rtb-0shop1", toInst(n, "tools")); return { checks: [t.ok, !!via && via.target !== "pcx-0sa1"] }; },
    tests: (n) => [conn(n, "app", "tools"), conn(n, "app", "etl")],
    see: "shop and shared now have their own peering connection and routes. Three VPCs need three peerings for full connectivity; ten would need 45.",
    brk: { text: "To \"simplify\", someone deletes the direct shop–shared peering and points shop's route back through analytics.", button: "Apply the change", apply: (api) => { const n = api.w; for (const [k, p] of Object.entries(n.pcxs)) if ([p.req, p.acc].sort().join() === [SHOP, SHARED].sort().join()) delete n.pcxs[k]; for (const r of n.rts["rtb-0shop1"].routes) if (r.dest === "10.2.0.0/16") r.target = "pcx-0sa1"; }, result: "Broken again. Peering is never transitive. When the mesh grows, use a Transit Gateway (next mission)." },
    remember: ["**Peering isn't transitive**: A↔B and B↔C doesn't give A↔C.", "Full mesh of N VPCs needs **N(N−1)/2** peerings.", "Peering also doesn't let a VPC use the other's internet gateway, NAT gateway, VPN or Direct Connect (no edge-to-edge routing)."],
  },
  {
    who: "Network architecture · ADR-12",
    ticket: "Replace the peering mesh with a hub. Connect **shop**, **analytics** and **shared** through one transit gateway so that all three can reach each other on 5432.",
    setup: manyVpcs, screen: "tgws",
    predict: { q: "You attach all three VPCs to a new transit gateway (default association and propagation off). Can they talk?", opts: [["Yes, attachments are enough", false], ["No. Attachments must be associated with a TGW route table and propagated, and each VPC route table needs routes to the transit gateway", true], ["No. Transit gateways can't connect more than two VPCs", false]], right: "Right. A transit gateway has its own route tables, and the VPCs still need routes pointing at it.", wrong: "Not quite. Two layers of routing are needed: in the transit gateway and in each VPC." },
    tasks: ["All three VPCs are attached to one transit gateway", "Each attachment is associated with a TGW route table and propagated to it", "Each VPC's route table sends the other VPCs' traffic to the transit gateway", "All three instances reach each other"],
    grade: (n) => {
      const atts = Object.values(n.tgwAtts);
      const all3 = [SHOP, ANA, SHARED].every((v) => atts.some((a) => a.vpc === v));
      const ids = Object.keys(n.tgwAtts);
      const assocProp = ids.length >= 3 && ids.every((a) => Object.values(n.tgwRts).some((r) => r.assoc.includes(a)) && Object.values(n.tgwRts).some((r) => r.prop.includes(a)));
      const routes = ["rtb-0shop1", "rtb-0ana1", "rtb-0shr1"].every((r) => n.rts[r].routes.some((x) => x.target.startsWith("tgw-")));
      const t = [conn(n, "app", "etl"), conn(n, "app", "tools"), conn(n, "etl", "tools")];
      return { checks: [all3, assocProp, routes, t.every((x) => x.ok)] };
    },
    tests: (n) => [conn(n, "app", "etl"), conn(n, "app", "tools"), conn(n, "etl", "tools")],
    see: "One hub, three spokes: every VPC reaches every other through the transit gateway. Adding a VPC now means one attachment, not a new peering to every VPC.",
    brk: { text: "Someone removes analytics' propagation from the TGW route table.", button: "Apply the change", apply: (api) => { const n = api.w; const a = Object.keys(n.tgwAtts).find((k) => n.tgwAtts[k].vpc === ANA); for (const r of Object.values(n.tgwRts)) r.prop = r.prop.filter((x) => x !== a); }, result: "Traffic to analytics stops at the transit gateway: its route table no longer knows 10.1.0.0/16. Propagation is how a TGW route table learns each attachment's CIDR." },
    remember: ["**Transit Gateway**: a regional hub for VPCs, VPNs and Direct Connect; it **is** transitive.", "Two layers of routing: **TGW route tables** (association + propagation or static routes) and **VPC route tables** (routes to the TGW).", "Use separate TGW route tables to isolate groups of VPCs (for example, prod can't reach dev)."],
  },
]);

// ---------- VPC-6 ----------

const DC_HOST: Dest = { kind: "ip", ip: "192.168.10.20", label: "Dallas SQL server" };
const DC_SRC = { kind: "ext" as const, ip: "192.168.10.20", label: "Dallas SQL server" };
function hybrid(dx: "None" | "Available" = "None"): Net {
  const n = privApp();
  n.onprem = { name: "Dallas data center", cidr: "192.168.0.0/16", dx };
  n.sgs["sg-0b1c2d3e4f5a6b7c8"].in.push({ id: "sgr-0onp", type: "Custom TCP", port: "8080", src: "192.168.0.0/16" });
  if (dx === "Available") { n.vgws["vgw-0dx1a2b3c4d5e6f70"] = { name: "prod-vgw", vpc: VPC }; n.rts["rtb-0private5678ef"].prop = ["vgw-0dx1a2b3c4d5e6f70"]; }
  return n;
}
const NAV6: LessonDef<Net>["nav"] = [["Virtual private cloud", [["vpcs", "Your VPCs"], ["subnets", "Subnets"], ["rts", "Route tables"], ["instances", "Instances"]]], ["Virtual private network (VPN)", [["cgws", "Customer gateways"], ["vgws", "Virtual private gateways"], ["vpns", "Site-to-Site VPN connections"]]], ["Direct Connect", [["dx", "Connections"]]], ["Route 53 Resolver", [["resolver", "Inbound and outbound endpoints"], ["resolver-rules", "Rules"]]], ["Security", [["sgs", "Security groups"]]]];
const toDc = (n: Net, name = "app-1 → Dallas SQL server : 1433") => T(n, { kind: "inst", id: "app1" }, DC_HOST, 1433, name);

export const VPC6 = def("vpc-6", NAV6, [
  {
    who: "Infrastructure ticket · INF-301",
    ticket: "app-1 must reach the SQL server in the **Dallas data center** (192.168.10.20, port 1433) over an encrypted tunnel, and Dallas must reach app-1 on 8080. Dallas's firewall has public IP **198.51.100.10** and BGP ASN 65010.",
    setup: () => hybrid(), screen: "cgws",
    predict: { q: "Which two gateways does a Site-to-Site VPN connect?", opts: [["An internet gateway and a NAT gateway", false], ["A customer gateway (your device) and a virtual private gateway or transit gateway (AWS side)", true], ["Two virtual private gateways", false]], right: "Right. The customer gateway represents your firewall; the virtual private gateway is the AWS end, attached to the VPC.", wrong: "Not quite. One end is your on-premises device, represented by a customer gateway." },
    tasks: ["A customer gateway for 198.51.100.10", "A virtual private gateway attached to northwind-prod", "A VPN connection between them", "private-rt routes 192.168.0.0/16 to the virtual private gateway", "app-1 and Dallas reach each other"],
    grade: (n) => { const cg = Object.values(n.cgws).some((c) => c.ip === "198.51.100.10"); const vg = Object.keys(n.vgws).find((k) => n.vgws[k].vpc === VPC); const vpn = Object.values(n.vpns).some((v) => v.vgw === vg); const r = lookup(n, "rtb-0private5678ef", DC_HOST); return { checks: [cg, !!vg, vpn, !!r && r.target.startsWith("vgw-"), toDc(n).ok && T(n, DC_SRC, toInst(n, "app1"), 8080, "").ok] }; },
    tests: (n) => [toDc(n), T(n, DC_SRC, toInst(n, "app1"), 8080, "Dallas → app-1 : 8080")],
    see: "Two IPsec tunnels connect Dallas to the VPC, and private-rt sends 192.168.0.0/16 to the virtual private gateway (by static route or route propagation).",
    brk: { text: "Someone switches the VPN to static routing and deletes its static prefix.", button: "Apply the change", apply: (api) => { for (const v of Object.values(api.w.vpns)) { v.routing = "Static"; v.statics = []; } }, result: "The tunnels are up, but AWS no longer knows that 192.168.0.0/16 is behind them. With static routing, the VPN needs the on-premises prefixes; with BGP, it learns them." },
    remember: ["Site-to-Site VPN = **customer gateway** (your device) + **virtual private gateway** (or transit gateway) + VPN connection with **two tunnels**.", "Routes: **static prefixes or BGP**, plus a VPC route (or **route propagation**) to the VGW.", "Encrypted over the internet; quick to set up; bandwidth up to ~1.25 Gbps per tunnel."],
  },
  {
    who: "Risk review · RSK-44",
    ticket: "Dallas connects over a **single 1 Gbps Direct Connect** link. If it fails, the data center is cut off. Add the lowest-cost backup so app-1 still reaches Dallas during a DX outage.",
    setup: () => hybrid("Available"), screen: "dx",
    predict: { q: "What's the lowest-cost backup for a single Direct Connect connection?", opts: [["A second Direct Connect connection at another location", false], ["A Site-to-Site VPN on the same virtual private gateway", true], ["Nothing: Direct Connect is redundant by design", false]], right: "Right. A VPN over the internet is the cheap backup. A second DX at another location is the high-resiliency (and costly) option.", wrong: "Not quite. Direct Connect has no built-in redundancy, and a second DX costs far more than a VPN." },
    tasks: ["A customer gateway for Dallas (198.51.100.10)", "A VPN connection on the existing virtual private gateway", "app-1 reaches Dallas while Direct Connect is down"],
    grade: (n) => { const down = clone(n); down.onprem!.dx = "Down"; return { checks: [Object.values(n.cgws).some((c) => c.ip === "198.51.100.10"), Object.values(n.vpns).some((v) => v.vgw === "vgw-0dx1a2b3c4d5e6f70"), toDc(down).ok] }; },
    tests: (n) => { const down = clone(n); down.onprem!.dx = "Down"; return [toDc(n, "app-1 → Dallas (Direct Connect up)"), toDc(down, "app-1 → Dallas (Direct Connect down)")]; },
    see: "Traffic normally uses Direct Connect. If the DX link fails, the VPN on the same virtual private gateway takes over.",
    brk: { text: "To save $36 a month, someone deletes the VPN. Then the DX link fails.", button: "Apply both", apply: (api) => { api.w.vpns = {}; api.w.onprem!.dx = "Down"; }, result: "Dallas is cut off. Direct Connect is a single physical link with **no built-in redundancy** (and no encryption by default)." },
    remember: ["**Direct Connect**: private, consistent bandwidth; takes weeks to set up; **not encrypted** and **not redundant** by default.", "Cheapest backup: **Site-to-Site VPN**. Maximum resiliency: DX connections at **two locations**.", "Encrypt DX with MACsec or a VPN over it when required."],
  },
  {
    who: "DNS ticket · DNS-12",
    ticket: "Dallas servers must resolve `db.prod.northwind.internal` (a private hosted zone in the VPC). app-1 must resolve `fileserver.corp.northwind.local` from Dallas's DNS servers at **192.168.10.53**.",
    setup: () => { const n = hybrid(); n.vgws["vgw-0a1b2c3d4e5f60718"] = { name: "prod-vgw", vpc: VPC }; n.cgws["cgw-0d1a2b3c4d5e6f708"] = { name: "dallas-fw", ip: "198.51.100.10", asn: "65010" }; n.vpns["vpn-0a9b8c7d6e5f4a3b2"] = { name: "dallas-vpn", cgw: "cgw-0d1a2b3c4d5e6f708", vgw: "vgw-0a1b2c3d4e5f60718", routing: "Dynamic", statics: [] }; n.rts["rtb-0private5678ef"].prop = ["vgw-0a1b2c3d4e5f60718"]; sg(n, "sg-0f1e2d3c4b5a69788", "resolver-sg", "DNS 53 from VPC and Dallas", [["DNS (UDP)", "10.0.0.0/8"], ["DNS (TCP)", "192.168.0.0/16"], ["DNS (UDP)", "192.168.0.0/16"]]); return n; },
    screen: "resolver",
    predict: { q: "Which Resolver endpoint lets the **Dallas** DNS servers resolve names in the VPC?", opts: [["An outbound endpoint", false], ["An inbound endpoint: Dallas forwards queries to its IPs", true], ["No endpoint: Dallas can query 10.0.0.2 directly", false]], right: "Right. Inbound = queries coming into the VPC. Outbound endpoints plus forwarding rules send the VPC's queries to Dallas.", wrong: "Not quite. Queries from Dallas come into the VPC, so they need an inbound endpoint." },
    tasks: ["An inbound Resolver endpoint in northwind-prod", "An outbound Resolver endpoint in northwind-prod", "A forwarding rule for corp.northwind.local to 192.168.10.53, associated with the VPC"],
    grade: (n) => { const eps = Object.values(n.resolverEps).filter((e) => e.vpc === VPC); return { checks: [eps.some((e) => e.dir === "INBOUND"), eps.some((e) => e.dir === "OUTBOUND"), Object.values(n.resolverRules).some((r) => /(^|\.)corp\.northwind\.local$/.test(r.domain) && r.targets.includes("192.168.10.53") && r.vpcs.includes(VPC) && n.resolverEps[r.ep]?.dir === "OUTBOUND")] }; },
    tests: (n) => {
      const inb = Object.values(n.resolverEps).find((e) => e.vpc === VPC && e.dir === "INBOUND");
      const rule = Object.values(n.resolverRules).find((r) => /corp\.northwind\.local$/.test(r.domain) && r.vpcs.includes(VPC));
      return [
        { name: "Dallas: resolve db.prod.northwind.internal", ok: !!inb, hops: [{ label: "Dallas DNS (forwarder)", ok: true }, inb ? { label: `Inbound endpoint (${inb.name})`, ok: true } : { label: "Inbound endpoint", ok: false, why: "There's no inbound endpoint for Dallas to forward queries to." }, ...(inb ? [{ label: "Private hosted zone → 10.0.3.20", ok: true }] : [])] },
        { name: "app-1: resolve fileserver.corp.northwind.local", ok: !!rule && rule.targets.includes("192.168.10.53"), hops: [{ label: "VPC resolver (10.0.0.2)", ok: true }, rule ? { label: `Rule ${rule.domain} → outbound endpoint`, ok: true } : { label: "Forwarding rule", ok: false, why: "No forwarding rule for corp.northwind.local is associated with this VPC, so the query goes to public DNS and fails." }, ...(rule ? [{ label: `Dallas DNS ${rule.targets.join(", ")}`, ok: rule.targets.includes("192.168.10.53"), why: "The rule forwards to the wrong DNS server." }] : [])] },
      ];
    },
    see: "Dallas forwards *.prod.northwind.internal to the inbound endpoint; the VPC forwards *.corp.northwind.local through the outbound endpoint to 192.168.10.53.",
    brk: { text: "Someone disassociates the forwarding rule from northwind-prod.", button: "Apply the change", apply: (api) => { for (const r of Object.values(api.w.resolverRules)) r.vpcs = r.vpcs.filter((v) => v !== VPC); }, result: "app-1 can't resolve corp names any more: a rule only applies to the VPCs it's associated with. Share rules across accounts with AWS RAM." },
    remember: ["**Inbound endpoint**: on-premises → VPC names (on-prem DNS forwards to its IPs).", "**Outbound endpoint + forwarding rule**: VPC → on-premises names. Rules apply to **associated VPCs**.", "Endpoints need IPs in **two AZs** and a security group allowing DNS 53."],
  },
]);

export const VPC_LESSONS: Record<string, LessonDef<Net>> = { "vpc-1": VPC1, "vpc-2": VPC2, "vpc-3": VPC3, "vpc-4": VPC4, "vpc-5": VPC5, "vpc-6": VPC6 };
