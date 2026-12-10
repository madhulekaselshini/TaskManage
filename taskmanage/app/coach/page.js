import { auth } from "@/auth";
import CoachView from "@/components/CoachView";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export default async function CoachPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { aiCoachEnabled: true },
  });
  if (!user) {
    redirect("/login");
  }

  return <CoachView initialEnabled={user.aiCoachEnabled} />;
}
