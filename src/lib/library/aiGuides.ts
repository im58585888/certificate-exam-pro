import { diagram, type Guide } from "./types";

const bedrock = "https://docs.aws.amazon.com/bedrock/latest/userguide/";
const retrieval = { title: "Amazon Bedrock Knowledge Bases", url: bedrock + "knowledge-base.html" };
const tuning = { title: "Fine-tuning in Amazon Bedrock", url: bedrock + "custom-model-fine-tuning.html" };
const agents = { title: "How Amazon Bedrock Agents work", url: bedrock + "agents.html" };
const safety = { title: "Amazon Bedrock Guardrails", url: bedrock + "guardrails.html" };
const exam = { title: "AWS Certified AI Practitioner exam guide", url: "https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01.html" };

const common = {
  kind: "guide", exams: ["aif-c01"], published: "2026-12-24", reviewed: "2026-12-24",
  rules: [], samples: { match: /./, count: 0 },
} satisfies Partial<Guide>;

export const AI_GUIDES: Guide[] = [
  {
    ...common, slug: "aif-c01-cheat-sheet",
    title: "AWS AI Practitioner Cheat Sheet (AIF-C01)",
    metaTitle: "AWS AI Practitioner Cheat Sheet | AIF-C01 Visual Review",
    description: "Review all five AIF-C01 domains with one worked example. Trace a customer question through retrieval, generation and safety checks.",
    answer: "For AIF-C01, start with the job the system must do. Classification assigns a label, retrieval finds relevant information, generation creates a response and an agent can call tools. Use the returns desk example below to connect those jobs across the five exam domains.",
    sections: [
      { id: "domains", heading: "One returns desk, five exam domains", table: {
        head: ["Domain", "Customer request", "What to remember"],
        rows: [
          ["AI and ML fundamentals", "Route my ticket", "Predict a queue from labeled tickets using classification. Predicting wait time in minutes is regression."],
          ["Generative AI", "Summarize my claim", "A model generates tokens. Check whether its summary invented a detail."],
          ["Foundation model applications", "Can I return this item?", "Retrieve the applicable policy and give it to the model as context."],
          ["Responsible AI", "Do customers get equal treatment?", "Compare outcomes across relevant groups and review failures with people."],
          ["Security and governance", "Show my refund status", "Authorize access to this order before fetching it. Keep unrelated records out of the prompt."],
        ] } },
      { id: "check", heading: "Test yourself without looking at the table", lead: "The customer changes the request from “What is the refund policy?” to “Start my refund.” Which component changes?",
        paragraphs: ["A policy answer needs evidence. A refund changes a business record. An agent can invoke an approved action, but the backend must still verify the customer, order and refund amount. Ask for confirmation before issuing the refund."] },
    ],
    diagram: diagram("How a returns assistant answers a policy question", [["app","Returns assistant","cloud"]], [
      ["user","Customer","users",null,"Asks about a return"],
      ["search","Knowledge base","database","app","Finds policy excerpts"],
      ["model","Foundation model","compute","app","Drafts a grounded reply"],
      ["check","Guardrails","security","app","Screens the response"],
    ], [
      ["user","search","1. Ask","The application limits retrieval to policies the caller may read."],
      ["search","model","2. Supply evidence","Send the question and retrieved policy text to the model."],
      ["model","check","3. Check","Evaluate the draft against configured policies."],
      ["check","user","4. Respond","Show the allowed answer with source links or route a blocked response to support."],
    ]),
    faq: [["What should I memorize first?", "Practice explaining the difference between labeling, retrieving, generating and acting. Then decide what data and permissions each step requires."]],
    references: [exam,retrieval,agents,safety], related: ["rag-vs-fine-tuning","bedrock-agents-vs-knowledge-bases","bedrock-guardrails-examples","bedrock-vs-sagemaker-ai"],
  },
  {
    ...common, slug: "rag-vs-fine-tuning",
    title: "RAG vs Fine-Tuning in Amazon Bedrock",
    metaTitle: "RAG vs Fine-Tuning | AWS AI Practitioner Examples",
    description: "Compare retrieval and fine-tuning for changing policies and consistent model behavior. Work through an AIF-C01 scenario with a scoring checklist.",
    answer: "Retrieval-augmented generation (RAG) supplies relevant external information at request time. Fine-tuning trains a model on examples to change its behavior. Use retrieval for changing facts and source references. Consider fine-tuning when a tested prompt still fails to produce the behavior you need.",
    sections: [
      { id: "decision", heading: "What changes in each approach?", table: { head: ["Question","RAG","Fine-tuning"], rows: [
        ["Where does the change happen?", "In the context sent with the request", "In model parameters during training"],
        ["What data do you prepare?", "Searchable, permission-controlled documents", "Representative examples of desired behavior"],
        ["What can go wrong?", "Retrieval returns an obsolete policy", "The model repeats patterns that fail on new inputs"],
        ["What do you test?", "Whether the right passage was retrieved and supports the answer", "Whether unseen examples get the intended output"],
      ] } },
      { id: "case", heading: "The return window changes from 30 days to 14", paragraphs: [
        "A retailer needs an assistant to cite the current policy. Update the policy source, sync the knowledge base and check that retrieval selects the applicable version. Keep old policies available only for orders they still govern.",
        "Now suppose replies use inconsistent case labels. Try a clear prompt with allowed labels and validate the output. If that fails on representative test cases, evaluate a fine-tuned model against the same cases.",
        "Test one purchase on each side of the policy change. Score the chosen policy, the quoted deadline and the output format separately. A tidy answer can still cite the wrong rule.",
      ] },
    ],
    faq: [["Can I combine RAG and fine-tuning?", "Yes. A customized model can use retrieved passages. Test them independently so you know whether an error comes from the evidence or the model."]],
    references: [retrieval,tuning], related: ["aif-c01-cheat-sheet","bedrock","bedrock-agents-vs-knowledge-bases"],
  },
  {
    ...common, slug: "bedrock-agents-vs-knowledge-bases",
    title: "Amazon Bedrock Agents vs Knowledge Bases",
    metaTitle: "Bedrock Agents vs Knowledge Bases | AWS Exam Scenarios",
    description: "Learn when to retrieve documents and when to invoke an API. Follow a refund workflow and check the permissions at each step.",
    answer: "A Bedrock knowledge base retrieves relevant information from connected data sources. An agent coordinates steps to fulfill a request and can call actions or query a knowledge base. A question about a policy may need retrieval alone. Processing a return also requires a business operation.",
    sections: [
      { id: "steps", heading: "Three requests that sound similar", table: {head: ["Request","Useful component","Reason"],rows: [
        ["Can I return shoes?", "Knowledge base", "Retrieve the policy that covers footwear."],
        ["Has my refund arrived?", "Authorized order lookup", "The current status is in a transaction system. A direct API call may suffice."],
        ["Check eligibility and start a return", "Agent with a knowledge base and action group", "Combine policy retrieval, order lookup and an approved write operation."],
      ]} },
      { id: "exercise", heading: "What happens if a customer gives the wrong order number?", paragraphs: [
        "Assume the assistant retrieves a valid policy and the customer supplies an order belonging to someone else. Even a correct policy answer gives no permission to read or alter that order.",
        "The backend checks the signed-in customer against the order owner. If that check fails, stop without revealing the order. After authorization, show the proposed change and obtain confirmation. Make retries safe by recognizing a previously submitted request.",
      ] },
    ],
    faq: [["Does every RAG application need an agent?", "No. An application can retrieve passages and generate an answer directly. Agent orchestration helps when the application must choose among multiple actions."]],
    references: [agents,retrieval], related: ["aif-c01-cheat-sheet","rag-vs-fine-tuning","bedrock-guardrails-examples"],
  },
  {
    ...common, slug: "bedrock-guardrails-examples",
    title: "Amazon Bedrock Guardrails for AIF-C01",
    metaTitle: "Bedrock Guardrails Examples | Responsible AI for AIF-C01",
    description: "Practice identifying sensitive information, denied topics and unsupported answers. See where application permissions and human review still matter.",
    answer: "Amazon Bedrock Guardrails evaluates inputs or outputs against configured policies. Depending on the policy, it can block content or mask sensitive information. Applications still need access controls, reliable source material and a way to review decisions that could affect customers.",
    sections: [
      { id: "cases", heading: "Match the failure to a control", table: { head: ["Failure","Control to consider","Test case"], rows: [
        ["A reply repeats a personal phone number", "Sensitive information masking", "Use synthetic data and inspect the returned text."],
        ["A returns bot offers unrelated investment advice", "Denied topic", "Check that a legitimate refund question still succeeds."],
        ["A summary invents free shipping", "Contextual grounding check", "Compare against a source passage that only discusses deadlines."],
        ["One customer can read another customer’s order", "Application authorization", "Verify that the order service rejects the request before sending data to the model."],
      ] } },
      { id: "review", heading: "How to spot a misleading success rate", paragraphs: [
        "Imagine a test with 90 ordinary requests and 10 legitimate requests written in a regional dialect. The system allows all 90 ordinary requests but blocks five of the other ten. Its overall acceptance rate is 95%, yet half the second group loses access.",
        "Review the blocked examples with domain experts, adjust the control and repeat the test with fresh examples. Track false blocks and missed violations separately. Give users a route to human support.",
      ] },
    ],
    faq: [["Does a grounding check guarantee the answer is correct?", "No. A model can accurately repeat an outdated source. Check the document version and the evidence behind important claims."]],
    references: [safety,exam], related: ["aif-c01-cheat-sheet","bedrock","iam"],
  },
];
