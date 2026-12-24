// Cloud Lab lessons: short hands-on lessons by service. Each lesson has 2–4 missions done in a simulated console that
// mirrors the real one (layout, labels, defaults and error messages, with no provider branding). Each mission runs
// Situation → Do it → See it → Break it → Remember. Bank questions link to a mission with `lessonHref(id, mission)`.
// Server-safe: no React here. The playable content lives in src/components/lesson.

/** Exams that have Cloud Lab lessons. */
export type LabExam = "saa-c03";
export const LAB_EXAM_CODE: Record<LabExam, string> = { "saa-c03": "SAA-C03" };

export interface LessonMission { title: string; questions: string[] }
export interface Lesson {
  id: string;
  exam: LabExam;
  track: "vpc" | "s3";
  title: string;
  summary: string;
  missions: LessonMission[];
  /** Feature cards: minor features explained in a minute, with linked questions. */
  cards?: { title: string; body: string; questions: string[] }[];
  /** The simulated environment, for Ask Mia. */
  environment: string;
}

export const LESSON_TRACKS: { id: Lesson["track"]; name: string; service: string }[] = [
  { id: "vpc", name: "Networking", service: "Amazon VPC" },
  { id: "s3", name: "Storage", service: "Amazon S3" },
];

const NET_ENV = `Simulated VPC console for Northwind Outfitters, Region us-east-1 (lab account 1111-2222-3333). It shows the real console's pages, labels and validation messages, with no provider branding. A "Run connectivity test" tool traces each check a packet passes (route tables, security groups, network ACLs, gateways), both ways.`;
const S3_ENV = `Simulated S3 console for Northwind Outfitters, Region us-east-1 (lab account 1111-2222-3333). It shows the real console's pages, labels, defaults and validation messages, with no provider branding. Current facts the lab teaches: lifecycle transitions to Standard-IA have no 30-day wait (30/90/180 days are minimum storage charges); objects under 128 KB don't transition by default; new buckets block SSE-C by default; ACLs are disabled by default (Bucket owner enforced); Block Public Access is on by default.`;

