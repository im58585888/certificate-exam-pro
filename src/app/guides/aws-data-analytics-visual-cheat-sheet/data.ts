import type { QuizItem, SheetService } from "@/components/visual/Interactive";

// Content for the visual data & analytics cheat sheet. Original wording; facts checkable in the AWS docs linked on the page.

export const SLUG = "aws-data-analytics-visual-cheat-sheet";
export const TITLE = "AWS Data & Analytics, Visualized: Athena, Redshift, Glue, EMR and More";
/** Shown on the guides hub. */
export const SUMMARY = "One pipeline picture that places Athena, Redshift, OpenSearch, EMR, QuickSight, Glue and Lake Formation, plus row vs column storage, head-to-head comparisons, exam clue words and a quick quiz.";
export const PUBLISHED = "2026-12-01";

export const STAGE: Record<string, string> = {
  store: "Store", catalog: "Catalog", transform: "Transform", govern: "Govern", query: "Query (SQL)", search: "Search", viz: "Visualize",
};

export const PIPELINE: { f: string; name: string; q: string; chips: string[] }[] = [
  { f: "store", name: "1 · Store", q: "Where does the raw data land?", chips: ["Amazon S3 (data lake)"] },
  { f: "catalog", name: "2 · Catalog", q: "What tables and columns exist?", chips: ["Glue Crawler", "Glue Data Catalog"] },
  { f: "transform", name: "3 · Transform", q: "Clean it, join it, convert it", chips: ["Glue ETL (serverless)", "EMR (your Spark cluster)"] },
  { f: "query", name: "4 · Query / search", q: "Ask questions of the data", chips: ["Athena", "Redshift", "OpenSearch"] },
  { f: "viz", name: "5 · Visualize", q: "Show it to the business", chips: ["QuickSight"] },
];

export const SERVICES: SheetService[] = [
  { f: "query", name: "Amazon Athena", one: "Serverless SQL directly on files in S3. Nothing to load, nothing to run.", analogy: "Reading the books right on the library shelf: you never move them, you pay per page you read (per TB scanned).", clues: ["serverless SQL", "query S3", "ad hoc", "pay per query", "VPC Flow / CloudTrail / ALB logs"], trap: "Slow or costly? Convert to Parquet/ORC, compress and partition. Don't jump to Redshift for occasional queries." },
  { f: "query", name: "Amazon Redshift", one: "Columnar data warehouse: load data in, then run fast, repeated SQL analytics and joins.", analogy: "A warehouse built for counting: everything is shelved by column, so totals and averages fly.", clues: ["data warehouse", "OLAP", "petabytes", "BI", "complex joins", "COPY from S3"], trap: "Not for app transactions (OLTP). Query S3 without loading → Redshift Spectrum or Athena." },
  { f: "search", name: "Amazon OpenSearch Service", one: "Search and log analytics: find text in any field, even partial matches, with dashboards.", analogy: "The search box for your data: type part of a word, get every match.", clues: ["full-text search", "search any field", "partial match", "log analytics", "OpenSearch Dashboards"], trap: "Usually sits next to a database (e.g. DynamoDB → OpenSearch), not the primary store. SQL isn't its native language." },
  { f: "transform", name: "Amazon EMR", one: "Managed Hadoop/Spark clusters on EC2 for big data processing you control.", analogy: "Renting a whole factory floor (Spark, Hive, Presto, HBase) and choosing every machine.", clues: ["Hadoop", "Spark", "Hive / HBase / Presto", "big data cluster", "Spot task nodes", "migrate on-prem Hadoop"], trap: "Want ETL with no cluster to manage? That's Glue. EMR is for when you need the frameworks or full control." },
  { f: "viz", name: "Amazon QuickSight", one: "Serverless BI: interactive dashboards and reports, with ML insights.", analogy: "The TV screen at the end of the pipeline that executives actually look at.", clues: ["dashboards", "BI", "visualize", "embedded analytics", "SPICE", "per-session pricing"], trap: "QuickSight users and groups live in QuickSight, not IAM. It shows data; it doesn't query S3 by itself (pair with Athena)." },
  { f: "catalog", name: "AWS Glue", one: "Serverless ETL plus the Data Catalog: crawlers discover schemas, jobs transform data.", analogy: "The librarian and the moving crew: catalogs every book, then repackages them (CSV → Parquet).", clues: ["ETL", "serverless", "crawler", "Data Catalog", "convert to Parquet", "job bookmarks", "DataBrew"], trap: "The Data Catalog is shared by Athena, Redshift Spectrum and EMR. Re-processing old files? Turn on job bookmarks." },
  { f: "govern", name: "AWS Lake Formation", one: "Builds and secures an S3 data lake, with row-, column- and cell-level permissions in one place.", analogy: "The security desk of the data lake: one badge system for Athena, Redshift, EMR and QuickSight.", clues: ["data lake", "fine-grained access", "column-level / row-level", "central permissions", "cross-account sharing"], trap: "Built on top of Glue (same catalog). Question about permissions on lake data → Lake Formation, not S3 bucket policies." },
];

