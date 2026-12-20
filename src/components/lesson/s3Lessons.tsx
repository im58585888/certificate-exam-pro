"use client";

import { type LessonDef, type Mission, type TestResult } from "./engine";
import { CN, GB, S3Screen, S3_WIDE, blankS3, freshLc, newBucket, s3Crumbs, ver, type Bucket, type LcForm, type S3W } from "./S3Console";

// The six S3 lessons. Each mission builds its own buckets, grades them after every saved change, and (where it
// helps) runs requests against the buckets so the learner sees who can and can't get in.

const ACCOUNT = "111122223333";
const clone = (w: S3W): S3W => JSON.parse(JSON.stringify(w));

function def(id: string, nav: LessonDef<S3W>["nav"], missions: Mission<S3W>[]): LessonDef<S3W> {
  return {
    id, service: "Amazon S3", nav, missions, Screen: S3Screen, crumbs: s3Crumbs, wide: S3_WIDE, testLabel: "Run request test",
    describe: (w) => {
      const lines = Object.entries(w.buckets).map(([n, b]) => `Bucket ${n} (${b.region}): versioning ${b.versioning}; BPA ${b.bpa.map((x) => (x ? "on" : "off")).join("/")}; ownership ${b.ownership}; encryption ${b.enc.type}${b.enc.key ? ` key ${b.enc.key}` : ""}${b.enc.bucketKey ? " +BucketKey" : ""}; SSE-C ${b.enc.blockSSEC ? "blocked" : "allowed"}; accel ${b.accel ? "on" : "off"}; lock ${b.lock.enabled ? `${b.lock.mode ?? "no default"} ${b.lock.period ?? ""} ${b.lock.unit ?? ""}` : "off"}; lifecycle ${JSON.stringify(b.lifecycle.map((r) => ({ name: r.name, scope: r.scope, prefix: r.prefix, t1: r.a1 ? r.t1 : [], exp: r.a3 ? r.exp : null, nc: r.a4 ? [r.ncDays, r.ncKeep] : null, mpu: r.a5 && r.mpu ? r.mpuDays : null })))}; replication ${JSON.stringify(b.replication)}; policy ${b.policy ? b.policy.replace(/\s+/g, " ") : "none"}; objects ${Object.entries(b.objects).map(([k, v]) => `${k}[${v.map((x) => (x.dm ? "DM" : `${CN[x.cls]} ${x.owner ?? ""}`)).join(",")}]`).join(" ")}${b.folders ? `; folders ${Object.entries(b.folders).map(([f, x]) => `${f}=${CN[x.cls]}`).join(" ")}` : ""}`);
      return [...lines, w.cf ? `CloudFront ${w.cf.id} origin access ${w.cf.access}` : "", w.presign ? `Presigned URL for ${w.presign.key}, ${w.presign.minutes} min` : "", w.jobs.length ? `Batch jobs: ${w.jobs.map((j) => `${j.op} ${j.bucket}`).join(", ")}` : "", w.lastUpload ? `Last upload: ${JSON.stringify(w.lastUpload)}` : "", w.env ? `Lambda env: ${JSON.stringify(w.env)}` : ""].filter(Boolean).join("\n");
    },
  };
}
const NAV: LessonDef<S3W>["nav"] = [["Buckets", [["buckets", "General purpose buckets"]]]];

// ---------- Request evaluation (bucket policies, BPA, ownership) ----------

