import type { Metadata } from "next";
import Link from "next/link";
import { startQuizAction } from "./actions";
import { EXAM_LIST, FREE_TRIAL_QUESTIONS, PASS_DAYS, PASS_PRICE_CENTS } from "@/lib/exams";
import { ensureBank, questionsFor } from "@/lib/questions";
import { HeroConsole } from "@/components/HeroConsole";
import { Mia, MiaSpotlight } from "@/components/TutorVisuals";
import { isFreeLab, labHref, TRACKS, type LabExam } from "@/lib/lab/catalog";
import styles from "./landing.module.css";
import { JsonLd } from "@/components/JsonLd";
import { examProduct, faqPage, graph, organization, website } from "@/lib/seo";

const PRICE = `$${(PASS_PRICE_CENTS / 100).toFixed(2)}`;
const FREE_LAB = labHref("saa-c03", "private-servers-updates", "guided");
const LAB_EXAMS = Object.keys(TRACKS) as LabExam[];

export const metadata: Metadata = {
  title: { absolute: "Hands-on AWS labs in a simulated console, plus practice exams · Certificate Exam Pro" },
  alternates: { canonical: "/" },
  description: "Get your AWS hands-on experience. Fix real-looking outages in a console built like AWS's, with Mia, an AI tutor, coaching you. No AWS account, no surprise bill. Labs for SAA-C03 and AIF-C01, plus practice questions for CLF-C02, AIF-C01 and SAA-C03.",
};

const FAQ: [string, string][] = [
  ["What is Cloud Lab?", "A practice console built to look and work like the AWS console. Each lab drops you into a real-looking situation at a made-up company: a broken network, a chatbot making things up, a model missing fraud. You fix it the way you would at work, then see what the exam asks about it."],
  ["Do I need an AWS account?", "No. Everything is simulated in your browser, so there's nothing to set up, nothing to clean up afterwards and no bill. You can break things safely."],
  ["Is it the real AWS console?", "No. It's our own simulation, modeled on the current console's pages, tables and settings so the real thing feels familiar. We're not affiliated with AWS."],
  ["What's the difference between Guided and Troubleshoot?", "Guided walks you through the setup step by step, with Mia explaining what the exam cares about. Troubleshoot gives you a ticket and a broken system, with no steps: you find the root cause yourself, and hints cost points."],
  ["What can I try for free?", `One full lab per exam, in both modes, plus ${FREE_TRIAL_QUESTIONS} practice questions per exam with the AI tutor and the AWS cheat sheets. No account or card needed.`],
  ["How do I get the other labs?", "Every other lab is part of Cloud Lab, opening soon. Join the list on any locked lab and we'll email you the day it opens. Anyone with an active pass already has every lab unlocked."],
  ["Which exams have labs?", "SAA-C03 (Solutions Architect Associate) and AIF-C01 (AI Practitioner), with more labs on the way. CLF-C02 has practice questions and mock exams."],
  ["Are the practice questions real AWS exam questions?", "No. They're original questions that follow the official AWS exam guides, checked against AWS's service changes."],
  ["How does pricing for practice questions work?", `${PRICE} unlocks one exam's full question bank and mock exams for ${PASS_DAYS} days. One payment, no auto-renewal.`],
];

const STEPS: [string, string, string][] = [
  ["🎫", "Get the ticket", "A Northwind team reports a problem: the site times out, a patch job fails, the S3 bill tripled."],
  ["🖥️", "Work the console", "Open real-looking pages: route tables, network ACLs, endpoints, model metrics. Read, test, change settings."],
  ["🎯", "Find the root cause", "Fix it, prove it works, and name what actually went wrong. Hints are there, but they cost points."],
  ["📝", "Debrief for the exam", "Your score, the expert path, and exam-style questions on exactly what you just did."],
];

const WHY: [string, string][] = [
  ["No AWS bill, ever", "No account, no forgotten NAT gateway charging you overnight. Everything runs in a safe simulation."],
  ["Break things on purpose", "Delete the route, open the ACL, pick the wrong model. Seeing what breaks is how it sticks."],
  ["Built on the exam guides", "Every lab maps to an exam domain and ends with exam-style questions on what you practised."],
  ["Mia at your side", "Point at any button or setting and ask. In Troubleshoot mode she explains, but won't hand you the fix."],
];