export const CMP_HEAD = ["", "Athena", "Redshift", "Redshift Spectrum"];
export const CMP_ROWS: string[][] = [
  ["Where the data lives", "Stays in S3", "Loaded into Redshift storage", "Stays in S3"],
  ["Servers", "None (serverless)", "Provisioned cluster or Redshift Serverless", "Needs a Redshift cluster to start the query"],
  ["You pay for", "Data scanned per query", "Cluster hours or serverless compute used", "Your cluster + data scanned in S3"],
  ["Best for", "Occasional, ad hoc SQL on S3 (logs, reports)", "Frequent, complex queries, joins and BI on hot data", "Joining warehouse tables with huge cold data in S3"],
  ["Speed", "Good; great with Parquet + partitions", "Fastest for repeated analytics", "Between the two"],
];

export const PAIRS: { a: [string, string, string]; b: [string, string, string]; tell: string }[] = [
  { a: ["transform", "Glue", "Serverless ETL. You write the job; AWS runs it."], b: ["transform", "EMR", "Your own Spark/Hadoop cluster on EC2, any framework, full control."], tell: "\"Serverless\", \"least operational overhead\" → Glue. \"Hadoop\", \"Spark cluster\", \"HBase\", \"migrate big data jobs\" → EMR." },
  { a: ["query", "Athena", "SQL on S3. Answers questions with tables and numbers."], b: ["search", "OpenSearch", "Search engine. Finds matching text in any field, fast."], tell: "\"SQL\", \"query files in S3\" → Athena. \"Search\", \"partial match\", \"logs in near real time\" → OpenSearch." },
  { a: ["catalog", "Glue Data Catalog", "WHAT data exists: table names, columns, locations."], b: ["govern", "Lake Formation", "WHO may see it: database, table, column, row permissions."], tell: "\"Discover schema\", \"metadata\" → Glue crawler + Data Catalog. \"Restrict columns per team\" → Lake Formation." },
  { a: ["viz", "QuickSight", "Draws the dashboards people look at."], b: ["search", "OpenSearch Dashboards", "Built-in charts for data already in OpenSearch (mostly logs)."], tell: "Business users, BI, many sources → QuickSight. Log exploration inside OpenSearch → its Dashboards." },
];

export const TREE: { when: string; to: [string, string][] }[] = [
  { when: "Run SQL on files in S3, serverless, pay per query", to: [["query", "Athena"]] },
  { when: "Data warehouse, BI on petabytes, complex joins run all day", to: [["query", "Redshift"]] },
  { when: "Redshift must also query data that stays in S3", to: [["query", "Redshift Spectrum"]] },
  { when: "Search any field, partial matches, log analytics", to: [["search", "OpenSearch"]] },
  { when: "Hadoop, Spark, Hive, HBase; big data cluster you control", to: [["transform", "EMR"]] },
  { when: "Serverless ETL; convert CSV to Parquet; prepare data", to: [["catalog", "Glue ETL"]] },
  { when: "Discover schemas and build tables over S3 data", to: [["catalog", "Glue Crawler + Data Catalog"]] },
  { when: "Set up a data lake fast; row/column-level permissions", to: [["govern", "Lake Formation"]] },
  { when: "Dashboards and reports for business users", to: [["viz", "QuickSight"]] },
];

