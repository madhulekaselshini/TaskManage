import { prisma } from "@/lib/prisma";
import { getTaskUserId } from "@/lib/task-api";
import { getUserTimeZone } from "@/lib/user-time-zone";
import {
  getLocalDateKey,
  getLocalWeekRange,
  getMondayDateKey,
} from "@/lib/weekly-work";
import { withJsonErrorHandling } from "@/lib/api-route";

const sessionSelection = {
  id: true,
  startedAt: true,
  endedAt: true,
  manualDate: true,
  plannedDurationMinutes: true,
  elapsedSeconds: true,
  status: true,
  source: true,
  isCompleted: true,
};

function toResponseSession(session) {
  return {
    ...session,
    startedAt: session.startedAt.toISOString(),
    endedAt: session.endedAt?.toISOString() ?? null,
    manualDate: session.manualDate?.toISOString().slice(0, 10) ?? null,
  };
}

async function handleGET(request) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json(
      { error: "Sign in to view weekly work insights." },
      { status: 401 },
    );
  }

  const searchParams = new URL(request.url).searchParams;
  const weekStart = searchParams.get("weekStart");
  const timeZone = await getUserTimeZone(userId);
  const range = getLocalWeekRange(weekStart, timeZone);
  if (!range) {
    return Response.json(
      { error: "Choose a valid Monday for the report." },
      { status: 400 },
    );
  }

  const currentDate = getLocalDateKey(new Date(), timeZone);
  if (weekStart > getMondayDateKey(currentDate)) {
    return Response.json(
      { error: "Weekly work insights are available up to the current week." },
      { status: 400 },
    );
  }

  const sessions = await prisma.focusSession.findMany({
    where: {
      userId,
      status: "FINISHED",
      isCompleted: true,
      OR: [
        {
          source: "TIMER",
          startedAt: { gte: range.start, lt: range.end },
        },
        {
          source: "MANUAL",
          manualDate: {
            gte: new Date(`${range.weekStart}T00:00:00.000Z`),
            lt: new Date(`${range.weekEnd}T00:00:00.000Z`),
          },
        },
      ],
    },
    orderBy: [{ startedAt: "asc" }, { id: "asc" }],
    select: sessionSelection,
  });

  return Response.json({
    weekStart: range.weekStart,
    weekEnd: range.weekEnd,
    timeZone,
    sessions: sessions.map(toResponseSession),
  });
}

export const GET = withJsonErrorHandling(handleGET);