type Who = "anon" | "role" | "cf" | "partner";
interface Ctx { who: Who; action: string; bucket: string; key?: string; tls?: boolean; sourceArn?: string }
interface Stmt { Effect?: string; Principal?: unknown; Action?: unknown; Resource?: unknown; Condition?: Record<string, Record<string, unknown>> }
const arr = (x: unknown): unknown[] => (x === undefined ? [] : [x].flat());
const stmts = (b: Bucket): Stmt[] => { try { return arr(JSON.parse(b.policy).Statement) as Stmt[]; } catch { return []; } };
const glob = (p: string, s: string) => new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`).test(s);
const isStar = (p: unknown) => p === "*" || (typeof p === "object" && p !== null && arr((p as { AWS?: unknown }).AWS).includes("*"));
const isCf = (p: unknown) => typeof p === "object" && p !== null && arr((p as { Service?: unknown }).Service).includes("cloudfront.amazonaws.com");
function principalMatch(p: unknown, who: Who) {
  if (isStar(p)) return true;
  if (who === "cf") return isCf(p);
  if (who === "role") return typeof p === "object" && p !== null && arr((p as { AWS?: unknown }).AWS).some((x) => String(x).includes(ACCOUNT));
  return false;
}
function condMatch(c: Stmt["Condition"], ctx: Ctx) {
  if (!c) return true;
  return Object.entries(c).every(([op, kv]) => Object.entries(kv).every(([k, v]) => {
    const key = k.toLowerCase();
    const vals = arr(v).map(String);
    if (key === "aws:securetransport" && op === "Bool") return vals.includes(String(!!ctx.tls));
    if (key === "aws:sourcearn" && /^String(Equals|Like)$|^ArnLike$|^ArnEquals$/.test(op)) return !!ctx.sourceArn && vals.some((x) => glob(x, ctx.sourceArn!));
    return false;
  }));
}
function stmtMatch(s: Stmt, ctx: Ctx) {
  const arn = ctx.key ? `arn:aws:s3:::${ctx.bucket}/${ctx.key}` : `arn:aws:s3:::${ctx.bucket}`;
  return principalMatch(s.Principal, ctx.who) && arr(s.Action).some((a) => glob(String(a), ctx.action)) && arr(s.Resource).some((r) => glob(String(r), arn)) && condMatch(s.Condition, ctx);
}
/** Evaluates one request the way S3 does: explicit deny, then BPA, then allows (IAM for our own role, policy for others). */
function evaluate(w: S3W, ctx: Ctx): { ok: boolean; hops: TestResult["hops"] } {
  const b = w.buckets[ctx.bucket];
  const S = stmts(b);
  const hops: TestResult["hops"] = [];
  const deny = S.find((s) => s.Effect === "Deny" && stmtMatch(s, ctx));
  if (deny) { hops.push({ label: "Bucket policy", ok: false, why: "An explicit Deny matches this request. A deny always wins." }); return { ok: false, hops }; }
  if (ctx.who === "role") {
    hops.push({ label: "IAM policy (same account)", ok: true, why: "The role's IAM policy allows s3:* on this bucket." });
    const obj = ctx.key ? b.objects[ctx.key]?.[0] : undefined;
    if (obj?.owner && b.ownership !== "BucketOwnerEnforced") { hops.push({ label: "Object ownership", ok: false, why: `This object is owned by ${obj.owner}, and its ACL doesn't grant your account read access. Bucket policies don't apply to objects owned by other accounts.` }); return { ok: false, hops }; }
    if (ctx.key) hops.push({ label: "Object ownership", ok: true, why: b.ownership === "BucketOwnerEnforced" ? "Bucket owner enforced: your account owns every object." : "Your account owns this object." });
    return { ok: true, hops };
  }
  const allows = S.filter((s) => s.Effect === "Allow" && stmtMatch(s, ctx));
  const pub = allows.filter((s) => isStar(s.Principal) && !s.Condition);
  const nonPub = allows.filter((s) => !(isStar(s.Principal) && !s.Condition));
  if (pub.length && !nonPub.length && b.bpa[3]) { hops.push({ label: "Block Public Access", ok: false, why: "RestrictPublicBuckets is on, so S3 ignores the public statement in the bucket policy." }); return { ok: false, hops }; }
  if (pub.length || nonPub.length) { hops.push({ label: "Block Public Access", ok: true, skip: !pub.length, why: pub.length ? "The policy-related BPA settings are off for this bucket." : "This statement isn't public, so BPA doesn't affect it." }); hops.push({ label: "Bucket policy", ok: true, why: pub.length && !nonPub.length ? "A public statement (Principal \"*\") allows it." : "A statement allows this principal." }); return { ok: true, hops }; }
  hops.push({ label: "Bucket policy", ok: false, why: S.length ? "No statement allows this request, so S3 denies it by default." : "There's no bucket policy, and nothing else grants access. Denied by default." });
  return { ok: false, hops };
}
const req = (w: S3W, name: string, ctx: Ctx, expect?: boolean, first?: string): TestResult => {
  const r = evaluate(w, ctx);
  return { name, ok: r.ok, expect, hops: [{ label: first ?? (ctx.who === "anon" ? "Anonymous request" : ctx.who === "cf" ? "CloudFront (origin request)" : "Analytics role"), ok: true }, ...r.hops] };
};
const parse = (b: Bucket) => stmts(b);

// ---------- S3-1 ----------

const V_GOOD = "3HL4kqtJlcpXroDTDmJ.rmSpXd3dIbrHY";
const V_BAD = "Wq9y7Ah3LUnVL0Q6FN2a5.kE1rX0g7sP";
const V_PDF = "pdfQ2mE8rTzWl0y9a.LBX3u4N5c6v7b8n";

export const S3_1 = def("s3-1", NAV, [
  {
    who: "Finance systems · ticket FIN-301",
    ticket: "Create a bucket for invoice PDFs whose name starts with **northwind-invoices**. Keep it private, keep ACLs disabled, and turn on **versioning** so nobody can lose an invoice by overwriting it.",
    setup: () => { const w = blankS3("northwind-web-assets"); w.taken = ["northwind-invoices", "northwind-invoices-prod"]; return w; },
    screen: "buckets",
    predict: { q: "You type the bucket name `Northwind-Invoices`. What happens?", opts: [["S3 creates it", false], ["S3 rejects it: bucket names can't contain uppercase letters", true], ["S3 lowercases it for you", false]], right: "Right. Bucket names use only lowercase letters, numbers, dots and hyphens, 3 to 63 characters.", wrong: "Not quite. S3 rejects any uppercase letter in a bucket name. Try it." },
    tasks: ["Create a bucket whose name starts with northwind-invoices", "Block all public access stays on", "ACLs disabled (Bucket owner enforced)", "Bucket Versioning enabled"],
    grade: (w) => {
      const n = Object.keys(w.buckets).find((x) => x.startsWith("northwind-invoices"));
      const b = n ? w.buckets[n] : undefined;
      return { checks: [!!b, !!b && b.bpa.every(Boolean), b?.ownership === "BucketOwnerEnforced", b?.versioning === "Enabled"], msg: b && b.versioning !== "Enabled" ? "The bucket exists, but versioning is off. Open it → Properties → Bucket Versioning → Edit." : undefined };
    },
    see: "A private, versioned bucket. The defaults did most of the work: Block Public Access on, ACLs disabled, SSE-S3 encryption, and SSE-C blocked. Versioning is the one setting you had to choose.",
    brk: { text: "A teammate wants the shorter name `northwind-invoices` instead.", button: "Try to create it", apply: (api) => api.setFlash({ kind: "bad", title: "A bucket with the same name already exists in the global namespace.", body: "Bucket names must be unique across all accounts in a partition. Choose a different name." }), result: "Taken. Bucket names are global across every account, so short obvious names are usually gone. Add a suffix such as the account, Region or environment." },
    remember: ["Bucket names are **globally unique**: 3–63 characters, lowercase letters, numbers, dots and hyphens.", "New buckets come **private by default**: Block Public Access on, ACLs disabled, SSE-S3 on, SSE-C blocked.", "Versioning is **off by default**. Once enabled it can be suspended, but never turned fully off."],
  },
  {
    who: "Billing team · incident INC-772",
    ticket: "A deploy script overwrote `templates/invoice.html` in **northwind-invoices-prod** with a broken file at 09:02 today. Put back the version from **December 18** as the current file.",
    setup: () => {
      const w = blankS3("northwind-invoices-prod", { versioning: "Enabled" });
      w.buckets["northwind-invoices-prod"].objects = {
        "templates/invoice.html": [ver(1200, "STANDARD", "December 20, 2026, 09:02:44", { vid: V_BAD }), ver(18400, "STANDARD", "December 18, 2026, 16:20:05", { vid: V_GOOD })],
        "templates/receipt.html": [ver(9100, "STANDARD", "December 1, 2026, 11:00:00")],
      };
      return w;
    },
    screen: "bucket",
    predict: { q: "Versioning is on. Where is the good December 18 copy now?", opts: [["Gone: an overwrite replaces the object", false], ["Still in the bucket, as a noncurrent version", true], ["In a hidden backup bucket", false]], right: "Right. With versioning, an overwrite adds a new current version and keeps the old one as noncurrent.", wrong: "Not quite. With versioning on, an overwrite keeps the old copy as a noncurrent version. Turn on Show versions to see it." },
    tasks: ["templates/invoice.html serves the December 18 version again", "The December 18 version is still in the bucket"],
    grade: (w) => {
      const vs = w.buckets["northwind-invoices-prod"].objects["templates/invoice.html"] ?? [];
      const good = vs.some((v) => v.vid === V_GOOD);
      return { checks: [vs[0]?.vid === V_GOOD, good], msg: !good ? "The December 18 version was deleted. Use Reset mission to start over." : undefined };
    },
    see: "Deleting the broken current version made the December 18 version current again. No restore job, no backup: the old version was there all along.",
    brk: { text: "To \"save space\", someone suspends versioning and the script overwrites the file again.", button: "Suspend and overwrite", apply: (api) => api.up((w) => { const b = w.buckets["northwind-invoices-prod"]; b.versioning = "Suspended"; b.objects["templates/invoice.html"].unshift(ver(1100, "STANDARD", "December 20, 2026, 10:15:00", { vid: "null" })); }), result: "With versioning suspended, new writes get the version ID `null` and replace any earlier `null` version. Versions created while versioning was on are kept, but the next overwrite has no undo." },
    remember: ["An overwrite in a versioned bucket keeps the old copy as a **noncurrent version**.", "To roll back, **delete the bad current version** (or copy the old version on top).", "Suspending versioning keeps existing versions; new writes get version ID **null**."],
  },
  {
    who: "Legal team · ticket LEG-19",
    ticket: "Someone deleted `contracts/acme-2026.pdf` from **northwind-invoices-prod** yesterday. Legal needs it back. Versioning was on.",
    setup: () => {
      const w = blankS3("northwind-invoices-prod", { versioning: "Enabled" });
      w.buckets["northwind-invoices-prod"].objects = {
        "contracts/acme-2026.pdf": [ver(0, "STANDARD", "December 19, 2026, 17:44:10", { dm: true, vid: "dmK3s9Lq2Rr8vT1yU0wE.hJ6gF5dS4aZ" }), ver(2_400_000, "STANDARD", "March 3, 2026, 10:00:00", { vid: V_PDF })],
        "contracts/globex-2025.pdf": [ver(1_900_000, "STANDARD", "June 9, 2025, 14:12:00")],
      };
      return w;
    },
    screen: "bucket",
    predict: { q: "What did the delete do in a versioned bucket?", opts: [["Removed the PDF permanently", false], ["Added a delete marker on top; the PDF is still stored", true], ["Moved the PDF to Glacier", false]], right: "Right. A delete without a version ID only adds a delete marker. The data is still there as a noncurrent version.", wrong: "Not quite. A plain delete in a versioned bucket adds a delete marker; nothing is erased. Show versions to see it." },
    tasks: ["contracts/acme-2026.pdf is visible again", "The original PDF version is still stored"],
    grade: (w) => {
      const vs = w.buckets["northwind-invoices-prod"].objects["contracts/acme-2026.pdf"] ?? [];
      return { checks: [!!vs[0] && !vs[0].dm, vs.some((v) => v.vid === V_PDF)], msg: !vs.some((v) => v.vid === V_PDF) ? "The PDF's data version was permanently deleted. That's the one mistake versioning can't undo. Reset the mission to try again." : undefined };
    },
    see: "Deleting the delete marker brought the PDF straight back. The file was never gone, it was just hidden behind the marker.",
    brk: { text: "An attacker with the same permissions turns on Show versions and deletes the PDF's **version ID** instead.", button: "Delete the version", apply: (api) => api.up((w) => { const b = w.buckets["northwind-invoices-prod"]; b.objects["contracts/acme-2026.pdf"] = b.objects["contracts/acme-2026.pdf"].filter((v) => v.vid !== V_PDF); if (!b.objects["contracts/acme-2026.pdf"].length) delete b.objects["contracts/acme-2026.pdf"]; }), result: "Gone for good. Deleting a specific version is permanent. To stop that, require **MFA Delete** (root user, via the CLI or API) or use **Object Lock**, and limit who has `s3:DeleteObjectVersion`." },
    remember: ["A delete without a version ID adds a **delete marker**. Delete the marker to undelete.", "Deleting a **specific version** is permanent.", "**MFA Delete** (enabled by the root user through the CLI/API) protects version deletes and versioning changes."],
  },
]);

// ---------- S3-2 ----------

const DS: [prefix: string, desc: string, want: string[]][] = [
  ["images/", "Website photos, read all day", ["STANDARD"]],
  ["invoices/", "Opened about monthly, must load instantly", ["STANDARD_IA"]],
  ["compliance/", "7-year archive, 2 days to produce", ["DEEP_ARCHIVE"]],
  ["datasets/", "Hot for weeks, then cold, unpredictable", ["INTELLIGENT_TIERING"]],
  ["clicklogs/", "50 million files of 8 KB, rarely read", ["STANDARD"]],
];
const WHY: Record<string, string> = {
  "clicklogs/": "clicklogs/: objects under 128 KB are billed as 128 KB in IA and Glacier Instant Retrieval, so 8 KB files cost more there. Keep them in Standard.",
  "images/": "images/: read constantly, so retrieval fees or restores would hurt the website. Keep it in Standard.",
  "invoices/": "invoices/: read monthly with instant access. Standard-IA fits (Glacier Instant Retrieval suits about once a quarter).",
  "compliance/": "compliance/: almost never read, and 2 days is fine. Deep Archive is by far the cheapest.",
  "datasets/": "datasets/: unpredictable access is exactly what Intelligent-Tiering is for.",
};
const lastRule = (b: Bucket): LcForm | undefined => b.lifecycle[b.lifecycle.length - 1];

export const S3_2 = def("s3-2", [["Buckets", [["buckets", "General purpose buckets"]]], ["Storage management and insights", [["lens", "Storage Lens"]]]], [
  {
    who: "Northwind Outfitters · Finance ticket FIN-214",
    ticket: "Everything in `northwind-data` is in S3 Standard and the bill is $3,400 a month. Put each folder in the right storage class, but don't slow down anything people actually use. (Select a folder → Actions → Edit storage class.)",
    setup: () => { const w = blankS3("northwind-data"); w.buckets["northwind-data"].folders = Object.fromEntries(DS.map(([p, d]) => [p, { desc: d, cls: "STANDARD" }])); return w; },
    screen: "bucket",
    predict: { q: "One of these datasets would cost MORE in Standard-IA than in Standard. Which one?", opts: [["Product photos the website shows all day", false], ["50 million tiny 8 KB log files nobody reads", true], ["A 7-year compliance archive", false]], right: "Right. Standard-IA bills every object as at least 128 KB, so an 8 KB file is billed at 16× its size.", wrong: "Not that one. Look for the dataset where a minimum billed size would hurt." },
    tasks: DS.map(([p, d]) => `${p} ${d.toLowerCase()}`),
    grade: (w) => {
      const f = w.buckets["northwind-data"].folders ?? {};
      const checks = DS.map(([p, , want]) => want.includes(f[p]?.cls));
      const wrong = DS.find(([p], i) => !checks[i] && f[p]?.cls !== "STANDARD") ?? DS.find((_, i) => !checks[i]);
      return { checks, msg: wrong ? WHY[wrong[0]] : undefined };
    },
    see: "Monthly storage drops from **$3,424** to **$1,138**, and nothing people use got slower.",
    brk: { text: "Finance says: \"Move everything older than a day to Deep Archive. It's the cheapest.\"", button: "Move images/ to Deep Archive", apply: (api) => api.up((w) => { w.buckets["northwind-data"].folders!["images/"].cls = "DEEP_ARCHIVE"; }), result: "The website now shows broken images. Deep Archive objects must be restored (up to 48 hours) before anyone can read them, and each object is billed for at least 180 days. Cheapest per GB isn't cheapest overall." },
    remember: ["**Standard-IA / One Zone-IA**: millisecond access with a retrieval fee, billed as at least **128 KB** per object and **30 days**.", "**Glacier Instant Retrieval**: milliseconds, for data read about once a quarter (90-day minimum).", "**Glacier Flexible Retrieval / Deep Archive**: restore first (minutes to hours / up to 48 h), with 90 / 180-day minimums. **Intelligent-Tiering** fits unpredictable access."],
  },
  {
    who: "Platform team · ticket OPS-88",
    ticket: "App logs land in `logs/` in **northwind-logs**. Engineers read them a lot for the first 30 days, occasionally (and instantly) until day 90, then only for audits, where waiting hours is fine. Delete them after 1 year.",
    setup: () => { const w = blankS3("northwind-logs"); w.startTab = "Management"; w.buckets["northwind-logs"].folders = { "logs/": { desc: "Application logs, about 2 TB a month", cls: "STANDARD" } }; return w; },
    screen: "bucket",
    predict: { q: "A teammate wants to move logs to Standard-IA after 7 days. What happens?", opts: [["S3 rejects the rule: objects must be 30 days old first", false], ["S3 accepts it, but logs still read often at day 7 rack up IA retrieval fees", true], ["S3 accepts it, and it's the cheapest option", false]], right: "Right. The real console accepts a 7-day transition; there's no longer a 30-day wait. The 30-day figure is a billing minimum, and IA retrieval fees punish data you still read a lot.", wrong: "Not quite. S3 no longer blocks early transitions; the cost is what bites. Try it in the console." },
    tasks: ["Scope the rule to the logs/ prefix", "Standard-IA at day 30 or later", "Glacier Flexible Retrieval at day 90 or later", "Expire at day 365", "Acknowledge the transition cost"],
    grade: (w) => {
      const f = lastRule(w.buckets["northwind-logs"]);
      if (!f) return { checks: [false, false, false, false, false] };
      const t = f.a1 ? f.t1 : [];
      const ia = t.find((x) => x.cls === "STANDARD_IA"), gl = t.find((x) => x.cls === "GLACIER");
      const checks = [f.scope === "filter" && f.prefix.replace(/\/$/, "") === "logs", !!ia && +ia.days >= 30, !!gl && +gl.days >= 90, f.a3 && +f.exp === 365, f.ackTr];
      let msg: string | undefined;
      if (ia && +ia.days < 30) msg = `S3 saved it with no error. But logs are still read heavily before day 30, so moving them to Standard-IA at day ${ia.days} means paying retrieval fees on every read. Select the rule, click Edit and fix it.`;
      else if (gl && +gl.days < 90) msg = "Saved, but engineers need instant reads until day 90, and Glacier Flexible Retrieval needs a restore first.";
      else if (f.scope === "all") msg = "Saved, but the rule applies to the whole bucket, not just logs/.";
      else if (t.find((x) => x.cls === "DEEP_ARCHIVE" || x.cls === "GLACIER_IR")) msg = "Close. For audits where waiting hours is fine, the ticket points to Glacier Flexible Retrieval.";
      return { checks, msg };
    },
    see: "Rule saved. Logs now cost about 68% less per year, with instant access for the first 90 days.",
    brk: { text: "Someone edits the rule: Glacier Flexible Retrieval at day 300, expire at day 330.", button: "Apply the change", apply: (api) => api.up((w) => { const f = lastRule(w.buckets["northwind-logs"]); if (f) { f.t1 = f.t1.map((t) => (t.cls === "GLACIER" ? { ...t, days: "300" } : t)); f.exp = "330"; } }), result: "The console accepts it, with no error. But each log is deleted 30 days after reaching Glacier Flexible Retrieval, which bills a 90-day minimum, so every object pays an early-deletion charge for the other 60 days. The console won't stop you; you have to know the minimums." },
    remember: ["S3 lets you transition objects at any age. The **30 / 90 / 180-day minimums are billing rules**, charged when objects leave early.", "By default, lifecycle rules **don't transition objects smaller than 128 KB**. Add a minimum size filter to override that.", "Every transition is a **billed request**, and lifecycle only moves data down (Standard → IA → Glacier), never back up."],
  },
  {
    who: "Finance ticket FIN-231",
    ticket: "The **northwind-uploads** bucket keeps getting more expensive, but the files people see haven't changed in months. Versioning is on, and field offices upload big videos over shaky connections.",
    setup: () => { const w = blankS3("northwind-uploads", { versioning: "Enabled", lens: { current: 40, noncurrent: 95, mpu: 18 } }); w.startTab = "Management"; w.buckets["northwind-uploads"].bulk = 1_284_000; return w; },
    screen: "lens",
    predict: { q: "What's most likely using the extra space?", opts: [["Current objects are compressed badly", false], ["Old versions of overwritten files, plus parts of uploads that never finished", true], ["Hidden backups that S3 bills you for", false]], right: "Right. Versioning keeps every overwritten version, and failed multipart uploads leave billed parts behind. Neither shows up as a current object.", wrong: "Not quite. Think about what versioning keeps and what a failed upload leaves behind." },
    tasks: ["Apply the rule to the whole bucket", "Permanently delete noncurrent versions, keeping a few newest for undo", "Delete incomplete multipart uploads", "Don't expire current versions"],
    grade: (w) => {
      const f = lastRule(w.buckets["northwind-uploads"]);
      if (!f) return { checks: [false, false, false, true] };
      const int = (v: string) => /^\d+$/.test(v.trim());
      const checks = [f.scope === "all", f.a4 && int(f.ncDays) && int(f.ncKeep), f.a5 && f.mpu && int(f.mpuDays), !f.a3];
      let msg: string | undefined;
      if (f.a3) msg = "Careful: in a versioned bucket, \"Expire current versions\" adds a delete marker to every live file. Users see an empty bucket, and nothing is freed, because the data becomes noncurrent.";
      else if (!f.a4) msg = "Most of the space is still noncurrent versions.";
      else if (!f.ncKeep) msg = "Saved, but with no newer versions retained you lose your undo. Keep a few.";
      else if (!f.mpu) msg = "The 18 TB of unfinished upload parts is still billed.";
      return { checks, msg };
    },
    see: "Noncurrent versions drop from 95 TB to 22 TB, and unfinished uploads disappear. The bill goes from about $3,600 to $1,460 a month. Open Storage Lens to see the projection.",
    brk: { text: "To save more, set noncurrent versions to delete after 1 day, and clear \"Number of newer versions to retain\".", button: "Apply", apply: (api) => api.up((w) => { const f = lastRule(w.buckets["northwind-uploads"]); if (f) { f.ncDays = "1"; f.ncKeep = ""; } }), result: "That saves about $500 more a month, but you've lost your undo: an accidental overwrite or delete is gone after a day. That's why ransomware questions pair versioning with Object Lock, not aggressive expiry." },
    remember: ["Versioning keeps every overwritten and deleted version. Expire **noncurrent** versions, and keep a few of the newest (1–100) for undo.", "Failed multipart uploads leave billed parts behind. Add **Delete incomplete multipart uploads**.", "In a versioned bucket, \"Expire current versions\" only adds delete markers. It frees nothing and hides live files."],
  },
]);

// ---------- S3-3 ----------

const MEDIA = "northwind-media";
const CF_ID = "E2NWMEDIA7Q4XK";
const CF_ARN = `arn:aws:cloudfront::${ACCOUNT}:distribution/${CF_ID}`;
function media(p: Partial<Bucket> = {}) {
  const w = blankS3(MEDIA, p);
  w.buckets[MEDIA].objects = {
    "images/hero.jpg": [ver(840_000)], "images/logo.png": [ver(36_000)], "private/2027-roadmap.pdf": [ver(3_100_000)],
  };
  return w;
}
const hasPublicStmt = (b: Bucket) => parse(b).some((s) => s.Effect === "Allow" && isStar(s.Principal) && !s.Condition);

export const S3_3 = def("s3-3", NAV, [
  {
    who: "Marketing web team · ticket WEB-55",
    ticket: "The new site loads images straight from **northwind-media**. Make everything under `images/` publicly readable with a bucket policy. `private/` must stay private, and nobody should be able to make objects public with ACLs.",
    setup: () => media(), screen: "bucket",
    predict: { q: "You paste a valid public-read bucket policy and click Save. What happens?", opts: [["It saves and images/ is public", false], ["S3 refuses to save it, because Block Public Access is on", true], ["It saves, but takes 24 hours to apply", false]], right: "Right. With BlockPublicPolicy on, S3 rejects any policy that grants public access.", wrong: "Not quite. Block Public Access is on by default, and it rejects public policies. Try it." },
    tasks: ["Turn off only the two policy-related Block Public Access settings", "Keep the two ACL-related settings on", "A bucket policy lets anyone read images/*", "private/ is still private"],
    grade: (w) => {
      const b = w.buckets[MEDIA];
      const img = evaluate(w, { who: "anon", action: "s3:GetObject", bucket: MEDIA, key: "images/logo.png" }).ok;
      const prv = evaluate(w, { who: "anon", action: "s3:GetObject", bucket: MEDIA, key: "private/2027-roadmap.pdf" }).ok;
      return { checks: [!b.bpa[2] && !b.bpa[3], b.bpa[0] && b.bpa[1], img, !prv], msg: prv ? "private/ is public now. Limit Resource to arn:aws:s3:::northwind-media/images/*." : !b.bpa[0] || !b.bpa[1] ? "The ACL settings don't affect bucket policies. Leave them on so nobody can make objects public with ACLs." : undefined };
    },
    tests: (w) => [
      req(w, "Browser → images/logo.png", { who: "anon", action: "s3:GetObject", bucket: MEDIA, key: "images/logo.png" }, true),
      req(w, "Browser → private/2027-roadmap.pdf", { who: "anon", action: "s3:GetObject", bucket: MEDIA, key: "private/2027-roadmap.pdf" }, false),
    ],
    see: "images/ is public and private/ isn't. The policy's Resource did the scoping, and the two ACL settings still stop anyone making objects public another way.",
    brk: { text: "A teammate \"simplifies\" the policy's Resource to `arn:aws:s3:::northwind-media/*`.", button: "Save that policy", apply: (api) => api.up((w) => { const b = w.buckets[MEDIA]; try { const p = JSON.parse(b.policy || "{}"); p.Statement = arr(p.Statement).map((s) => ({ ...(s as object), Resource: `arn:aws:s3:::${MEDIA}/*` })); b.policy = JSON.stringify(p, null, 2); } catch { /* keep */ } }), result: "Now the 2027 roadmap is public too. Run the request test: private/ is readable by anyone. A public bucket policy is only as narrow as its Resource. Better still, serve images through CloudFront (mission 4) and keep the bucket private." },
    remember: ["**Block Public Access** overrides policies and ACLs. BlockPublicPolicy rejects public policies; RestrictPublicBuckets ignores them.", "Account-level BPA settings override the bucket's. Both must allow it.", "Scope public statements with **Resource** (`bucket/images/*`), never `bucket/*` by habit."],
  },
  {
    who: "Data team · ticket DATA-140",
    ticket: "A partner account (4444-5555-6666) uploads daily files to `partner-drop/` in **northwind-media**. Our analytics role gets **Access Denied** reading them, even though its IAM policy allows `s3:*`. Fix it for all current and future uploads.",
    setup: () => {
      const w = media({ ownership: "ObjectWriter" });
      w.buckets[MEDIA].objects["partner-drop/2026-12-18.csv"] = [ver(52_000_000, "STANDARD", "December 18, 2026, 02:00:00", { owner: "partner (444455556666)" })];
      w.buckets[MEDIA].objects["partner-drop/2026-12-19.csv"] = [ver(51_000_000, "STANDARD", "December 19, 2026, 02:00:00", { owner: "partner (444455556666)" })];
      w.startTab = "Permissions";
      return w;
    },
    screen: "bucket",
    predict: { q: "ACLs are enabled with Object Ownership \"Object writer\". Who owns a file the partner uploads?", opts: [["Your account, because it owns the bucket", false], ["The partner's account", true], ["Both accounts", false]], right: "Right. With Object writer, the uploading account owns the object, and your bucket policy doesn't apply to objects you don't own.", wrong: "Not quite. With Object writer, the account that uploads an object owns it." },
    tasks: ["Set Object Ownership to Bucket owner enforced (ACLs disabled)", "The analytics role can read the partner's files"],
    grade: (w) => ({ checks: [w.buckets[MEDIA].ownership === "BucketOwnerEnforced", evaluate(w, { who: "role", action: "s3:GetObject", bucket: MEDIA, key: "partner-drop/2026-12-19.csv" }).ok], msg: w.buckets[MEDIA].ownership === "BucketOwnerPreferred" ? "Bucket owner preferred only helps when the partner sends the bucket-owner-full-control ACL, and existing files stay theirs. Disable ACLs instead." : undefined }),
    tests: (w) => [req(w, "Analytics role → partner-drop/2026-12-19.csv", { who: "role", action: "s3:GetObject", bucket: MEDIA, key: "partner-drop/2026-12-19.csv" }, true)],
    see: "With ACLs disabled, your account owns every object in the bucket, including the partner's existing files. Access is now decided by policies alone.",
    brk: { text: "The partner's upload script still sends `x-amz-acl: public-read` with each file.", button: "Run their upload", apply: (api) => api.setFlash({ kind: "bad", title: "AccessControlListNotSupported", body: "The bucket does not allow ACLs. (PutObject with x-amz-acl: public-read)" }), result: "With Bucket owner enforced, any request that sets an ACL other than bucket-owner-full-control fails. Partners must drop the ACL header; uploads without it, or with bucket-owner-full-control, still work." },
    remember: ["**Bucket owner enforced** (the default) disables ACLs, and your account owns every object.", "With ACLs enabled, the **uploading account owns** the object, and your bucket policy doesn't cover it.", "Cross-account writes: grant the partner `s3:PutObject` in the bucket policy and keep ACLs disabled."],
  },
  {
    who: "Board office · ticket EXEC-9",
    ticket: "An outside auditor needs to download `private/q4-board-pack.pdf` from **northwind-media** today. They have no account with us. Give them a link that works for exactly **one hour**, and don't make anything public.",
    setup: () => { const w = media(); w.buckets[MEDIA].objects["private/q4-board-pack.pdf"] = [ver(7_800_000, "STANDARD", "December 19, 2026, 18:30:00")]; return w; },
    screen: "bucket",
    predict: { q: "What's the longest a presigned URL created in the S3 console can last?", opts: [["1 hour", false], ["12 hours", true], ["7 days", false]], right: "Right. The console allows 1 minute to 12 hours. The CLI or SDK can sign for up to 7 days with long-term credentials.", wrong: "Not quite. The console caps presigned URLs at 12 hours (the CLI/SDK can go to 7 days with long-term keys)." },
    tasks: ["Create a presigned URL for private/q4-board-pack.pdf", "It expires in 60 minutes", "No bucket policy and Block Public Access still fully on"],
    grade: (w) => { const b = w.buckets[MEDIA]; return { checks: [w.presign?.key === "private/q4-board-pack.pdf", w.presign?.minutes === 60, !b.policy && b.bpa.every(Boolean)], msg: w.presign && w.presign.key !== "private/q4-board-pack.pdf" ? `That URL is for ${w.presign.key}. Select the board pack instead.` : w.presign && w.presign.minutes !== 60 ? `That URL lasts ${w.presign.minutes} minutes. The ticket says one hour.` : undefined }; },
    tests: (w) => [
      { name: "Auditor opens the presigned URL", expect: true, ok: w.presign?.key === "private/q4-board-pack.pdf", hops: [{ label: "Presigned URL", ok: !!w.presign && w.presign.key === "private/q4-board-pack.pdf", why: w.presign ? (w.presign.key === "private/q4-board-pack.pdf" ? `Signed with your credentials, valid for ${w.presign.minutes} min.` : "The URL is for a different object.") : "No presigned URL yet." }, { label: "Your permissions", ok: true, why: "The URL carries your access to s3:GetObject." }] },
      req(w, "Anyone → private/q4-board-pack.pdf (no URL)", { who: "anon", action: "s3:GetObject", bucket: MEDIA, key: "private/q4-board-pack.pdf" }, false),
    ],
    see: "The auditor gets one file for one hour. The bucket stays private; the URL simply carries your own permission to read that object.",
    brk: { text: "You create the URL from a CloudShell session whose temporary role credentials expire in **15 minutes**.", button: "Auditor opens it at minute 20", apply: (api) => api.setFlash({ kind: "bad", title: "ExpiredToken", body: "The provided token has expired. (Presigned URL with X-Amz-Expires=3600)" }), result: "A presigned URL stops working when the credentials that signed it expire, whichever comes first. Sign with credentials that outlive the URL. And if the signer loses permission to the object, the URL stops working too." },
    remember: ["A **presigned URL** borrows the signer's permissions for one object, for a set time.", "Console: up to **12 hours**. CLI/SDK with long-term keys: up to **7 days**.", "It also dies when the **signing credentials** expire or lose access."],
  },
  {
    who: "Web platform · ticket WEB-61",
    ticket: `Images are served by CloudFront distribution **${CF_ID}**, but the bucket is still public, so people bypass the CDN. Make **northwind-media** readable **only through CloudFront**, using origin access control, and turn Block Public Access back on.`,
    setup: () => {
      const w = media({ bpa: [true, true, false, false], policy: JSON.stringify({ Version: "2012-10-17", Statement: [{ Sid: "PublicReadGetObject", Effect: "Allow", Principal: "*", Action: "s3:GetObject", Resource: `arn:aws:s3:::${MEDIA}/images/*` }] }, null, 2) });
      w.cf = { id: CF_ID, domain: "d3k9w2xq7tb0m4.cloudfront.net", bucket: MEDIA, access: "public" };
      return w;
    },
    screen: "cf",
    predict: { q: "For a new distribution with an S3 origin, which should you use?", opts: [["Origin access identity (OAI)", false], ["Origin access control (OAC)", true], ["A public bucket with a Referer check", false]], right: "Right. OAC replaces the legacy OAI. It supports SSE-KMS, all Regions and every HTTP method.", wrong: "Not quite. OAI is the legacy option; OAC is recommended. A Referer header is easy to fake." },
    tasks: ["The CloudFront origin uses origin access control", "The bucket policy allows only this distribution (cloudfront.amazonaws.com with AWS:SourceArn)", "No public statement left in the bucket policy", "Block all public access is on"],
    grade: (w) => {
      const b = w.buckets[MEDIA];
      const cfOk = parse(b).some((s) => s.Effect === "Allow" && isCf(s.Principal) && condMatch(s.Condition, { who: "cf", action: "s3:GetObject", bucket: MEDIA, sourceArn: CF_ARN }) && !!s.Condition);
      return { checks: [w.cf?.access === "oac", cfOk, !hasPublicStmt(b), b.bpa.every(Boolean)], msg: parse(b).some((s) => isCf(s.Principal) && !s.Condition) ? "The CloudFront statement has no AWS:SourceArn condition, so any distribution, in any account, could read the bucket." : undefined };
    },
    tests: (w) => [
      w.cf?.access === "oac" ? req(w, `https://${w.cf.domain}/images/hero.jpg`, { who: "cf", action: "s3:GetObject", bucket: MEDIA, key: "images/hero.jpg", sourceArn: CF_ARN }, true, "CloudFront (signed with OAC)")
        : req(w, `https://${w.cf?.domain}/images/hero.jpg`, { who: "anon", action: "s3:GetObject", bucket: MEDIA, key: "images/hero.jpg" }, true, "CloudFront (unsigned origin request)"),
      req(w, "Direct S3 URL → images/hero.jpg", { who: "anon", action: "s3:GetObject", bucket: MEDIA, key: "images/hero.jpg" }, false, "Browser (bypassing CloudFront)"),
    ],
    see: "CloudFront signs each origin request with OAC, and the bucket policy trusts only that distribution. The bucket is fully private again, and direct links fail.",
    brk: { text: "Someone removes the `AWS:SourceArn` condition because \"the principal already says CloudFront\".", button: "Save the policy", apply: (api) => api.up((w) => { const b = w.buckets[MEDIA]; try { const p = JSON.parse(b.policy); p.Statement = arr(p.Statement).map((s) => { const x = { ...(s as Stmt) }; if (isCf(x.Principal)) delete x.Condition; return x; }); b.policy = JSON.stringify(p, null, 2); } catch { /* keep */ } }), result: "Now **any** CloudFront distribution, including one in someone else's account, can be pointed at your bucket and read it. The SourceArn condition is what ties access to *your* distribution (the confused deputy problem)." },
    remember: ["Use **OAC** (not the legacy OAI) to keep an S3 origin private behind CloudFront.", "The bucket policy allows `cloudfront.amazonaws.com` with **AWS:SourceArn** = your distribution.", "OAC works with **SSE-KMS** objects (add kms:Decrypt for CloudFront to the key policy); OAI doesn't."],
  },
]);

