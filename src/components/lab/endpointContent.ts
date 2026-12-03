import type { LabMeta } from "./core";

// SAA-C03: S3 traffic from private subnets goes through the NAT gateway and pays its per-GB processing charge. A free
// gateway VPC endpoint, added to the private route table, keeps it on the AWS network.

export const ENDPOINT_META: LabMeta = {
  slug: "s3-gateway-endpoint",
  misses: /iface|wrongrt/,
  penaltyNote: "for an interface endpoint where a free gateway endpoint does the job",
  exam: "saa-c03",
  code: "SAA-C03",
  title: "Reach S3 without going over the internet",
  svcName: "VPC",
  minutes: 10,
  firstPage: "cost",
  ticket: {
    id: "INC-2050", sev: "Sev 3", title: "NAT gateway bill tripled this month", from: "Lena Brandt, Finance",
    body: "Our AWS bill is on track to triple, and almost all of the increase is [[\"NAT Gateway data processing\"|NAT gateways charge for every GB they process, on top of the hourly charge.]]. It started on the 3rd, the same day the [[new nightly export job|The app servers upload about 4 TB a night to S3.]] went live. Can you get this cost down? The export has to keep running, [[the app servers have to stay private|No public IPs, no moving them to public subnets.]], and they [[still need internet access for patches|Don't remove the NAT gateway or its route.]].",
  },
  task: "Northwind's new nightly export will upload about 4 TB a night from the private app servers to the S3 bucket northwind-exports. Make sure that traffic [[stays on the AWS network|Private connectivity to S3 without the internet: a VPC endpoint.]] and [[doesn't pay NAT gateway charges|NAT processing is per GB. Gateway endpoints for S3 have no charge.]], while the servers keep internet access for patches.",
  domain: "Exam domains: Design Cost-Optimized Architectures (20%) · Design Secure Architectures (30%)",
  practise: ["Gateway vs interface VPC endpoints", "How the most specific route wins", "Reading NAT gateway and cost data", "Locking a bucket to a VPC endpoint"],
  alarm: {
    trouble: ["MonthlyBudget", "Forecast $6,240 against a $2,000 budget · NAT data processing", "S3 uploads skip the NAT gateway · forecast back under budget"],
    guided: ["ExportReadiness", "Export traffic would go through the NAT gateway", "Export traffic uses the S3 endpoint"],
  },
  cheer: {
    trouble: ["Lena Brandt", "Tonight's export didn't touch the NAT gateway and the forecast is back under budget. Thank you! 💸"],
    guided: ["Lena Brandt", "Export's ready and it won't cost us NAT charges. Lovely, thanks!"],
  },
  expert: "Cost Explorer → NAT gateway monitoring → route table → create an S3 gateway endpoint on private-app-rt → test an upload and internet access. About 5 minutes.",
  labels: {
    "page:cost": "Opened Cost Explorer", "page:nat": "Checked NAT gateway traffic", "page:rtbs": "Opened route tables", "page:endpoints": "Opened endpoints",
    "shell:nat": "Traced an upload: it went through the NAT gateway", "endpoint:gw": "Created an S3 gateway endpoint on private-app-rt",
    "endpoint:wrongrt": "Attached the endpoint to a route table the app servers don't use", "endpoint:iface": "Created an S3 interface endpoint (works, but billed per hour and per GB)",
    verify: "Upload went through the endpoint, not the NAT gateway", inet: "Checked the servers can still reach the internet", policy: "Locked the bucket to the endpoint (bonus)",
  },
  steps: [
    { ev: "page:nat", page: "nat", text: "Open **NAT gateways**, select **nat-public-a** and look at **Monitoring**. When did the traffic jump?", say: "Let's see what the NAT gateway is carrying. Check its monitoring chart." },
    { ev: "shell:nat", page: "instances", text: "Select **app-1**, **Connect**, and run `aws s3 cp /data/export s3://northwind-exports/ --recursive`.", say: "That spike lines up with the export. Run an upload yourself and watch which way it goes." },
    { ev: "page:rtbs", page: "rtbs", text: "Open **Route tables** › **private-app-rt**. Which route does S3 traffic match today?", say: "S3 is outside the VPC, so it matches 0.0.0.0/0 and goes to the NAT gateway. We need a more specific route to S3." },
    { ev: "endpoint:gw", page: "endpoints", text: "Open **Endpoints** › **Create endpoint**. Pick the S3 service with type **Gateway**, tick **private-app-rt**, and create it.", say: "A gateway endpoint adds that route for you, and it's free. Interface endpoints cost money per hour and per GB." },
    { ev: "verify", page: "instances", text: "On app-1, run the upload again.", say: "Check the upload path now." },
    { ev: "inet", page: "instances", text: "Still on app-1, run `curl https://packages.example-repo.com` to make sure patches still work.", say: "Last thing: make sure you didn't break their internet access." },
  ],
  stepDone: (i, has) => has(ENDPOINT_META.steps[i].ev) || (i < 3 && has("endpoint:gw")),
  hints: [
    "Find what the NAT gateway is processing: check its monitoring, then upload from app-1 and see which way the traffic goes.",
    "S3 traffic matches the 0.0.0.0/0 route to the NAT gateway. A VPC endpoint for S3 gives it a private path that skips the NAT gateway.",
    "Create a Gateway endpoint for com.amazonaws.us-east-1.s3 and associate it with private-app-rt. Gateway endpoints for S3 are free; interface endpoints aren't.",
  ],
  learn: [
    "A **gateway VPC endpoint** for S3 (or DynamoDB) adds a **prefix-list route** to the route tables you pick. It has **no hourly or per-GB charge**.",
    "The prefix-list route is **more specific than 0.0.0.0/0**, so S3 traffic takes the endpoint while everything else still uses the NAT gateway.",
    "**NAT gateways charge per GB processed.** Heavy S3 or DynamoDB traffic through a NAT gateway is a classic cost trap.",
    "**Interface endpoints** (PrivateLink) also work for S3 but cost per hour per AZ and per GB. They're needed for on-premises or cross-Region access.",
    "Bonus: a bucket policy with `aws:SourceVpce` makes the bucket refuse anything that didn't come through your endpoint.",
  ],
  quiz: [
    { q: "EC2 instances in private subnets upload several terabytes a day to Amazon S3 through a NAT gateway. The company wants to reduce data transfer costs. What is the MOST cost-effective solution?", o: ["Move the instances to public subnets and assign Elastic IP addresses.", "Create a gateway VPC endpoint for S3 and associate it with the private subnets' route table.", "Create an interface VPC endpoint for S3 in each Availability Zone.", "Replace the NAT gateway with a larger NAT gateway."], a: 1, why: "A gateway endpoint keeps S3 traffic private and has no charge. Interface endpoints work but cost per hour and per GB. Public subnets break the requirement to stay private, and NAT gateways have no sizes." },
    { q: "Which AWS services can be reached through a gateway VPC endpoint?", o: ["Amazon S3 and Amazon DynamoDB", "Amazon S3 and Amazon SQS", "Amazon DynamoDB and AWS Systems Manager", "Any AWS service that supports AWS PrivateLink"], a: 0, why: "Only S3 and DynamoDB have gateway endpoints. Other services use interface endpoints (PrivateLink)." },
    { q: "A company must ensure that an S3 bucket can only be accessed from its VPC through a specific VPC endpoint. What should a solutions architect do?", o: ["Enable S3 Block Public Access on the bucket.", "Add a bucket policy that denies access unless the aws:SourceVpce condition matches the endpoint ID.", "Attach a security group to the S3 bucket.", "Enable default encryption with SSE-KMS."], a: 1, why: "A bucket policy condition on aws:SourceVpce limits access to requests that come through that endpoint. Buckets don't have security groups." },
  ],
  rootCause: {
    question: "What was the root cause?", multi: false, right: ["b"],
    options: [["a", "The NAT gateway was resized to a larger, pricier size"], ["b", "The new nightly export sends about 4 TB a day to S3 through the NAT gateway, which charges for every GB it processes"], ["c", "The S3 bucket's storage class was changed to a more expensive one"], ["d", "Someone added a second NAT gateway"]],
    wrongNote: "The export's S3 traffic went through the NAT gateway, which charges per GB. (NAT gateways don't come in sizes.)",
  },
  launch: ["Created VPC northwind-prod (10.0.0.0/16)", "Launched 3 app servers in private subnets", "NAT gateway nat-03f9a1c2 available", "Created bucket northwind-exports", "ticket"],
  nav: [
    { title: "Billing", big: true, items: [["cost", "Cost Explorer"]] },
    { title: "VPC", big: true, items: [["rtbs", "Route tables"], ["nat", "NAT gateways"], ["endpoints", "Endpoints"]] },
    { title: "EC2", big: true, items: [["instances", "Instances"]] },
    { title: "S3", big: true, items: [["s3", "Buckets"]] },
  ],
  greeting: {
    trouble: "Hi! I'm on call with you. Ask me what any chart, route or setting means, or click 🎯 and point at something. I'll explain everything except the fix itself.",
    guided: "Hi! Ask me anything while you work: what an endpoint is, how routes are picked, or what something costs. Click 🎯 to point at something on screen.",
  },
  chips: {
    cost: ["What is NAT data processing?", "Why is it charged per GB?"],
    nat: ["What does a NAT gateway charge for?"],
    rtbs: ["Which route does S3 traffic use?", "What is a prefix list?"],
    endpoints: ["Gateway vs interface endpoint?", "Which services have gateway endpoints?"],
    instances: ["What does Connect do?"], s3: ["What does aws:SourceVpce do?"],
  },
  kb: [
    { re: /gateway.*interface|interface.*gateway|privatelink/i, t: "A **gateway endpoint** adds a route to your route tables and is **free**. Only S3 and DynamoDB have them. An **interface endpoint** (PrivateLink) puts a network interface with a private IP in your subnets; it works for many services, costs per hour per AZ plus per GB, and can be reached from on-premises over VPN or Direct Connect.", exam: "S3 or DynamoDB from inside the VPC, cheapest → gateway endpoint. From on-premises or another Region → interface endpoint." },
    { re: /which services|dynamodb/i, t: "Only **Amazon S3** and **Amazon DynamoDB** support gateway endpoints. Every other service uses interface endpoints.", exam: "Gateway endpoint = S3 or DynamoDB, nothing else." },
    { re: /prefix|pl-|specific|which route/i, t: "A **prefix list** (here `pl-63a5400a`) is the list of S3's IP ranges in this Region. The endpoint adds a route for it. AWS always uses the **most specific matching route**, so S3 traffic takes the prefix-list route and everything else still matches 0.0.0.0/0.", exam: "Longest-prefix match decides the route, not the order routes were added." },
    { re: /data processing|per gb|nat.*charge|charge|cost|bill/i, t: "A NAT gateway costs an **hourly charge** plus a **per-GB data processing charge** for everything it handles, in both directions. 4 TB a night adds up fast. Traffic sent through a gateway endpoint isn't charged at all.", exam: "High NAT gateway costs from S3 or DynamoDB traffic → add gateway endpoints." },
    { re: /sourcevpce|bucket policy|lock/i, t: "A bucket policy can **deny any request whose `aws:SourceVpce` isn't your endpoint ID**, so the bucket only accepts traffic that came through it. Careful: that also blocks console access from outside the VPC.", exam: "Restrict a bucket to one VPC endpoint → bucket policy with aws:SourceVpce." },
    { re: /endpoint policy/i, t: "An **endpoint policy** limits what can be done through the endpoint (for example, only this bucket). The default allows everything. It works together with bucket policies and IAM.", exam: "Stop data leaving to other buckets through the endpoint → endpoint policy." },
    { re: /\bconnect\b|session manager|terminal/i, t: "**Connect** opens a shell on the server through Session Manager: no SSH keys or open inbound ports. The terminal lets you run uploads and test internet access from the server itself." },
    { re: /\bnat/i, t: "The **NAT gateway** gives private servers outbound internet access. It's still needed here for patches; the endpoint only takes S3 traffic off it." },
    { re: /route table|routes?\b|rtb/i, t: "**private-app-rt** is the route table for both private subnets. Today: the local VPC route, and 0.0.0.0/0 to the NAT gateway. An endpoint only affects the route tables you associate it with." },
    { re: /cost explorer|forecast|budget/i, t: "**Cost Explorer** breaks the bill down by service and usage type, so you can see *what* got expensive, not just how much. **Budgets** alert you when a forecast crosses a limit.", exam: "Analyse what drives cost → Cost Explorer. Alert on spend → AWS Budgets." },
    { re: /exam lens/i, t: "**Exam lens** highlights phrases in the ticket the way exam questions use them, with a note on what each one points to." },
    { re: /endpoint/i, t: "A **VPC endpoint** lets resources in the VPC reach an AWS service privately, without an internet gateway or NAT gateway. Traffic stays on the AWS network." },
  ],
};
