"use client";

import { useState, type ReactNode } from "react";
import { Actions, Btn, Card, Check, Field, Flash, Head, Inp, KV, Radio, Sel, Table, Tabs, cx, type Api } from "./engine";

// The simulated S3 console (plus the few neighbouring pages S3 lessons need: Storage Lens, CloudFront origins,
// Batch Operations, CloudShell and a Lambda function's environment variables). Labels, defaults and messages follow
// the real console as observed in December 2026.

export interface Ver { vid: string; size: number; cls: string; dm?: boolean; at: string; owner?: string }
export interface LcForm {
  name: string; scope: "filter" | "all"; prefix: string; ackAll: boolean; a1: boolean; a2: boolean; a3: boolean; a4: boolean; a5: boolean; ackTr: boolean;
  t1: { cls: string; days: string }[]; t2: { cls: string; days: string }; exp: string; ncDays: string; ncKeep: string; dm: boolean; mpu: boolean; mpuDays: string;
}
export interface Bucket {
  region: string; created: string; versioning: "Disabled" | "Enabled" | "Suspended";
  objects: Record<string, Ver[]>;
  /** Display-only folders with a storage class (S3-2). */
  folders?: Record<string, { desc: string; cls: string }>;
  lifecycle: LcForm[];
  bpa: [boolean, boolean, boolean, boolean];
  ownership: "BucketOwnerEnforced" | "BucketOwnerPreferred" | "ObjectWriter";
  policy: string;
  enc: { type: "SSE-S3" | "SSE-KMS" | "DSSE-KMS"; key?: string; bucketKey: boolean; blockSSEC: boolean };
  replication: { name: string; dest: string; existing: boolean; dm: boolean }[];
  lock: { enabled: boolean; mode?: "GOVERNANCE" | "COMPLIANCE"; period?: number; unit?: "Days" | "Years" };
  accel: boolean;
  /** Storage Lens snapshot in TB. */
  lens?: { current: number; noncurrent: number; mpu: number };
  /** Objects that exist but aren't listed one by one (replication missions). */
  bulk?: number;
}
export interface S3W {
  buckets: Record<string, Bucket>;
  /** Names taken by other accounts in the global namespace. */
  taken: string[];
  kms: Record<string, string>;
  cf?: { id: string; domain: string; bucket: string; access: "public" | "oac" | "oai"; oac?: string };
  presign?: { key: string; minutes: number };
  jobs: { id: string; op: string; bucket: string; status: string; total: number }[];
  shell: string[];
  lastUpload?: { key: string; size: number; multipart: boolean; accel: boolean; ok: boolean };
  env?: Record<string, string>;
  bucket: string;
  /** Tab the bucket page opens on when none is chosen. */
  startTab?: string;
}

export const GB = 1024 ** 3;
export const CLASSES: [id: string, name: string, desc: string, min: string][] = [
  ["STANDARD_IA", "Standard-IA", "Infrequently accessed data (once a month) with milliseconds access", "30 days minimum storage duration"],
  ["INTELLIGENT_TIERING", "Intelligent-Tiering", "Data with changing or unknown access patterns", "No minimum storage duration"],
  ["ONEZONE_IA", "One Zone-IA", "Recreatable, infrequently accessed data (once a month) with milliseconds access", "30 days minimum storage duration"],
  ["GLACIER_IR", "Glacier Instant Retrieval", "Long-lived archive data accessed once a quarter with instant retrieval in milliseconds", "90 days minimum storage duration"],
  ["GLACIER", "Glacier Flexible Retrieval (formerly Glacier)", "Long-lived archive data accessed once a year with retrieval of minutes to hours", "90 days minimum storage duration"],
  ["DEEP_ARCHIVE", "Glacier Deep Archive", "Long-lived archive data accessed less than once a year with retrieval of hours", "180 days minimum storage duration"],
];
export const CN: Record<string, string> = { STANDARD: "Standard", ...Object.fromEntries(CLASSES.map((c) => [c[0], c[1].replace(" (formerly Glacier)", "")])) };

export const newBucket = (p: Partial<Bucket> = {}): Bucket => ({
  region: "us-east-1", created: "December 2, 2026, 10:14:22 (UTC-08:00)", versioning: "Disabled", objects: {}, lifecycle: [], bpa: [true, true, true, true],
  ownership: "BucketOwnerEnforced", policy: "", enc: { type: "SSE-S3", bucketKey: true, blockSSEC: true }, replication: [], lock: { enabled: false }, accel: false, ...p,
});
export const blankS3 = (bucket: string, b: Partial<Bucket> = {}): S3W => ({ buckets: { [bucket]: newBucket(b) }, taken: [], kms: { "aws/s3": "arn:aws:kms:us-east-1:111122223333:alias/aws/s3" }, jobs: [], shell: [], bucket });
export const ver = (size: number, cls = "STANDARD", at = "November 28, 2026, 09:12:40", p: Partial<Ver> = {}): Ver => ({ vid: Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12), size, cls, at, ...p });
export const fmtSize = (b: number) => (b >= GB ? `${(b / GB).toFixed(1)} GB` : b >= 1024 ** 2 ? `${(b / 1024 ** 2).toFixed(1)} MB` : `${(b / 1024).toFixed(1)} KB`);
const REGIONS: Record<string, string> = { "us-east-1": "US East (N. Virginia) us-east-1", "us-west-2": "US West (Oregon) us-west-2" };

type A = Api<S3W>;
export const S3_WIDE = (s: string) => /^(create|edit-|lc-|rep-|sc-|del|batch-create|cf-origin|lambda-env)/.test(s);

export function s3Crumbs(api: A): string[] {
  const b = api.params.b ?? api.w.bucket;
  const sc = api.screen;
  const map: Record<string, string[]> = {
    buckets: ["Amazon S3", "Buckets"], create: ["Amazon S3", "Buckets", "Create bucket"], bucket: ["Amazon S3", "Buckets", b],
    lens: ["Amazon S3", "Storage Lens", "Dashboards", "default-account-dashboard"], cf: ["CloudFront", "Distributions", api.w.cf?.id ?? ""], "cf-origin": ["CloudFront", "Distributions", api.w.cf?.id ?? "", "Edit origin"],
    batch: ["Amazon S3", "Batch Operations"], "batch-create": ["Amazon S3", "Batch Operations", "Create job"], shell: ["CloudShell", "us-east-1"], lambda: ["Lambda", "Functions", "ingest-sensor-readings"], "lambda-env": ["Lambda", "Functions", "ingest-sensor-readings", "Edit environment variables"],
  };
  if (map[sc]) return map[sc];
  const label: Record<string, string> = { "edit-versioning": "Edit Bucket Versioning", "edit-enc": "Edit default encryption", "edit-accel": "Edit transfer acceleration", "edit-lock": "Edit Object Lock", "edit-bpa": "Edit Block public access (bucket settings)", "edit-policy": "Edit bucket policy", "edit-own": "Edit Object Ownership", "lc-form": "Lifecycle configuration", "rep-form": "Replication rules", "sc-edit": "Edit storage class", del: "Delete objects" };
  return ["Amazon S3", "Buckets", b, label[sc] ?? sc];
}

export function S3Screen({ api }: { api: A }) {
  const S: Record<string, (p: { api: A }) => ReactNode> = {
    buckets: Buckets, create: Create, bucket: BucketPage, "edit-versioning": EditVersioning, "edit-enc": EditEnc, "edit-accel": EditAccel, "edit-lock": EditLock,
    "edit-bpa": EditBpa, "edit-policy": EditPolicy, "edit-own": EditOwnership, "lc-form": LcFormPage, "rep-form": RepForm, "sc-edit": ScEdit, del: DeleteObjects,
    lens: Lens, cf: Cf, "cf-origin": CfOrigin, batch: Batch, "batch-create": BatchCreate, shell: Shell, lambda: Lambda, "lambda-env": LambdaEnv,
  };
  const C = S[api.screen] ?? Buckets;
  return <C key={api.screen + (api.params.b ?? "") + (api.params.tab ?? "")} api={api} />;
}
const bk = (api: A) => api.w.buckets[api.params.b ?? api.w.bucket];
const bname = (api: A) => api.params.b ?? api.w.bucket;
const toBucket = (api: A, tab: string, b = bname(api)) => ["bucket", { b, tab }] as const;

// ---------- Buckets ----------

function Buckets({ api }: { api: A }) {
  const names = Object.keys(api.w.buckets);
  return (
    <>
      <Tabs tabs={["General purpose buckets", "Directory buckets"]} on="General purpose buckets" set={() => {}} />
      <Card title="General purpose buckets" count={names.length} actions={<><Btn kind="sec">↻</Btn><Btn kind="sec" disabled>Copy ARN</Btn><Btn kind="sec" disabled>Empty</Btn><Btn kind="sec" disabled>Delete</Btn><Btn onClick={() => api.go("create")}>Create bucket</Btn></>}
        desc="Buckets are containers for data stored in S3.">
        <input className="inp" style={{ maxWidth: 430, margin: "8px 0" }} placeholder="⌕ Find buckets by name" />
        <Table rows={names.map((n) => [n, n] as [string, string])} empty={<><b>No buckets</b>You don&apos;t have any buckets.</>} cols={[
          { h: "Name", v: (n) => <a onClick={() => api.go("bucket", { b: n, tab: "Objects" })}>{n}</a> }, { h: "AWS Region", v: (n) => REGIONS[api.w.buckets[n].region] }, { h: "Creation date", v: (n) => api.w.buckets[n].created },
        ]} />
      </Card>
    </>
  );
}

function nameErrors(name: string, taken: string[], existing: string[]): string | null {
  if (name.length < 3 || name.length > 63) return "Bucket name must be between 3 and 63 characters long.";
  if (/[A-Z]/.test(name)) return "Bucket name must not contain uppercase characters.";
  if (/\s/.test(name)) return "Bucket name must not contain spaces.";
  if (/[^a-z0-9.-]/.test(name)) return "Bucket name can contain only lowercase letters, numbers, dots (.), and hyphens (-).";
  if (!/^[a-z0-9].*[a-z0-9]$/.test(name)) return "Bucket name must start and end with a lowercase letter or number.";
  if (/\.\./.test(name) || /^\d+\.\d+\.\d+\.\d+$/.test(name)) return "Bucket name must not contain two adjacent periods or be formatted as an IP address.";
  if (taken.includes(name)) return "A bucket with the same name already exists in the global namespace. Bucket names must be unique across all accounts in a partition.";
  if (existing.includes(name)) return "You already own a bucket with this name.";
  return null;
}

