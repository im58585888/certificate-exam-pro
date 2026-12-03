import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EndpointLab } from "@/components/lab/EndpointLab";
import { FraudLab } from "@/components/lab/FraudLab";
import { NaclLab } from "@/components/lab/NaclLab";
import { NatLab } from "@/components/lab/NatLab";
import { RagLab } from "@/components/lab/RagLab";
import { ServicesLab } from "@/components/lab/ServicesLab";
import { LabLocked } from "@/components/lab/LabLocked";
import { getUser } from "@/lib/auth";
import { hasLabAccess } from "@/lib/billing";
import { BUILT_LABS, isFreeLab, TRACKS } from "@/lib/lab/catalog";

const PLAYERS = { "private-servers-updates": NatLab, "website-times-out": NaclLab, "s3-gateway-endpoint": EndpointLab,
  "fraud-model-misses-fraud": FraudLab, "which-ai-service": ServicesLab, "chatbot-makes-things-up": RagLab } as const;

function find(exam: string, slug: string) {
  const lab = Object.hasOwn(BUILT_LABS, slug) ? BUILT_LABS[slug] : null;
  return lab && lab.exam === exam && Object.hasOwn(PLAYERS, slug) ? lab : null;
}

export async function generateMetadata({ params }: PageProps<"/lab/[exam]/[lab]">): Promise<Metadata> {
  const { exam, lab: slug } = await params;
  const lab = find(exam, slug);
  if (!lab) return {};
  return {
    title: `${lab.title} · Cloud Lab ${TRACKS[lab.exam].code}`,
    description: `A hands-on ${TRACKS[lab.exam].code} lab in a simulated cloud console: "${lab.title}". Do it guided, or take the ticket and troubleshoot it yourself.`,
    alternates: { canonical: `/lab/${exam}/${slug}` },
  };
}

export default async function LabPlayerPage({ params, searchParams }: PageProps<"/lab/[exam]/[lab]">) {
  const [{ exam, lab: slug }, sp] = await Promise.all([params, searchParams]);
  const lab = find(exam, slug);
  if (!lab) notFound();
  if (!isFreeLab(slug)) {
    const user = await getUser();
    if (!(await hasLabAccess(user?.id))) return <LabLocked exam={lab.exam} title={lab.title} signedInEmail={user?.email} />;
  }
  const mode = sp.mode === "trouble" ? "trouble" : "guided";
  const run = typeof sp.run === "string" ? sp.run : "";
  const Player = PLAYERS[slug as keyof typeof PLAYERS];
  // Keyed so "Try it in Troubleshoot mode" or "Run it again" starts a fresh lab.
  return <Player key={`${mode}-${run}`} mode={mode} />;
}
