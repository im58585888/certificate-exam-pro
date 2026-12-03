import type { LabMeta } from "./core";

// AIF-C01: match each job to the purpose-built AI service by its input and the output you need.

export const SERVICES_META: LabMeta = {
  slug: "which-ai-service",
  misses: /fm/,
  exam: "aif-c01",
  code: "AIF-C01",
  title: "Which service fits the job?",
  svcName: "AI services",
  minutes: 8,
  firstPage: "pipeline",
  ticket: {
    id: "INC-3318", sev: "Sev 2", title: "Intake pipeline returns garbage", from: "Sofia Alvarez, Operations",
    body: "The new intake pipeline went live yesterday and it's a mess. [[Finance says invoice totals come back empty|Pulling fields out of scanned documents: Amazon Textract.]], [[the call transcripts are audio files, not text|Speech to text: Amazon Transcribe. Text to speech is Polly, the classic mix-up.]], and [[an inappropriate seller photo went live on the site|Image and video moderation: Amazon Rekognition.]]. [[Review sentiment looks fine|Sentiment in text: Amazon Comprehend.]]. Can you rewire it? [[Don't just send everything to the big chatbot model|Purpose-built AI services are usually cheaper and more accurate for these jobs.]].",
  },
  task: "Northwind is building an intake pipeline. Route each incoming job to the right AWS AI service: [[scanned invoices|Extract text and fields from documents: Textract.]], [[recorded support calls|Speech to text: Transcribe.]], [[seller product photos|Moderate images: Rekognition.]] and [[customer reviews|Sentiment: Comprehend.]]. Bonus: [[Spanish reviews for the English-speaking team|Language to language: Translate.]].",
  domain: "Exam domains: Fundamentals of AI and ML (20%) · Applications of Foundation Models (28%)",
  practise: ["Textract vs Comprehend (documents vs text)", "Transcribe vs Polly (speech to text vs text to speech)", "Rekognition for image moderation", "Purpose-built services vs a foundation model"],
  alarm: {
    trouble: ["IntakePipelineErrors", "3 of 4 job types failing · 1 unsafe photo published", "All job types processed correctly"],
    guided: ["IntakePipelineSetup", "Job types not yet routed to a service", "All job types processed correctly"],
  },
  cheer: {
    trouble: ["Sofia Alvarez", "Invoices have totals, transcripts are readable, and the photo queue is clean. Thank you! 🎉"],
    guided: ["Sofia Alvarez", "The pipeline works end to end. Nice job!"],
  },
  expert: "results (see what each job returned) → service catalog → match input type to output → rewire → run a sample batch. About 4 minutes.",
  labels: {
    "page:results": "Read the last run's results", "page:catalog": "Read the AI service catalog", run: "Ran a sample batch",
    "ok:invoices": "Invoices → Textract: totals extracted", "ok:calls": "Calls → Transcribe: transcripts produced", "ok:photos": "Photos → Rekognition: unsafe image caught",
    "ok:reviews": "Reviews → Comprehend: sentiment scored", "ok:spanish": "Spanish reviews → Translate (bonus)", fm: "Sent a job to a foundation model where a purpose-built service fits",
  },
  steps: [
    { ev: "page:catalog", page: "catalog", text: "Open **Service catalog**. For each service, note what goes *in* and what comes *out*.", say: "Each AI service takes one kind of input and gives one kind of output. Learn the pairs and the routing is easy." },
    { ev: "ok:invoices", page: "pipeline", text: "In **Pipeline**, route **Scanned invoices** to the right service and click **Run sample batch**.", say: "Invoices are scanned documents, and Finance wants fields like totals and dates." },
    { ev: "ok:calls", page: "pipeline", text: "Route **Recorded support calls** and run again.", say: "Calls are audio, and the team wants text. Careful: one service goes text → speech, the other speech → text." },
    { ev: "ok:photos", page: "pipeline", text: "Route **Seller product photos** and run again.", say: "Photos are images, and we need to catch unsafe ones before they go live." },
    { ev: "ok:reviews", page: "pipeline", text: "Route **Customer reviews** and run again.", say: "Reviews are plain text, and we want to know if they're positive or negative." },
  ],
  hints: [
    "Open Results to see what each job returned, then the Service catalog to see each service's input and output.",
    "Look at the input type: scanned document → Textract, audio → Transcribe, image → Rekognition, text → Comprehend. Polly goes the other way (text → speech).",
    "Invoices → Textract, calls → Transcribe, photos → Rekognition, reviews → Comprehend. Bonus: Spanish reviews → Translate. Then Run sample batch.",
  ],
  learn: [
    "**Textract** reads documents (scans, PDFs, forms, tables). **Comprehend** analyzes text that's already text (sentiment, entities, key phrases, PII).",
    "**Transcribe** turns speech into text. **Polly** turns text into speech. Opposites, and a favourite exam trap.",
    "**Rekognition** analyzes images and video: labels, faces, text in images, and **content moderation**.",
    "**Translate** converts between languages. **Bedrock** foundation models *can* do many of these jobs, but a purpose-built service is usually cheaper, faster and easier to govern.",
  ],
  quiz: [
    { q: "A company receives thousands of scanned purchase orders and needs to extract the totals, dates and line-item tables automatically. Which service should it use?", o: ["Amazon Comprehend", "Amazon Textract", "Amazon Rekognition", "Amazon Kendra"], a: 1, why: "Textract extracts text, forms and tables from scanned documents. Comprehend needs text that's already extracted, and Rekognition labels images." },
    { q: "A contact center wants searchable text transcripts of its recorded customer calls. Which service meets this requirement?", o: ["Amazon Polly", "Amazon Transcribe", "Amazon Translate", "Amazon Lex"], a: 1, why: "Transcribe converts speech to text. Polly does the opposite, Translate changes languages, and Lex builds chatbots." },
    { q: "An online marketplace must automatically detect inappropriate images uploaded by sellers before they are published. Which service should it use?", o: ["Amazon Rekognition content moderation", "Amazon Comprehend", "Amazon Textract", "Amazon Personalize"], a: 0, why: "Rekognition's content moderation detects unsafe or inappropriate content in images and video." },
  ],
  rootCause: {
    question: "What was wrong? Pick everything that applies.", multi: true, right: ["inv", "calls", "photos"],
    options: [["inv", "Invoices went to Comprehend, which needs plain text, instead of Textract"], ["calls", "Calls went to Polly (text to speech) instead of Transcribe (speech to text)"], ["photos", "Photos went to Textract instead of Rekognition"], ["reviews", "Reviews should have gone to Rekognition"], ["fm", "The pipeline needs a larger foundation model"]],
    wrongNote: "Invoices, calls and photos were each sent to a service built for a different input. Reviews to Comprehend was right.",
  },
  launch: ["Created intake bucket northwind-intake", "Connected 5 job sources", "Enabled AI services in the lab account", "Loaded a sample batch", "ticket"],
  nav: [
    { title: "AI services", big: true, items: [] },
    { title: "Intake", items: [["pipeline", "Pipeline"], ["results", "Results"]] },
    { title: "Reference", items: [["catalog", "Service catalog"]] },
  ],
  greeting: {
    trouble: "Hi! I'm on call with you. Ask me what any service does or how two compare, or click 🎯 and point at something. I'll explain everything except which job goes where.",
    guided: "Hi! Ask me anything while you work: what a service takes in, what it returns, or how two compare. Click 🎯 to point at something on screen.",
  },
  chips: {
    pipeline: ["Textract vs Comprehend?", "Transcribe vs Polly?", "Why not use Bedrock for everything?"],
    results: ["Why did that job fail?"],
    catalog: ["What does Rekognition do?", "What does Translate do?"],
  },
  kb: [
    { re: /textract.*comprehend|comprehend.*textract/i, t: "**Textract** gets text *out of* documents: scans, PDFs, forms, tables. **Comprehend** analyzes text you already have: sentiment, entities, key phrases, PII. A common pipeline uses Textract first, then Comprehend on its output.", exam: "Scanned document → Textract. Plain text insights → Comprehend." },
    { re: /transcribe.*polly|polly.*transcribe/i, t: "**Transcribe**: speech → text (calls, meetings, subtitles). **Polly**: text → speech (read-aloud, voice prompts). They're opposites.", exam: "“Transcripts” → Transcribe. “Lifelike voice” or “read aloud” → Polly." },
    { re: /bedrock|foundation|chatbot model|everything|\bllm/i, t: "A **foundation model** in Bedrock can summarize, classify or extract from text, but for these well-defined jobs a **purpose-built service** is usually cheaper, faster, and gives structured output with confidence scores. Reach for Bedrock when the task is open-ended generation or reasoning.", exam: "Specific task with a dedicated AI service → choose the dedicated service." },
    { re: /textract/i, t: "**Amazon Textract** extracts printed and handwritten text, forms (key-value pairs) and tables from scanned documents and PDFs. AnalyzeExpense is tuned for invoices and receipts.", exam: "Invoices, receipts, forms, tables in scans → Textract." },
    { re: /transcribe/i, t: "**Amazon Transcribe** converts speech in audio or video into text, with speaker labels, timestamps and PII redaction. Transcribe Call Analytics adds call-specific insights.", exam: "Speech to text → Transcribe." },
    { re: /polly/i, t: "**Amazon Polly** turns text into lifelike speech, in many voices and languages.", exam: "Text to speech → Polly." },
    { re: /rekognition|moderat|image|photo/i, t: "**Amazon Rekognition** analyzes images and video: objects and scenes, faces, celebrities, text in images, and **content moderation** for unsafe content.", exam: "Image or video analysis, including moderation → Rekognition." },
    { re: /comprehend|sentiment/i, t: "**Amazon Comprehend** finds insights in text: sentiment, entities, key phrases, language, topics and PII. Comprehend Medical does the same for clinical text.", exam: "Sentiment or entities in text → Comprehend." },
    { re: /translate|spanish|language/i, t: "**Amazon Translate** translates text between languages, in real time or in batches.", exam: "Language to language → Translate." },
    { re: /fail|why|error|result/i, t: "Each service accepts one kind of input. Send audio to a text service, or a scan to a service that expects plain text, and you get an error or useless output. Check the job's input type first." },
    { re: /exam lens/i, t: "**Exam lens** highlights phrases in the ticket the way exam questions use them, with a note on what each one points to." },
  ],
};