function Create({ api }: { api: A }) {
  const [name, setName] = useState("");
  const [acl, setAcl] = useState("disabled");
  const [bpa, setBpa] = useState<[boolean, boolean, boolean, boolean]>([true, true, true, true]);
  const [ack, setAck] = useState(false);
  const [vers, setVers] = useState("Disable");
  const [enc, setEnc] = useState<"SSE-S3" | "SSE-KMS" | "DSSE-KMS">("SSE-S3");
  const [bkey, setBkey] = useState("Enable");
  const [lock, setLock] = useState("Disable");
  const [err, setErr] = useState<Record<string, string>>({});
  const all = bpa.every(Boolean);
  const bpaLabels = ["Block public access to buckets and objects granted through new access control lists (ACLs)", "Block public access to buckets and objects granted through any access control lists (ACLs)", "Block public access to buckets and objects granted through new public bucket or access point policies", "Block public and cross-account access to buckets and objects through any public bucket or access point policies"];
  const save = () => {
    const e: Record<string, string> = {};
    const ne = nameErrors(name, api.w.taken, Object.keys(api.w.buckets));
    if (ne) e.name = ne;
    if (!all && !ack) e.ack = "You must acknowledge that the current settings might result in this bucket and the objects within becoming public.";
    if (lock === "Enable" && vers !== "Enable") e.lock = "Object Lock works only in versioned buckets. Enabling Object Lock automatically enables Bucket Versioning.";
    setErr(e);
    if (Object.keys(e).length) { document.querySelector(".errmsg")?.scrollIntoView({ block: "center" }); return; }
    api.commit((w) => {
      w.buckets[name] = newBucket({ created: "December 20, 2026, 09:30:11 (UTC-08:00)", versioning: vers === "Enable" || lock === "Enable" ? "Enabled" : "Disabled", ownership: acl === "disabled" ? "BucketOwnerEnforced" : "ObjectWriter", bpa, enc: { type: enc, key: enc === "SSE-S3" ? undefined : "aws/s3", bucketKey: enc !== "DSSE-KMS" && bkey === "Enable", blockSSEC: true }, lock: { enabled: lock === "Enable" } });
      w.bucket = name;
    }, { kind: "ok", title: `Successfully created bucket "${name}"`, body: "To upload files and folders, or to configure additional bucket settings, choose View details." }, "buckets");
  };
  return (
    <>
      <Head title="Create bucket" desc="Buckets are containers for data stored in S3." />
      <Card title="General configuration">
        <KV items={[["AWS Region", "US East (N. Virginia) us-east-1"]]} />
        <div className="lbl" style={{ marginTop: 12 }}>Bucket type</div>
        <Radio name="bt" value="gp" cur="gp" set={() => {}} sub="Recommended for most use cases and access patterns. General purpose buckets are the original S3 bucket type. They allow a mix of storage classes that redundantly store objects across multiple Availability Zones.">General purpose</Radio>
        <Radio name="bt" value="dir" cur="gp" set={() => {}} sub="Recommended for low-latency use cases. These buckets use only the S3 Express One Zone storage class.">Directory</Radio>
        <div className="lbl" style={{ marginTop: 12 }}>Bucket namespace</div>
        <Radio name="ns" value="global" cur="global" set={() => {}} sub="Bucket names must be unique across all AWS accounts in all Regions within a partition.">Global namespace</Radio>
        <Field label="Bucket name" err={err.name} hint="Bucket names must be 3 to 63 characters and unique within the global namespace. Bucket names must also begin and end with a letter or number. Valid characters are a-z, 0-9, periods (.), and hyphens (-)."><Inp value={name} err={!!err.name} set={setName} placeholder="amzn-s3-demo-bucket" /></Field>
        <Field label={<>Copy settings from existing bucket - <i>optional</i></>} hint="Only the bucket settings in the following configuration are copied."><Btn kind="sec">Choose bucket</Btn></Field>
      </Card>
      <Card title="Object Ownership" desc="Control ownership of objects written to this bucket from other AWS accounts and the use of access control lists (ACLs). Object ownership determines who can specify access to objects.">
        <Radio name="acl" value="disabled" cur={acl} set={setAcl} sub="All objects in this bucket are owned by this account. Access to this bucket and its objects is specified using only policies.">ACLs disabled (recommended)</Radio>
        <Radio name="acl" value="enabled" cur={acl} set={setAcl} sub="Objects in this bucket can be owned by other AWS accounts. Access to this bucket and its objects can be specified using ACLs.">ACLs enabled</Radio>
        <div className="hint">Object Ownership: {acl === "disabled" ? "Bucket owner enforced" : "Object writer"}</div>
      </Card>
      <Card title="Block Public Access settings for this bucket" desc="Public access is granted to buckets and objects through access control lists (ACLs), bucket policies, access point policies, or all. In order to ensure that public access to this bucket and its objects is blocked, turn on Block all public access.">
        <Check on={all} set={(v) => setBpa([v, v, v, v])} sub="Turning this setting on is the same as turning on all four settings below. Each of the following settings are independent of one another.">Block <i>all</i> public access</Check>
        <div style={{ marginLeft: 24 }}>{bpaLabels.map((l, i) => <Check key={i} on={bpa[i]} set={(v) => setBpa(bpa.map((x, j) => (j === i ? v : x)) as [boolean, boolean, boolean, boolean])}>{l}</Check>)}</div>
        {!all && <Flash kind="warn" title="Turning off block all public access might result in this bucket and the objects within becoming public">AWS recommends that you turn on block all public access, unless public access is required for specific and verified use cases such as static website hosting.<Check on={ack} set={setAck}>I acknowledge that the current settings might result in this bucket and the objects within becoming public.</Check>{err.ack && <div className="errmsg">{err.ack}</div>}</Flash>}
      </Card>
      <Card title="Bucket Versioning" desc="Versioning is a means of keeping multiple variants of an object in the same bucket. You can use versioning to preserve, retrieve, and restore every version of every object stored in your Amazon S3 bucket.">
        <Radio name="v" value="Disable" cur={vers} set={setVers}>Disable</Radio><Radio name="v" value="Enable" cur={vers} set={setVers}>Enable</Radio>
      </Card>
      <Card title={<>Tags - <i>optional</i> (0)</>}><Btn kind="sec">Add new tag</Btn></Card>
      <Card title="Default encryption" desc="Server-side encryption is automatically applied to new objects stored in this bucket.">
        <div className="lbl">Encryption type</div>
        <Radio name="e" value="SSE-S3" cur={enc} set={(v) => setEnc(v as "SSE-S3")}>Server-side encryption with Amazon S3 managed keys (SSE-S3)</Radio>
        <Radio name="e" value="SSE-KMS" cur={enc} set={(v) => setEnc(v as "SSE-KMS")}>Server-side encryption with AWS Key Management Service keys (SSE-KMS)</Radio>
        <Radio name="e" value="DSSE-KMS" cur={enc} set={(v) => setEnc(v as "DSSE-KMS")}>Dual-layer server-side encryption with AWS Key Management Service keys (DSSE-KMS)</Radio>
        <div className="lbl" style={{ marginTop: 10 }}>Bucket Key</div>
        {enc === "DSSE-KMS" ? <div className="hint">S3 Bucket Keys aren&apos;t supported for DSSE-KMS.</div> : <><Radio name="bk" value="Disable" cur={bkey} set={setBkey}>Disable</Radio><Radio name="bk" value="Enable" cur={bkey} set={setBkey}>Enable</Radio></>}
      </Card>
      <Card title="Default storage class - new"><Sel value="STANDARD" set={() => {}} options={[["STANDARD", "Standard"]]} /></Card>
      <Card title="Advanced settings">
        <div className="lbl">Object Lock</div><div className="hint">Store objects using a write-once-read-many (WORM) model to help you prevent objects from being deleted or overwritten for a fixed amount of time or indefinitely. Object Lock works only in versioned buckets.</div>
        <Radio name="ol" value="Disable" cur={lock} set={setLock}>Disable</Radio><Radio name="ol" value="Enable" cur={lock} set={setLock}>Enable</Radio>
        {err.lock && <div className="errmsg">{err.lock}</div>}
      </Card>
      <Flash kind="info">After creating the bucket, you can upload files and folders to the bucket, and configure additional bucket settings.</Flash>
      <Actions><Btn kind="txt" onClick={() => api.go("buckets")}>Cancel</Btn><Btn onClick={save}>Create bucket</Btn></Actions>
    </>
  );
}

// ---------- Bucket page ----------

const TABS = ["Objects", "Metadata", "Properties", "Permissions", "Metrics", "Management", "Access Points"];
function BucketPage({ api }: { api: A }) {
  const b = bk(api);
  const tab = api.params.tab ?? api.w.startTab ?? "Objects";
  if (!b) return <Buckets api={api} />;
  return (
    <>
      <h1>{bname(api)} <span className="info">Info</span></h1>
      <div className="tabs">{TABS.map((t) => <span key={t} className={cx(t === tab && "on")} onClick={() => api.go("bucket", { b: bname(api), tab: t })}>{t}</span>)}</div>
      {tab === "Objects" && <Objects api={api} />}
      {tab === "Properties" && <Properties api={api} />}
      {tab === "Permissions" && <Permissions api={api} />}
      {tab === "Management" && <Management api={api} />}
      {["Metadata", "Metrics", "Access Points"].includes(tab) && <Card><div className="empty">Nothing to show in this lab.</div></Card>}
    </>
  );
}

function Objects({ api }: { api: A }) {
  const b = bk(api);
  const [show, setShow] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const [menu, setMenu] = useState(false);
  const [presign, setPresign] = useState(false);
  const [mins, setMins] = useState("60");
  const [unit, setUnit] = useState("Minutes");
  const [perr, setPerr] = useState("");
  const keys = Object.keys(b.objects).sort();
  const folders = Object.entries(b.folders ?? {});
  type Row = { id: string; name: string; type: string; at: string; size: string; cls: string; vid?: string; folder?: boolean; latest?: boolean };
  const rows: Row[] = [
    ...folders.map(([f, x]) => ({ id: `f:${f}`, name: f, type: "Folder", at: "–", size: "–", cls: CN[x.cls] ?? x.cls, folder: true })),
    ...keys.flatMap((k) => {
      const vs = b.objects[k];
      if (!show) return vs[0] && !vs[0].dm ? [{ id: `o:${k}`, name: k, type: k.split(".").pop() ?? "", at: vs[0].at, size: fmtSize(vs[0].size), cls: CN[vs[0].cls] }] : [];
      return vs.map((v, i) => ({ id: `v:${k}|${v.vid}`, name: k, type: v.dm ? "Delete marker" : k.split(".").pop() ?? "", at: v.at, size: v.dm ? "0 B" : fmtSize(v.size), cls: v.dm ? "–" : CN[v.cls], vid: v.vid, latest: i === 0 }));
    }),
  ];
  const count = show ? rows.length : rows.length + (b.bulk ?? 0);
  const one = sel.length === 1 && sel[0].startsWith("o:") ? sel[0].slice(2) : null;
  return (
    <Card title="Objects" count={count} actions={<>
      <Btn kind="sec">↻</Btn><Btn kind="sec" disabled={!sel.length}>Copy S3 URI</Btn><Btn kind="sec" disabled={!sel.length}>Download</Btn>
      <Btn kind="sec" disabled={!sel.length} onClick={() => api.go("del", { b: bname(api), sel: sel.join(","), versions: show ? "1" : "" })}>Delete</Btn>
      <span style={{ position: "relative" }}><Btn kind="sec" onClick={() => setMenu(!menu)}>Actions ▾</Btn>
        {menu && <div className="srcmenu" style={{ width: 240, right: 0, left: "auto" }}>
          <div className="o" onMouseDown={() => { setMenu(false); if (sel.length) api.go("sc-edit", { b: bname(api), sel: sel.join(",") }); }} style={{ color: sel.length ? undefined : "#a4a7ad" }}>Edit storage class</div>
          <div className="o" onMouseDown={() => { setMenu(false); if (one) setPresign(true); }} style={{ color: one ? undefined : "#a4a7ad" }}>Share with a presigned URL</div>
          <div className="o" style={{ color: "#a4a7ad" }}>Edit server-side encryption</div><div className="o" style={{ color: "#a4a7ad" }}>Initiate restore</div>
        </div>}
      </span>
      <Btn kind="sec">Create folder</Btn><Btn onClick={() => api.go("shell")}>⇪ Upload</Btn></>}
      desc="Objects are the fundamental entities stored in Amazon S3. For others to access your objects, you'll need to explicitly grant them permissions.">
      <div style={{ display: "flex", gap: 14, alignItems: "center", margin: "10px 0" }}>
        <input className="inp" style={{ maxWidth: 430 }} placeholder="⌕ Find objects by prefix" />
        {b.versioning !== "Disabled" && <label className="chk" style={{ margin: 0 }}><input type="checkbox" checked={show} onChange={(e) => { setShow(e.target.checked); setSel([]); }} /> Show versions</label>}
      </div>
      <table><thead><tr><th style={{ width: 28 }} /><th>Name ▲</th><th>Type<span className="f">▽</span></th>{show && <th>Version ID</th>}<th>Last modified<span className="f">▽</span></th><th>Size<span className="f">▽</span></th><th>Storage class<span className="f">▽</span></th></tr></thead>
        <tbody>
          {rows.length ? rows.map((r) => (
            <tr key={r.id}><td><input type="checkbox" checked={sel.includes(r.id)} onChange={(e) => setSel(e.target.checked ? [...sel, r.id] : sel.filter((x) => x !== r.id))} /></td>
              <td>{r.folder ? "📁 " : ""}<a>{r.name}</a>{r.folder && <div className="hint" style={{ margin: 0 }}>{(b.folders ?? {})[r.name]?.desc}</div>}</td><td>{r.type}</td>{show && <td className="mono" style={{ fontSize: 11.5 }}>{r.vid}{r.latest ? " (Current version)" : ""}</td>}<td>{r.at}</td><td>{r.size}</td><td>{r.cls}</td></tr>
          )) : <tr><td colSpan={7}><div className="empty"><b>No objects</b>You don&apos;t have any objects in this bucket.</div></td></tr>}
          {!show && b.bulk ? <tr><td /><td colSpan={5} className="desc">…and {b.bulk.toLocaleString()} more objects</td></tr> : null}
        </tbody></table>
      {presign && one && (
        <div className="modal"><div>
          <h2>Share with a presigned URL</h2>
          <p className="desc" style={{ margin: "6px 0 10px" }}>The presigned URL will be valid for the time interval you specify, up to 12 hours. It grants access to <code>{one}</code> using your credentials.</p>
          <div className="row" style={{ gridTemplateColumns: "1fr 1fr" }}><Field label="Time interval until the presigned URL expires" err={perr}><Inp value={mins} err={!!perr} set={setMins} /></Field><Field label="Unit"><Sel value={unit} set={setUnit} options={["Minutes", "Hours"]} /></Field></div>
          <Actions><Btn kind="txt" onClick={() => setPresign(false)}>Cancel</Btn><Btn onClick={() => {
            const m = +mins * (unit === "Hours" ? 60 : 1);
            if (!/^\d+$/.test(mins) || m < 1) { setPerr("Enter a whole number greater than 0."); return; }
            if (m > 720) { setPerr("The time interval can't be more than 12 hours (720 minutes)."); return; }
            setPresign(false);
            api.commit((w) => { w.presign = { key: one, minutes: m }; }, { kind: "ok", title: "Presigned URL copied to clipboard", body: `The URL for ${one} expires in ${m} minutes.` });
          }}>Create presigned URL</Btn></Actions>
        </div></div>
      )}
    </Card>
  );
}

