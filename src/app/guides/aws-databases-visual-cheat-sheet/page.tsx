import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, breadcrumbLd } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { graph, SITE_URL } from "@/lib/seo";
import { FAMILY, NUMBERS, PAIRS, QUIZ, REFERENCES, SERVICES, SLUG, TITLE, TREE } from "./data";
import { Quiz, ServiceGrid } from "@/components/visual/Interactive";
import s from "@/components/visual/sheet.module.css";

const PUBLISHED = "2026-12-01";
const META_TITLE = "AWS Databases Cheat Sheet (2026): SQL vs NoSQL, Visualized for AWS Exams";
const DESCRIPTION = "Visual AWS database cheat sheet: RDS, Aurora, DynamoDB, DocumentDB, Neptune, ElastiCache, MemoryDB, Redshift and more, with SQL vs NoSQL diagrams, a decision tree, exam clue words and a quick quiz.";

export const metadata: Metadata = {
  title: { absolute: META_TITLE },
  description: DESCRIPTION,
  alternates: { canonical: `/guides/${SLUG}` },
  openGraph: { title: META_TITLE, description: DESCRIPTION, type: "article", modifiedTime: PUBLISHED },
};

const crumbs = [{ name: "Home", href: "/" }, { name: "Guides", href: "/guides" }, { name: "AWS databases, visualized", href: `/guides/${SLUG}` }];

const TOC: [string, string][] = [["shapes", "Same data, 4 shapes"], ["tree", "Decision tree"], ["services", "All services"], ["speed", "Speed ladder"], ["pairs", "Look-alikes"], ["numbers", "Numbers to know"], ["quiz", "Quick quiz"]];

const LADDER: { f: keyof typeof FAMILY; t: string; sub: string; w: string; label: string }[] = [
  { f: "mem", t: "Microseconds", sub: "µs · in memory", w: "34%", label: "ElastiCache · MemoryDB reads · DAX" },
  { f: "kv", t: "Single-digit ms", sub: "at any scale", w: "55%", label: "DynamoDB · Keyspaces" },
  { f: "rel", t: "Milliseconds", sub: "depends on the query", w: "72%", label: "RDS · Aurora · DocumentDB · Neptune" },
  { f: "ana", t: "Seconds+", sub: "scans huge data", w: "100%", label: "Redshift · Athena (queries S3)" },
];