export const FLOWS: { title: string; steps: [string, string][]; note: string }[] = [
  { title: "Serverless log reporting", steps: [["store", "Logs in S3"], ["catalog", "Glue Data Catalog"], ["query", "Athena"], ["viz", "QuickSight"]], note: "No servers anywhere. Classic answer for analyzing CloudTrail, VPC Flow or ALB logs." },
  { title: "Make Athena faster and cheaper", steps: [["store", "CSV lands in S3"], ["transform", "Glue ETL job"], ["store", "Parquet in S3 (partitioned)"], ["query", "Athena"]], note: "Columnar + compressed + partitioned = far less data scanned per query." },
  { title: "Search a DynamoDB table by any field", steps: [["store", "DynamoDB"], ["transform", "DynamoDB Streams + Lambda"], ["search", "OpenSearch"]], note: "DynamoDB looks up by key; OpenSearch adds search on every attribute." },
  { title: "Load the warehouse in big batches", steps: [["store", "Firehose → S3"], ["query", "COPY into Redshift"], ["viz", "QuickSight"]], note: "Redshift loves large bulk loads from S3, not row-by-row inserts." },
];

export const QUIZ: QuizItem[] = [
  { q: "A team wants to run SQL on 2 years of CloudTrail logs in S3 a few times a month, with no servers to manage.", options: ["Redshift", "Athena", "EMR"], answer: 1, why: "Occasional SQL straight on S3, serverless, pay per query: that's Athena." },
  { q: "Athena queries on CSV files are slow and expensive. What helps most?", options: ["Bigger Athena cluster", "Convert to partitioned Parquet with Glue", "Move the files to EBS"], answer: 1, why: "Athena has no cluster to resize. Columnar, compressed, partitioned files mean far less data scanned." },
  { q: "A company is moving its on-premises Hadoop and Spark jobs to AWS and needs the same frameworks.", options: ["Glue", "EMR", "QuickSight"], answer: 1, why: "EMR runs managed Hadoop/Spark clusters, so existing jobs move with few changes." },
  { q: "Analysts in different teams may only see certain columns of the same data lake tables.", options: ["Lake Formation", "S3 bucket policy", "QuickSight groups"], answer: 0, why: "Lake Formation grants column-, row- and cell-level permissions centrally across Athena, Redshift and EMR." },
  { q: "Users must search product descriptions stored in DynamoDB by any word, including partial matches.", options: ["DynamoDB scan", "OpenSearch", "Athena"], answer: 1, why: "Stream the items into OpenSearch; it's built for full-text and partial-match search." },
  { q: "Executives want interactive dashboards on data in Redshift and Athena, without managing servers.", options: ["QuickSight", "OpenSearch Dashboards", "EMR Notebooks"], answer: 0, why: "QuickSight is the serverless BI and dashboard service that connects to Redshift, Athena, RDS and more." },
];

export const REFERENCES = [
  { title: "What is Amazon Athena?", url: "https://docs.aws.amazon.com/athena/latest/ug/what-is.html" },
  { title: "Athena performance tuning (columnar formats, partitions)", url: "https://docs.aws.amazon.com/athena/latest/ug/performance-tuning.html" },
  { title: "Amazon Redshift Spectrum", url: "https://docs.aws.amazon.com/redshift/latest/dg/c-using-spectrum.html" },
  { title: "What is Amazon OpenSearch Service?", url: "https://docs.aws.amazon.com/opensearch-service/latest/developerguide/what-is.html" },
  { title: "What is Amazon EMR?", url: "https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-what-is-emr.html" },
  { title: "What is AWS Glue?", url: "https://docs.aws.amazon.com/glue/latest/dg/what-is-glue.html" },
  { title: "What is AWS Lake Formation?", url: "https://docs.aws.amazon.com/lake-formation/latest/dg/what-is-lake-formation.html" },
  { title: "What is Amazon QuickSight?", url: "https://docs.aws.amazon.com/quicksight/latest/user/welcome.html" },
];