function DeleteObjects({ api }: { api: A }) {
  const b = bk(api);
  const sel = (api.params.sel ?? "").split(",").filter(Boolean);
  const versions = api.params.versions === "1";
  const [confirm, setConfirm] = useState("");
  const word = versions ? "permanently delete" : "delete";
  return (
    <>
      <Head title="Delete objects" />
      {versions ? <Flash kind="bad" title="Deleting the specified objects can't be undone.">You&apos;ve selected specific object versions. Deleting a version permanently removes it.</Flash>
        : b.versioning === "Enabled" ? <Flash kind="info" title="Deleting the specified objects adds delete markers to them.">If you need to undo the delete action, you can delete the delete markers. Show versions to see them.</Flash>
          : <Flash kind="bad" title="Deleting the specified objects can't be undone.">This bucket doesn&apos;t have versioning enabled.</Flash>}
      <Card title="Specified objects">{sel.map((s) => <div key={s} className="mono">{s.replace(/^[ovf]:/, "").replace("|", "  version ")}</div>)}</Card>
      <Card title={versions ? "Permanently delete objects?" : "Delete objects?"}><Field label={`To confirm deletion, type ${word} in the text input field.`}><Inp value={confirm} set={setConfirm} placeholder={word} /></Field></Card>
      <Actions><Btn kind="txt" onClick={() => api.go("bucket", { b: bname(api), tab: "Objects" })}>Cancel</Btn><Btn disabled={confirm !== word} onClick={() => api.commit((w) => {
        const B = w.buckets[bname(api)];
        for (const s of sel) {
          if (s.startsWith("v:")) { const [k, vid] = s.slice(2).split("|"); B.objects[k] = B.objects[k].filter((v) => v.vid !== vid); if (!B.objects[k].length) delete B.objects[k]; }
          else if (s.startsWith("o:")) { const k = s.slice(2); if (B.versioning === "Disabled") delete B.objects[k]; else B.objects[k].unshift(ver(0, "STANDARD", "December 20, 2026, 09:41:02", { dm: true })); }
        }
      }, { kind: "ok", title: `Successfully deleted objects`, body: versions ? "The specified versions were permanently deleted." : "View details below." }, "bucket", { b: bname(api), tab: "Objects" })}>Delete objects</Btn></Actions>
    </>
  );
}

function ScEdit({ api }: { api: A }) {
  const sel = (api.params.sel ?? "").split(",").filter(Boolean);
  const [cls, setCls] = useState("STANDARD");
  const rows: [string, string, string, string, string, string][] = [
    ["STANDARD", "Standard", "Frequently accessed data (more than once a month) with milliseconds access", "≥ 3", "–", "–"],
    ["INTELLIGENT_TIERING", "Intelligent-Tiering", "Data with changing or unknown access patterns", "≥ 3", "–", "Per-object fees apply for objects ≥ 128 KB"],
    ["STANDARD_IA", "Standard-IA", "Infrequently accessed data (once a month) with milliseconds access", "≥ 3", "30 days", "128 KB"],
    ["ONEZONE_IA", "One Zone-IA", "Recreatable, infrequently accessed data (once a month) stored in a single Availability Zone with milliseconds access", "1", "30 days", "128 KB"],
    ["GLACIER_IR", "Glacier Instant Retrieval", "Long-lived archive data accessed once a quarter with instant retrieval in milliseconds", "≥ 3", "90 days", "128 KB"],
    ["GLACIER", "Glacier Flexible Retrieval", "Long-lived archive data accessed once a year with retrieval of minutes to hours", "≥ 3", "90 days", "–"],
    ["DEEP_ARCHIVE", "Glacier Deep Archive", "Long-lived archive data accessed less than once a year with retrieval of hours", "≥ 3", "180 days", "–"],
  ];
  return (
    <>
      <Head title="Edit storage class" desc="Changing the storage class copies the objects with the new storage class." />
      <Card title="Specified objects">{sel.map((s) => <div key={s} className="mono">{s.replace(/^[of]:/, "")}</div>)}</Card>
      <Card title="Storage class" desc="Amazon S3 offers a range of storage classes designed for different use cases.">
        <table><thead><tr><th style={{ width: 28 }} /><th>Storage class</th><th>Designed for</th><th>Availability Zones</th><th>Min storage duration</th><th>Min billable object size</th></tr></thead><tbody>
          {rows.map((r) => <tr key={r[0]} onClick={() => setCls(r[0])} style={{ cursor: "pointer", background: cls === r[0] ? "var(--blue-soft)" : undefined }}><td><input type="radio" readOnly checked={cls === r[0]} /></td><td><b>{r[1]}</b></td><td>{r[2]}</td><td>{r[3]}</td><td>{r[4]}</td><td>{r[5]}</td></tr>)}
        </tbody></table>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("bucket", { b: bname(api), tab: "Objects" })}>Cancel</Btn><Btn onClick={() => api.commit((w) => {
        const B = w.buckets[bname(api)];
        for (const s of sel) { if (s.startsWith("f:") && B.folders?.[s.slice(2)]) B.folders[s.slice(2)].cls = cls; if (s.startsWith("o:") && B.objects[s.slice(2)]) B.objects[s.slice(2)][0].cls = cls; }
      }, { kind: "ok", title: "Successfully edited storage class", body: `${sel.length} item${sel.length > 1 ? "s" : ""} copied with storage class ${CN[cls]}.` }, "bucket", { b: bname(api), tab: "Objects" })}>Save changes</Btn></Actions>
    </>
  );
}

// ---------- Properties ----------

function Properties({ api }: { api: A }) {
  const b = bk(api), n = bname(api);
  const go = (s: string) => api.go(s, { b: n });
  return (
    <>
      <Card title="Bucket overview"><KV items={[["AWS Region", REGIONS[b.region]], ["Amazon Resource Name (ARN)", <code key="a">arn:aws:s3:::{n}</code>], ["Creation date", b.created]]} /></Card>
      <Card title="Bucket Versioning" actions={<Btn kind="sec" onClick={() => go("edit-versioning")}>Edit</Btn>} desc="Versioning is a means of keeping multiple variants of an object in the same bucket.">
        <KV items={[["Bucket Versioning", b.versioning === "Disabled" ? "Disabled" : b.versioning], ["Multi-factor authentication (MFA) delete", "Disabled"]]} />
      </Card>
      <Card title="Default encryption" actions={<Btn kind="sec" onClick={() => go("edit-enc")}>Edit</Btn>} desc="Server-side encryption is automatically applied to new objects stored in this bucket.">
        <KV items={[["Encryption type", b.enc.type === "SSE-S3" ? "Server-side encryption with Amazon S3 managed keys (SSE-S3)" : b.enc.type === "SSE-KMS" ? "Server-side encryption with AWS Key Management Service keys (SSE-KMS)" : "Dual-layer server-side encryption with AWS Key Management Service keys (DSSE-KMS)"], ...(b.enc.key ? [["Encryption key ARN", b.enc.key === "aws/s3" ? "AWS managed key (aws/s3)" : `alias/${b.enc.key}`] as [string, string]] : []), ["Bucket Key", b.enc.type === "DSSE-KMS" ? "Not supported" : b.enc.bucketKey ? "Enabled" : "Disabled"], ["Blocked encryption types", b.enc.blockSSEC ? "SSE-C" : "None"]]} />
      </Card>
      <Card title="Default storage class - new"><KV items={[["Storage class", "Standard"]]} /></Card>
      <Card title="Transfer acceleration" actions={<Btn kind="sec" onClick={() => go("edit-accel")}>Edit</Btn>} desc="Use an accelerated endpoint for faster data transfers.">
        <KV items={[["Transfer acceleration", b.accel ? "Enabled" : "Disabled"], ...(b.accel ? [["Accelerated endpoint", `${n}.s3-accelerate.amazonaws.com`] as [string, string]] : [])]} />
      </Card>
      <Card title="Object Lock" actions={<Btn kind="sec" onClick={() => go("edit-lock")}>Edit</Btn>} desc="Store objects using a write-once-read-many (WORM) model to help you prevent objects from being deleted or overwritten for a fixed amount of time or indefinitely. Object Lock works only in versioned buckets.">
        <KV items={[["Object Lock", b.lock.enabled ? "Enabled" : "Disabled"], ...(b.lock.enabled ? [["Default retention", b.lock.mode ? "Enabled" : "Disabled"] as [string, string], ["Default retention mode", b.lock.mode === "COMPLIANCE" ? "Compliance" : b.lock.mode === "GOVERNANCE" ? "Governance" : "–"] as [string, string], ["Default retention period", b.lock.period ? `${b.lock.period} ${b.lock.unit}` : "–"] as [string, string]] : [])]} />
      </Card>
      <Card title="Requester pays"><KV items={[["Requester pays", "Disabled"]]} /></Card>
      <Card title="Static website hosting"><KV items={[["Static website hosting", "Disabled"]]} /></Card>
    </>
  );
}

function EditVersioning({ api }: { api: A }) {
  const b = bk(api);
  const [v, setV] = useState(b.versioning === "Enabled" ? "Enable" : "Suspend");
  return (
    <>
      <Head title="Edit Bucket Versioning" />
      <Card title="Bucket Versioning" desc="Versioning is a means of keeping multiple variants of an object in the same bucket. You can use versioning to preserve, retrieve, and restore every version of every object stored in your Amazon S3 bucket. With versioning, you can easily recover from both unintended user actions and application failures.">
        <Radio name="v" value="Suspend" cur={v} set={setV} sub="This suspends the creation of object versions for all operations but preserves any existing object versions.">Suspend</Radio>
        <Radio name="v" value="Enable" cur={v} set={setV}>Enable</Radio>
        {b.lock.enabled && v === "Suspend" && <Flash kind="bad">Versioning can&apos;t be suspended on a bucket with Object Lock enabled.</Flash>}
        <div className="lbl" style={{ marginTop: 10 }}>Multi-factor authentication (MFA) delete</div><div className="hint">An additional layer of security that requires multi-factor authentication for changing Bucket Versioning settings and permanently deleting object versions. To modify MFA delete settings, use the AWS CLI, AWS SDK, or the Amazon S3 REST API with the root user.</div>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go(...toBucket(api, "Properties"))}>Cancel</Btn><Btn disabled={b.lock.enabled && v === "Suspend"} onClick={() => api.commit((w) => { const B = w.buckets[bname(api)]; B.versioning = v === "Enable" ? "Enabled" : B.versioning === "Disabled" && v === "Suspend" ? "Disabled" : "Suspended"; }, { kind: "ok", title: "Successfully edited Bucket Versioning." }, ...toBucket(api, "Properties"))}>Save changes</Btn></Actions>
    </>
  );
}

