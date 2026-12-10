import { prisma } from "@/lib/prisma";
import { getTaskUserId, readJsonBody } from "@/lib/task-api";
import { isValidTimeZone } from "@/lib/time-zone";
import { validateFocusDuration } from "@/lib/focus-tracker";
import { withJsonErrorHandling } from "@/lib/api-route";
import { getUserTimeZone } from "@/lib/user-time-zone";
import { refreshProgression } from "@/lib/progression";

const avatarColors = new Set(["blue", "green", "violet", "amber", "rose", "slate"]);

async function handleGET() {
  const userId = await getTaskUserId();
  if (!userId) return Response.json({ error: "Sign in to view your profile." }, { status: 401 });
  const timeZone = await getUserTimeZone(userId);
  await prisma.$transaction((transaction) => refreshProgression(transaction, userId, timeZone));
  const [user, focus, projects, focusEvents] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true, email: true, timeZone: true, preferredFocusDurationMinutes: true,
        avatarColor: true, totalXp: true, level: true, rankTitle: true,
        currentStreak: true, longestStreak: true,
        taskCompletionLogs: { orderBy: { completedAt: "desc" }, take: 20, select: { id: true, taskTitle: true, completedAt: true, xpAwarded: true, reversedAt: true } },
        achievements: { orderBy: { unlockedAt: "desc" }, select: { id: true, achievementKey: true, unlockedAt: true, rewardXp: true } },
      },
    }),
    prisma.focusSession.aggregate({
      where: { userId, status: "FINISHED", isCompleted: true },
      _sum: { elapsedSeconds: true },
    }),
    prisma.project.findMany({ where: { userId, completionXpAwarded: true }, select: { title: true, completionXp: true, updatedAt: true } }),
    prisma.focusSession.findMany({ where: { userId, status: "FINISHED", isCompleted: true, xpAwarded: { gt: 0 } }, select: { id: true, startedAt: true, xpAwarded: true, task: { select: { title: true } } }, orderBy: { startedAt: "desc" }, take: 30 }),
  ]);
  if (!user) return Response.json({ error: "Profile not found." }, { status: 404 });
  return Response.json({
    profile: {
      ...user,
      xpHistory: [
        ...user.taskCompletionLogs.map((entry) => ({ id: entry.id, title: entry.reversedAt ? `Reopened: ${entry.taskTitle}` : entry.taskTitle, occurredAt: (entry.reversedAt || entry.completedAt).toISOString(), xp: entry.reversedAt ? -entry.xpAwarded : entry.xpAwarded, type: "task" })),
        ...focusEvents.map((entry) => ({ id: entry.id, title: entry.task?.title || "Focus session", occurredAt: entry.startedAt.toISOString(), xp: entry.xpAwarded, type: "focus" })),
        ...user.achievements.map((entry) => ({ id: entry.id, title: entry.achievementKey.replaceAll("_", " "), occurredAt: entry.unlockedAt.toISOString(), xp: entry.rewardXp, type: "achievement" })),
        ...projects.map((project, index) => ({ id: `project-${index}`, title: project.title, occurredAt: project.updatedAt.toISOString(), xp: project.completionXp, type: "project" })),
      ].sort((left, right) => Date.parse(right.occurredAt) - Date.parse(left.occurredAt)).slice(0, 30),
      taskCompletionLogs: undefined,
      achievements: user.achievements.map((entry) => ({ ...entry, unlockedAt: entry.unlockedAt.toISOString() })),
      focusSeconds: focus._sum.elapsedSeconds || 0,
    },
  });
}

async function handlePATCH(request) {
  const userId = await getTaskUserId();
  if (!userId) return Response.json({ error: "Sign in to update your profile." }, { status: 401 });
  const body = await readJsonBody(request);
  if (body.error) return Response.json({ error: body.error }, { status: 400 });
  const input = body.data;
  const data = {};
  if (Object.hasOwn(input, "name")) {
    if (typeof input.name !== "string" || !input.name.trim() || input.name.trim().length > 100) {
      return Response.json({ error: "Display name must be between 1 and 100 characters." }, { status: 400 });
    }
    data.name = input.name.trim();
  }
  if (Object.hasOwn(input, "timeZone")) {
    if (!isValidTimeZone(input.timeZone)) return Response.json({ error: "Choose a valid IANA time zone." }, { status: 400 });
    data.timeZone = input.timeZone;
    data.timeZoneInitialized = true;
  }
  if (Object.hasOwn(input, "preferredFocusDurationMinutes")) {
    if (!validateFocusDuration(input.preferredFocusDurationMinutes)) return Response.json({ error: "Default Focus duration must be between 5 and 240 minutes." }, { status: 400 });
    data.preferredFocusDurationMinutes = input.preferredFocusDurationMinutes;
  }
  if (Object.hasOwn(input, "avatarColor")) {
    if (!avatarColors.has(input.avatarColor)) return Response.json({ error: "Choose a valid avatar color." }, { status: 400 });
    data.avatarColor = input.avatarColor;
  }
  if (Object.keys(data).length === 0) return Response.json({ error: "Provide a profile setting to update." }, { status: 400 });
  const profile = await prisma.user.update({
    where: { id: userId },
    data,
    select: { name: true, timeZone: true, preferredFocusDurationMinutes: true, avatarColor: true },
  });
  return Response.json({ profile });
}

export const GET = withJsonErrorHandling(handleGET);
export const PATCH = withJsonErrorHandling(handlePATCH);