export default async function Home() {
  await ensureBank();
  const exams = EXAM_LIST.map((exam) => ({ exam, bank: questionsFor(exam.slug).length }));
  return (
    <div className={styles.landing}>
      <JsonLd data={graph(organization, website, faqPage(FAQ), ...exams.map((e) => examProduct(e.exam, e.bank)))} />
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Cloud Lab · a practice console built like AWS&apos;s</p>
            <h1 id="hero-title">Get your AWS<br /><span>hands&#8209;on experience.</span></h1>
            <p className={styles.heroDescription}>Fix real-looking outages in a console built like the real one, with Mia coaching you. No AWS account. No surprise bill.</p>
            <div className={styles.heroCtas}>
              <Link href={FREE_LAB} className={styles.primaryButton}>Try a free lab <span aria-hidden="true">↗</span></Link>
              <a className={styles.secondaryButton} href="#labs">Browse the labs</a>
            </div>
            <p className={styles.heroSmall}>Free lab: <b>Private servers can&apos;t download updates</b> · SAA-C03 · about 10 minutes</p>
          </div>
          <HeroConsole />
        </div>
        <div className={styles.heroFootnote}><span>Labs for SAA-C03 and AIF-C01 · Guided and Troubleshoot modes · more labs on the way</span><span>Simulated <i aria-hidden="true">/</i> No AWS account <i aria-hidden="true">/</i> $0 cloud bill</span></div>
      </section>

      <section id="how-it-works" className={styles.visualSection} aria-labelledby="steps-title">
        <p className={styles.eyebrow}>How a lab works</p>
        <h2 id="steps-title">A real ticket. A real-looking console.<br /><span>You fix it.</span></h2>
        <ol className={styles.steps}>
          {STEPS.map(([icon, title, body], i) => (
            <li key={title}><span className={styles.stepIc} aria-hidden="true">{icon}</span><small>Step {i + 1}</small><b>{title}</b><p>{body}</p></li>
          ))}
        </ol>
      </section>

      <section className={styles.visualSection} aria-labelledby="modes-title" style={{ paddingTop: 40 }}>
        <p className={styles.eyebrow}>Two ways to practise every lab</p>
        <h2 id="modes-title">Learn it guided.<br /><span>Then prove it on a ticket.</span></h2>
        <div className={styles.modes}>
          <div className={styles.mode}>
            <span className={styles.modeTag}>Guided</span>
            <h3>Mia walks you through it</h3>
            <p>Step-by-step setup in the console. Mia points out what the exam asks about at each step, and “Show me where” highlights the page you need.</p>
            <ul><li>Best for a first look at a topic</li><li>Exam lens highlights the words the exam uses</li></ul>
          </div>
          <div className={`${styles.mode} ${styles.modeTrouble}`}>
            <span className={styles.modeTag}>Troubleshoot</span>
            <h3>A broken system and a ticket</h3>
            <p>No steps. Reproduce the problem, find the root cause, fix it and close the ticket. Hints cost points, so your score shows how you&apos;d do on the job.</p>
            <ul><li>Feels like your first week at work</li><li>Ends with the expert path to compare against</li></ul>
          </div>
        </div>
      </section>

      <section id="labs" className={styles.exams} aria-labelledby="labs-title">
        <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>The labs</p><h2 id="labs-title">Pick a topic. Open a ticket.</h2></div><p>One lab per exam is free, both modes.<br />Every other lab is part of Cloud Lab 🔒</p></div>
        <div className={styles.labCols}>
          {LAB_EXAMS.map((e) => {
            const tr = TRACKS[e];
            const soon = tr.topics.flatMap((t) => t.scenarios).filter((x) => !x.built).length;
            return (
              <div key={e} className={styles.labCol}>
                <div className={styles.labColH}><span>{tr.code}</span><b>{tr.name}</b></div>
                <ul>
                  {tr.topics.flatMap((t) => t.scenarios.filter((x) => x.built).map((x) => ({ t, x }))).map(({ t, x }) => (
                    <li key={x.built}>
                      <span className={styles.labIc} aria-hidden="true">{t.icon}</span>
                      <span><Link href={labHref(e, x.built!, "guided")}>{x.title}</Link><small>{t.name} · {x.services} · ~{x.minutes} min</small></span>
                      {isFreeLab(x.built!) ? <em className={styles.free}>Free</em> : <em className={styles.locked}>🔒 Cloud Lab</em>}
                    </li>
                  ))}
                </ul>
                <p className={styles.labMore}>+ {soon} more scenarios on the way · <Link href={`/lab?exam=${e}`}>Open Console Home</Link></p>
              </div>
            );
          })}
        </div>
      </section>

      <section className={styles.visualSection} aria-labelledby="why-title" style={{ paddingTop: 40 }}>
        <p className={styles.eyebrow}>Why practise in a simulated console</p>
        <h2 id="why-title">All of the console.<br /><span>None of the bill.</span></h2>
        <ul className="mx-auto -mt-6 grid max-w-5xl gap-3 text-left sm:grid-cols-2 lg:grid-cols-4">
          {WHY.map(([title, body]) => (
            <li key={title} className="rounded-2xl border border-line bg-bg p-5">
              <p className="font-extrabold">{title}</p>
              <p className="mt-1 text-sm leading-relaxed text-soft">{body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.meetMia} aria-labelledby="mia-title">
        <MiaSpotlight />
        <div>
          <p className={styles.eyebrow} id="mia-title">Your lab partner</p>
          <p className={styles.miaQuote}>&ldquo;Point at anything in the console. I&apos;ll tell you what it does and how the exam asks about it.&rdquo;</p>
          <p className={styles.miaSign}>Mia · AI tutor</p>
          <ul className={styles.miaPromises}>
            <li>Explains any button, setting or idea</li>
            <li>Won&apos;t give away the fix in Troubleshoot</li>
            <li>Also tutors your practice questions</li>
          </ul>
        </div>
      </section>

      <section id="exams" className={styles.exams} aria-labelledby="exams-title">
        <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>Exam practice, too</p><h2 id="exams-title">Practice questions and mock exams.</h2></div><p>Try {FREE_TRIAL_QUESTIONS} questions free, with Mia.<br />No account. No payment card.</p></div>
        <div className={styles.examGrid}>
          {exams.map(({ exam, bank }) => (
            <article key={exam.slug} className={styles.exam}>
              <div className={styles.examMeta}><span>{exam.code}</span><span>{exam.level}</span></div>
              <h3>{exam.shortName}</h3>
              <p className={styles.examDescription}>{exam.blurb}</p>
              <p className={styles.examFacts}><strong>{bank}</strong> practice questions <span aria-hidden="true">·</span> {exam.examQuestions}-question mock exams</p>
              <form action={startQuizAction}><input type="hidden" name="exam" value={exam.slug} /><input type="hidden" name="mode" value="trial" /><button className={styles.primaryButton}>Try {exam.code} questions free <span aria-hidden="true">↗</span></button></form>
              <details className={styles.examCoverage}><summary>View exam coverage <span aria-hidden="true">+</span></summary><ul>{exam.domains.map((domain) => <li key={domain.id}><span>{domain.name}</span><span>{Math.round(domain.weight * 100)}%</span></li>)}</ul><p>Mock exam: {exam.examMinutes} minutes · Passing score: {exam.passingScaled}/1,000</p></details>
            </article>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-soft">
          <Link href="/aws" className="font-bold text-brand hover:underline">Free AWS cheat sheets</Link> · <Link href="/features" className="font-bold text-brand hover:underline">Every study feature</Link> · <Link href="/pricing" className="font-bold text-brand hover:underline">Question bank pass: {PRICE} / {PASS_DAYS} days</Link>
        </p>
      </section>

      <section className={styles.faq} aria-labelledby="faq-title">
        <div><p className={styles.eyebrow}>A little more clarity</p><h2 id="faq-title">Good questions.</h2><p>Everything else you might want to know before you begin. Still wondering about something? <Link href="/contact" className={styles.textLink}>Contact me</Link>.</p></div>
        <div>{FAQ.map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}</div>
      </section>

      <section className={styles.finalCta} aria-labelledby="final-title"><div className={styles.ctaMia}><span className={styles.miaBubble}>Your first ticket is waiting.</span><Mia size={64} /></div><p className={styles.eyebrow}>Cloud Lab</p><h2 id="final-title">Get your AWS<br />hands&#8209;on experience.</h2><Link href={FREE_LAB} className={styles.primaryButton}>Try a free lab <span aria-hidden="true">↗</span></Link><p>No AWS account. No card. About 10 minutes.</p></section>
    </div>
  );
}