// ---------- S3-4 ----------

const FIN = "northwind-finance";
function finance() {
  const w = blankS3(FIN);
  w.kms = { ...w.kms, "finance-key": `arn:aws:kms:us-east-1:${ACCOUNT}:key/7f1c2a9e-4b3d-4e8a-9c0f-1a2b3c4d5e6f`, "defense-key": `arn:aws:kms:us-east-1:${ACCOUNT}:key/0d9e8f7a-6b5c-4d3e-2f1a-0b9c8d7e6f5a` };
  w.buckets[FIN].objects = { "ledgers/2026-11.parquet": [ver(420_000_000)], "ledgers/2026-12.parquet": [ver(390_000_000)] };
  w.startTab = "Properties";
  return w;
}
const tlsDeny = (b: Bucket) => parse(b).some((s) => s.Effect === "Deny" && isStar(s.Principal) && arr(s.Action).some((a) => a === "s3:*" || a === "s3:PutObject") && arr(s.Resource).some((r) => r === `arn:aws:s3:::${FIN}/*` || r === `arn:aws:s3:::${FIN}*`) && condMatch(s.Condition, { who: "anon", action: "s3:PutObject", bucket: FIN, tls: false }) && !condMatch(s.Condition, { who: "anon", action: "s3:PutObject", bucket: FIN, tls: true }));

