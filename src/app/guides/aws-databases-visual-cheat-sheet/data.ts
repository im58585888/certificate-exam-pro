// Content for the visual databases cheat sheet. Original wording; facts checkable in the AWS docs linked on the page.

export const SLUG = "aws-databases-visual-cheat-sheet";
export const TITLE = "AWS Databases, Visualized: SQL vs NoSQL and Which Service to Pick";
/** Shown on the guides hub. */
export const SUMMARY = "The same data drawn as a table, key-value items, a JSON document and a graph, plus a decision tree and one card per AWS database with the exam clue words and traps.";

export type Fam = "rel" | "kv" | "doc" | "graph" | "mem" | "ana" | "time";

export const FAMILY: Record<Fam, string> = {
  rel: "Relational", kv: "Key-value", doc: "Document", graph: "Graph", mem: "In-memory", ana: "Analytics / search", time: "Time series",
};

export interface DbService { f: Fam; name: string; speed: string; one: string; clues: string[]; trap: string }

export const SERVICES: DbService[] = [
  { f: "rel", name: "Amazon RDS", speed: "ms", one: "Managed relational database on a familiar engine.", clues: ["MySQL", "PostgreSQL", "Oracle", "SQL Server", "lift-and-shift", "Multi-AZ"], trap: "Need Oracle or SQL Server? Aurora can't run them, only RDS can." },
  { f: "rel", name: "Amazon Aurora", speed: "ms", one: "AWS-built MySQL/PostgreSQL-compatible database, faster and more available.", clues: ["15 replicas", "Global Database", "Serverless v2", "fast failover"], trap: "Not for analytics on petabytes. That's Redshift." },
  { f: "kv", name: "Amazon DynamoDB", speed: "ms", one: "Serverless key-value and document database at any scale.", clues: ["key-value", "serverless", "single-digit ms", "global tables", "spiky traffic"], trap: "Items max 400 KB. Large files go to S3; keep the link in DynamoDB." },
  { f: "kv", name: "Amazon Keyspaces", speed: "ms", one: "Managed, serverless Apache Cassandra-compatible database.", clues: ["Cassandra", "CQL", "wide-column"], trap: "\"Cassandra\" in the question is the whole clue; don't pick DynamoDB." },
  { f: "doc", name: "Amazon DocumentDB", speed: "ms", one: "Managed JSON document database, MongoDB compatible.", clues: ["MongoDB", "JSON documents", "catalog", "user profiles"], trap: "DynamoDB also stores JSON, but only DocumentDB speaks the MongoDB API." },
  { f: "graph", name: "Amazon Neptune", speed: "ms", one: "Graph database for highly connected data.", clues: ["relationships", "social network", "recommendations", "fraud detection", "Gremlin / SPARQL / openCypher"], trap: "Many joins alone isn't the reason; the question must be about relationships." },
  { f: "mem", name: "Amazon ElastiCache", speed: "µs", one: "In-memory cache (Valkey, Redis OSS, Memcached).", clues: ["cache", "session store", "leaderboard", "reduce DB load", "microseconds"], trap: "A cache, not the system of record. Durable in-memory primary → MemoryDB." },
  { f: "mem", name: "Amazon MemoryDB", speed: "µs", one: "Durable, Valkey/Redis OSS-compatible in-memory primary database.", clues: ["durable", "primary database", "Multi-AZ log", "microsecond reads"], trap: "Writes are single-digit ms (they're made durable first); reads are µs." },
  { f: "mem", name: "DynamoDB Accelerator (DAX)", speed: "µs", one: "In-memory cache made only for DynamoDB.", clues: ["DynamoDB + microseconds", "read-heavy", "minimal code change"], trap: "Doesn't help write-heavy tables or non-DynamoDB databases." },
  { f: "ana", name: "Amazon Redshift", speed: "s", one: "Columnar data warehouse for analytics and BI.", clues: ["data warehouse", "OLAP", "petabytes", "BI", "columnar", "Redshift Spectrum"], trap: "Not for the app's live transactions (OLTP). That's RDS or Aurora." },
  { f: "ana", name: "Amazon OpenSearch Service", speed: "ms", one: "Search and log analytics (successor to Amazon Elasticsearch Service).", clues: ["full-text search", "log analytics", "OpenSearch Dashboards"], trap: "A search engine next to a database, not usually the primary store." },
  { f: "time", name: "Amazon Timestream", speed: "ms", one: "Time-series database for metrics and events over time.", clues: ["IoT sensors", "time series", "telemetry", "trillions of events"], trap: "Time-stamped data at huge rates: don't force it into RDS." },
];

export interface QuizItem { q: string; options: string[]; answer: number; why: string }

