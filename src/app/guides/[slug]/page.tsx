import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LibraryArticle } from "@/components/LibraryArticle";
import { ARTICLES, getPage } from "@/lib/library";
import { ExamBudget } from "@/components/ExamBudget";
import { LifecycleTable } from "@/components/LifecycleTable";
import { allStatusNotes, LIFECYCLE_CHECKED } from "@/lib/lifecycle";
import { ensureBank } from "@/lib/questions";

export const revalidate = 3600;
export const generateStaticParams = () => ARTICLES.map((p) => ({ slug: p.slug }));

export async function generateMetadata({ params }: PageProps<"/guides/[slug]">): Promise<Metadata> {
  const p = getPage((await params).slug);
  if (!p || p.kind !== "guide") return {};
  return { title: { absolute: p.metaTitle }, description: p.description, alternates: { canonical: `/guides/${p.slug}` }, openGraph: { title: p.metaTitle, description: p.description, type: "article", modifiedTime: p.reviewed } };
}

export default async function GuidePage({ params }: PageProps<"/guides/[slug]">) {
  await ensureBank();
  const p = getPage((await params).slug);
  if (!p || p.kind !== "guide") notFound();
  return (
    <LibraryArticle page={p}>
      {p.slug === "aws-retired-services-exam" && <LifecycleTable notes={allStatusNotes()} checked={LIFECYCLE_CHECKED} />}
      {p.slug === "aws-exam-cost-format-passing-score" && <ExamBudget />}
    </LibraryArticle>
  );
}