export const S3_4 = def("s3-4", [["Buckets", [["buckets", "General purpose buckets"]]], ["CloudShell", [["shell", "CloudShell"]]]], [
  {
    who: "Security team · ticket SEC-410",
    ticket: "New files in **northwind-finance** must be encrypted with our own customer managed key **alias/finance-key** (we control its key policy and rotation, and every use shows in CloudTrail). The app writes about 10 million objects a month, so keep the KMS bill low.",
    setup: finance, screen: "bucket",
    predict: { q: "SSE-KMS with no Bucket Key, 10 million uploads a month. Roughly how many KMS requests is that?", opts: [["About 1 a day", false], ["About 10 million", true], ["None: S3 caches the key forever", false]], right: "Right. Without a Bucket Key, each object needs its own KMS call. A Bucket Key lets S3 reuse a bucket-level key and cuts KMS requests by up to 99%.", wrong: "Not quite. Without a Bucket Key, S3 calls KMS for every object." },
    tasks: ["Default encryption is SSE-KMS", "Using alias/finance-key (not the AWS managed key)", "Bucket Key enabled"],
    grade: (w) => { const e = w.buckets[FIN].enc; return { checks: [e.type === "SSE-KMS", e.key === "finance-key", e.bucketKey], msg: e.key === "aws/s3" ? "aws/s3 is an AWS managed key: you can't edit its key policy or control rotation. Choose alias/finance-key." : e.type === "DSSE-KMS" ? "DSSE-KMS adds a second layer but doesn't support Bucket Keys, so every object costs a KMS call." : undefined }; },
    see: "New objects use your key, and the Bucket Key keeps KMS requests (and cost) low. Existing objects keep their old encryption: changing the default never re-encrypts what's already there.",
    brk: { text: "Security asks: are the two existing ledgers now encrypted with finance-key?", button: "Check an existing object", apply: (api) => api.setFlash({ kind: "info", title: "ledgers/2026-11.parquet · Server-side encryption: SSE-S3", body: "Default encryption applies to new objects only." }), result: "Still SSE-S3. To re-encrypt existing objects, copy them in place (for many objects, an S3 Batch Operations Copy job) with the new encryption settings." },
    remember: ["**SSE-KMS** with a **customer managed key** gives you key policy, rotation control and CloudTrail audit.", "An **S3 Bucket Key** cuts KMS requests by up to 99%. Not available with DSSE-KMS.", "Changing default encryption affects **new objects only**. Re-encrypt old ones with a copy (Batch Operations)."],
  },
  {
    who: "Compliance · finding CMP-77",
    ticket: "An old uploader sends files to **northwind-finance** over plain **HTTP**. Add a bucket policy so S3 **refuses any request that isn't using TLS**, for every principal. HTTPS uploads must keep working.",
    setup: finance, screen: "bucket",
    predict: { q: "Default encryption is on. Does that stop someone uploading over plain HTTP?", opts: [["Yes, S3 encrypts everything", false], ["No: default encryption is at rest; you need a policy to require TLS in transit", true], ["Yes, S3 never accepts HTTP", false]], right: "Right. Default encryption protects data at rest. In-transit encryption is enforced with a Deny on aws:SecureTransport = false.", wrong: "Not quite. S3 still has HTTP endpoints, and default encryption is only at rest." },
    tasks: ["A Deny statement for all principals (\"*\")", "Covers the bucket and its objects", "Condition aws:SecureTransport = false", "HTTPS uploads still work"],
    grade: (w) => {
      const b = w.buckets[FIN];
      const S = parse(b).filter((s) => s.Effect === "Deny");
      const https = evaluate(w, { who: "role", action: "s3:PutObject", bucket: FIN, key: "ledgers/x", tls: true }).ok;
      return { checks: [S.some((s) => isStar(s.Principal)), S.some((s) => arr(s.Resource).some((r) => String(r).endsWith("/*"))), tlsDeny(b), https], msg: parse(b).some((s) => s.Effect === "Allow" && s.Condition) && !tlsDeny(b) ? "An Allow with a TLS condition doesn't refuse anything: other permissions still let HTTP through. Use a Deny where aws:SecureTransport is false." : !https ? "Your policy blocks HTTPS too. The condition should match only aws:SecureTransport = false." : undefined };
    },
    tests: (w) => [
      req(w, "Legacy uploader (HTTP) → PutObject", { who: "role", action: "s3:PutObject", bucket: FIN, key: "ledgers/upload.csv", tls: false }, false, "Uploader role over HTTP"),
      req(w, "Finance app (HTTPS) → PutObject", { who: "role", action: "s3:PutObject", bucket: FIN, key: "ledgers/upload.csv", tls: true }, true, "Finance app role over HTTPS"),
    ],
    see: "HTTP requests now hit an explicit Deny, which beats any Allow, from any principal, including admins. HTTPS works as before.",
    brk: { text: "A teammate rewrites it as an **Allow** for `*` with `aws:SecureTransport: true`, \"to be positive\".", button: "Save that version", apply: (api) => api.up((w) => { w.buckets[FIN].policy = JSON.stringify({ Version: "2012-10-17", Statement: [{ Effect: "Allow", Principal: "*", Action: "s3:*", Resource: [`arn:aws:s3:::${FIN}`, `arn:aws:s3:::${FIN}/*`], Condition: { Bool: { "aws:SecureTransport": "true" } } }] }, null, 2); }), result: "Run the request test: HTTP is allowed again, because the uploader's IAM permissions still allow it, and the new Allow just opened HTTPS access to everyone. Enforcement needs an explicit **Deny**." },
    remember: ["Enforce TLS with **Deny** + `\"aws:SecureTransport\": \"false\"` on `bucket` and `bucket/*`.", "An explicit **Deny always wins** over any Allow.", "Default encryption = **at rest**. A TLS policy = **in transit**. Exams often need both."],
  },
  {
    who: "Defense contracts · ticket DEF-3",
    ticket: "Files in **northwind-finance** now include a defense contract that requires **two independent layers** of server-side encryption with keys we manage (**alias/defense-key**). A vendor tool also keeps trying to upload with its own encryption keys (SSE-C): keep refusing those.",
    setup: finance, screen: "bucket",
    predict: { q: "Which option applies two layers of encryption to each object?", opts: [["SSE-KMS with a Bucket Key", false], ["DSSE-KMS", true], ["SSE-C", false]], right: "Right. DSSE-KMS (dual-layer SSE with KMS keys) applies two independent layers of AES-256 encryption.", wrong: "Not quite. Only DSSE-KMS applies two layers. SSE-C uses one layer with a key you send on every request." },
    tasks: ["Default encryption is DSSE-KMS", "Using alias/defense-key", "SSE-C is still blocked"],
    grade: (w) => { const e = w.buckets[FIN].enc; return { checks: [e.type === "DSSE-KMS", e.key === "defense-key", e.blockSSEC], msg: !e.blockSSEC ? "SSE-C is unblocked. The vendor would hold the only key, and you couldn't audit or rotate it." : undefined }; },
    see: "Every new object gets two layers of encryption with your key, and SSE-C uploads are still refused. Expect higher KMS costs: DSSE-KMS can't use a Bucket Key.",
    brk: { text: "The vendor asks you to unblock SSE-C so their tool works.", button: "Unblock SSE-C", apply: (api) => api.up((w) => { w.buckets[FIN].enc.blockSSEC = false; }), result: "Now the vendor's tool can store objects that only its own key can read. S3 doesn't keep SSE-C keys, so if the vendor loses the key, the data is gone, and none of it shows in your KMS audit trail. That's why new buckets block SSE-C by default." },
    remember: ["**SSE-S3**: S3 manages keys (default). **SSE-KMS**: KMS keys, audit, key policy. **DSSE-KMS**: two layers.", "**SSE-C**: you send the key on every request; S3 never stores it. Blocked by default on new buckets.", "Client-side encryption: data is encrypted before it reaches S3."],
  },
]);

