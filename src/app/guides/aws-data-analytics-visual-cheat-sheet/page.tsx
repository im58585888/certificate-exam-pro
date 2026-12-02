import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, breadcrumbLd } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { Quiz, ServiceGrid } from "@/components/visual/Interactive";
import s from "@/components/visual/sheet.module.css";
import { graph, SITE_URL } from "@/lib/seo";
import { CMP_HEAD, CMP_ROWS, FLOWS, PAIRS, PIPELINE, PUBLISHED, QUIZ, REFERENCES, SERVICES, SLUG, STAGE, TITLE, TREE } from "./data";

const META_TITLE = "AWS Data & Analytics Cheat Sheet (2026): Athena vs Redshift vs EMR vs Glue, Visualized";
const DESCRIPTION = "Visual AWS analytics cheat sheet: Athena, Redshift, OpenSearch, EMR, QuickSight, Glue and Lake Formation on one pipeline, with row vs column storage, comparisons, exam clue words and a quiz.";

export const metadata: Metadata = {
  title: { absolute: META_TITLE },
  description: DESCRIPTION,
  alternates: { canonical: `/guides/${SLUG}` },
  openGraph: { title: META_TITLE, description: DESCRIPTION, type: "article", modifiedTime: PUBLISHED },
};

const crumbs = [{ name: "Home", href: "/" }, { name: "Guides", href: "/guides" }, { name: "AWS data & analytics, visualized", href: `/guides/${SLUG}` }];
const TOC: [string, string][] = [["pipeline", "The pipeline"], ["columns", "Rows vs columns"], ["services", "All 7 services"], ["athena-redshift", "Athena vs Redshift"], ["pairs", "Look-alikes"], ["tree", "Decision tree"], ["patterns", "Exam architectures"], ["facts", "Facts to know"], ["quiz", "Quick quiz"]];

// Row vs column storage: 4 columns × 3 rows, one per year.
const HEAD = ["year", "store", "item", "amount"];
const ROWS = [["2024", "Austin", "Laptop", "$900"], ["2025", "Boston", "Mouse", "$25"], ["2026", "Austin", "Desk", "$310"]];

function Cells({ read }: { read: (row: number, col: number) => boolean }) {
  return (
    <div className={s.cells}>
      {HEAD.map((h) => <span key={h} className={s.cell} data-hd="">{h}</span>)}
      {ROWS.map((r, i) => r.map((v, j) => <span key={`${i}${j}`} className={s.cell} data-read={read(i, j) ? "" : undefined}>{v}</span>))}
    </div>
  );
}

const FACTS: [string, string, string][] = [
  ["query", "Per TB scanned", "How Athena charges. Less data scanned = cheaper and faster queries."],
  ["store", "Parquet / ORC", "Columnar file formats that make Athena and Spectrum read far less."],
  ["query", "1–35 days", "Redshift automated snapshot retention; copy snapshots to another Region for DR."],
  ["transform", "Primary · Core · Task", "EMR node types. Task nodes only compute, so they're the ones to run on Spot."],
  ["viz", "SPICE", "QuickSight's in-memory engine for imported data: fast dashboards."],
  ["catalog", "Job bookmarks", "Glue remembers what it already processed, so old files aren't processed again."],
];