function EditEnc({ api }: { api: A }) {
  const b = bk(api);
  const [type, setType] = useState(b.enc.type);
  const [keyMode, setKeyMode] = useState(b.enc.key && b.enc.key !== "aws/s3" ? "choose" : "aws");
  const [key, setKey] = useState(b.enc.key && b.enc.key !== "aws/s3" ? b.enc.key : Object.keys(api.w.kms).find((k) => k !== "aws/s3") ?? "");
  const [bkey, setBkey] = useState(b.enc.bucketKey ? "Enable" : "Disable");
  const [ssec, setSsec] = useState(b.enc.blockSSEC);
  return (
    <>
      <Head title="Edit default encryption" />
      <Card title="Default encryption" desc="Server-side encryption is automatically applied to new objects stored in this bucket.">
        <div className="lbl">Encryption type</div>
        <Radio name="e" value="SSE-S3" cur={type} set={(v) => setType(v as "SSE-S3")}>Server-side encryption with Amazon S3 managed keys (SSE-S3)</Radio>
        <Radio name="e" value="SSE-KMS" cur={type} set={(v) => setType(v as "SSE-KMS")}>Server-side encryption with AWS Key Management Service keys (SSE-KMS)</Radio>
        <Radio name="e" value="DSSE-KMS" cur={type} set={(v) => setType(v as "DSSE-KMS")} sub="Applies two individual layers of object-level encryption.">Dual-layer server-side encryption with AWS Key Management Service keys (DSSE-KMS)</Radio>
        {type !== "SSE-S3" && <>
          <div className="lbl" style={{ marginTop: 10 }}>AWS KMS key</div>
          <Radio name="k" value="aws" cur={keyMode} set={setKeyMode} sub="AWS managed key (aws/s3). You can't manage its key policy or rotation schedule.">AWS managed key (aws/s3)</Radio>
          <Radio name="k" value="choose" cur={keyMode} set={setKeyMode}>Choose from your AWS KMS keys</Radio>
          {keyMode === "choose" && <Field label="Available AWS KMS keys"><Sel value={key} set={setKey} options={Object.keys(api.w.kms).filter((k) => k !== "aws/s3").map((k) => [k, `alias/${k} · ${api.w.kms[k]}`])} /></Field>}
        </>}
        <div className="lbl" style={{ marginTop: 10 }}>Bucket Key</div>
        <div className="hint">Using an S3 Bucket Key for SSE-KMS reduces encryption costs by lowering calls to AWS KMS. S3 Bucket Keys aren&apos;t supported for DSSE-KMS.</div>
        {type === "DSSE-KMS" ? <div className="desc">Not supported for DSSE-KMS.</div> : <><Radio name="bk" value="Disable" cur={bkey} set={setBkey}>Disable</Radio><Radio name="bk" value="Enable" cur={bkey} set={setBkey}>Enable</Radio></>}
        <div className="lbl" style={{ marginTop: 10 }}>Blocked encryption types</div>
        <Check on={ssec} set={setSsec} sub="Requests that use server-side encryption with customer-provided keys (SSE-C) are rejected. New buckets block SSE-C by default.">Block SSE-C</Check>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go(...toBucket(api, "Properties"))}>Cancel</Btn><Btn onClick={() => api.commit((w) => { w.buckets[bname(api)].enc = { type, key: type === "SSE-S3" ? undefined : keyMode === "aws" ? "aws/s3" : key, bucketKey: type !== "DSSE-KMS" && bkey === "Enable", blockSSEC: ssec }; }, { kind: "ok", title: "Successfully edited default encryption.", body: "This change applies to new objects only. Existing objects keep their encryption." }, ...toBucket(api, "Properties"))}>Save changes</Btn></Actions>
    </>
  );
}

function EditAccel({ api }: { api: A }) {
  const b = bk(api), n = bname(api);
  const [on, setOn] = useState(b.accel ? "Enable" : "Suspend");
  const dotted = n.includes(".");
  return (
    <>
      <Head title="Edit transfer acceleration" />
      <Card title="Transfer acceleration" desc="Enable transfer acceleration to use an accelerated endpoint for faster data transfers. Additional charges apply per GB transferred.">
        <Radio name="a" value="Suspend" cur={on} set={setOn}>Disable</Radio><Radio name="a" value="Enable" cur={on} set={setOn}>Enable</Radio>
        {dotted && <Flash kind="bad">Transfer acceleration isn&apos;t supported for buckets whose names contain periods (.).</Flash>}
        {on === "Enable" && !dotted && <div className="hint">Accelerated endpoint: <code>{n}.s3-accelerate.amazonaws.com</code></div>}
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go(...toBucket(api, "Properties"))}>Cancel</Btn><Btn disabled={dotted} onClick={() => api.commit((w) => { w.buckets[n].accel = on === "Enable"; }, { kind: "ok", title: "Successfully edited transfer acceleration." }, ...toBucket(api, "Properties"))}>Save changes</Btn></Actions>
    </>
  );
}

function EditLock({ api }: { api: A }) {
  const b = bk(api);
  const [en, setEn] = useState(b.lock.enabled);
  const [ack, setAck] = useState(false);
  const [ret, setRet] = useState(b.lock.mode ? "Enable" : "Disable");
  const [mode, setMode] = useState<"GOVERNANCE" | "COMPLIANCE">(b.lock.mode ?? "GOVERNANCE");
  const [period, setPeriod] = useState(String(b.lock.period ?? ""));
  const [unit, setUnit] = useState<"Days" | "Years">(b.lock.unit ?? "Days");
  const [err, setErr] = useState("");
  return (
    <>
      <Head title="Edit Object Lock" />
      <Card title="Object Lock" desc="Store objects using a write-once-read-many (WORM) model to help you prevent objects from being deleted or overwritten for a fixed amount of time or indefinitely.">
        {b.versioning !== "Enabled" ? <Flash kind="bad">Object Lock works only in versioned buckets. Enable Bucket Versioning first.</Flash> : !b.lock.enabled ? (
          <><Check on={en} set={setEn}>Enable</Check>{en && <Flash kind="warn" title="Enabling Object Lock is permanent">You can&apos;t disable Object Lock or suspend versioning for this bucket after you enable it.<Check on={ack} set={setAck}>I acknowledge that enabling Object Lock will permanently allow objects in this bucket to be locked.</Check></Flash>}</>
        ) : <div className="desc">Object Lock: Enabled</div>}
      </Card>
      {(b.lock.enabled || (en && ack)) && b.versioning === "Enabled" && (
        <Card title="Default retention" desc="Automatically protect new objects put into this bucket from being deleted or overwritten.">
          <Radio name="r" value="Disable" cur={ret} set={setRet}>Disable</Radio><Radio name="r" value="Enable" cur={ret} set={setRet}>Enable</Radio>
          {ret === "Enable" && <>
            <div className="lbl" style={{ marginTop: 10 }}>Default retention mode</div>
            <Radio name="m" value="GOVERNANCE" cur={mode} set={(v) => setMode(v as "GOVERNANCE")} sub="Users with specific IAM permissions (s3:BypassGovernanceRetention) can overwrite or delete protected object versions during the retention period.">Governance</Radio>
            <Radio name="m" value="COMPLIANCE" cur={mode} set={(v) => setMode(v as "COMPLIANCE")} sub="No users, including the root user, can overwrite or delete protected object versions during the retention period.">Compliance</Radio>
            <div className="row" style={{ gridTemplateColumns: "1fr 1fr", maxWidth: 520 }}><Field label="Default retention period" err={err}><Inp value={period} err={!!err} set={setPeriod} placeholder="Enter a value" /></Field><Field label="Unit"><Sel value={unit} set={(v) => setUnit(v as "Days")} options={["Days", "Years"]} /></Field></div>
          </>}
        </Card>
      )}
      <Actions><Btn kind="txt" onClick={() => api.go(...toBucket(api, "Properties"))}>Cancel</Btn><Btn disabled={b.versioning !== "Enabled" || (!b.lock.enabled && (!en || !ack))} onClick={() => {
        if (ret === "Enable" && (!/^\d+$/.test(period) || +period < 1)) { setErr("Enter a whole number greater than 0."); return; }
        api.commit((w) => { w.buckets[bname(api)].lock = { enabled: true, ...(ret === "Enable" ? { mode, period: +period, unit } : {}) }; }, { kind: "ok", title: "Successfully edited Object Lock." }, ...toBucket(api, "Properties"));
      }}>Save changes</Btn></Actions>
    </>
  );
}

// ---------- Permissions ----------

export function isPublicPolicy(policy: string) {
  try {
    const p = JSON.parse(policy);
    return [p.Statement].flat().some((s: { Effect?: string; Principal?: unknown; Condition?: unknown }) => s.Effect === "Allow" && (s.Principal === "*" || (typeof s.Principal === "object" && s.Principal !== null && (s.Principal as { AWS?: unknown }).AWS === "*")) && !s.Condition);
  } catch { return false; }
}

function Permissions({ api }: { api: A }) {
  const b = bk(api), n = bname(api);
  const on = b.bpa.every(Boolean);
  return (
    <>
      <Card title="Block public access (bucket settings)" actions={<Btn kind="sec" onClick={() => api.go("edit-bpa", { b: n })}>Edit</Btn>} desc="Public access is granted to buckets and objects through access control lists (ACLs), bucket policies, access point policies, or all.">
        <KV items={[["Block all public access", on ? <span key="1" className="status">✓ On</span> : <span key="2" style={{ color: "var(--warn)", fontWeight: 600 }}>⚠ Off</span>]]} />
        <details style={{ marginTop: 8 }}><summary style={{ cursor: "pointer", fontSize: 13 }}>Individual Block Public Access settings for this bucket</summary>
          {["new ACLs", "any ACLs", "new public bucket or access point policies", "public and cross-account access through any public policies"].map((l, i) => <div key={i} style={{ fontSize: 13 }}>{b.bpa[i] ? "✓ On" : "⚠ Off"} · Block public access granted through {l}</div>)}
        </details>
      </Card>
      <Card title="Bucket policy" actions={<><Btn kind="sec" onClick={() => api.go("edit-policy", { b: n })}>Edit</Btn><Btn kind="sec" disabled={!b.policy}>Delete</Btn></>} desc="The bucket policy, written in JSON, provides access to the objects stored in the bucket. Bucket policies don't apply to objects owned by other accounts.">
        {b.bpa[2] && b.bpa[3] && <Flash kind="info">Public access is blocked because Block Public Access settings are turned on for this bucket.</Flash>}
        {b.policy ? <pre className="terminal" style={{ marginTop: 8 }}>{b.policy}</pre> : <div className="empty">No policy to display.</div>}
      </Card>
      <Card title="Object Ownership" actions={<Btn kind="sec" onClick={() => api.go("edit-own", { b: n })}>Edit</Btn>} desc="Control ownership of objects written to this bucket from other AWS accounts and the use of access control lists (ACLs).">
        <KV items={[["Object Ownership", b.ownership === "BucketOwnerEnforced" ? "Bucket owner enforced" : b.ownership === "BucketOwnerPreferred" ? "Bucket owner preferred" : "Object writer"]]} />
        {b.ownership === "BucketOwnerEnforced" && <div className="hint">ACLs are disabled. All objects in this bucket are owned by this account. Access is specified using only policies.</div>}
      </Card>
      <Card title="Access control list (ACL)" actions={<Btn kind="sec" disabled={b.ownership === "BucketOwnerEnforced"}>Edit</Btn>}>
        {b.ownership === "BucketOwnerEnforced" && <Flash kind="info">This bucket has the bucket owner enforced setting applied for Object Ownership. Use bucket policies to control access.</Flash>}
      </Card>
      <Card title="Cross-origin resource sharing (CORS)" actions={<Btn kind="sec">Edit</Btn>}><div className="empty">No configurations to display.</div></Card>
    </>
  );
}