// ---------- S3-5 ----------

const REC = "northwind-records", DR = "northwind-records-dr", AUD = "northwind-audit-records";
function records(dest: Partial<Bucket> = {}, src: Partial<Bucket> = {}) {
  const w = blankS3(REC, { versioning: "Enabled", bulk: 40_000_000, ...src });
  w.buckets[REC].objects = { "claims/2026/12/20/c-90211.json": [ver(14_000)], "claims/2026/12/20/c-90212.json": [ver(12_500)] };
  w.buckets[DR] = newBucket({ region: "us-west-2", ...dest });
  return w;
}

export const S3_5 = def("s3-5", [["Buckets", [["buckets", "General purpose buckets"]]], ["Storage management and insights", [["batch", "Batch Operations"]]]], [
  {
    who: "Disaster recovery · ticket DR-12",
    ticket: "Copy every **new** object in **northwind-records** (us-east-1) to **northwind-records-dr** in **us-west-2** automatically, for a Regional disaster-recovery copy.",
    setup: () => { const w = records(); w.startTab = "Management"; return w; }, screen: "bucket",
    predict: { q: "What must be true before S3 lets you replicate between two buckets?", opts: [["Both buckets are in the same Region", false], ["Versioning is enabled on both buckets", true], ["Both buckets use SSE-KMS", false]], right: "Right. Replication needs versioning on the source and the destination (plus an IAM role S3 can assume).", wrong: "Not quite. Cross-Region is fine; versioning on both buckets is the requirement." },
    tasks: ["Versioning enabled on northwind-records-dr", "A replication rule from northwind-records to northwind-records-dr"],
    grade: (w) => ({ checks: [w.buckets[DR].versioning === "Enabled", w.buckets[REC].replication.some((r) => r.dest === DR)], msg: w.buckets[DR].versioning !== "Enabled" ? "The destination needs versioning first: Buckets → northwind-records-dr → Properties → Bucket Versioning." : undefined }),
    see: "New objects now copy to us-west-2, usually within minutes (add Replication Time Control for a 15-minute SLA). Objects that already existed weren't copied, unless you said yes to replicating existing objects.",
    brk: { text: "Someone deletes `claims/2026/12/20/c-90211.json` in the source bucket.", button: "Delete it", apply: (api) => api.up((w) => { w.buckets[REC].objects["claims/2026/12/20/c-90211.json"].unshift(ver(0, "STANDARD", "December 20, 2026, 11:02:00", { dm: true })); }), result: "The delete marker is **not** replicated unless you turn on delete marker replication, so the DR copy still has the file. And deletes of a specific version are never replicated, which protects the DR copy from malicious deletes." },
    remember: ["Replication needs **versioning on both** buckets and an IAM role. CRR = cross-Region, SRR = same Region.", "Delete markers replicate only if you enable it; **version deletes never replicate**.", "**Replication Time Control (RTC)** replicates 99.99% of objects within 15 minutes."],
  },
  {
    who: "Disaster recovery · ticket DR-14",
    ticket: "Replication has been on for a week, but the DR bucket only has last week's files. The **40 million** objects that were already in **northwind-records** never copied. Copy them, without writing a script.",
    setup: () => { const w = records({ versioning: "Enabled" }); w.buckets[REC].replication = [{ name: "dr-to-oregon", dest: DR, existing: false, dm: false }]; w.startTab = "Management"; return w; },
    screen: "batch",
    predict: { q: "Why didn't the existing 40 million objects replicate?", opts: [["Replication failed and needs a retry", false], ["Replication rules only apply to objects written after the rule exists", true], ["They're too small to replicate", false]], right: "Right. Live replication covers new objects. Existing objects need S3 Batch Replication.", wrong: "Not quite. Nothing failed: replication rules only apply to new writes." },
    tasks: ["Run an S3 Batch Operations job that replicates northwind-records' existing objects"],
    grade: (w) => ({ checks: [w.jobs.some((j) => j.op === "Replicate" && j.bucket === REC)], msg: w.jobs.some((j) => j.op === "Copy") ? "A Copy job writes new objects with new version IDs and metadata. Batch Replication uses the replication rule and keeps versions." : undefined }),
    see: "Batch Replication used the existing rule to copy the 40 million objects that were never replicated. New objects keep flowing through live replication.",
    brk: { text: "To \"pause\" replication during the migration, someone suspends versioning on northwind-records.", button: "Suspend versioning", apply: (api) => api.setFlash({ kind: "bad", title: "InvalidBucketState", body: "Versioning cannot be suspended because replication is configured on this bucket." }), result: "S3 refuses: a bucket with replication configured must stay versioned. To pause, disable the replication rule instead." },
    remember: ["Replication rules cover **new objects only**.", "Copy existing objects with **S3 Batch Replication** (a Batch Operations job built from the replication rule).", "A bucket with replication configured can't suspend versioning."],
  },
  {
    who: "Legal & compliance · ticket LEG-40",
    ticket: "Records in **northwind-audit-records** must be **impossible to delete or overwrite for 7 years**, by anyone, including administrators and the root user. Make that the default for new objects.",
    setup: () => { const w = blankS3(AUD, { versioning: "Enabled" }); w.startTab = "Properties"; w.buckets[AUD].objects = { "2026/12/audit-0001.json": [ver(22_000)] }; return w; },
    screen: "bucket",
    predict: { q: "\"Nobody, not even root, may delete it for 7 years.\" Which Object Lock mode?", opts: [["Governance", false], ["Compliance", true], ["Legal hold", false]], right: "Right. In Compliance mode nobody can shorten the retention or delete the version until it expires.", wrong: "Not quite. Governance can be bypassed with s3:BypassGovernanceRetention, and a legal hold has no end date. Compliance is the strict one." },
    tasks: ["Object Lock enabled", "Default retention mode: Compliance", "Default retention period: 7 years (or 2,555 days)"],
    grade: (w) => { const l = w.buckets[AUD].lock; const days = (l.period ?? 0) * (l.unit === "Years" ? 365 : 1); return { checks: [l.enabled, l.mode === "COMPLIANCE", days >= 2555 && days <= 2557], msg: l.mode === "GOVERNANCE" ? "Governance mode can be bypassed by anyone with s3:BypassGovernanceRetention. The ticket says nobody." : undefined }; },
    see: "Every new object version is locked for 7 years in Compliance mode. Nobody, including the root user, can delete it or shorten the retention until it expires.",
    brk: { text: "An admin, signed in as the **root user**, tries to delete a locked record version.", button: "Delete as root", apply: (api) => api.setFlash({ kind: "bad", title: "Access Denied", body: "Object is WORM protected and cannot be overwritten or deleted. (DeleteObject with versionId, retention mode COMPLIANCE until 2033-12-20)" }), result: "Denied, even for root. The only way out of Compliance mode is to wait for it to expire, or close the account. Test with Governance mode first if you're unsure." },
    remember: ["**Object Lock** needs versioning; enabling it is permanent for the bucket.", "**Compliance**: nobody can delete or shorten. **Governance**: users with `s3:BypassGovernanceRetention` can.", "A **legal hold** blocks deletion with no end date, until someone removes it."],
  },
]);

