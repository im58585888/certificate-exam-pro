import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonClient } from "@/components/lesson/LessonClient";
import { LessonLocked } from "@/components/lesson/LessonHome";
import { getUser } from "@/lib/auth";
import { hasLabAccess } from "@/lib/billing";
import { LAB_EXAM_CODE, LESSON_BY_ID, isFreeLesson } from "@/lib/lab/lessons";

function find(exam: string, id: string) {
  const l = Object.hasOwn(LESSON_BY_ID, id) ? LESSON_BY_ID[id] : null;
  return l && l.exam === exam ? l : null;
}

export async function generateMetadata({ params }: PageProps<"/lab/[exam]/lesson/[lesson]">): Promise<Metadata> {
  const { exam, lesson: id } = await params;
  const l = find(exam, id);
  if (!l) return {};
  return {
    title: `${l.title} · Cloud Lab ${LAB_EXAM_CODE[l.exam]}`,
    description: `A hands-on ${LAB_EXAM_CODE[l.exam]} lesson in a simulated cloud console: ${l.missions.map((m) => m.title).join(" · ")}.`,
    alternates: { canonical: `/lab/${exam}/lesson/${id}` },
  };
}

export default async function LessonPage({ params, searchParams }: PageProps<"/lab/[exam]/lesson/[lesson]">) {
  const [{ exam, lesson: id }, sp] = await Promise.all([params, searchParams]);
  const l = find(exam, id);
  if (!l) notFound();
  // LAB_DEV_UNLOCK=1 opens lessons on a local dev server only, for testing without signing in.
  const devOpen = process.env.NODE_ENV === "development" && process.env.LAB_DEV_UNLOCK === "1";
  const user = await getUser();
  if (!devOpen && !isFreeLesson(id) && !(await hasLabAccess(user?.id))) return <LessonLocked exam={l.exam} id={id} title={l.title} signedInEmail={user?.email} />;
  const m = Number(typeof sp.m === "string" ? sp.m : 1);
  const start = Number.isInteger(m) && m >= 1 && m <= l.missions.length ? m : 1;
  return <LessonClient id={id} start={start} />;
}