export const LESSONS: Lesson[] = [
  {
    id: "vpc-1", exam: "saa-c03", track: "vpc", title: "Build a VPC from scratch",
    summary: "Subnets in 2 AZs · route tables · internet gateway",
    missions: [
      { title: "Carve out subnets", questions: [] },
      { title: "Make a subnet public", questions: [] },
      { title: "Keep private subnets private", questions: [] },
    ],
    environment: `${NET_ENV} VPC northwind-prod 10.0.0.0/16 starts with no subnets (M1), then public/private subnets in us-east-1a and us-east-1b. Each subnet reserves 5 addresses. A subnet is public only when its route table has 0.0.0.0/0 → an attached internet gateway and the instance has a public IP. Subnets with no explicit association use the main route table.`,
  },
  {
    id: "vpc-2", exam: "saa-c03", track: "vpc", title: "Let private servers out",
    summary: "Zonal NAT gateway per AZ · egress-only internet gateway",
    missions: [
      { title: "Give private servers internet access", questions: [] },
      { title: "Survive an AZ outage", questions: [] },
      { title: "Outbound-only IPv6", questions: [] },
    ],
    environment: `${NET_ENV} VPC northwind-prod 10.0.0.0/16 with public-a/public-b and app-a/app-b subnets in two AZs, an attached internet gateway, and app servers with private IPs only. This exercise uses zonal public NAT gateways in public subnets; private route tables send 0.0.0.0/0 to it. IPv6 outbound-only uses an egress-only internet gateway (::/0).`,
  },
  {
    id: "vpc-3", exam: "saa-c03", track: "vpc", title: "Security groups vs network ACLs",
    summary: "Stateful vs stateless · rule order · SG references",
    missions: [
      { title: "Users can't load the site", questions: ["saa-sec-077"] },
      { title: "Block one attacker", questions: ["saa-sec-012"] },
      { title: "Only the app tier may reach the database", questions: ["saa-sec-011", "saa-sec-059", "saa-sec-150", "saa-sec-154"] },
      { title: "A new network ACL breaks the database", questions: ["saa-sec-158", "saa-sec-159", "saa-sec-160", "saa-sec-161"] },
    ],
    cards: [
      { title: "Prefix lists", body: "A managed prefix list is a named set of CIDR blocks you reference in security groups and route tables. Update the list once and every reference follows; share it across accounts with AWS RAM. AWS-managed lists (such as CloudFront's origin-facing list) let you allow only that service.", questions: ["saa-sec-102", "saa-sec-116"] },
      { title: "VPC Flow Logs", body: "Flow logs record accepted and rejected traffic per network interface, subnet or VPC, so you can see whether real traffic between two IPs and ports was allowed by security groups and network ACLs.", questions: ["saa-sec-039"] },
      { title: "Reachability Analyzer", body: "Reachability Analyzer checks the configuration between a source and a destination and names the component that blocks the path (security group, network ACL, route table), without sending any traffic.", questions: ["saa-sec-117"] },
    ],
    environment: `${NET_ENV} VPC northwind-prod 10.0.0.0/16: web-1 (10.0.1.10, public-a, web-sg), app-1 (10.0.2.15, app-a, app-sg), orders-db (10.0.3.20, db-a, db-sg). public-nacl is a custom network ACL on public-a; the default ACL allows all. Security groups are stateful and allow-only; network ACLs are stateless, have Allow and Deny rules checked from the lowest number, end with a * Deny rule, and take CIDR blocks only. A new custom network ACL denies everything.`,
  },
  {
    id: "vpc-4", exam: "saa-c03", track: "vpc", title: "Reach AWS services privately",
    summary: "Gateway vs interface endpoints · endpoint policies",
    missions: [
      { title: "Get S3 traffic off the NAT gateway", questions: [] },
      { title: "Call SQS without the internet", questions: [] },
      { title: "Only our bucket, only through the endpoint", questions: ["saa-sec-051"] },
    ],
    environment: `${NET_ENV} VPC northwind-prod with private app subnets whose route table sends 0.0.0.0/0 to a NAT gateway. Gateway endpoints exist for S3 and DynamoDB only, are free, and add a prefix-list route to chosen route tables. Interface endpoints (PrivateLink) put an ENI in chosen subnets, cost per hour and per GB, need a security group that allows HTTPS 443 from the clients, and need private DNS on to keep the default service name. Endpoint policies limit what can be reached through the endpoint; bucket policies can require aws:SourceVpce.`,
  },
  {
    id: "vpc-5", exam: "saa-c03", track: "vpc", title: "Connect many VPCs",
    summary: "Peering isn't transitive · Transit Gateway route tables",
    missions: [
      { title: "Peer two VPCs", questions: [] },
      { title: "Why can't the third VPC talk?", questions: [] },
      { title: "Hub and spoke with Transit Gateway", questions: [] },
    ],
    environment: `${NET_ENV} VPCs: shop 10.0.0.0/16, analytics 10.1.0.0/16, shared 10.2.0.0/16, and legacy 10.0.128.0/20 (overlaps shop). Peering needs a request, acceptance, and routes on both sides; it isn't transitive and doesn't allow overlapping CIDRs. Transit Gateway: attach each VPC, associate attachments with a TGW route table, propagate routes, and add routes in each VPC's route table to the transit gateway.`,
  },
  {
    id: "vpc-6", exam: "saa-c03", track: "vpc", title: "Connect to the data center",
    summary: "Site-to-Site VPN · Direct Connect backup · Resolver endpoints",
    missions: [
      { title: "Build a Site-to-Site VPN", questions: [] },
      { title: "Back up Direct Connect", questions: [] },
      { title: "Resolve names both ways", questions: [] },
    ],
    environment: `${NET_ENV} VPC northwind-prod 10.0.0.0/16 and the Dallas data center 192.168.0.0/16 with a firewall at public IP 198.51.100.10 (BGP ASN 65010). Site-to-Site VPN needs a customer gateway, a virtual private gateway attached to the VPC, a VPN connection (two tunnels), and routes (static or propagated). Direct Connect has no built-in encryption or redundancy; a VPN is the low-cost backup. Route 53 Resolver inbound endpoints let on-premises DNS resolve VPC names; outbound endpoints with forwarding rules let the VPC resolve on-premises names (corp.northwind.local, DNS servers 192.168.10.53).`,
  },
  {
    id: "s3-1", exam: "saa-c03", track: "s3", title: "Buckets, objects & versioning",
    summary: "Create a bucket · versions · delete markers",
    missions: [
      { title: "Create the bucket", questions: [] },
      { title: "Undo an overwrite", questions: [] },
      { title: "Undelete a file", questions: ["saa-sec-015"] },
    ],
    environment: `${S3_ENV} Bucket names are 3–63 characters of lowercase letters, numbers, dots and hyphens, start and end with a letter or number, and are globally unique in the Global namespace. Versioning is off by default; once enabled it can only be suspended, which keeps existing versions. Deleting without a version ID adds a delete marker; deleting the marker restores the object.`,
  },
  {
    id: "s3-2", exam: "saa-c03", track: "s3", title: "Cut storage cost",
    summary: "Storage classes · lifecycle rules · hidden costs",
    missions: [
      { title: "Pick the right storage class", questions: ["saa-cost-003", "saa-cost-004", "saa-cost-020", "saa-cost-021", "saa-cost-053", "saa-cost-105", "saa-res-053", "saa-cost-049"] },
      { title: "Build a lifecycle rule", questions: ["saa-cost-005", "saa-cost-050", "saa-cost-052"] },
      { title: "Clean up hidden costs", questions: ["saa-cost-022", "saa-cost-023"] },
    ],
    cards: [
      { title: "Glacier retrieval options", body: "Glacier Flexible Retrieval offers Expedited (1–5 minutes), Standard (3–5 hours) and Bulk (5–12 hours, cheapest). Deep Archive offers Standard (within 12 hours) and Bulk (within 48 hours). Plan restores ahead and use Bulk when time allows.", questions: ["saa-cost-051"] },
    ],
    environment: `${S3_ENV} Buckets northwind-data (prefixes images/, invoices/, compliance/, datasets/, clicklogs/ of 8 KB files), northwind-logs (logs/ read heavily for 30 days, occasionally to day 90, audits after), northwind-uploads (versioned, 95 TB noncurrent versions, 18 TB incomplete multipart uploads).`,
  },
  {
    id: "s3-3", exam: "saa-c03", track: "s3", title: "Who can access the bucket",
    summary: "Block Public Access · Object Ownership · presigned URLs · CloudFront OAC",
    missions: [
      { title: "The public policy won't save", questions: [] },
      { title: "The partner's uploads are unreadable", questions: [] },
      { title: "Share one file for an hour", questions: [] },
      { title: "Serve images only through CloudFront", questions: [] },
    ],
    environment: `${S3_ENV} Bucket northwind-media holds images/ and private/. Block Public Access (all four settings) is on at bucket level, so a public bucket policy is rejected on save with "Access denied" until BPA's policy settings are off. Object Ownership defaults to Bucket owner enforced (ACLs disabled). Presigned URLs from the console last 1 minute to 12 hours. CloudFront distribution E2NWMEDIA uses origin access control; the bucket policy must allow the cloudfront.amazonaws.com service principal with an AWS:SourceArn condition for the distribution, and BPA can stay on.`,
  },
  {
    id: "s3-4", exam: "saa-c03", track: "s3", title: "Encryption, and enforcing it",
    summary: "SSE-S3 / SSE-KMS / DSSE-KMS · Bucket Keys · deny rules",
    missions: [
      { title: "Use our own KMS key, cheaply", questions: [] },
      { title: "Refuse anything unencrypted in transit", questions: [] },
      { title: "Pick encryption for the auditors", questions: [] },
    ],
    environment: `${S3_ENV} Bucket northwind-finance. Default encryption options: SSE-S3, SSE-KMS, DSSE-KMS; Bucket Key reduces KMS request costs for SSE-KMS (not available for DSSE-KMS). Customer managed key alias/finance-key lets the company control the key policy, rotation and audit in CloudTrail. A bucket policy denying requests where aws:SecureTransport is false enforces HTTPS. SSE-C is blocked by default on new buckets.`,
  },
  {
    id: "s3-5", exam: "saa-c03", track: "s3", title: "Protect & copy data",
    summary: "Replication · Batch Replication · Object Lock",
    missions: [
      { title: "Copy new objects to another Region", questions: ["saa-res-011"] },
      { title: "The old objects didn't copy", questions: [] },
      { title: "Make records undeletable for 7 years", questions: [] },
    ],
    environment: `${S3_ENV} Source bucket northwind-records (us-east-1, 40 million existing objects) and destination northwind-records-dr (us-west-2). Replication needs versioning on both buckets and an IAM role; it copies new objects only, so existing objects need S3 Batch Replication. Delete markers replicate only if delete marker replication is on; version deletes never replicate. Object Lock needs versioning; Compliance mode can't be shortened or removed by anyone, Governance mode can be bypassed with s3:BypassGovernanceRetention; legal holds have no expiry.`,
  },
  {
    id: "s3-6", exam: "saa-c03", track: "s3", title: "Fast uploads & downloads",
    summary: "Multipart · Transfer Acceleration · prefixes & 503s",
    missions: [
      { title: "The 60 GB upload fails", questions: ["saa-perf-004"] },
      { title: "Uploads from Sydney crawl", questions: [] },
      { title: "503 Slow Down at peak", questions: ["saa-perf-024"] },
    ],
    environment: `${S3_ENV} Bucket northwind-genomics in us-east-1. A single PUT is limited to 5 GB; multipart upload is recommended above 100 MB and required above 5 GB (up to 10,000 parts; the console uploads up to 160 GB). Transfer Acceleration uses edge locations and the bucket-name.s3-accelerate.amazonaws.com endpoint; bucket names with dots aren't supported. S3 supports at least 3,500 PUT/COPY/POST/DELETE and 5,500 GET/HEAD requests per second per prefix.`,
  },
];