export const QUIZ: QuizItem[] = [
  { q: "A game shows a live top-100 leaderboard that updates thousands of times a second.", options: ["ElastiCache", "Redshift", "RDS"], answer: 0, why: "Sorted sets in Valkey/Redis keep a ranked list in memory: microsecond updates and reads." },
  { q: "A team is moving its MongoDB app to AWS and wants to change as little code as possible.", options: ["DynamoDB", "DocumentDB", "Neptune"], answer: 1, why: "DocumentDB is MongoDB compatible, so existing drivers and queries keep working." },
  { q: "A bank wants to spot fraud rings: accounts linked by shared phones, devices and addresses.", options: ["Neptune", "Aurora", "Timestream"], answer: 0, why: "Linked entities and hop-by-hop questions are graph problems." },
  { q: "An app's DynamoDB reads must drop from milliseconds to microseconds, with almost no code changes.", options: ["ElastiCache", "DAX", "Read replicas"], answer: 1, why: "DAX sits in front of DynamoDB and uses the same API, so the code barely changes." },
  { q: "Analysts run heavy monthly reports over 5 years of sales data, and the live database slows down.", options: ["Bigger RDS instance", "Redshift", "DynamoDB"], answer: 1, why: "Heavy analytics belong in a data warehouse, away from the transactional database." },
];

export const TREE: { when: string; to: [Fam, string][] }[] = [
  { when: "Existing SQL app, joins, transactions, MySQL / PostgreSQL / Oracle / SQL Server", to: [["rel", "RDS"], ["rel", "Aurora"]] },
  { when: "…and it needs more speed, 15 replicas, fast failover or cross-Region in about 1 second", to: [["rel", "Aurora (Global Database)"]] },
  { when: "Key-value, serverless, spiky traffic, millions of requests per second, single-digit ms", to: [["kv", "DynamoDB"]] },
  { when: "Apache Cassandra / CQL, wide-column", to: [["kv", "Keyspaces"]] },
  { when: "JSON documents, MongoDB workloads, catalogs, profiles", to: [["doc", "DocumentDB"]] },
  { when: "Relationships: social network, recommendations, fraud rings, knowledge graph", to: [["graph", "Neptune"]] },
  { when: "Microseconds, cache, session store, leaderboard, take load off a database", to: [["mem", "ElastiCache"], ["mem", "DAX (for DynamoDB)"]] },
  { when: "Redis-speed, but it must be the durable primary database", to: [["mem", "MemoryDB"]] },
  { when: "Data warehouse, BI, analytics on petabytes, OLAP", to: [["ana", "Redshift"]] },
  { when: "Full-text search, log analytics, dashboards", to: [["ana", "OpenSearch"]] },
  { when: "Time-stamped metrics: IoT sensors, DevOps telemetry", to: [["time", "Timestream"]] },
];

export const PAIRS: { a: [Fam, string, string]; b: [Fam, string, string]; tell: string }[] = [
  { a: ["kv", "DynamoDB", "Key-value at any scale, serverless, single-digit ms."], b: ["doc", "DocumentDB", "JSON documents, MongoDB API, rich queries on any field."], tell: "The word \"MongoDB\" → DocumentDB. \"Serverless key-value\" or \"any scale\" → DynamoDB." },
  { a: ["mem", "ElastiCache", "A cache in front of a database. Losing it is fine; data is rebuilt."], b: ["mem", "MemoryDB", "Valkey/Redis-compatible primary database with a durable Multi-AZ log."], tell: "\"Durable\", \"primary database\", \"no data loss\" → MemoryDB. \"Cache\", \"reduce load\", \"session\" → ElastiCache." },
  { a: ["rel", "RDS / Aurora (OLTP)", "Many small reads and writes: orders, logins, payments."], b: ["ana", "Redshift (OLAP)", "Few big queries over years of data: reports, BI dashboards."], tell: "\"Data warehouse\", \"analytics\", \"columnar\", \"BI\" → Redshift. Reports slowing the live app → a read replica first." },
  { a: ["mem", "DAX", "Cache built only for DynamoDB. Same API, so no code rewrite."], b: ["mem", "ElastiCache", "General cache for any database or app; you write the caching logic."], tell: "DynamoDB + microseconds + \"minimal code changes\" → DAX." },
];

export const NUMBERS: [Fam, string, string][] = [
  ["kv", "400 KB", "Max DynamoDB item. Bigger files go in S3 with a pointer in the item."],
  ["rel", "6 copies · 3 AZs", "How Aurora stores your data, automatically."],
  ["rel", "15", "Aurora Replicas per cluster."],
  ["rel", "~1 second", "Typical Aurora Global Database lag to another Region."],
  ["rel", "35 days", "Longest automated backup retention for RDS and Aurora."],
  ["kv", "35 days", "DynamoDB point-in-time recovery window (configurable 1–35 days)."],
];

export const REFERENCES = [
  { title: "Choosing an AWS database service", url: "https://docs.aws.amazon.com/decision-guides/latest/databases-on-aws-how-to-choose/databases-on-aws-how-to-choose.html" },
  { title: "Amazon DynamoDB quotas (item size)", url: "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/ServiceQuotas.html" },
  { title: "Amazon Aurora storage and reliability", url: "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Aurora.Overview.StorageReliability.html" },
  { title: "Amazon MemoryDB features", url: "https://docs.aws.amazon.com/memorydb/latest/devguide/what-is-memorydb.html" },
  { title: "Amazon DocumentDB: MongoDB compatibility", url: "https://docs.aws.amazon.com/documentdb/latest/developerguide/compatibility.html" },
];
