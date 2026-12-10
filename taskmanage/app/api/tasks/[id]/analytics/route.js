import { prisma } from "@/lib/prisma";
import { getTaskUserId } from "@/lib/task-api";
import { getUserTimeZone } from "@/lib/user-time-zone";
import { getLocalDateKey } from "@/lib/weekly-work";
import { buildTaskCompletionAnalytics, getTaskCompletionAnalyticsRange } from "@/lib/task-completion-analytics";
import { withJsonErrorHandling } from "@/lib/api-route";

async function handleGET(_request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) return Response.json({ error: "Sign in to view task analytics." }, { status: 401 });
  const { id } = await params;
  const task = await prisma.task.findFirst({ where: { id, userId, deletedAt: null }, select: { id: true } });
  if (!task) return Response.json({ error: "Task not found." }, { status: 404 });

  const timeZone = await getUserTimeZone(userId);
  const today = getLocalDateKey(new Date(), timeZone);
  const range = getTaskCompletionAnalyticsRange(today, timeZone);
  if (!range) return Response.json({ error: "Could not calculate this task's analytics range." }, { status: 400 });
  const completionLogs = await prisma.taskCompletionLog.findMany({
    where: { userId, taskId: id, completedAt: { gte: range.start, lt: range.end } },
    orderBy: { completedAt: "asc" },
    select: { completedAt: true },
  });
  const analytics = buildTaskCompletionAnalytics(
    completionLogs.map((log) => log.completedAt.toISOString()),
    timeZone,
    today,
  );
  if (!analytics) return Response.json({ error: "Could not summarize this task's completion history." }, { status: 400 });
  return Response.json({ ...analytics, timeZone });
}

export const GET = withJsonErrorHandling(handleGET);