function EditBpa({ api }: { api: A }) {
  const b = bk(api);
  const [v, setV] = useState(b.bpa);
  const [confirm, setConfirm] = useState("");
  const [ask, setAsk] = useState(false);
  const all = v.every(Boolean);
  const labels = ["Block public access to buckets and objects granted through new access control lists (ACLs)", "Block public access to buckets and objects granted through any access control lists (ACLs)", "Block public access to buckets and objects granted through new public bucket or access point policies", "Block public and cross-account access to buckets and objects through any public bucket or access point policies"];
  const subs = ["S3 will block public access permissions applied to newly added buckets or objects, and prevent the creation of new public access ACLs for existing buckets and objects.", "S3 will ignore all ACLs that grant public access to buckets and objects.", "S3 will block new bucket and access point policies that grant public access to buckets and objects. This setting doesn't change any existing policies that allow public access to S3 resources.", "S3 will ignore public and cross-account access for buckets or access points with policies that grant public access to buckets and objects."];
  const save = () => api.commit((w) => { w.buckets[bname(api)].bpa = v; }, { kind: "ok", title: "Successfully edited Block Public Access settings for this bucket." }, ...toBucket(api, "Permissions"));
  return (
    <>
      <Head title="Edit Block public access (bucket settings)" />
      <Card title="Block public access (bucket settings)" desc="Public access is granted to buckets and objects through access control lists (ACLs), bucket policies, access point policies, or all. In order to ensure that public access to all your S3 buckets and objects is blocked, turn on Block all public access.">
        <Check on={all} set={(x) => setV([x, x, x, x])}>Block <i>all</i> public access</Check>
        <div style={{ marginLeft: 24 }}>{labels.map((l, i) => <Check key={i} on={v[i]} sub={subs[i]} set={(x) => setV(v.map((y, j) => (j === i ? x : y)) as typeof v)}>{l}</Check>)}</div>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go(...toBucket(api, "Permissions"))}>Cancel</Btn><Btn onClick={() => (v.some((x, i) => !x && b.bpa[i]) ? setAsk(true) : save())}>Save changes</Btn></Actions>
      {ask && <div className="modal"><div><h2>Edit Block public access (bucket settings)?</h2><p className="desc" style={{ margin: "6px 0" }}>Updating the Block Public Access settings for this bucket will affect this bucket and all objects within. This may result in some objects becoming public.</p>
        <Field label="To confirm the settings, enter confirm in the field."><Inp value={confirm} set={setConfirm} placeholder="confirm" /></Field>
        <Actions><Btn kind="txt" onClick={() => setAsk(false)}>Cancel</Btn><Btn disabled={confirm !== "confirm"} onClick={save}>Confirm</Btn></Actions></div></div>}
    </>
  );
}

export const POLICY_EXAMPLES: Record<string, (b: string, extra?: string) => object> = {
  "Grant read-only access to an anonymous user": (b) => ({ Version: "2012-10-17", Statement: [{ Sid: "PublicReadGetObject", Effect: "Allow", Principal: "*", Action: "s3:GetObject", Resource: `arn:aws:s3:::${b}/*` }] }),
  "Allow only HTTPS requests": (b) => ({ Version: "2012-10-17", Statement: [{ Sid: "RestrictToTLSRequestsOnly", Effect: "Deny", Principal: "*", Action: "s3:*", Resource: [`arn:aws:s3:::${b}`, `arn:aws:s3:::${b}/*`], Condition: { Bool: { "aws:SecureTransport": "false" } } }] }),
  "Allow CloudFront (origin access control)": (b, d) => ({ Version: "2012-10-17", Statement: [{ Sid: "AllowCloudFrontServicePrincipal", Effect: "Allow", Principal: { Service: "cloudfront.amazonaws.com" }, Action: "s3:GetObject", Resource: `arn:aws:s3:::${b}/*`, Condition: { StringEquals: { "AWS:SourceArn": `arn:aws:cloudfront::111122223333:distribution/${d ?? "DISTRIBUTION_ID"}` } } }] }),
};

function EditPolicy({ api }: { api: A }) {
  const b = bk(api), n = bname(api);
  const [text, setText] = useState(b.policy);
  const [err, setErr] = useState<{ t: string; b?: string } | null>(null);
  const [ex, setEx] = useState(false);
  const save = () => {
    if (!text.trim()) { api.commit((w) => { w.buckets[n].policy = ""; }, { kind: "ok", title: "Successfully edited bucket policy." }, ...toBucket(api, "Permissions")); return; }
    let p: { Statement?: unknown };
    try { p = JSON.parse(text); } catch (e) { setErr({ t: "Policy has invalid JSON", b: (e as Error).message }); return; }
    if (!p.Statement) { setErr({ t: "Missing required field Statement" }); return; }
    const bad = [p.Statement].flat().flatMap((s) => [(s as { Resource?: string | string[] }).Resource ?? []].flat()).find((r) => typeof r === "string" && !r.startsWith(`arn:aws:s3:::${n}`));
    if (bad) { setErr({ t: "Policy has invalid resource", b: `${bad} doesn't belong to bucket ${n}.` }); return; }
    if (b.bpa[2] && isPublicPolicy(text)) { setErr({ t: "You either don't have permissions to edit the bucket policy, or your bucket policy grants a level of public access that conflicts with your Block Public Access settings.", b: "To edit a bucket policy, you need s3:PutBucketPolicy permissions. To review which settings are turned on, check your account-level and bucket-level Block Public Access settings." }); return; }
    api.commit((w) => { w.buckets[n].policy = JSON.stringify(JSON.parse(text), null, 2); }, { kind: "ok", title: "Successfully edited bucket policy." }, ...toBucket(api, "Permissions"));
  };
  return (
    <>
      <Head title="Edit bucket policy" desc="The bucket policy, written in JSON, provides access to the objects stored in the bucket. Bucket policies don't apply to objects owned by other accounts." />
      <Card title="Bucket ARN"><code>arn:aws:s3:::{n}</code></Card>
      <Card title="Policy" actions={<span style={{ position: "relative" }}><Btn kind="sec" onClick={() => setEx(!ex)}>Policy examples ▾</Btn>
        {ex && <div className="srcmenu" style={{ width: 320, right: 0, left: "auto" }}>{Object.keys(POLICY_EXAMPLES).map((k) => <div key={k} className="o" onMouseDown={() => { setText(JSON.stringify(POLICY_EXAMPLES[k](n, api.w.cf?.id), null, 2)); setEx(false); }}>{k}</div>)}</div>}</span>}>
        <textarea className="inp" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} placeholder="{ }" />
        <div className="hint">Edit the example: change Resource to limit which objects it covers, and check the condition values.</div>
      </Card>
      {err && <Flash kind="bad" title={err.t}>{err.b}</Flash>}
      <Actions><Btn kind="txt" onClick={() => api.go(...toBucket(api, "Permissions"))}>Cancel</Btn><Btn onClick={save}>Save changes</Btn></Actions>
    </>
  );
}

function EditOwnership({ api }: { api: A }) {
  const b = bk(api);
  const [acl, setAcl] = useState(b.ownership === "BucketOwnerEnforced" ? "disabled" : "enabled");
  const [pref, setPref] = useState(b.ownership === "BucketOwnerPreferred" ? "pref" : "writer");
  return (
    <>
      <Head title="Edit Object Ownership" />
      <Card title="Object Ownership" desc="Control ownership of objects written to this bucket from other AWS accounts and the use of access control lists (ACLs). Object ownership determines who can specify access to objects.">
        <Radio name="a" value="disabled" cur={acl} set={setAcl} sub="All objects in this bucket are owned by this account. Access to this bucket and its objects is specified using only policies.">ACLs disabled (recommended)</Radio>
        <Radio name="a" value="enabled" cur={acl} set={setAcl} sub="Objects in this bucket can be owned by other AWS accounts. Access to this bucket and its objects can be specified using ACLs.">ACLs enabled</Radio>
        {acl === "enabled" && <><div className="lbl" style={{ marginTop: 8 }}>Object Ownership</div>
          <Radio name="p" value="pref" cur={pref} set={setPref} sub="If new objects written to this bucket specify the bucket-owner-full-control canned ACL, they are owned by the bucket owner. Otherwise, they are owned by the object writer.">Bucket owner preferred</Radio>
          <Radio name="p" value="writer" cur={pref} set={setPref} sub="The object writer remains the object owner.">Object writer</Radio></>}
        {acl === "disabled" && b.ownership !== "BucketOwnerEnforced" && <Flash kind="info">When you disable ACLs, the bucket owner automatically owns and has full control over every object in the bucket. ACLs no longer affect permissions.</Flash>}
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go(...toBucket(api, "Permissions"))}>Cancel</Btn><Btn onClick={() => api.commit((w) => {
        const B = w.buckets[bname(api)];
        B.ownership = acl === "disabled" ? "BucketOwnerEnforced" : pref === "pref" ? "BucketOwnerPreferred" : "ObjectWriter";
        if (acl === "disabled") for (const vs of Object.values(B.objects)) for (const v of vs) v.owner = undefined;
      }, { kind: "ok", title: "Successfully edited Object Ownership." }, ...toBucket(api, "Permissions"))}>Save changes</Btn></Actions>
    </>
  );
}

// ---------- Management: lifecycle and replication ----------

function lcSummary(f: LcForm) {
  return {
    scope: f.scope === "all" ? "Entire bucket" : `Prefix: ${f.prefix}`,
    cur: [f.a1 ? f.t1.map((t) => `Transition to ${CN[t.cls]}`).join(", ") : "", f.a3 ? "Expire" : ""].filter(Boolean).join(", ") || "–",
    nc: [f.a2 ? `Transition to ${CN[f.t2.cls]}` : "", f.a4 ? "Permanently delete" : ""].filter(Boolean).join(", ") || "–",
    dm: f.a5 && f.dm ? "Delete" : "–", mpu: f.a5 && f.mpu ? `${f.mpuDays} days` : "–",
  };
}

function Management({ api }: { api: A }) {
  const b = bk(api), n = bname(api);
  const [sel, setSel] = useState<string | null>(b.lifecycle[0]?.name ?? null);
  return (
    <>
      <Card title="Lifecycle configuration" desc="To manage your objects so that they are stored cost effectively throughout their lifecycle, configure their lifecycle. A lifecycle configuration is a set of rules that define actions that Amazon S3 applies to a group of objects. Lifecycle rules run once per day.">
        {b.lifecycle.length > 0 && <><p className="hint" style={{ marginTop: 10 }}>Default minimum object size for transitions</p><div style={{ fontSize: 13 }}>All storage classes 128K</div></>}
      </Card>
      <Card title="Lifecycle rules" count={b.lifecycle.length} actions={<><Btn kind="sec">↻</Btn><Btn kind="sec" disabled>View details</Btn><Btn kind="sec" disabled={!sel} onClick={() => sel && api.go("lc-form", { b: n, edit: sel })}>Edit</Btn><Btn kind="sec" disabled={!sel} onClick={() => sel && api.commit((w) => { w.buckets[n].lifecycle = w.buckets[n].lifecycle.filter((r) => r.name !== sel); }, { kind: "ok", title: `Lifecycle rule "${sel}" deleted` })}>Delete</Btn><Btn kind="sec">Actions ▾</Btn><Btn onClick={() => api.go("lc-form", { b: n })}>Create lifecycle rule</Btn></>}
        desc={<>Use lifecycle rules to define actions you want Amazon S3 to take during an object&apos;s lifetime such as transitioning objects to another storage class, archiving them, or deleting them after a specified period of time.</>}>
        <div style={{ height: 10 }} />
        <Table sel={sel} onSel={setSel} rows={b.lifecycle.map((r) => [r.name, r] as [string, LcForm])} empty={<><b>No lifecycle rules</b>There are no lifecycle rules for this bucket.</>} cols={[
          { h: "Lifecycle rule name", v: (r) => <a>{r.name}</a> }, { h: "Status", v: () => <span className="status">✓ Enabled</span> }, { h: "Scope", v: (r) => lcSummary(r).scope },
          { h: "Current version actions", v: (r) => lcSummary(r).cur }, { h: "Noncurrent versions actions", v: (r) => lcSummary(r).nc }, { h: "Expired object delete markers", v: (r) => lcSummary(r).dm }, { h: "Incomplete multipart uploads", v: (r) => lcSummary(r).mpu },
        ]} />
      </Card>
      <Card title="Replication rules" count={b.replication.length} actions={<Btn kind="sec" onClick={() => api.go("rep-form", { b: n })}>Create replication rule</Btn>} desc="Use replication rules to define options you want Amazon S3 to apply during replication such as server-side encryption, replica ownership, transitioning replicas to another storage class, and more.">
        <div style={{ height: 10 }} />
        <Table rows={b.replication.map((r) => [r.name, r] as [string, Bucket["replication"][number]])} empty={<><b>No replication rules</b></>} cols={[
          { h: "Replication rule name", v: (r) => r.name }, { h: "Status", v: () => <span className="status">✓ Enabled</span> }, { h: "Destination bucket", v: (r) => `s3://${r.dest}` }, { h: "Destination Region", v: (r) => REGIONS[api.w.buckets[r.dest]?.region ?? "us-west-2"] },
          { h: "Priority", v: () => "0" }, { h: "Scope", v: () => "Entire bucket" }, { h: "Delete marker replication", v: (r) => (r.dm ? "Enabled" : "Disabled") },
        ]} />
      </Card>
      <Card title="Inventory configurations (0)" actions={<Btn kind="sec">Create inventory configuration</Btn>} />
    </>
  );
}

