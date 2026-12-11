import { auth } from "@/auth";
import { getDailyQuote } from "@/lib/daily-quote";
import { prisma } from "@/lib/prisma";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";
import { redirect } from "next/navigation";

export async function loadDashboardProps() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { timeZone: true, timeZoneInitialized: true, onboardingCompleted: true },
  });
  if (user && !user.onboardingCompleted) redirect("/onboarding");
  const initialTimeZone = user?.timeZoneInitialized
    ? user.timeZone
    : DEFAULT_TIME_ZONE;
  const initialNow = new Date();
  const initialQuote = getDailyQuote(initialNow, initialTimeZone);
  const userName =
    session.user.name || session.user.email?.split("@")[0] || "there";

  return {
    userName,
    initialTimeZone,
    initialTimeZoneInitialized: Boolean(user?.timeZoneInitialized),
    initialQuote,
    initialNow: initialNow.toISOString(),
  };
}
