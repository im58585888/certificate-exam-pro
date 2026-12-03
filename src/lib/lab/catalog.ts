// Cloud Lab: hands-on practice in a simulated cloud console, for a made-up company (Northwind Outfitters). Every exam
// track has topics, each topic has scenarios, and each scenario runs in Guided mode (Mia walks you through it) or
// Troubleshoot mode (a ticket, no instructions). Only scenarios with `built` are playable; the rest are listed as
// coming soon. Shared by the console home, the lab player and the lab's AI route.

export type LabExam = "saa-c03" | "aif-c01";
export type LabMode = "guided" | "trouble";

export interface Scenario {
  title: string;
  desc: string;
  services: string;
  minutes: number;
  /** URL slug of a playable lab. */
  built?: string;
}

export interface Topic {
  name: string;
  icon: string;
  desc: string;
  services: string[];
  scenarios: Scenario[];
}

export interface Track {
  exam: LabExam;
  code: string;
  name: string;
  topics: Topic[];
  /** Open tickets on the console home: [ticket id, severity, title, lab slug]. */
  tickets: [string, string, string, string?][];
}

export const TRACKS: Record<LabExam, Track> = {
  "saa-c03": {
    exam: "saa-c03", code: "SAA-C03", name: "Solutions Architect Associate",
    tickets: [["INC-2041", "Sev 2", "Patch job failing on all app servers", "private-servers-updates"], ["INC-2044", "Sev 3", "Lambda can't read new uploads"], ["INC-2050", "Sev 3", "NAT gateway bill tripled this month"]],
    topics: [
      { name: "Networking", icon: "🌐", desc: "VPCs, subnets, routing and private connectivity",
        services: ["Amazon VPC", "NAT gateway", "Route tables", "VPC endpoints", "Transit Gateway"],
        scenarios: [
          { title: "Private servers can't download updates", desc: "App servers in private subnets can't reach the internet for patches.", services: "VPC · NAT gateway · Route tables", minutes: 10, built: "private-servers-updates" },
          { title: "The website times out for some users", desc: "Requests arrive, but the replies never get back.", services: "Network ACLs · Security groups", minutes: 12 },
          { title: "Reach S3 without going over the internet", desc: "Keep S3 traffic private and off the NAT gateway.", services: "Gateway endpoints · Route tables", minutes: 8 },
          { title: "Connect three VPCs", desc: "Peering works for two VPCs. The third one can't reach anything.", services: "VPC peering · Transit Gateway", minutes: 15 },
        ] },
      { name: "Security", icon: "🔐", desc: "Identity, encryption and data protection",
        services: ["IAM", "Amazon S3", "AWS KMS", "Secrets Manager", "AWS WAF"],
        scenarios: [
          { title: "Lambda gets AccessDenied on S3", desc: "The upload processor can't read new files.", services: "IAM roles · Bucket policies", minutes: 12 },
          { title: "The bucket is public. Lock it down.", desc: "Serve images only through CloudFront.", services: "Block Public Access · CloudFront OAC", minutes: 10 },
          { title: "The partner account can't decrypt files", desc: "Cross-account reads fail with a KMS error.", services: "KMS key policies · Cross-account access", minutes: 14 },
          { title: "The database password is in the code", desc: "Move it to a managed secret and rotate it.", services: "Secrets Manager · IAM", minutes: 10 },
        ] },
      { name: "Resilience", icon: "🛟", desc: "Survive failures, decouple and recover",
        services: ["Elastic Load Balancing", "EC2 Auto Scaling", "RDS Multi-AZ", "Amazon SQS", "AWS Backup"],
        scenarios: [
          { title: "Survive an Availability Zone failure", desc: "The shop runs on one server in one AZ.", services: "ALB · Auto Scaling · Multi-AZ", minutes: 15 },
          { title: "Orders get lost during flash sales", desc: "The order service falls over under load.", services: "SQS · Dead-letter queues", minutes: 12 },
          { title: "Database failover takes too long", desc: "The app is down for 10 minutes on every failover.", services: "RDS Multi-AZ · Aurora", minutes: 12 },
          { title: "Pick a disaster recovery plan", desc: "Meet a 1-hour RTO and 15-minute RPO for the least money.", services: "Backup & restore · Pilot light · Warm standby", minutes: 15 },
        ] },
      { name: "Performance", icon: "⚡", desc: "Caching, scaling and the right data store",
        services: ["Amazon CloudFront", "ElastiCache", "DynamoDB", "RDS read replicas"],
        scenarios: [
          { title: "Users overseas say the site is slow", desc: "Pages take 4 seconds outside the US.", services: "CloudFront · Cache behaviors", minutes: 10 },
          { title: "Reports slow down checkout", desc: "Heavy reads hurt the database that takes orders.", services: "Read replicas · ElastiCache", minutes: 12 },
          { title: "DynamoDB throttles one customer", desc: "One big tenant's writes keep failing.", services: "Partition keys · Capacity", minutes: 12 },
        ] },
      { name: "Cost", icon: "💰", desc: "Spend less without breaking anything",
        services: ["Cost Explorer", "S3 storage classes", "EC2 purchasing options", "NAT gateway"],
        scenarios: [
          { title: "The NAT gateway bill tripled", desc: "Most of the traffic is going to S3.", services: "Gateway endpoints · Data charges", minutes: 10 },
          { title: "Old logs cost a fortune", desc: "Logs older than 90 days are almost never read.", services: "S3 lifecycle · Glacier classes", minutes: 8 },
          { title: "Right-size the fleet", desc: "Steady servers, nightly batch jobs and idle test boxes.", services: "Savings Plans · Spot · Rightsizing", minutes: 12 },
        ] },
    ],
  },
  "aif-c01": {
    exam: "aif-c01", code: "AIF-C01", name: "AI Practitioner",
    tickets: [["INC-3307", "Sev 2", "Chatbot gives the wrong return policy", "chatbot-makes-things-up"], ["INC-3311", "Sev 3", "Fraud model missing real fraud"], ["INC-3315", "Sev 2", "Assistant showed a customer's phone number"]],
    topics: [
      { name: "Generative AI", icon: "✨", desc: "Foundation models, prompts and inference settings",
        services: ["Amazon Bedrock", "Bedrock Knowledge Bases", "Bedrock Guardrails"],
        scenarios: [
          { title: "The support chatbot makes things up", desc: "It gives customers return policies that don't exist.", services: "RAG · Knowledge bases · Temperature", minutes: 12, built: "chatbot-makes-things-up" },
          { title: "Same question, different answer", desc: "Customers get a new answer every time they ask.", services: "Temperature · Top P", minutes: 8 },
          { title: "Ticket tagging is only 60% right", desc: "Get the classifier above 90% with prompting alone.", services: "Zero-shot · Few-shot prompting", minutes: 10 },
          { title: "The token bill is too high", desc: "The same quality for half the cost.", services: "Tokens · Prompt length · Model size", minutes: 10 },
        ] },
      { name: "Building with models", icon: "🧩", desc: "Choosing and customizing foundation models",
        services: ["Bedrock model catalog", "Fine-tuning", "Bedrock Agents"],
        scenarios: [
          { title: "Pick a model for the budget", desc: "Answer in under 2 seconds for under $50 a day.", services: "Model selection · Latency · Cost", minutes: 10 },
          { title: "Prompt, RAG or fine-tune?", desc: "Three teams with three needs. Choose for each.", services: "Customization options", minutes: 12 },
          { title: "Let the assistant take actions", desc: "It should check order status, not just talk about it.", services: "Bedrock Agents · Action groups", minutes: 14 },
        ] },
      { name: "ML fundamentals", icon: "📈", desc: "Training, metrics and the ML lifecycle",
        services: ["Amazon SageMaker", "SageMaker Model Monitor"],
        scenarios: [
          { title: "The fraud model misses real fraud", desc: "99% accurate, yet losses keep rising.", services: "Precision · Recall · Confusion matrix", minutes: 10 },
          { title: "Great in training, poor in production", desc: "Find the gap from the training curves.", services: "Overfitting · Validation data", minutes: 10 },
          { title: "The model got worse after launch", desc: "Customer behavior changed. Detect it.", services: "Model Monitor · Drift", minutes: 10 },
        ] },
      { name: "AI services", icon: "🧠", desc: "Ready-made AI for common jobs",
        services: ["Textract", "Transcribe", "Rekognition", "Comprehend", "Translate"],
        scenarios: [
          { title: "Which service fits the job?", desc: "Invoices, calls, photos and reviews: route each one.", services: "Textract · Transcribe · Rekognition · Comprehend", minutes: 8 },
          { title: "Pull totals out of invoices", desc: "Finance retypes 2,000 invoices a month.", services: "Textract · Human review", minutes: 10 },
          { title: "Find the angry reviews first", desc: "Send negative reviews to the support team.", services: "Comprehend · Sentiment", minutes: 8 },
        ] },
      { name: "Responsible AI & security", icon: "🛡️", desc: "Guardrails, bias, privacy and governance",
        services: ["Bedrock Guardrails", "SageMaker Clarify", "Amazon A2I", "IAM"],
        scenarios: [
          { title: "Stop personal data leaking in replies", desc: "Mask phone numbers and emails, and block legal advice.", services: "Guardrails · PII filters", minutes: 10 },
          { title: "The loan model treats groups differently", desc: "Find the bias before launch.", services: "Clarify · Bias metrics", minutes: 12 },
          { title: "Send unsure answers to a human", desc: "Low-confidence results need a reviewer.", services: "Amazon A2I · Confidence thresholds", minutes: 10 },
        ] },
    ],
  },
};