export const freshLc = (): LcForm => ({ name: "", scope: "filter", prefix: "", ackAll: false, a1: false, a2: false, a3: false, a4: false, a5: false, ackTr: false, t1: [{ cls: "STANDARD_IA", days: "" }], t2: { cls: "STANDARD_IA", days: "" }, exp: "", ncDays: "", ncKeep: "", dm: false, mpu: false, mpuDays: "" });
const int = (v: string) => /^\d+$/.test(String(v).trim());

function ClassSelect({ value, set }: { value: string; set: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="sel">
      <div className="cur" onClick={() => setOpen(!open)}>{CN[value]}</div>
      {open && <div className="menu">{CLASSES.map((c) => <div key={c[0]} className={cx("opt", c[0] === value && "on")} onClick={() => { set(c[0]); setOpen(false); }}>{c[1]}<small>{c[2]}</small><small>{c[3]}</small></div>)}</div>}
    </div>
  );
}

function LcFormPage({ api }: { api: A }) {
  const b = bk(api), n = bname(api);
  const editing = api.params.edit;
  const [F, setF] = useState<LcForm>(() => (editing ? JSON.parse(JSON.stringify(b.lifecycle.find((r) => r.name === editing))) : freshLc()));
  const [E, setE] = useState<Record<string, string>>({});
  const up = (p: Partial<LcForm>) => setF({ ...F, ...p });
  const err = (k: string) => (E[k] ? <div className="errmsg">{E[k]}</div> : null);
  const anyTr = F.a1 || F.a2;
  const submit = () => {
    const e: Record<string, string> = {};
    if (!F.name.trim()) e.name = "A lifecycle rule name is required.";
    if (F.scope === "all" && !F.ackAll) e.ackAll = "To apply this rule to all objects in the bucket, you must select this checkbox.";
    if (F.scope === "filter" && !F.prefix.trim()) e.prefix = "You must specify a prefix or another filter.";
    if (!F.a1 && !F.a2 && !F.a3 && !F.a4 && !F.a5) e.none = "You must choose at least one action.";
    if (anyTr && !F.ackTr) e.ackTr = "You must select the checkbox to acknowledge that you understand the costs associated with transitions.";
    if (F.a1) F.t1.forEach((t, i) => { if (!int(t.days)) e[`t1${i}`] = "A valid integer value is required."; });
    if (F.a2 && !int(F.t2.days)) e.t2 = "A valid integer value is required.";
    if (F.a3 && !int(F.exp)) e.exp = "Expiration is required for the selected action. Enter a value or deselect the action.";
    if (F.a4 && !int(F.ncDays)) e.ncDays = "Expiration is required for the selected action. Enter a value or deselect the action.";
    if (F.a4 && F.ncKeep !== "" && !(int(F.ncKeep) && +F.ncKeep >= 1 && +F.ncKeep <= 100)) e.ncKeep = "Can be 1 to 100 versions.";
    if (F.a5 && F.mpu && !int(F.mpuDays)) e.mpuDays = "A valid integer value is required.";
    if (!editing && b.lifecycle.some((r) => r.name === F.name.trim())) e.name = "A lifecycle rule with this name already exists.";
    setE(e);
    if (Object.keys(e).length) { setTimeout(() => document.querySelector(".errmsg")?.scrollIntoView({ block: "center" }), 0); return; }
    const f: LcForm = { ...F, name: F.name.trim(), dm: F.a3 ? false : F.dm };
    api.commit((w) => { const B = w.buckets[n]; B.lifecycle = editing ? B.lifecycle.map((r) => (r.name === editing ? f : r)) : [...B.lifecycle, f]; },
      editing ? { kind: "ok", title: `The lifecycle rule "${f.name}" has been successfully updated` } : { kind: "ok", title: `The rule "${f.name}" has been successfully added and the lifecycle configuration has been updated`, body: "It may take some time for the configuration to be updated. Refresh the lifecycle rules list if changes to the configuration aren't displayed." },
      ...toBucket(api, "Management"));
  };
  return (
    <>
      <Head title={editing ? "Edit lifecycle rule" : "Create lifecycle rule"} />
      <Card title="Lifecycle rule configuration">
        <Field label="Lifecycle rule name" err={E.name} hint="Up to 255 characters"><Inp value={F.name} err={!!E.name} disabled={!!editing} set={(v) => up({ name: v })} placeholder="Enter rule name" /></Field>
        <div className="lbl" style={{ marginTop: 12 }}>Choose a rule scope</div>
        <Radio name="sc" value="filter" cur={F.scope} set={() => up({ scope: "filter" })}>Limit the scope of this rule using one or more filters</Radio>
        <Radio name="sc" value="all" cur={F.scope} set={() => up({ scope: "all" })}>Apply to all objects in the bucket</Radio>
        {F.scope === "all" ? <Flash kind="warn" title="Apply to all objects in the bucket">If you want the rule to apply to specific objects, you must use a filter to identify those objects. Choose &quot;Limit the scope of this rule using one or more filters&quot;.<Check on={F.ackAll} set={(v) => up({ ackAll: v })}>I acknowledge that this rule will apply to all objects in the bucket.</Check>{err("ackAll")}</Flash>
          : <><h3 style={{ marginTop: 14 }}>Filter type</h3><p className="desc">You can filter objects by prefix, object tags, object size, or whatever combination suits your usecase.</p>
            <Field label="Prefix" err={E.prefix} hint="Don't include the bucket name in the prefix. Using certain characters in key names can cause problems with some applications and protocols."><Inp value={F.prefix} err={!!E.prefix} set={(v) => up({ prefix: v })} placeholder="Enter prefix" /></Field>
            <Field label="Object tags" hint="You can limit the scope of this rule to the key/value pairs added below."><Btn kind="sec">Add tag</Btn></Field>
            <Field label="Object size"><Check on={false} set={() => {}}>Specify minimum object size</Check><Check on={false} set={() => {}}>Specify maximum object size</Check></Field></>}
      </Card>
      <Card title="Lifecycle rule actions" desc="Choose the actions you want this rule to perform.">
        <Check on={F.a1} set={(v) => up({ a1: v })} sub="This action will move current versions.">Transition current versions of objects between storage classes</Check>
        <Check on={F.a2} set={(v) => up({ a2: v })} sub="This action will move noncurrent versions.">Transition noncurrent versions of objects between storage classes</Check>
        <Check on={F.a3} set={(v) => up({ a3: v, dm: v ? false : F.dm })}>Expire current versions of objects</Check>
        <Check on={F.a4} set={(v) => up({ a4: v })}>Permanently delete noncurrent versions of objects</Check>
        <Check on={F.a5} set={(v) => up({ a5: v })} sub="These actions are not supported when filtering by object tags or object size.">Delete expired object delete markers or incomplete multipart uploads</Check>
        {err("none")}
        {anyTr && <>
          <Flash kind="warn" title="Transitions are charged per request">For a lifecycle transition action, each request corresponds to an object transition.<Check on={F.ackTr} set={(v) => up({ ackTr: v })}>I acknowledge that this lifecycle rule will incur a transition cost per request.</Check>{err("ackTr")}</Flash>
          <Flash kind="info" title="By default, objects less than 128KB will not transition across any storage class">We don&apos;t recommend transitioning objects less than 128 KB because the transition costs can outweigh the storage savings. If your use case requires transitioning objects less than 128 KB, specify a minimum object size filter for each applicable lifecycle rule with a transition action.</Flash>
        </>}
      </Card>
      {F.a1 && <Card title="Transition current versions of objects between storage classes" desc="Choose transitions to move current versions of objects between storage classes based on your use case scenario and performance access requirements. These transitions start from when the objects are created and are consecutively applied.">
        {F.t1.map((t, i) => (
          <div key={i} className="row" style={{ gridTemplateColumns: "1fr 1fr auto", marginTop: 10 }}>
            <div><div className="lbl">Choose storage class transitions</div><ClassSelect value={t.cls} set={(v) => up({ t1: F.t1.map((x, j) => (j === i ? { ...x, cls: v } : x)) })} /></div>
            <div><div className="lbl">Days after object creation</div><Inp value={t.days} err={!!E[`t1${i}`]} set={(v) => up({ t1: F.t1.map((x, j) => (j === i ? { ...x, days: v } : x)) })} placeholder="Number of days" />{err(`t1${i}`)}</div>
            <div style={{ paddingTop: 21 }}><Btn kind="sec" onClick={() => up(F.t1.length > 1 ? { t1: F.t1.filter((_, j) => j !== i) } : { a1: false })}>Remove</Btn></div>
          </div>
        ))}
        <Btn kind="sec" style={{ marginTop: 10 }} onClick={() => up({ t1: [...F.t1, { cls: "GLACIER", days: "" }] })}>Add transition</Btn>
      </Card>}
      {F.a2 && <Card title="Transition noncurrent versions of objects between storage classes">
        <div className="row" style={{ gridTemplateColumns: "1fr 1fr", marginTop: 10 }}>
          <div><div className="lbl">Choose storage class transitions</div><ClassSelect value={F.t2.cls} set={(v) => up({ t2: { ...F.t2, cls: v } })} /></div>
          <div><div className="lbl">Days after objects become noncurrent</div><Inp value={F.t2.days} err={!!E.t2} set={(v) => up({ t2: { ...F.t2, days: v } })} placeholder="Number of days" />{err("t2")}</div>
        </div>
      </Card>}
      {F.a3 && <Card title="Expire current versions of objects" desc="For version-enabled buckets, Amazon S3 adds a delete marker and the current version of an object is retained as a noncurrent version. For non-versioned buckets, Amazon S3 permanently removes the object.">
        <Field label="Days after object creation" err={E.exp} style={{ maxWidth: 520 }}><Inp value={F.exp} err={!!E.exp} set={(v) => up({ exp: v })} placeholder="Enter number of days" /></Field>
      </Card>}
      {F.a4 && <Card title="Permanently delete noncurrent versions of objects" desc="Choose when Amazon S3 permanently deletes specified noncurrent versions of objects.">
        <div className="row" style={{ gridTemplateColumns: "1fr 1fr", maxWidth: 900 }}>
          <Field label="Days after objects become noncurrent" err={E.ncDays}><Inp value={F.ncDays} err={!!E.ncDays} set={(v) => up({ ncDays: v })} placeholder="Enter number of days" /></Field>
          <Field label={<>Number of newer versions to retain - <i>Optional</i></>} err={E.ncKeep} hint="Can be 1 to 100 versions. All other noncurrent versions will be moved."><Inp value={F.ncKeep} err={!!E.ncKeep} set={(v) => up({ ncKeep: v })} placeholder="Number of versions" /></Field>
        </div>
      </Card>}
      {F.a5 && <Card title="Delete expired object delete markers or incomplete multipart uploads">
        <div className="lbl" style={{ marginTop: 8 }}>Expired object delete markers</div><p className="hint">This action will remove expired object delete markers and may improve performance. This action is not available when &quot;Expire current versions of objects&quot; is selected.</p>
        <Check on={F.dm} disabled={F.a3} set={(v) => up({ dm: v })}>Delete expired object delete markers</Check>
        {F.a3 && <Flash kind="info">You cannot enable Delete expired object delete markers if you enable Expire current versions of objects.</Flash>}
        <div className="lbl" style={{ marginTop: 10 }}>Incomplete multipart uploads</div><p className="hint">This action will stop all incomplete multipart uploads, and the parts associated with the multipart upload will be deleted.</p>
        <Check on={F.mpu} set={(v) => up({ mpu: v })}>Delete incomplete multipart uploads</Check>
        {F.mpu && <Field label="Number of days" err={E.mpuDays} style={{ maxWidth: 400 }}><Inp value={F.mpuDays} err={!!E.mpuDays} set={(v) => up({ mpuDays: v })} placeholder="Enter number of days" /></Field>}
      </Card>}
      <Card title="Review transition and expiration actions">
        <div className="review" style={{ marginTop: 8 }}>
          <div><h3>Current version actions</h3>{!F.a1 && !F.a3 ? <><div className="day">Day 0</div><p style={{ fontSize: 13 }}>No actions defined.</p></> : <>
            <div className="day">Day 0</div><ul><li>Objects uploaded</li></ul>
            {F.a1 && F.t1.map((t, i) => <div key={i}><div className="arrow">↓</div><div className="day">Day {t.days || "--"}</div><ul><li>Objects move to {CN[t.cls]}</li></ul></div>)}
            {F.a3 && <><div className="arrow">↓</div><div className="day">Day {F.exp || "--"}</div><ul><li>Objects expire</li></ul></>}</>}</div>
          <div><h3>Noncurrent versions actions</h3>{!F.a2 && !F.a4 ? <><div className="day">Day 0</div><p style={{ fontSize: 13 }}>No actions defined.</p></> : <>
            <div className="day">Day 0</div><ul><li>Objects become noncurrent</li></ul>
            {F.a2 && <><div className="arrow">↓</div><div className="day">Day {F.t2.days || "--"}</div><ul><li>0 newest noncurrent versions are retained</li><li>All other noncurrent versions move to {CN[F.t2.cls]}</li></ul></>}
            {F.a4 && <><div className="arrow">↓</div><div className="day">Day {F.ncDays || "--"}</div><ul><li>{F.ncKeep || 0} newest noncurrent versions are retained</li><li>All other noncurrent versions are permanently deleted</li></ul></>}</>}</div>
        </div>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go(...toBucket(api, "Management"))}>Cancel</Btn><Btn onClick={submit}>{editing ? "Save changes" : "Create rule"}</Btn></Actions>
    </>
  );
}

