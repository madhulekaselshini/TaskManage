import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import OnboardingWizard from "@/components/OnboardingWizard";

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { name: true, timeZone: true, timeZoneInitialized: true, onboardingCompleted: true } });
  if (!user) redirect("/login");
  if (user.onboardingCompleted) redirect("/");
  return <OnboardingWizard initialName={user.name || ""} initialTimeZone={user.timeZone || "UTC"} autoDetectTimeZone={!user.timeZoneInitialized} />;
}