export default function DatabasesVisual() {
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
      <p className="eyebrow mt-5">Visual cheat sheet · Databases · SAA-C03 · CLF-C02 · AIF-C01</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{TITLE}</h1>
      <p className="mt-3 max-w-3xl text-[16.5px] text-soft">The same data drawn four ways, a one-glance decision tree, and every AWS database service on one card each: what it is, the words in a question that point to it, and the trap answer to avoid.</p>
      <p className="mt-2 text-sm text-muted">By the Certificate Exam Pro team · Reviewed December 1, 2026 · Checked against the AWS documentation linked below</p>
      <nav className={s.toc} aria-label="On this page">{TOC.map(([id, l]) => <a key={id} href={`#${id}`}>{l}</a>)}</nav>

      <div className="mt-6 rounded-2xl border-l-4 border-brand bg-brand-soft p-5">
        <p className="eyebrow">Quick answer</p>
        <p className="mt-2 text-[16.5px] leading-relaxed">Pick a database by the <b>shape of the data</b> and <b>how the app reads it</b>. Tables joined with SQL → RDS or Aurora. Look up by key at any scale → DynamoDB. Nested JSON → DocumentDB. Relationships → Neptune. Microsecond reads → ElastiCache or MemoryDB. Analytics over huge history → Redshift.</p>
      </div>

      <section id="shapes">
        <h2>1. The same data, stored four ways</h2>
        <p className={s.sub}>A small store: two customers (Ana and Ben) and Ana&apos;s two orders (a laptop and a mouse). Watch where each database puts the orders.</p>
        <div className={s.shapes}>
          <div className={`card ${s.shape}`} data-f="rel">
            <h3><span className={s.fam}>Relational</span> Tables + joins</h3>
            <p className={s.svc}>Amazon RDS · Amazon Aurora</p>
            <p className={s.tcap}>Customers</p>
            <div className={s.scroll}><table className={s.tbl}><thead><tr><th>customer_id</th><th>name</th><th>city</th></tr></thead><tbody><tr><td className={s.k}>C1</td><td>Ana</td><td>Austin</td></tr><tr><td className={s.k}>C2</td><td>Ben</td><td>Boston</td></tr></tbody></table></div>
            <p className={s.tcap}>Orders</p>
            <div className={s.scroll}><table className={s.tbl}><thead><tr><th>order_id</th><th>customer_id</th><th>item</th><th>price</th></tr></thead><tbody><tr><td>O1</td><td className={s.k}>C1</td><td>Laptop</td><td>$900</td></tr><tr><td>O2</td><td className={s.k}>C1</td><td>Mouse</td><td>$25</td></tr></tbody></table></div>
            <p className={s.note}>Every row has the <b>same columns</b>. Orders live in their own table and point back with <code className={s.mono}>customer_id</code>; SQL <b>joins</b> them when you ask.</p>
          </div>

          <div className={`card ${s.shape}`} data-f="kv">
            <h3><span className={s.fam}>Key-value</span> One table, grouped by key</h3>
            <p className={s.svc}>Amazon DynamoDB (Keyspaces looks similar: wide-column)</p>
            <div className={s.scroll}><table className={s.tbl} style={{ marginTop: 14 }}><thead><tr><th>PK (partition)</th><th>SK (sort)</th><th>attributes</th></tr></thead><tbody>
              <tr><td className={s.k}>CUSTOMER#C1</td><td>PROFILE</td><td>name=Ana · city=Austin</td></tr>
              <tr><td className={s.k}>CUSTOMER#C1</td><td>ORDER#O1</td><td>item=Laptop · price=900</td></tr>
              <tr><td className={s.k}>CUSTOMER#C1</td><td>ORDER#O2</td><td>item=Mouse · price=25 · gift=true</td></tr>
              <tr><td className={s.k}>CUSTOMER#C2</td><td>PROFILE</td><td>name=Ben</td></tr></tbody></table></div>
            <p className={s.note}>Only the <b>key columns are fixed</b>; each item can carry different attributes (Ben has no city, one order has <code className={s.mono}>gift</code>). One read of key <code className={s.mono}>CUSTOMER#C1</code> returns Ana and her orders. <b>No joins.</b> Max item size 400 KB.</p>
          </div>

          <div className={`card ${s.shape}`} data-f="doc">
            <h3><span className={s.fam}>Document</span> One JSON per thing</h3>
            <p className={s.svc}>Amazon DocumentDB (MongoDB compatible)</p>
            <pre className={`${s.json} ${s.mono}`}>{`{
  "_id": "C1",
  "name": "Ana",
  "city": "Austin",
  "orders": [
    { "item": "Laptop", "price": 900 },
    { "item": "Mouse",  "price": 25 }
  ]
}`}</pre>
            <p className={s.note}>Orders are <b>nested inside</b> the customer. The app gets the whole thing in one read, and you can still query any field inside it (for example, all orders over $500).</p>
          </div>

          <div className={`card ${s.shape}`} data-f="graph">
            <h3><span className={s.fam}>Graph</span> Dots and lines</h3>
            <p className={s.svc}>Amazon Neptune</p>
            <svg className={s.graphSvg} viewBox="0 0 400 190" role="img" aria-label="Graph: Ana is friends with Ben; Ana bought a laptop and a mouse; Ben viewed the laptop">
              <g stroke="var(--graph)" strokeWidth="2" fill="none">
                <line x1="90" y1="60" x2="300" y2="60" /><line x1="90" y1="60" x2="170" y2="155" /><line x1="90" y1="60" x2="40" y2="155" /><line x1="300" y1="60" x2="170" y2="155" strokeDasharray="5 5" />
              </g>
              <g fontSize="11.5" fontWeight="700" fill="var(--soft)" textAnchor="middle">
                <text x="195" y="52">FRIENDS_WITH</text><text x="152" y="105">BOUGHT</text><text x="48" y="105">BOUGHT</text><text x="258" y="118">VIEWED</text>
              </g>
              <g fontSize="13" fontWeight="800" textAnchor="middle">
                <circle cx="90" cy="60" r="26" fill="var(--graph-soft)" stroke="var(--graph)" strokeWidth="2" /><text x="90" y="65" fill="var(--graph)">Ana</text>
                <circle cx="300" cy="60" r="26" fill="var(--graph-soft)" stroke="var(--graph)" strokeWidth="2" /><text x="300" y="65" fill="var(--graph)">Ben</text>
                <rect x="130" y="140" width="80" height="30" rx="9" fill="var(--surface-2)" stroke="var(--line)" /><text x="170" y="160" fill="var(--ink)">Laptop</text>
                <rect x="5" y="140" width="70" height="30" rx="9" fill="var(--surface-2)" stroke="var(--line)" /><text x="40" y="160" fill="var(--ink)">Mouse</text>
              </g>
            </svg>
            <p className={s.note}>The <b>relationships are the data</b>. &quot;Friends of Ana who viewed what she bought&quot; is one quick hop-by-hop query; in SQL it&apos;s a stack of joins.</p>
          </div>
        </div>
      </section>

      <section id="tree">
        <h2>2. Decision tree: read the question, pick the service</h2>
        <p className={s.sub}>Find the phrase in the exam question that matches the left side.</p>
        <div className={`card ${s.tree}`}>
          <p className="font-extrabold">What does the question describe?</p>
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

      <section id="services">
        <h2>3. Every AWS database on one card</h2>
        <p className={s.sub}>The clue words are the phrases exam questions use. The red box is the wrong answer that most often looks right.</p>
        <ServiceGrid services={SERVICES} families={FAMILY} filterLabel="Filter by database type" />
      </section>

      <section id="speed">
        <h2>4. The speed ladder</h2>
        <p className={s.sub}>&quot;Microseconds&quot; in a question means in-memory. &quot;Milliseconds&quot; is DynamoDB or a well-tuned relational database. Seconds-long queries are analytics.</p>
        <div className={`card ${s.ladder}`}>
          {LADDER.map((l) => (
            <div key={l.t} className={s.lrow}>
              <span className={s.lt}>{l.t}<small>{l.sub}</small></span>
              <span className={s.bar} data-f={l.f} style={{ width: l.w }}>{l.label}</span>
            </div>
          ))}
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

      <section id="numbers">
        <h2>6. Numbers worth memorizing</h2>
        <div className={s.nums}>
          {NUMBERS.map(([f, n, t]) => <div key={t} className={`card ${s.num}`} data-f={f}><b>{n}</b><span>{t}</span></div>)}
        </div>
      </section>

      <section id="quiz">
        <h2>7. Quick check: 5 scenarios</h2>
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
        <p className="mt-4 text-[15px] text-soft">Go deeper: <Link href="/aws/compare/rds-vs-aurora-vs-dynamodb" className="text-brand hover:underline">RDS vs Aurora vs DynamoDB</Link> · <Link href="/aws/compare/multi-az-vs-read-replicas" className="text-brand hover:underline">Multi-AZ vs read replicas</Link> · <Link href="/aws/dynamodb" className="text-brand hover:underline">DynamoDB cheat sheet</Link></p>
        <p className="mt-3 text-sm text-muted">Spot something out of date? <Link href="/contact" className="underline">Tell us</Link>.</p>
      </section>
    </article>
  );
}