function RepForm({ api }: { api: A }) {
  const b = bk(api), n = bname(api);
  const others = Object.keys(api.w.buckets).filter((x) => x !== n);
  const [name, setName] = useState("");
  const [dest, setDest] = useState(others[0] ?? "");
  const [role, setRole] = useState("new");
  const [dm, setDm] = useState(false);
  const [E, setE] = useState<Record<string, string>>({});
  const [ask, setAsk] = useState(false);
  const D = api.w.buckets[dest];
  const save = (existing: boolean) => {
    api.commit((w) => {
      w.buckets[n].replication.push({ name: name.trim(), dest, existing, dm });
      if (existing) w.jobs.push({ id: `job-${Math.random().toString(16).slice(2, 10)}`, op: "Replicate", bucket: n, status: "Completed", total: w.buckets[n].bulk ?? 0 });
    }, { kind: "ok", title: `Replication configuration successfully updated.`, body: existing ? "A Batch Operations job was created to replicate existing objects." : "New objects will be replicated. Existing objects aren't replicated." }, ...toBucket(api, "Management"));
  };
  return (
    <>
      <Head title="Create replication rule" />
      {b.versioning !== "Enabled" && <Flash kind="bad" title="Replication requires versioning to be enabled for the source bucket.">This bucket doesn&apos;t have Bucket Versioning enabled. <a onClick={() => api.go("edit-versioning", { b: n })}>Enable Bucket Versioning</a></Flash>}
      <Card title="Replication rule configuration">
        <Field label="Replication rule name" err={E.name} hint="Up to 255 characters."><Inp value={name} err={!!E.name} set={setName} placeholder="Enter rule name" /></Field>
        <div className="lbl">Status</div><Radio name="s" value="on" cur="on" set={() => {}}>Enabled</Radio>
      </Card>
      <Card title="Source bucket"><KV items={[["Source bucket name", n], ["Source Region", REGIONS[b.region]]]} /><div className="lbl" style={{ marginTop: 10 }}>Choose a rule scope</div><Radio name="sc" value="all" cur="all" set={() => {}}>Apply to all objects in the bucket</Radio></Card>
      <Card title="Destination">
        <Radio name="d" value="mine" cur="mine" set={() => {}}>Choose a bucket in this account</Radio>
        <Field label="Bucket name" err={E.dest}><Sel value={dest} set={setDest} err={!!E.dest} options={others.map((x) => [x, `${x} (${REGIONS[api.w.buckets[x].region]})`])} /></Field>
        {D && D.versioning !== "Enabled" && <Flash kind="warn" title="The destination bucket must have versioning enabled.">Enable Bucket Versioning on {dest} before you save this rule.</Flash>}
      </Card>
      <Card title="IAM role"><Radio name="r" value="new" cur={role} set={setRole}>Create new role</Radio><Radio name="r" value="existing" cur={role} set={setRole}>Choose from existing IAM roles</Radio></Card>
      <Card title="Encryption"><Check on={false} set={() => {}}>Replicate objects encrypted with AWS KMS</Check></Card>
      <Card title="Additional replication options">
        <Check on={false} set={() => {}} sub="Replicate 99.99% of new objects within 15 minutes, with replication metrics.">Replication Time Control (RTC)</Check>
        <Check on={dm} set={setDm} sub="Delete markers created by S3 delete operations will be replicated. Delete markers created by lifecycle rules are not replicated.">Delete marker replication</Check>
        <Check on={false} set={() => {}}>Replica modification sync</Check>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go(...toBucket(api, "Management"))}>Cancel</Btn><Btn onClick={() => {
        const e: Record<string, string> = {};
        if (!name.trim()) e.name = "A replication rule name is required.";
        if (!dest) e.dest = "Choose a destination bucket.";
        else if (api.w.buckets[dest].versioning !== "Enabled") e.dest = "The destination bucket must have versioning enabled.";
        if (b.versioning !== "Enabled") e.name = e.name ?? "Replication requires versioning to be enabled for the source bucket.";
        setE(e);
        if (!Object.keys(e).length) setAsk(true);
      }}>Save</Btn></Actions>
      {ask && <div className="modal"><div>
        <h2>Replicate existing objects?</h2>
        <p className="desc" style={{ margin: "6px 0 10px" }}>Replication rules apply to new objects only. To replicate objects that already exist in the bucket, you can create a one-time S3 Batch Operations job (Batch Replication).</p>
        <Radio name="x" value="yes" cur="" set={() => { setAsk(false); save(true); }}>Yes, replicate existing objects.</Radio>
        <Radio name="x" value="no" cur="" set={() => { setAsk(false); save(false); }}>No, do not replicate existing objects.</Radio>
      </div></div>}
    </>
  );
}

// ---------- Other consoles ----------

function Lens({ api }: { api: A }) {
  const b = bk(api);
  const raw = b.lens ?? { current: 0, noncurrent: 0, mpu: 0 };
  const nc = b.lifecycle.find((r) => r.a4 && r.scope === "all");
  const mp = b.lifecycle.find((r) => r.a5 && r.mpu && r.scope === "all");
  const L = { current: raw.current, noncurrent: nc ? (nc.ncKeep ? Math.round(raw.noncurrent * 0.23) : 2) : raw.noncurrent, mpu: mp ? 0 : raw.mpu };
  const projected = !!(nc || mp);
  const tot = L.current + L.noncurrent + L.mpu;
  return (
    <>
      <Head title="default-account-dashboard" />
      <Tabs tabs={["Overview", "Bucket", "Prefix", "Storage class"]} on="Overview" set={() => {}} />
      <Card title={`Snapshot for ${bname(api)}`} actions={<span className="desc">{projected ? "Projected after your lifecycle rules run" : "Updated daily"}</span>}>
        <div style={{ display: "flex", gap: 30, margin: "10px 0 14px" }}>
          <div><div className="hint">Total storage</div><div style={{ fontSize: 24, fontWeight: 700 }}>{tot} TB</div></div>
          <div><div className="hint">% noncurrent version bytes</div><div style={{ fontSize: 24, fontWeight: 700 }}>{tot ? Math.round((L.noncurrent / tot) * 100) : 0}%</div></div>
          <div><div className="hint">Incomplete multipart upload bytes</div><div style={{ fontSize: 24, fontWeight: 700 }}>{L.mpu} TB</div></div>
        </div>
        {([["Current version bytes", L.current, "#295eff"], ["Noncurrent version bytes", L.noncurrent, "#d1001f"], ["Incomplete multipart upload bytes", L.mpu, "#8a6100"]] as const).map(([l, v, c]) => (
          <div key={l} style={{ display: "grid", gridTemplateColumns: "240px 1fr 70px", gap: 10, alignItems: "center", margin: "6px 0", fontSize: 13 }}><span>{l}</span><div style={{ height: 14, background: "var(--line2)", borderRadius: 4, overflow: "hidden" }}><div style={{ height: "100%", width: `${(v / 153) * 100}%`, background: c }} /></div><b>{v} TB</b></div>
        ))}
      </Card>
      <Btn kind="sec" onClick={() => api.go("bucket", { b: bname(api), tab: "Management" })}>Open bucket {bname(api)} → Management</Btn>
    </>
  );
}

function Cf({ api }: { api: A }) {
  const c = api.w.cf!;
  return (
    <>
      <Head title={c.id} />
      <Tabs tabs={["General", "Security", "Origins", "Behaviors", "Error pages", "Invalidations", "Tags"]} on="Origins" set={() => {}} />
      <Card title="Origins" count={1} actions={<Btn kind="sec" onClick={() => api.go("cf-origin")}>Edit</Btn>}>
        <Table rows={[[c.bucket, c]]} cols={[{ h: "Origin name", v: (x) => `${x.bucket}.s3.us-east-1.amazonaws.com` }, { h: "Origin domain", v: (x) => `${x.bucket}.s3.us-east-1.amazonaws.com` }, { h: "Origin type", v: () => "S3" }, { h: "Origin access", v: (x) => (x.access === "oac" ? `Origin access control (${x.oac})` : x.access === "oai" ? "Legacy access identity" : "Public") }]} />
      </Card>
      <Card title="Details"><KV items={[["Distribution domain name", c.domain], ["ARN", `arn:aws:cloudfront::111122223333:distribution/${c.id}`], ["Last modified", "December 20, 2026"]]} /></Card>
    </>
  );
}
function CfOrigin({ api }: { api: A }) {
  const c = api.w.cf!;
  const [acc, setAcc] = useState(c.access);
  const [oac, setOac] = useState(c.oac ?? "");
  const [made, setMade] = useState(!!c.oac);
  return (
    <>
      <Head title="Edit origin" />
      <Card title="Settings">
        <Field label="Origin domain"><Inp value={`${c.bucket}.s3.us-east-1.amazonaws.com`} set={() => {}} disabled /></Field>
        <div className="lbl" style={{ marginTop: 10 }}>Origin access</div>
        <Radio name="a" value="public" cur={acc} set={(v) => setAcc(v as "public")} sub="Bucket must allow public access.">Public</Radio>
        <Radio name="a" value="oac" cur={acc} set={(v) => setAcc(v as "oac")} sub="Bucket can restrict access to only CloudFront.">Origin access control settings (recommended)</Radio>
        <Radio name="a" value="oai" cur={acc} set={(v) => setAcc(v as "oai")} sub="Use a CloudFront origin access identity (OAI) to access the S3 bucket.">Legacy access identities</Radio>
        {acc === "oac" && <>
          <Field label="Origin access control" hint="Select an existing origin access control (recommended) or create a new one."><div style={{ display: "flex", gap: 8 }}><Sel value={oac} set={setOac} options={made ? [[`${c.bucket}-oac`, `${c.bucket}-oac`]] : [["", "Select an origin access control"]]} /><Btn kind="sec" onClick={() => { setMade(true); setOac(`${c.bucket}-oac`); }}>Create new OAC</Btn></div></Field>
          <Flash kind="warn" title="You must update the S3 bucket policy">CloudFront will provide you with the policy statement after creating the distribution. Use Policy examples → &quot;Allow CloudFront (origin access control)&quot; in the bucket policy editor.</Flash>
        </>}
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("cf")}>Cancel</Btn><Btn disabled={acc === "oac" && !oac} onClick={() => api.commit((w) => { w.cf!.access = acc; w.cf!.oac = acc === "oac" ? oac : undefined; }, { kind: "ok", title: "Successfully updated origin.", body: "The distribution is deploying (this lab applies it instantly)." }, "cf")}>Save changes</Btn></Actions>
    </>
  );
}