/**
 * Lessons anyone can play. VPC-2 replaces the old free lab ("Private servers can't download updates"). Every other
 * lesson is part of Cloud Lab (premium): admins and anyone with an active pass get in.
 */
export const FREE_LESSONS: ReadonlySet<string> = new Set(["vpc-2"]);
export const isFreeLesson = (id: string) => FREE_LESSONS.has(id);

/** Old lab URLs → the mission that replaced them (used for redirects). */
export const OLD_LAB_REDIRECTS: Record<string, string> = {
  "private-servers-updates": "vpc-2?m=1", "website-times-out": "vpc-3?m=1", "s3-gateway-endpoint": "vpc-4?m=1",
};

export const LESSON_BY_ID: Record<string, Lesson> = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
export const lessonHref = (id: string, mission?: number) => `/lab/saa-c03/lesson/${id}${mission ? `?m=${mission}` : ""}`;

/** Bank question ID → [lesson id, mission number]. */
export const QUESTION_LAB: Record<string, [string, number]> = Object.fromEntries(
  LESSONS.flatMap((l) => l.missions.flatMap((m, i) => m.questions.map((q) => [q, [l.id, i + 1]] as const))),
);

/** localStorage key for finished missions: { "s3-2": [1, 3], ... }. */
export const LESSON_PROGRESS_KEY = "cloudlab:lessons:v1";

/** Bank question ID → [lesson id, feature card title], for questions covered by a feature card rather than a mission. */
export const QUESTION_CARD: Record<string, [string, string]> = Object.fromEntries(
  LESSONS.flatMap((l) => (l.cards ?? []).flatMap((c) => c.questions.map((q) => [q, [l.id, c.title]] as const))),
);

/** Where to practise a bank question hands-on, if a lesson covers it. */
export function practiceLink(questionId: string): { href: string; label: string; detail: string } | null {
  const m = QUESTION_LAB[questionId];
  if (m) { const l = LESSON_BY_ID[m[0]]; return { href: lessonHref(l.id, m[1]), label: `${l.id.toUpperCase()} · Mission ${m[1]}`, detail: `${l.missions[m[1] - 1].title} (lesson: ${l.title})` }; }
  const c = QUESTION_CARD[questionId];
  if (c) { const l = LESSON_BY_ID[c[0]]; return { href: lessonHref(l.id), label: `${l.id.toUpperCase()} · Feature card`, detail: `${c[1]} (lesson: ${l.title})` }; }
  return null;
}