/** Playable labs: which exam they belong to, plus a description of the simulated environment for the AI tutor. */
export const BUILT_LABS: Record<string, { exam: LabExam; title: string; environment: string }> = {
  "private-servers-updates": {
    exam: "saa-c03",
    title: "Private servers can't download updates",
    environment: `Simulated AWS account for Northwind Outfitters, Region us-east-1 (lab). VPC northwind-prod 10.0.0.0/16 with two AZs.
Subnets: public-a 10.0.1.0/24 and public-b 10.0.2.0/24 (route table public-rt: local + 0.0.0.0/0 → internet gateway igw-07a1b2c3, auto-assign public IP on); private-app-a 10.0.11.0/24 and private-app-b 10.0.12.0/24 (route table private-app-rt). Main route table main-rt has only the local route.
App servers app-1, app-2 (private-app-a) and app-3 (private-app-b): t3.small, private IPs only, security group sg-app (inbound 8080 from sg-alb, outbound all). Default network ACL allows all. NAT gateway nat-03f9a1c2 is available in public-a with Elastic IP 54.210.18.7. Peering connection pcx-011bcd4e goes to vpc-analytics, which has no internet route.
Guided mode: the servers were just launched and private-app-rt has only the local route; the learner adds 0.0.0.0/0 → nat-03f9a1c2.
Troubleshoot mode (ticket INC-2041): a cleanup job (deploy-bot, CloudFormation change set nat-cleanup-v2, 01:55) deleted a second NAT gateway nat-0b7e55aa in public-b. private-app-rt still has 0.0.0.0/0 → nat-0b7e55aa, so the route shows as Blackhole and the nightly patch job times out. The fix is to point 0.0.0.0/0 at nat-03f9a1c2. An internet gateway route fails because the servers have no public IPs; a peering route fails because peering isn't transitive.
Tools in the lab: VPC pages, Reachability Analyzer, EC2 Instances with a Session Manager terminal (curl, sudo dnf update, ip route, ping), CloudTrail event history.`,
  },
  "chatbot-makes-things-up": {
    exam: "aif-c01",
    title: "The support chatbot makes things up",
    environment: `Simulated Amazon Bedrock account for Northwind Outfitters, a retailer. Chat playground with made-up practice models Lab-Lite (cheap) and Lab-Pro (8× the price), temperature (starts at 0.9), Top P 0.9, maximum length 512.
Knowledge base support-docs-kb with data source s3://northwind-support/policies/ (returns-policy-2026.pdf, shipping-faq.pdf, warranty.pdf). Its data source has never been synced, so 0 documents are indexed, and it isn't attached to the chat. The real policy: opened items can be returned within 30 days for store credit; unopened items get a full refund.
Guardrail support-guardrail (working draft): sensitive information filters for Email, Phone and Name all set to None; denied topic "Legal advice" off; not attached to the chat. Invocation logs show past replies at temperature 0.9 with no knowledge base: made-up return windows (60, 14, 90 days) and one reply that showed a customer's phone number and email.
The three causes: the knowledge base was never synced or attached (so the model guesses), temperature is too high (answers vary), and no guardrail masks personal data. A bigger model fixes none of them. Bonus: deny legal advice with a denied topic.`,
  },
};

export const labHref = (exam: LabExam, slug: string, mode?: LabMode) => `/lab/${exam}/${slug}${mode === "trouble" ? "?mode=trouble" : ""}`;

/** localStorage key for finished labs: { [slug]: { guided?: bestScore, trouble?: bestScore } }. */
export const PROGRESS_KEY = "cloudlab:v1";
export type LabProgress = Record<string, Partial<Record<LabMode, number>>>;