function Batch({ api }: { api: A }) {
  return <Card title="Batch Operations jobs" count={api.w.jobs.length} actions={<><Btn kind="sec">↻</Btn><Btn onClick={() => api.go("batch-create")}>Create job</Btn></>}>
    <Table rows={api.w.jobs.map((j) => [j.id, j] as [string, S3W["jobs"][number]])} empty={<><b>No jobs</b></>} cols={[{ h: "Job ID", v: (j) => j.id }, { h: "Operation", v: (j) => j.op }, { h: "Status", v: (j) => <span className="status">✓ {j.status}</span> }, { h: "Total objects", v: (j) => j.total.toLocaleString() }, { h: "Percentage complete", v: () => "100%" }, { h: "Source bucket", v: (j) => j.bucket }]} />
  </Card>;
}
function BatchCreate({ api }: { api: A }) {
  const names = Object.keys(api.w.buckets);
  const [src, setSrc] = useState(api.w.bucket);
  const [manifest, setManifest] = useState("generate");
  const [op, setOp] = useState("Replicate");
  const [err, setErr] = useState("");
  return (
    <>
      <Head title="Create job" desc="S3 Batch Operations performs a single operation on lists of S3 objects." />
      <Card title="Manifest">
        <Radio name="m" value="generate" cur={manifest} set={setManifest} sub="S3 generates a list of objects from the source bucket, filtered by the criteria you choose (for Batch Replication: objects that were never replicated).">Create manifest using S3 Replication configuration</Radio>
        <Radio name="m" value="inventory" cur={manifest} set={setManifest}>S3 inventory report (manifest.json)</Radio>
        <Radio name="m" value="csv" cur={manifest} set={setManifest}>CSV</Radio>
        <Field label="Source bucket"><Sel value={src} set={setSrc} options={names} /></Field>
      </Card>
      <Card title="Operation">
        {[["Replicate", "Replicate objects to destination buckets using the bucket's replication configuration."], ["Copy", "Copy objects to the specified destination."], ["Invoke AWS Lambda function", ""], ["Restore", "Restore archived objects."], ["Replace all object tags", ""]].map(([o, d]) => <Radio key={o} name="o" value={o} cur={op} set={setOp} sub={d || undefined}>{o}</Radio>)}
      </Card>
      <Card title="Completion report"><Check on set={() => {}}>Generate completion report</Check></Card>
      <Card title="Permissions"><Radio name="p" value="r" cur="r" set={() => {}}>Choose from existing IAM roles: s3-batch-replication-role</Radio></Card>
      {err && <Flash kind="bad">{err}</Flash>}
      <Actions><Btn kind="txt" onClick={() => api.go("batch")}>Cancel</Btn><Btn onClick={() => {
        const B = api.w.buckets[src];
        if (op === "Replicate" && !B.replication.length) { setErr("The source bucket has no replication configuration. Batch Replication uses the bucket's replication rules."); return; }
        api.commit((w) => { w.jobs.push({ id: `job-${Math.random().toString(16).slice(2, 10)}`, op, bucket: src, status: "Completed", total: op === "Replicate" && manifest === "generate" ? (B.bulk ?? 0) : B.bulk ?? 0 }); }, { kind: "ok", title: "Successfully created job.", body: "This lab runs the job instantly." }, "batch");
      }}>Submit job</Btn></Actions>
    </>
  );
}

/** A tiny CloudShell that understands the S3 upload commands lessons need. */
function Shell({ api }: { api: A }) {
  const [cmd, setCmd] = useState("");
  const w = api.w;
  const files: Record<string, number> = { "sample-0042.bam": 60 * GB, "reads-sydney.fastq.gz": 20 * GB, "notes.txt": 4096 };
  const run = () => {
    const c = cmd.trim();
    setCmd("");
    if (!c) return;
    const out: string[] = [`$ ${c}`];
    const parts = c.split(/\s+/);
    const bucketOf = (s: string) => s.replace("s3://", "").split("/")[0];
    let upload: S3W["lastUpload"] | undefined;
    let accelCfg: string | undefined;
    if (c === "ls -lh" || c === "ls") out.push(...Object.entries(files).map(([f, s]) => `-rw-r--r-- 1 cloudshell-user ${fmtSize(s).padStart(8)} Dec 20 09:12 ${f}`));
    else if (c === "help") out.push("Try: ls -lh · aws s3 cp <file> s3://<bucket>/<key> · aws s3api put-object --bucket <b> --key <k> --body <file> · aws configure set default.s3.use_accelerate_endpoint true · aws s3 ls s3://<bucket>/");
    else if (/^aws configure set default\.s3\.use_accelerate_endpoint (true|false)$/.test(c)) { out.push(""); accelCfg = parts.at(-1)!; }
    else if (/^aws s3 ls s3:\/\//.test(c)) { const b = w.buckets[bucketOf(parts[3])]; out.push(...(b ? Object.entries(b.objects).filter(([, v]) => !v[0]?.dm).map(([k, v]) => `2026-12-20 09:15:00 ${String(v[0].size).padStart(14)} ${k}`) : [`An error occurred (NoSuchBucket) when calling the ListObjectsV2 operation: The specified bucket does not exist`])); }
    else if (parts[0] === "aws" && parts[1] === "s3api" && parts[2] === "put-object") {
      const get = (f: string) => parts[parts.indexOf(f) + 1];
      const b = get("--bucket"), k = get("--key"), body = get("--body");
      const size = files[body];
      if (!w.buckets[b]) out.push("An error occurred (NoSuchBucket) when calling the PutObject operation: The specified bucket does not exist");
      else if (size === undefined) out.push(`Error parsing parameter '--body': Unable to load paramfile ${body}`);
      else if (size > 5 * GB) { out.push("An error occurred (EntityTooLarge) when calling the PutObject operation: Your proposed upload exceeds the maximum allowed size"); upload = { key: k, size, multipart: false, accel: false, ok: false }; }
      else { out.push(`{\n    "ETag": "\\"9b2cf535f27731c974343645a3985328\\"",\n    "ServerSideEncryption": "AES256"\n}`); upload = { key: k, size, multipart: false, accel: false, ok: true }; }
    } else if (parts[0] === "aws" && parts[1] === "s3" && parts[2] === "cp") {
      const file = parts[3], dest = parts[4] ?? "";
      const b = bucketOf(dest), k0 = dest.replace(`s3://${b}`, "").replace(/^\//, ""), key = !k0 || k0.endsWith("/") ? k0 + file : k0;
      const size = files[file];
      const accelFlag = c.includes("s3-accelerate.amazonaws.com") || w.env?.accel === "true";
      if (!w.buckets[b]) out.push(`upload failed: ${file} to ${dest} An error occurred (NoSuchBucket) when calling the CreateMultipartUpload operation: The specified bucket does not exist`);
      else if (size === undefined) out.push(`The user-provided path ${file} does not exist.`);
      else if (accelFlag && !w.buckets[b].accel) out.push(`upload failed: ${file} to ${dest} An error occurred (InvalidRequest) when calling the CreateMultipartUpload operation: S3 Transfer Acceleration is not configured on this bucket`);
      else {
        const from = w.env?.from === "sydney";
        const mbps = from ? (accelFlag ? 48 : 14) : 120;
        const secs = Math.round(size / (mbps * 1024 * 1024));
        const parts8 = Math.ceil(size / (8 * 1024 * 1024));
        out.push(`Completed ${fmtSize(size)}/${fmtSize(size)} (${mbps} MiB/s) with 1 file(s) remaining`, `upload: ./${file} to s3://${b}/${key}`, `# multipart upload: ${parts8.toLocaleString()} parts of 8 MiB, ${Math.floor(secs / 3600)}h ${Math.floor((secs % 3600) / 60)}m ${accelFlag ? "via s3-accelerate" : from ? "from Sydney to us-east-1" : ""}`);
        upload = { key, size, multipart: size > 8 * 1024 * 1024, accel: accelFlag, ok: true };
      }
    } else out.push(`${parts[0]}: command not found. Type help.`);
    if (upload) {
      const u = upload;
      api.commit((x) => { x.shell = [...x.shell, ...out]; x.lastUpload = u; if (u.ok) { const B = x.buckets[bucketOf(parts[0] === "aws" && parts[1] === "s3" ? parts[4] : parts[parts.indexOf("--bucket") + 1])]; if (B) B.objects[u.key] = [ver(u.size, "STANDARD", "December 20, 2026, 09:58:10")]; } });
    } else api.up((x) => { x.shell = [...x.shell, ...out]; if (accelCfg) x.env = { ...(x.env ?? {}), accel: accelCfg }; });
  };
  return (
    <>
      <Head title="CloudShell" desc={`us-east-1 · ${w.env?.from === "sydney" ? "Connected from the Sydney lab workstation" : "Files in your home directory are listed with ls"}`} />
      <div className="terminal" style={{ minHeight: 320 }}>
        {["[cloudshell-user@lab ~]$ # Type help for the commands this lab supports.", ...w.shell].join("\n")}
        <form onSubmit={(e) => { e.preventDefault(); run(); }} style={{ display: "flex", gap: 6, marginTop: 6 }}>
          <span>$</span><input value={cmd} onChange={(e) => setCmd(e.target.value)} autoFocus spellCheck={false} style={{ flex: 1, background: "transparent", border: 0, color: "inherit", outline: "none", fontFamily: "inherit", fontSize: 12 }} />
        </form>
      </div>
    </>
  );
}

function Lambda({ api }: { api: A }) {
  const env = api.w.env ?? {};
  return (
    <>
      <Head title="ingest-sensor-readings" />
      <Tabs tabs={["Code", "Test", "Monitor", "Configuration", "Aliases", "Versions"]} on="Configuration" set={() => {}} />
      <div style={{ display: "grid", gridTemplateColumns: "200px 1fr", gap: 16 }}>
        <div className="card" style={{ padding: 8 }}>{["General configuration", "Triggers", "Permissions", "Environment variables", "Tags", "VPC", "Monitoring and operations tools", "Concurrency and recursion detection"].map((x) => <div key={x} className={cx("it", x === "Environment variables" && "on")} style={{ padding: "4px 8px", fontSize: 13, color: x === "Environment variables" ? "var(--blue)" : undefined, fontWeight: x === "Environment variables" ? 700 : 400 }}>{x}</div>)}</div>
        <Card title="Environment variables" count={Object.keys(env).filter((k) => k === k.toUpperCase()).length} actions={<Btn kind="sec" onClick={() => api.go("lambda-env")}>Edit</Btn>}>
          <Table rows={Object.entries(env).filter(([k]) => k === k.toUpperCase())} cols={[{ h: "Key", v: ([k]) => k }, { h: "Value", v: ([, v]) => <code>{v}</code> }]} />
        </Card>
      </div>
    </>
  );
}
function LambdaEnv({ api }: { api: A }) {
  const [rows, setRows] = useState(Object.entries(api.w.env ?? {}).filter(([k]) => k === k.toUpperCase()));
  return (
    <>
      <Head title="Edit environment variables" />
      <Card title="Environment variables" desc="You can define environment variables as key-value pairs that are accessible from your function code. These are useful to store configuration settings without the need to change function code.">
        {rows.map(([k, v], i) => (
          <div key={i} className="row" style={{ gridTemplateColumns: "1fr 2fr auto", marginTop: 8 }}>
            <Field label={i === 0 ? "Key" : undefined}><Inp value={k} set={(x) => setRows(rows.map((r, j) => (j === i ? [x, r[1]] : r)))} /></Field>
            <Field label={i === 0 ? "Value" : undefined}><Inp value={v} set={(x) => setRows(rows.map((r, j) => (j === i ? [r[0], x] : r)))} /></Field>
            <div style={{ paddingTop: i === 0 ? 33 : 12 }}><Btn kind="sec" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</Btn></div>
          </div>
        ))}
        <Btn kind="sec" style={{ marginTop: 10 }} onClick={() => setRows([...rows, ["", ""]])}>Add environment variable</Btn>
      </Card>
      <Actions><Btn kind="txt" onClick={() => api.go("lambda")}>Cancel</Btn><Btn onClick={() => api.commit((w) => { const keep = Object.fromEntries(Object.entries(w.env ?? {}).filter(([k]) => k !== k.toUpperCase())); w.env = { ...keep, ...Object.fromEntries(rows.filter(([k]) => k.trim())) }; }, { kind: "ok", title: "Successfully updated the function ingest-sensor-readings." }, "lambda")}>Save</Btn></Actions>
    </>
  );
}
