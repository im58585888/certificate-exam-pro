import type { LabMeta } from "./core";

// SAA-C03: network ACLs are stateless. Replies to customers leave on ephemeral ports, so the outbound rules must allow them.

export const NACL_META: LabMeta = {
  slug: "website-times-out",
  misses: /in:wide/,
  exam: "saa-c03",
  code: "SAA-C03",
  title: "The website times out after a security change",
  svcName: "VPC",
  minutes: 12,
  firstPage: "check",
  ticket: {
    id: "INC-2047", sev: "Sev 1", title: "Storefront times out for every customer", from: "Dana Okafor, E-commerce lead",
    body: "Since about 10:40 p.m. the storefront [[just spins and times out|A timeout (not an error page) means packets are being dropped somewhere on the network path.]]. The web servers' access logs show [[requests arriving at the web servers|Inbound traffic works, so look at the return path.]], but customers never get a page. [[Security rolled out a hardening change last night|Something changed. Check CloudTrail for what.]]. Get the site back up, but [[keep the hardening in place|Don't just open everything: inbound should stay limited to web traffic.]].",
  },
  task: "Security wants the web tier's public subnets locked down with a custom [[network ACL|Subnet-level firewall. Stateless: inbound and outbound are checked separately.]], acl-web. They've added the inbound rules for web traffic and associated it with the subnets. Finish the **outbound** rules so customers can still [[load the website|Every reply goes back to the customer's ephemeral port, 1024–65535.]].",
  domain: "Exam domains: Design Secure Architectures (30%) · Design Resilient Architectures (26%)",
  practise: ["Stateless network ACLs vs stateful security groups", "Ephemeral ports for return traffic", "Rule numbers and first-match evaluation", "Reading VPC Flow Logs"],
  alarm: {
    trouble: ["StorefrontAvailability", "Website check failing · 100% of requests timing out · since 22:40", "Website check passing · pages load in 180 ms"],
    guided: ["StorefrontAvailability", "Website check failing with the new network ACL", "Website check passing"],
  },
  cheer: {
    trouble: ["Dana Okafor", "Orders are coming in again! 🛒 Thank you. Can you close the ticket with the root cause so security sees it?"],
    guided: ["Dana Okafor", "Site's up and security is happy. Perfect, thanks!"],
  },
  expert: "website check → flow logs (inbound ACCEPT, outbound REJECT) → network ACL outbound rules → CloudTrail → allow 1024–65535 out → re-run the check. About 6 minutes.",
  labels: {
    "canary:fail": "Reproduced it: the website check timed out", "page:flow": "Read the VPC Flow Logs", "page:nacl": "Opened network ACLs",
    "page:trail": "Checked CloudTrail event history", "page:sg": "Checked the security group (stateful, so not the cause)",
    "in:wide": "Opened extra inbound ports (too broad)", "out:eph": "Allowed outbound replies on ports 1024–65535",
    "out:all": "Allowed all outbound traffic", verify: "Website check passed",
  },
  steps: [
    { ev: "canary:fail", page: "check", text: "On **Website check**, click **Run now**. What happens?", say: "Start by seeing what customers see. Run the website check." },
    { ev: "page:flow", page: "flow", text: "Open **Flow logs**. Find the request coming in on port 443 and the reply going back out. Which one is REJECTed?", say: "It times out. Flow logs record every connection the network allowed or dropped. Compare the way in with the way out." },
    { ev: "page:nacl", page: "nacl", text: "Open **Network ACLs**, select **acl-web** and compare the **Inbound** and **Outbound rules** tabs.", say: "The request gets in, but the reply to the customer's port is rejected. Security groups remember connections, network ACLs don't. Look at acl-web's outbound rules." },
    { ev: "out:eph", page: "nacl", text: "Edit the **outbound rules**: add an ALLOW rule for ports `1024-65535` to `0.0.0.0/0`.", say: "Replies go back to the port the customer's browser picked, somewhere in 1024–65535. Allow that range out." },
    { ev: "verify", page: "check", text: "Back on **Website check**, click **Run now** to confirm.", say: "Always confirm the fix the way the problem was found. Run the check again." },
  ],
  stepDone: (i, has) => has(NACL_META.steps[i].ev) || (i < 4 && (has("out:eph") || has("out:all"))),
  hints: [
    "Run the website check, then open Flow logs. Is the problem on the way in or on the way out?",
    "Inbound 443 is ACCEPTed, but the reply to the customer's high port is REJECTed. Network ACLs are stateless, so look at acl-web's outbound rules.",
    "Add an outbound ALLOW rule for TCP 1024-65535 to 0.0.0.0/0 in acl-web, with a rule number lower than any matching DENY. Leave the inbound rules as they are.",
  ],
  learn: [
    "**Network ACLs are stateless**: inbound and outbound are checked separately, so every reply needs its own outbound rule.",
    "Replies go to the client's **ephemeral port (1024–65535)**, not to 443. Allowing only 443 out drops every response.",
    "**Security groups are stateful**: replies to allowed requests are always let out, so the security group wasn't the problem.",
    "Rules are evaluated **lowest number first**; the first match wins, and anything unmatched hits the final `*` DENY.",
  ],
  quiz: [
    { q: "A web server in a public subnet receives HTTPS requests, but clients time out. The subnet's network ACL allows inbound TCP 443 from 0.0.0.0/0 and outbound TCP 443 to 0.0.0.0/0. The security group allows inbound 443. What is the cause?", o: ["The security group must allow outbound responses on port 443.", "The network ACL must allow outbound traffic on ephemeral ports 1024–65535.", "The internet gateway must allow inbound port 443.", "The route table needs a route for port 443."], a: 1, why: "Network ACLs are stateless. Responses go to the client's ephemeral port, so the outbound rules must allow 1024–65535. Security groups are stateful and already allow the reply." },
    { q: "A company must block all traffic from one malicious IP address to every instance in a subnet. What should a solutions architect use?", o: ["A security group rule that denies the IP address.", "A network ACL inbound DENY rule for the IP address with a low rule number.", "A route table entry that sends the IP address to a blackhole.", "An IAM policy that denies the IP address."], a: 1, why: "Security groups only have allow rules. A network ACL supports explicit DENY rules, applies to the whole subnet, and a low rule number makes it match first." },
    { q: "VPC Flow Logs for a web server show inbound packets to port 443 with ACCEPT and the matching outbound packets with REJECT. Which component most likely blocked the outbound packets?", o: ["The instance's security group", "The subnet's network ACL", "The internet gateway", "The Application Load Balancer"], a: 1, why: "A security group would allow the reply automatically because it's stateful. A REJECT on the return path of an accepted connection points to a stateless network ACL." },
  ],
  rootCause: {
    question: "What was the root cause?", multi: false, right: ["b"],
    options: [["a", "Security group sg-web stopped allowing replies"], ["b", "The hardening change limited acl-web's outbound rules to port 443, so replies to customers' ephemeral ports were dropped"], ["c", "The internet gateway was detached from the VPC"], ["d", "The web servers ran out of memory under load"]],
    wrongNote: "acl-web's outbound rules only allowed port 443, and network ACLs are stateless.",
  },
  launch: ["Created VPC northwind-prod (10.0.0.0/16)", "Launched web-1 and web-2 in public subnets", "Created network ACL acl-web", "Turned on VPC Flow Logs", "ticket"],
  nav: [
    { title: "CloudWatch", big: true, items: [["check", "Website check"]] },
    { title: "VPC", big: true, items: [["subnets", "Subnets"], ["nacl", "Network ACLs"], ["sg", "Security groups"], ["flow", "Flow logs"]] },
    { title: "EC2", big: true, items: [["instances", "Instances"]] },
    { title: "CloudTrail", big: true, items: [["trail", "Event history"]] },
  ],
  greeting: {
    trouble: "Hi! I'm on call with you. Ask me what any rule, column or log field means, or click 🎯 and point at something. I'll explain everything except the fix itself.",
    guided: "Hi! Ask me anything while you work: what a rule means, why a port matters, or what a flow log line says. Click 🎯 to point at something on screen.",
  },
  chips: {
    check: ["What is a website check?", "Why a timeout and not an error?"],
    subnets: ["What does a network ACL attach to?"],
    nacl: ["Stateless vs stateful?", "What are ephemeral ports?", "Why do rule numbers matter?", "What is the * rule?"],
    sg: ["Security group vs network ACL?"],
    flow: ["How do I read a flow log?", "What does REJECT mean?"],
    instances: ["Why do the servers have public IPs?"], trail: ["What is CloudTrail for?"],
  },
  kb: [
    { re: /ephemeral|1024|65535|high port/i, t: "When a browser connects to port 443, it picks a random **ephemeral port** (usually 1024–65535) for its own end. The server's reply goes *to* that port. So a stateless firewall must allow the reply out on 1024–65535, not just on 443.", exam: "Return traffic through a network ACL → allow ephemeral ports 1024–65535." },
    { re: /stateless|stateful|security group.*(acl|nacl)|(acl|nacl).*security group/i, t: "A **security group** is *stateful*: it remembers each connection, so replies are always allowed. A **network ACL** is *stateless*: it checks every packet on its own, so you need rules for both directions. Security groups attach to instances; network ACLs attach to subnets.", exam: "Stateful, instance-level, allow-only → security group. Stateless, subnet-level, allow and deny → network ACL." },
    { re: /rule number|order|first match|lowest/i, t: "Network ACL rules are checked **from the lowest number up**. The first rule that matches the packet decides ALLOW or DENY, and the rest are ignored. Leave gaps (100, 110, 120) so you can insert rules later.", exam: "To block one IP before a broad ALLOW, give the DENY a lower rule number." },
    { re: /\*|asterisk|default deny|implicit/i, t: "The **`*` rule** is the last rule in every network ACL and can't be removed. It DENIES anything no other rule matched. A brand-new custom network ACL therefore blocks everything until you add rules.", exam: "New custom network ACL = deny all in and out. The default network ACL = allow all." },
    { re: /reject|accept|flow log|read/i, t: "Each **flow log** line is one connection in one direction: source, destination, ports, and whether it was **ACCEPT**ed or **REJECT**ed. If the request in is ACCEPT and the reply out is REJECT, a stateless network ACL is the usual suspect.", exam: "See what traffic was allowed or dropped → VPC Flow Logs. They record metadata, not packet contents." },
    { re: /timeout|spin|error page/i, t: "A **timeout** means packets are silently dropped, which is what firewalls do. An error page (like 502) would mean the traffic got through and something answered badly. So a timeout points at the network path." },
    { re: /website check|canary|synthetic/i, t: "The **website check** is a CloudWatch Synthetics canary: a script that loads the homepage from outside, like a customer would, and records whether it worked and how long it took.", exam: "Monitor an endpoint from the user's point of view → CloudWatch Synthetics canaries." },
    { re: /attach|associat|subnet/i, t: "A network ACL is **associated with subnets**. Every subnet has exactly one; here acl-web is on public-a and public-b, so its rules apply to every instance in them." },
    { re: /cloudtrail|event history/i, t: "**CloudTrail** records API calls: who changed what and when. Network ACL changes show up as `CreateNetworkAclEntry`, `ReplaceNetworkAclEntry` and `DeleteNetworkAclEntry`.", exam: "Who changed a resource → CloudTrail." },
    { re: /public ip|instance|web-\d/i, t: "web-1 and web-2 are the storefront servers. They're in public subnets behind the load balancer, so customer requests reach them through the internet gateway." },
    { re: /exam lens/i, t: "**Exam lens** highlights phrases in the ticket the way exam questions use them, with a note on what each one points to." },
    { re: /\bacl|nacl|network acl/i, t: "A **network ACL** is a numbered list of ALLOW and DENY rules for a subnet, with separate inbound and outbound lists. It's an extra layer on top of security groups.", exam: "Defense in depth: security groups on instances plus network ACLs on subnets." },
  ],
};
