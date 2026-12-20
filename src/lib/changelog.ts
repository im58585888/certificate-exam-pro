// Public record of changes to the question banks, shown at /changelog and as "Updated <date>" on each changed
// question. Add an entry whenever questions are added, rewritten or retired. Newest first.

export interface ChangeEntry {
  date: string; // YYYY-MM-DD
  exams: ("saa-c03" | "clf-c02" | "aif-c01")[];
  title: string;
  body: string;
  /** Questions this change rewrote, so they can show "Updated <date>". */
  questionIds?: string[];
}

export const CHANGELOG: ChangeEntry[] = [
  {
    date: "2026-12-20",
    exams: ["saa-c03"],
    title: "Four new network ACL questions",
    body: "New SAA-C03 questions on network ACLs: why a newly created custom ACL blocks a subnet, which inbound and outbound rules a database subnet needs, why ACL rules can't reference security groups, and fixing traffic between two subnets that both have custom ACLs. Each one links to the matching hands-on mission in Cloud Lab.",
    questionIds: ["saa-sec-158", "saa-sec-159", "saa-sec-160", "saa-sec-161"],
  },
  {
    date: "2026-12-20",
    exams: ["saa-c03"],
    title: "Corrected an outdated S3 Lifecycle rule",
    body: "S3 Lifecycle rules no longer require objects to be 30 days old before they move to S3 Standard-IA or One Zone-IA. The 30-day figure is now only a minimum storage charge. We updated the explanation that still taught the old rule. The answer didn't change.",
    questionIds: ["saa-cost-005"],
  },
  {
    date: "2026-12-20",
    exams: ["saa-c03"],
    title: "Six repeated SAA-C03 questions replaced, three clarified",
    body: "Six questions that tested the same fact as another question were replaced with new ones: safely deleting a KMS key, security group references across Regions, Auto Scaling launch lifecycle hooks, what S3 replication doesn't copy, partial batch failures for Lambda with SQS, and multi-Region CloudTrail trails with KMS encryption. Three questions where a second answer could also be argued correct now have one clearly wrong alternative instead.",
    questionIds: [
      "saa-sec-152 saa-sec-154 saa-sec-157 saa-res-135 saa-res-136 saa-res-137",
      "saa-res-057 saa-perf-080 saa-cost-005",
    ],
  },
  {
    date: "2026-12-20",
    exams: ["saa-c03"],
    title: "Harder SAA-C03 answer choices that test configuration details",
    body: "Like the real exam, more SAA-C03 questions now include a wrong answer that uses the right service but gets one detail wrong, such as naming the wrong principal in a bucket or key policy, putting a setting in the trust policy instead of the permissions policy, choosing a governance-mode lock that administrators can bypass, or using a feature that belongs to a different load balancer type. To rule these out, you need to know how the feature is actually configured, not just its name. We also replaced three questions that repeated others with new ones on client IPs behind an Application Load Balancer, Memcached node failures and how the Aurora reader endpoint balances connections. No answer keys changed on the other questions.",
    questionIds: [
      "saa-cost-002 saa-cost-010 saa-cost-037 saa-cost-047 saa-cost-057 saa-cost-100 saa-perf-003 saa-perf-004",
      "saa-perf-027 saa-perf-041 saa-perf-045 saa-perf-071 saa-perf-114 saa-perf-128 saa-perf-130 saa-res-001",
      "saa-res-006 saa-res-011 saa-res-031 saa-res-040 saa-res-104 saa-res-138 saa-sec-001 saa-sec-002",
      "saa-sec-003 saa-sec-004 saa-sec-005 saa-sec-007 saa-sec-009 saa-sec-015 saa-sec-016 saa-sec-018",
      "saa-sec-019 saa-sec-020 saa-sec-022 saa-sec-024 saa-sec-027 saa-sec-031 saa-sec-037 saa-sec-041",
      "saa-sec-042 saa-sec-046 saa-sec-048 saa-sec-057 saa-sec-066 saa-sec-082 saa-sec-083 saa-sec-089",
      "saa-sec-132 saa-sec-139 saa-sec-156",
    ],
  },
  {
    date: "2026-12-15",
    exams: ["saa-c03"],
    title: "SAA-C03 answer choices rewritten to match the real exam",
    body: "We compared our SAA-C03 questions with the style of the real exam and rewrote 127 of them. The correct answer is no longer usually the longest or most detailed choice, obviously wrong choices were replaced with near misses (the right service with the wrong setting, or a plausible approach that misses one requirement), and stems that named the cause outright now describe symptoms instead. Some hard questions also include realistic details that don't affect the answer, as the real exam does. We also added 24 new questions on common exam traps, most of them Select TWO: IAM database authentication, encrypting an existing RDS database, cross-Region snapshot copies, network ACL deny rules, how SCPs work, S3 Block Public Access, CloudTrail data events, Multi-AZ versus read replicas, Auto Scaling ELB health checks, replication prerequisites, SQS visibility timeouts, NLB cross-zone load balancing, alias records, EC2 hibernation, Enhanced Monitoring, Memcached, local secondary indexes, Aurora Auto Scaling, cluster placement groups, the Cost Explorer API, Compute Savings Plans, data transfer pricing, Reserved Instance scope and S3 Intelligent-Tiering's 128 KB minimum. No answer keys changed.",
    questionIds: [
      "saa-cost-005 saa-cost-009 saa-cost-013 saa-cost-015 saa-cost-023 saa-cost-027 saa-cost-029 saa-cost-032",
      "saa-cost-036 saa-cost-040 saa-cost-046 saa-cost-058 saa-cost-079 saa-cost-084 saa-cost-087 saa-cost-098",
      "saa-perf-011 saa-perf-014 saa-perf-015 saa-perf-017 saa-perf-022 saa-perf-024 saa-perf-026 saa-perf-031",
      "saa-perf-034 saa-perf-036 saa-perf-041 saa-perf-044 saa-perf-048 saa-perf-049 saa-perf-050 saa-perf-052",
      "saa-perf-062 saa-perf-064 saa-perf-067 saa-perf-069 saa-perf-070 saa-perf-078 saa-perf-079 saa-perf-092",
      "saa-perf-094 saa-perf-109 saa-perf-110 saa-perf-115 saa-perf-121 saa-perf-123 saa-res-002 saa-res-005",
      "saa-res-009 saa-res-015 saa-res-021 saa-res-022 saa-res-029 saa-res-030 saa-res-040 saa-res-046",
      "saa-res-050 saa-res-051 saa-res-057 saa-res-061 saa-res-074 saa-res-076 saa-res-078 saa-res-082",
      "saa-res-083 saa-res-085 saa-res-086 saa-res-088 saa-res-090 saa-res-095 saa-res-098 saa-res-099",
      "saa-res-108 saa-res-112 saa-res-115 saa-res-116 saa-res-122 saa-res-124 saa-res-129 saa-res-133",
      "saa-sec-001 saa-sec-006 saa-sec-008 saa-sec-011 saa-sec-014 saa-sec-016 saa-sec-019 saa-sec-028",
      "saa-sec-030 saa-sec-034 saa-sec-038 saa-sec-044 saa-sec-047 saa-sec-049 saa-sec-054 saa-sec-058",
      "saa-sec-059 saa-sec-060 saa-sec-064 saa-sec-067 saa-sec-070 saa-sec-077 saa-sec-081 saa-sec-087",
      "saa-sec-093 saa-sec-097 saa-sec-100 saa-sec-101 saa-sec-102 saa-sec-104 saa-sec-105 saa-sec-107",
      "saa-sec-108 saa-sec-114 saa-sec-116 saa-sec-120 saa-sec-123 saa-sec-130 saa-sec-134 saa-sec-138",
      "saa-sec-140 saa-sec-141 saa-sec-143 saa-sec-144 saa-sec-145 saa-sec-147 saa-sec-148 saa-cost-101",
      "saa-cost-102 saa-cost-103 saa-cost-104 saa-cost-105 saa-perf-126 saa-perf-127 saa-perf-128 saa-perf-129",
      "saa-perf-130 saa-perf-131 saa-res-134 saa-res-135 saa-res-136 saa-res-137 saa-res-138 saa-res-139",
      "saa-sec-151 saa-sec-152 saa-sec-153 saa-sec-154 saa-sec-155 saa-sec-156 saa-sec-157",
    ],
  },
  {
    date: "2026-12-08",
    exams: ["saa-c03"],
    title: "SAA-C03 checked against AWS's in-scope and out-of-scope service lists",
    body: "We checked every SAA-C03 question against AWS's official lists of in-scope and out-of-scope services. Questions whose answer depended on an out-of-scope service (such as AWS CodeDeploy, AWS Fault Injection Service, AWS IoT Core and AWS Inferentia) or on a service AWS doesn't list for this exam were replaced with questions on in-scope services that we didn't cover yet, including Amazon Rekognition, Textract, Comprehend, Translate, Kinesis Video Streams, AppFlow, Lake Formation, Service Catalog and AWS Data Exchange. We also added 8 new questions on Amazon Transcribe, Lex, Polly, AWS Device Farm, Amazon Managed Grafana, EKS Anywhere, VMware Cloud on AWS and the AWS Serverless Application Repository, removed Amazon Lightsail from answer choices, and renamed Amazon QuickSight to Amazon Quick Sight.",
    questionIds: [
      "saa-res-028 saa-res-082 saa-res-085 saa-res-086 saa-perf-075 saa-perf-089 saa-perf-094 saa-perf-116",
      "saa-sec-087 saa-sec-094 saa-sec-097 saa-sec-098 saa-sec-141 saa-cost-040 saa-cost-069 saa-cost-082",
      "saa-sec-139 saa-cost-007 saa-perf-078 saa-cost-050 saa-cost-098 saa-perf-068 saa-perf-112",
      "saa-perf-121 saa-perf-122 saa-perf-123 saa-perf-124 saa-perf-125 saa-res-131 saa-res-132 saa-res-133",
    ],
  },
  {
    date: "2026-12-02",
    exams: ["saa-c03"],
    title: "SAA-C03 rewritten in the real exam's style",
    body: "We compared our questions with AWS's official SAA-C03 sample questions and rewrote all 500 to match. Every question now opens with a full business scenario, asks in the exam's own phrasing (for example, \"Which solution will meet these requirements MOST cost-effectively?\"), and every answer choice is a complete, plausible solution instead of a short service name. Explanations were tightened to match. We also fixed one answer key: saa-cost-082 now correctly marks Lambda Power Tuning with AWS Compute Optimizer as the answer.",
    questionIds: [
      "saa-cost-001 saa-cost-002 saa-cost-003 saa-cost-004 saa-cost-005 saa-cost-006 saa-cost-007 saa-cost-008",
      "saa-cost-009 saa-cost-010 saa-cost-011 saa-cost-012 saa-cost-013 saa-cost-014 saa-cost-015 saa-cost-016",
      "saa-cost-017 saa-cost-018 saa-cost-019 saa-cost-020 saa-cost-021 saa-cost-022 saa-cost-023 saa-cost-024",
      "saa-cost-025 saa-cost-026 saa-cost-027 saa-cost-028 saa-cost-029 saa-cost-030 saa-cost-031 saa-cost-032",
      "saa-cost-033 saa-cost-034 saa-cost-035 saa-cost-036 saa-cost-037 saa-cost-038 saa-cost-039 saa-cost-040",
      "saa-cost-041 saa-cost-042 saa-cost-043 saa-cost-044 saa-cost-045 saa-cost-046 saa-cost-047 saa-cost-048",
      "saa-cost-049 saa-cost-050 saa-cost-051 saa-cost-052 saa-cost-053 saa-cost-054 saa-cost-055 saa-cost-056",
      "saa-cost-057 saa-cost-058 saa-cost-059 saa-cost-060 saa-cost-061 saa-cost-062 saa-cost-063 saa-cost-064",
      "saa-cost-065 saa-cost-066 saa-cost-067 saa-cost-068 saa-cost-069 saa-cost-070 saa-cost-071 saa-cost-072",
      "saa-cost-073 saa-cost-074 saa-cost-075 saa-cost-076 saa-cost-077 saa-cost-078 saa-cost-079 saa-cost-080",
      "saa-cost-081 saa-cost-082 saa-cost-083 saa-cost-084 saa-cost-085 saa-cost-086 saa-cost-087 saa-cost-088",
      "saa-cost-089 saa-cost-090 saa-cost-091 saa-cost-092 saa-cost-093 saa-cost-094 saa-cost-095 saa-cost-096",
      "saa-cost-097 saa-cost-098 saa-cost-099 saa-cost-100 saa-perf-001 saa-perf-002 saa-perf-003 saa-perf-004",
      "saa-perf-005 saa-perf-006 saa-perf-007 saa-perf-008 saa-perf-009 saa-perf-010 saa-perf-011 saa-perf-012",
      "saa-perf-013 saa-perf-014 saa-perf-015 saa-perf-016 saa-perf-017 saa-perf-018 saa-perf-019 saa-perf-020",
      "saa-perf-021 saa-perf-022 saa-perf-023 saa-perf-024 saa-perf-025 saa-perf-026 saa-perf-027 saa-perf-028",
      "saa-perf-029 saa-perf-030 saa-perf-031 saa-perf-032 saa-perf-033 saa-perf-034 saa-perf-035 saa-perf-036",
      "saa-perf-037 saa-perf-038 saa-perf-039 saa-perf-040 saa-perf-041 saa-perf-042 saa-perf-043 saa-perf-044",
      "saa-perf-045 saa-perf-046 saa-perf-047 saa-perf-048 saa-perf-049 saa-perf-050 saa-perf-051 saa-perf-052",
      "saa-perf-053 saa-perf-054 saa-perf-055 saa-perf-056 saa-perf-057 saa-perf-058 saa-perf-059 saa-perf-060",
      "saa-perf-061 saa-perf-062 saa-perf-063 saa-perf-064 saa-perf-065 saa-perf-066 saa-perf-067 saa-perf-068",
      "saa-perf-069 saa-perf-070 saa-perf-071 saa-perf-072 saa-perf-073 saa-perf-074 saa-perf-075 saa-perf-076",
      "saa-perf-077 saa-perf-078 saa-perf-079 saa-perf-080 saa-perf-081 saa-perf-082 saa-perf-083 saa-perf-084",
      "saa-perf-085 saa-perf-086 saa-perf-087 saa-perf-088 saa-perf-089 saa-perf-090 saa-perf-091 saa-perf-092",
      "saa-perf-093 saa-perf-094 saa-perf-095 saa-perf-096 saa-perf-097 saa-perf-098 saa-perf-099 saa-perf-100",
      "saa-perf-101 saa-perf-102 saa-perf-103 saa-perf-104 saa-perf-105 saa-perf-106 saa-perf-107 saa-perf-108",
      "saa-perf-109 saa-perf-110 saa-perf-111 saa-perf-112 saa-perf-113 saa-perf-114 saa-perf-115 saa-perf-116",
      "saa-perf-117 saa-perf-118 saa-perf-119 saa-perf-120 saa-res-001 saa-res-002 saa-res-003 saa-res-004",
      "saa-res-005 saa-res-006 saa-res-007 saa-res-008 saa-res-009 saa-res-010 saa-res-011 saa-res-012",
      "saa-res-013 saa-res-014 saa-res-015 saa-res-016 saa-res-017 saa-res-018 saa-res-019 saa-res-020",
      "saa-res-021 saa-res-022 saa-res-023 saa-res-024 saa-res-025 saa-res-026 saa-res-027 saa-res-028",
      "saa-res-029 saa-res-030 saa-res-031 saa-res-032 saa-res-033 saa-res-034 saa-res-035 saa-res-036",
      "saa-res-037 saa-res-038 saa-res-039 saa-res-040 saa-res-041 saa-res-042 saa-res-043 saa-res-044",
      "saa-res-045 saa-res-046 saa-res-047 saa-res-048 saa-res-049 saa-res-050 saa-res-051 saa-res-052",
      "saa-res-053 saa-res-054 saa-res-055 saa-res-056 saa-res-057 saa-res-058 saa-res-059 saa-res-060",
      "saa-res-061 saa-res-062 saa-res-063 saa-res-064 saa-res-065 saa-res-066 saa-res-067 saa-res-068",
      "saa-res-069 saa-res-070 saa-res-071 saa-res-072 saa-res-073 saa-res-074 saa-res-075 saa-res-076",
      "saa-res-077 saa-res-078 saa-res-079 saa-res-080 saa-res-081 saa-res-082 saa-res-083 saa-res-084",
      "saa-res-085 saa-res-086 saa-res-087 saa-res-088 saa-res-089 saa-res-090 saa-res-091 saa-res-092",
      "saa-res-093 saa-res-094 saa-res-095 saa-res-096 saa-res-097 saa-res-098 saa-res-099 saa-res-100",
      "saa-res-101 saa-res-102 saa-res-103 saa-res-104 saa-res-105 saa-res-106 saa-res-107 saa-res-108",
      "saa-res-109 saa-res-110 saa-res-111 saa-res-112 saa-res-113 saa-res-114 saa-res-115 saa-res-116",
      "saa-res-117 saa-res-118 saa-res-119 saa-res-120 saa-res-121 saa-res-122 saa-res-123 saa-res-124",
      "saa-res-125 saa-res-126 saa-res-127 saa-res-128 saa-res-129 saa-res-130 saa-sec-001 saa-sec-002",
      "saa-sec-003 saa-sec-004 saa-sec-005 saa-sec-006 saa-sec-007 saa-sec-008 saa-sec-009 saa-sec-010",
      "saa-sec-011 saa-sec-012 saa-sec-013 saa-sec-014 saa-sec-015 saa-sec-016 saa-sec-017 saa-sec-018",
      "saa-sec-019 saa-sec-020 saa-sec-021 saa-sec-022 saa-sec-023 saa-sec-024 saa-sec-025 saa-sec-026",
      "saa-sec-027 saa-sec-028 saa-sec-029 saa-sec-030 saa-sec-031 saa-sec-032 saa-sec-033 saa-sec-034",
      "saa-sec-035 saa-sec-036 saa-sec-037 saa-sec-038 saa-sec-039 saa-sec-040 saa-sec-041 saa-sec-042",
      "saa-sec-043 saa-sec-044 saa-sec-045 saa-sec-046 saa-sec-047 saa-sec-048 saa-sec-049 saa-sec-050",
      "saa-sec-051 saa-sec-052 saa-sec-053 saa-sec-054 saa-sec-055 saa-sec-056 saa-sec-057 saa-sec-058",
      "saa-sec-059 saa-sec-060 saa-sec-061 saa-sec-062 saa-sec-063 saa-sec-064 saa-sec-065 saa-sec-066",
      "saa-sec-067 saa-sec-068 saa-sec-069 saa-sec-070 saa-sec-071 saa-sec-072 saa-sec-073 saa-sec-074",
      "saa-sec-075 saa-sec-076 saa-sec-077 saa-sec-078 saa-sec-079 saa-sec-080 saa-sec-081 saa-sec-082",
      "saa-sec-083 saa-sec-084 saa-sec-085 saa-sec-086 saa-sec-087 saa-sec-088 saa-sec-089 saa-sec-090",
      "saa-sec-091 saa-sec-092 saa-sec-093 saa-sec-094 saa-sec-095 saa-sec-096 saa-sec-097 saa-sec-098",
      "saa-sec-099 saa-sec-100 saa-sec-101 saa-sec-102 saa-sec-103 saa-sec-104 saa-sec-105 saa-sec-106",
      "saa-sec-107 saa-sec-108 saa-sec-109 saa-sec-110 saa-sec-111 saa-sec-112 saa-sec-113 saa-sec-114",
      "saa-sec-115 saa-sec-116 saa-sec-117 saa-sec-118 saa-sec-119 saa-sec-120 saa-sec-121 saa-sec-122",
      "saa-sec-123 saa-sec-124 saa-sec-125 saa-sec-126 saa-sec-127 saa-sec-128 saa-sec-129 saa-sec-130",
      "saa-sec-131 saa-sec-132 saa-sec-133 saa-sec-134 saa-sec-135 saa-sec-136 saa-sec-137 saa-sec-138",
      "saa-sec-139 saa-sec-140 saa-sec-141 saa-sec-142 saa-sec-143 saa-sec-144 saa-sec-145 saa-sec-146",
      "saa-sec-147 saa-sec-148 saa-sec-149 saa-sec-150",
    ].join(" ").split(" "),
  },
  {
    date: "2026-11-26",
    exams: ["aif-c01", "clf-c02"],
    title: "Replaced Amazon Kendra answers",
    body: "AWS closed Amazon Kendra to new customers on July 30, 2026, and it's no longer on the AIF-C01 or CLF-C02 exam guides' lists of in-scope services. Three questions whose correct answer was Kendra now use the current services for the same job: Amazon Bedrock Knowledge Bases (AIF-C01) and Amazon Quick (CLF-C02).",
    questionIds: ["aif-fun-034", "aif-fun-094", "clf-tec-135"],
  },
  {
    date: "2026-11-26",
    exams: ["saa-c03", "clf-c02", "aif-c01"],
    title: "AWS status notes on every affected question",
    body: "We checked all 1,500 questions against AWS's lifecycle notices. Questions that mention a service AWS has retired, renamed or closed to new customers (for example Snowball Edge, SageMaker Clarify, the old Support plans) now show a dated note with the explanation, the source, and whether the current exam guide still lists the service.",
  },
  {
    date: "2026-11-13",
    exams: ["clf-c02"],
    title: "Cloud Practitioner (CLF-C02) launched",
    body: "500 original questions weighted to the four CLF-C02 exam domains.",
  },
  {
    date: "2026-11-08",
    exams: ["saa-c03", "aif-c01"],
    title: "Quality pass on SAA-C03 and AIF-C01",
    body: "Rewrote weak wrong answers so every option is plausible, balanced option lengths so the correct answer isn't the longest, and made AIF-C01 scenarios closer to the real exam's style.",
  },
  {
    date: "2026-09-30",
    exams: ["aif-c01"],
    title: "AI Practitioner (AIF-C01) launched",
    body: "500 original questions weighted to the five AIF-C01 exam domains.",
  },
  {
    date: "2026-09-26",
    exams: ["saa-c03"],
    title: "Solutions Architect – Associate (SAA-C03) launched",
    body: "500 original questions weighted to the four SAA-C03 exam domains.",
  },
];

const UPDATED = new Map<string, string>();
for (const e of [...CHANGELOG].reverse()) for (const id of e.questionIds ?? []) UPDATED.set(id, e.date);

/** Date a question was last rewritten, if it ever was. */
export const questionUpdated = (id: string): string | undefined => UPDATED.get(id);

export const fmtMonthYear = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
export const fmtDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
