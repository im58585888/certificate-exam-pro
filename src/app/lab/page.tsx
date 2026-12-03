import type { Metadata } from "next";
import { LabHome } from "@/components/lab/LabHome";
import { getUser } from "@/lib/auth";
import { hasLabAccess } from "@/lib/billing";
import { TRACKS, type LabExam } from "@/lib/lab/catalog";

export const metadata: Metadata = {
  title: "Cloud Lab: hands-on AWS exam practice",
  description: "Practise AWS exam scenarios in a simulated cloud console: fix a broken private network for SAA-C03 or ground a made-up chatbot for AIF-C01, guided step by step or as a real troubleshooting ticket. Free, no AWS account needed.",
  alternates: { canonical: "/lab" },
};

export default async function LabPage({ searchParams }: PageProps<"/lab">) {
  const { exam, topic } = await searchParams;
  const initial: LabExam = typeof exam === "string" && Object.hasOwn(TRACKS, exam) ? (exam as LabExam) : "saa-c03";
  const user = await getUser();
  const unlocked = await hasLabAccess(user?.id);
  return <LabHome key={initial} initialExam={initial} initialTopic={typeof topic === "string" ? topic : undefined} unlocked={unlocked} />;
}