export default function AnalyticsVisual() {
  const url = `${SITE_URL}/guides/${SLUG}`;
  const ld = graph(
    { "@type": "Article", headline: TITLE, description: DESCRIPTION, datePublished: PUBLISHED, dateModified: PUBLISHED, url, mainEntityOfPage: url,
      author: { "@id": `${SITE_URL}/#org` }, publisher: { "@id": `${SITE_URL}/#org` }, citation: REFERENCES.map((r) => r.url) },
    breadcrumbLd(crumbs),
  );

  return (
    <article className={`mx-auto max-w-5xl px-4 py-10 ${s.page}`}>
      <JsonLd data={ld} />
      <Breadcrumbs items={crumbs} />
      <p className="eyebrow mt-5">Visual cheat sheet · Data &amp; analytics · SAA-C03 · CLF-C02</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{TITLE}</h1>
      <p className="mt-3 max-w-3xl text-[16.5px] text-soft">Seven services that exam questions love to mix up, placed on one pipeline so you remember <b>where each one sits</b>. Then rows vs columns, head-to-head comparisons, the clue words that point to each service, and a quick quiz.</p>
      <p className="mt-2 text-sm text-muted">By the Certificate Exam Pro team · Reviewed December 1, 2026 · Checked against the AWS documentation linked below</p>
      <nav className={s.toc} aria-label="On this page">{TOC.map(([id, l]) => <a key={id} href={`#${id}`}>{l}</a>)}</nav>

      <div className="mt-6 rounded-2xl border-l-4 border-brand bg-brand-soft p-5">
        <p className="eyebrow">Quick answer</p>
        <p className="mt-2 text-[16.5px] leading-relaxed">Data lands in <b>S3</b>. <b>Glue</b> catalogs and transforms it (or <b>EMR</b> if you need your own Spark/Hadoop cluster). <b>Lake Formation</b> controls who sees what. Then you ask questions: <b>Athena</b> for serverless SQL on S3, <b>Redshift</b> for a fast warehouse, <b>OpenSearch</b> to search text and logs. <b>QuickSight</b> draws the dashboards.</p>
      </div>

      <section id="pipeline">
        <h2>1. One picture: where each service sits</h2>
        <p className={s.sub}>Memorize the five stages in order. Almost every analytics question asks about one stage.</p>
        <div className={`card ${s.pipe}`}>
          <div className={s.stages}>
            {PIPELINE.map((p) => (
              <div key={p.name} className={s.stage} data-f={p.f}>
                <span className={s.stageName}>{p.name}</span>
                <span className={s.stageQ}>{p.q}</span>
                {p.chips.map((c) => <span key={c} className={s.chip}>{c}</span>)}
              </div>
            ))}
          </div>
          <div className={s.span} data-f="govern"><b>Lake Formation</b> wraps the whole lake: one place for permissions (database, table, column, row), built on the Glue Data Catalog.</div>
          <div className={s.span} data-f="catalog"><b>Glue Data Catalog</b> is shared: Athena, Redshift Spectrum and EMR all read the same table definitions.</div>
        </div>
      </section>

      <section id="columns">
        <h2>2. Why columnar storage wins for analytics</h2>
        <p className={s.sub}>Question: <b>&quot;total sales in 2026&quot;</b>. Highlighted cells are what the engine has to read. Redshift and Parquet/ORC store data by column; partitions let Athena skip whole folders.</p>
        <div className={s.storeGrid}>
          <div className={`card ${s.storeCard}`} data-f="mem">
            <h3>Row storage (CSV)</h3>
            <Cells read={() => true} />
            <p className={s.scan}>Reads every column of every row</p><div className={s.scanBar} style={{ width: "100%" }} />
          </div>
          <div className={`card ${s.storeCard}`} data-f="transform">
            <h3>Columnar (Parquet, Redshift)</h3>
            <Cells read={(_, c) => c === 0 || c === 3} />
            <p className={s.scan}>Reads only <code className={s.mono}>year</code> and <code className={s.mono}>amount</code></p><div className={s.scanBar} style={{ width: "50%" }} />
          </div>
          <div className={`card ${s.storeCard}`} data-f="doc">
            <h3>Columnar + partitioned</h3>
            <div className={s.folders}>
              <span className={s.folder}>s3://sales/year=2024/</span>
              <span className={s.folder}>s3://sales/year=2025/</span>
              <span className={s.folder} data-read="">s3://sales/year=2026/ → amount only</span>
            </div>
            <p className={s.scan}>Skips other years entirely</p><div className={s.scanBar} style={{ width: "12%" }} />
          </div>
        </div>
        <p className="mt-2 text-sm text-muted">Bars are illustrative. Real savings grow with wider tables and more partitions.</p>
      </section>

      <section id="services">
        <h2>3. All 7 services, one card each</h2>
        <p className={s.sub}>Card color = pipeline stage. The 💡 line is a picture to remember it by; the red box is the trap answer.</p>
        <ServiceGrid services={SERVICES} families={STAGE} filterLabel="Filter by pipeline stage" />
      </section>

      <section id="athena-redshift">
        <h2>4. Athena vs Redshift vs Redshift Spectrum</h2>
        <p className={s.sub}>The most-tested trio. The first row decides most questions: does the data stay in S3?</p>
        <div className={s.cmpWrap} data-f="query">
          <table className={s.cmp}>
            <thead><tr>{CMP_HEAD.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>{CMP_ROWS.map(([k, ...v]) => <tr key={k}><th scope="row">{k}</th>{v.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </section>

      <section id="pairs">
        <h2>5. Look-alikes the exam loves to swap</h2>
        <div className={s.pairs}>
          {PAIRS.map((p) => (
            <div key={p.tell} className={`card ${s.pair}`}>
              <div className={s.side} data-f={p.a[0]}><h3>{p.a[1]}</h3><p>{p.a[2]}</p></div>
              <span className={s.vs}>vs</span>
              <div className={s.side} data-f={p.b[0]}><h3>{p.b[1]}</h3><p>{p.b[2]}</p></div>
              <p className={s.tell}><b>How to tell:</b> {p.tell}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="tree">
        <h2>6. Decision tree: read the question, pick the service</h2>
        <div className={`card ${s.tree}`}>
          <p className="font-extrabold">What does the question ask for?</p>
          <div className={s.branches}>
            {TREE.map((b) => (
              <div key={b.when} className={s.br}>
                <span className={s.if}>{b.when}</span><span className={s.arrow} aria-hidden>→</span>
                <span className={s.to}>{b.to.map(([f, n]) => <span key={n} className={s.pill} data-f={f}>{n}</span>)}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="patterns">
        <h2>7. Architectures that show up in exam answers</h2>
        <div className={s.flows}>
          {FLOWS.map((f) => (
            <div key={f.title} className={`card ${s.flow}`}>
              <h3>{f.title}</h3>
              <div className={s.flowSteps}>
                {f.steps.map(([c, n], i) => (
                  <span key={n} className="contents">
                    {i > 0 && <span className={s.flowArrow} aria-hidden>→</span>}
                    <span className={s.chip} data-f={c} style={{ background: "var(--c-soft)" }}>{n}</span>
                  </span>
                ))}
              </div>
              <p className={s.note}>{f.note}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="facts">
        <h2>8. Facts worth memorizing</h2>
        <div className={s.nums}>
          {FACTS.map(([f, n, t]) => <div key={n} className={`card ${s.num}`} data-f={f}><b style={{ fontSize: 21 }}>{n}</b><span>{t}</span></div>)}
        </div>
      </section>

      <section id="quiz">
        <h2>9. Quick check: 6 scenarios</h2>
        <p className={s.sub}>Tap an answer. Then try full exam-style questions free.</p>
        <Quiz items={QUIZ} />
      </section>

      <div className={s.cta}>
        <div><h2>Test it on exam-style questions</h2><p>10 free SAA-C03 questions, no account needed. Every answer explained.</p></div>
        <Link href="/practice/saa-c03" className={s.ctaBtn}>Start free practice →</Link>
      </div>

      <section aria-labelledby="refs-h" style={{ marginTop: 36 }}>
        <h2 id="refs-h">Sources</h2>
        <ul className="mt-3 grid gap-1 text-[15px]">
          {REFERENCES.map((r) => <li key={r.url}><a href={r.url} className="text-brand hover:underline" target="_blank" rel="noopener">{r.title}</a></li>)}
        </ul>
        <p className="mt-4 text-[15px] text-soft">Next: <Link href="/guides/aws-databases-visual-cheat-sheet" className="text-brand hover:underline">AWS databases, visualized</Link> · <Link href="/aws/compare/rds-vs-aurora-vs-dynamodb" className="text-brand hover:underline">RDS vs Aurora vs DynamoDB</Link></p>
        <p className="mt-3 text-sm text-muted">Spot something out of date? <Link href="/contact" className="underline">Tell us</Link>.</p>
      </section>
    </article>
  );
}
