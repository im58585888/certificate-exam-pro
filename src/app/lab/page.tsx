import type { Metadata } from "next";
import { LessonHome } from "@/components/lesson/LessonHome";
import { getUser } from "@/lib/auth";
import { hasLabAccess } from "@/lib/billing";

export const metadata: Metadata = {
  title: "Cloud Lab: hands-on AWS exam practice",
  description: "Hands-on SAA-C03 lessons in a simulated cloud console: build VPCs, NAT gateways, network ACLs, endpoints, peering and VPNs, and S3 lifecycle rules, policies, encryption and replication. No AWS account needed.",
  alternates: { canonical: "/lab" },
};

export default async function LabPage() {
  const user = await getUser();
  const unlocked = await hasLabAccess(user?.id);
  return <LessonHome unlocked={unlocked} />;
}