// ---------- S3-6 ----------

const GEN = "northwind-genomics";
const genomics = () => { const w = blankS3(GEN); w.buckets[GEN].objects = { "raw/sample-0041.bam": [ver(4.2 * GB, "STANDARD", "December 19, 2026, 22:10:00")] }; return w; };

export const S3_6 = def("s3-6", [["Buckets", [["buckets", "General purpose buckets"]]], ["Tools", [["shell", "CloudShell"]]]], [
  {
    who: "Genomics lab · ticket GEN-7",
    ticket: "Upload `sample-0042.bam` (60 GB) to `s3://northwind-genomics/raw/` from CloudShell. The script uses `aws s3api put-object` and keeps failing. Also make sure failed uploads don't leave billed parts behind: add a lifecycle rule for the whole bucket that deletes incomplete multipart uploads after **7 days**.",
    setup: () => { const w = genomics(); w.shell = ["$ aws s3api put-object --bucket northwind-genomics --key raw/sample-0042.bam --body sample-0042.bam", "An error occurred (EntityTooLarge) when calling the PutObject operation: Your proposed upload exceeds the maximum allowed size"]; return w; },
    screen: "shell",
    predict: { q: "What's the largest object you can upload in a single PUT?", opts: [["5 GB", true], ["160 GB", false], ["5 TB", false]], right: "Right. A single PUT tops out at 5 GB. Above that you must use multipart upload, and it's recommended from about 100 MB.", wrong: "Not quite. A single PUT is limited to 5 GB; bigger files need multipart upload." },
    tasks: ["sample-0042.bam is in raw/ (uploaded with multipart)", "A whole-bucket lifecycle rule deletes incomplete multipart uploads after 7 days"],
    grade: (w) => { const u = w.lastUpload; const r = w.buckets[GEN].lifecycle.find((f) => f.a5 && f.mpu); return { checks: [!!u && u.ok && u.size === 60 * GB && u.multipart && !!w.buckets[GEN].objects["raw/sample-0042.bam"], !!r && r.scope === "all" && +r.mpuDays === 7], msg: u && !u.ok ? "put-object is a single PUT. `aws s3 cp` switches to multipart automatically for big files." : undefined }; },
    see: "`aws s3 cp` split the file into 8 MiB parts and uploaded them in parallel. If a part fails, only that part is retried, and the lifecycle rule cleans up any upload that never finishes.",
    brk: { text: "The network drops at 70% and nobody restarts the upload.", button: "Abandon the upload", apply: (api) => api.setFlash({ kind: "warn", title: "42 GB of uploaded parts are stored and billed", body: "Incomplete multipart uploads don't appear in the object list." }), result: "Those parts are invisible in the bucket but billed until the upload is completed or aborted. Your lifecycle rule removes them after 7 days. Without one, they stay forever." },
    remember: ["Single PUT: up to **5 GB**. **Multipart**: recommended above 100 MB, required above 5 GB, up to 10,000 parts.", "Parts upload **in parallel** and retry individually.", "Add a lifecycle rule to **delete incomplete multipart uploads**."],
  },
  {
    who: "Genomics lab · ticket GEN-9",
    ticket: "The Sydney lab uploads 20 GB read files to **northwind-genomics** in us-east-1 and it takes hours. Make long-distance uploads faster **without** moving the bucket: enable it on the bucket, then upload `reads-sydney.fastq.gz` to `raw/` through the faster endpoint.",
    setup: () => { const w = genomics(); w.env = { from: "sydney" }; w.startTab = "Properties"; return w; },
    screen: "bucket",
    predict: { q: "How does S3 Transfer Acceleration speed up uploads?", opts: [["It compresses files", false], ["Clients upload to a nearby edge location, then traffic rides the provider's backbone to the bucket", true], ["It copies the bucket to Sydney", false]], right: "Right. Acceleration routes uploads through the nearest edge location and over the backbone network.", wrong: "Not quite. It uses edge locations and the backbone network; the bucket stays where it is." },
    tasks: ["Transfer acceleration enabled on northwind-genomics", "reads-sydney.fastq.gz uploaded through the accelerate endpoint"],
    grade: (w) => { const u = w.lastUpload; return { checks: [w.buckets[GEN].accel, !!u && u.ok && u.accel && u.size === 20 * GB], msg: u && u.ok && !u.accel ? "That upload used the normal endpoint. Run `aws configure set default.s3.use_accelerate_endpoint true` first, then copy again." : undefined }; },
    see: "The same 20 GB file uploads several times faster through the edge network. You pay a per-GB acceleration fee, and only when it actually speeds up the transfer.",
    brk: { text: "Another team names their bucket `genomics.northwind.com` and tries to enable Transfer Acceleration.", button: "Enable it", apply: (api) => api.setFlash({ kind: "bad", title: "Transfer acceleration isn't supported for buckets whose names contain periods (.)." }), result: "Accelerated endpoints need DNS-compatible bucket names without dots. Pick names without periods if you might need acceleration." },
    remember: ["**Transfer Acceleration** uses edge locations: `bucket.s3-accelerate.amazonaws.com`.", "Best for **long-distance** uploads of large objects; combine it with multipart.", "Not available for bucket names with **dots**."],
  },
  {
    who: "IoT platform · incident INC-903",
    ticket: "At peak, sensors write **12,000 objects a second** through the Lambda function `ingest-sensor-readings`, and S3 returns **503 Slow Down**. All keys go under one prefix. Change the function's key layout (environment variables) so writes spread across enough prefixes.",
    setup: () => { const w = blankS3("northwind-iot"); w.env = { KEY_TEMPLATE: "readings/{date}/{sensor}-{ts}.json", SHARDS: "1", BUCKET: "northwind-iot" }; return w; },
    screen: "lambda",
    predict: { q: "How many PUT requests per second does S3 support per prefix?", opts: [["100", false], ["At least 3,500", true], ["Unlimited", false]], right: "Right. At least 3,500 PUT/COPY/POST/DELETE and 5,500 GET/HEAD per second per partitioned prefix, and there's no limit on the number of prefixes.", wrong: "Not quite. S3 supports at least 3,500 writes and 5,500 reads per second per prefix." },
    tasks: ["KEY_TEMPLATE starts with a {shard} prefix", "SHARDS is high enough for 12,000 PUT/s"],
    grade: (w) => { const e = w.env ?? {}; const s = +e.SHARDS; return { checks: [/^readings\/\{shard\}\//.test(e.KEY_TEMPLATE ?? "") || /^\{shard\}\//.test(e.KEY_TEMPLATE ?? ""), Number.isInteger(s) && s * 3500 >= 12000], msg: Number.isInteger(s) && s > 1 && s * 3500 < 12000 ? `${s} prefixes × 3,500 = ${(s * 3500).toLocaleString()} PUT/s, still below 12,000.` : undefined }; },
    tests: (w) => { const e = w.env ?? {}; const s = Math.max(1, +e.SHARDS || 1); const spread = /\{shard\}/.test(e.KEY_TEMPLATE ?? ""); const per = Math.round(12000 / (spread ? s : 1)); return [{ name: "Peak load: 12,000 PUT/s", expect: true, ok: per <= 3500, hops: [{ label: "Lambda writes", ok: true, why: `${spread ? s : 1} prefix${spread && s > 1 ? "es" : ""}` }, { label: "Per-prefix rate", ok: per <= 3500, why: `${per.toLocaleString()} PUT/s per prefix (limit 3,500)` }] }]; },
    see: "Writes now spread over several prefixes, each well under 3,500 PUT/s, and the 503s stop. S3 scales each new prefix automatically.",
    brk: { text: "Black Friday triples the load to **36,000 PUT/s** with the same layout.", button: "Run the peak", apply: (api) => api.setFlash({ kind: "warn", title: "503 Slow Down (some requests)", body: "S3 is scaling up the new partitions. Requests succeed after retries with exponential backoff." }), result: "S3 scales gradually as load grows, and returns 503s while it does. SDKs retry with exponential backoff; for planned spikes, add more prefixes ahead of time." },
    remember: ["S3 supports **3,500 writes and 5,500 reads per second per prefix**, with unlimited prefixes.", "Spread hot workloads across **more prefixes**; there's no need for random hashes anymore.", "For read-heavy hot objects, put **CloudFront** in front; retry 503s with **exponential backoff**."],
  },
]);

export const S3_LESSONS: Record<string, LessonDef<S3W>> = { "s3-1": S3_1, "s3-2": S3_2, "s3-3": S3_3, "s3-4": S3_4, "s3-5": S3_5, "s3-6": S3_6 };
// Keep the clone/freshLc helpers referenced for tests run from the console hook.
export const __s3 = { clone, freshLc, evaluate };
