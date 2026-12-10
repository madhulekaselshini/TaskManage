import { prisma } from "@/lib/prisma";
import { getTaskUserId } from "@/lib/task-api";
import { withJsonErrorHandling } from "@/lib/api-route";
import { getUserTimeZone } from "@/lib/user-time-zone";
import { refreshProgression } from "@/lib/progression";
import { getDeletedTaskCutoff } from "@/lib/deleted-task-retention";

const PAGE_SIZE = 20;
const sourceRanks = {
  activity: 3,
  focus: 2,
  achievement: 1,
};

function decodeCursor(value) {
  if (!value) {
    return null;
  }

  try {
    const cursor = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    const createdAt = new Date(cursor.createdAt);
    if (
      Number.isNaN(createdAt.getTime()) ||
      !Number.isInteger(cursor.rank) ||
      typeof cursor.id !== "string" ||
      !Object.values(sourceRanks).includes(cursor.rank)
    ) {
      return null;
    }

    return { createdAt, rank: cursor.rank, id: cursor.id };
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }

    throw error;
  }
}

function encodeCursor(event) {
  return Buffer.from(
    JSON.stringify({
      createdAt: event.createdAt,
      rank: event.rank,
      id: event.rawId ?? event.id,
    }),
  ).toString("base64url");
}

function withCursor(where, cursor, rank, dateField) {
  if (!cursor) {
    return where;
  }

  const conditions = [{ [dateField]: { lt: cursor.createdAt } }];
  if (rank < cursor.rank) {
    conditions.push({ [dateField]: cursor.createdAt });
  } else if (rank === cursor.rank) {
    conditions.push({
      [dateField]: cursor.createdAt,
      id: { lt: cursor.id },
    });
  }

  return { ...where, OR: conditions };
}

function compareEvents(left, right) {
  return (
    new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime() ||
    right.rank - left.rank ||
    right.rawId.localeCompare(left.rawId)
  );
}

function toTimelineActivity(activity) {
  return {
    id: `activity:${activity.id}`,
    rawId: activity.id,
    rank: sourceRanks.activity,
    type: "TASK_ACTIVITY",
    action: activity.action,
    title: activity.taskTitle,
    createdAt: activity.createdAt.toISOString(),
  };
}

function toTimelineFocusSession(session) {
  return {
    id: `focus:${session.id}`,
    rawId: session.id,
    rank: sourceRanks.focus,
    type: "FOCUS_SESSION",
    action: "FOCUS_SESSION_FINISHED",
    title: session.task?.title ?? session.project?.title ?? "Focus session",
    createdAt: session.endedAt.toISOString(),
    elapsedSeconds: session.elapsedSeconds,
    source: session.source,
    isCompleted: session.isCompleted,
  };
}

function toTimelineAchievement(achievement) {
  const label = achievement.achievementKey
    .replaceAll(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

  return {
    id: `achievement:${achievement.id}`,
    rawId: achievement.id,
    rank: sourceRanks.achievement,
    type: "ACHIEVEMENT",
    action: "ACHIEVEMENT_UNLOCKED",
    title: label,
    createdAt: achievement.unlockedAt.toISOString(),
    rewardXp: achievement.rewardXp,
  };
}

async function handleTimelineGET(userId, searchParams) {
  const timeZone = await getUserTimeZone(userId);
  await prisma.$transaction((transaction) => refreshProgression(transaction, userId, timeZone));
  const category = searchParams.get("category") ?? "all";
  if (!["all", "completions", "milestones", "deleted"].includes(category)) {
    return Response.json({ error: "Choose a valid timeline filter." }, { status: 400 });
  }

  const cursorValue = searchParams.get("cursor");
  const cursor = decodeCursor(cursorValue);
  if (cursorValue && !cursor) {
    return Response.json({ error: "Choose a valid timeline cursor." }, { status: 400 });
  }

  const taskWhere = {
    userId,
    ...(category === "completions"
      ? { action: "TASK_COMPLETED" }
      : category === "deleted"
        ? { action: { in: ["TASK_DELETED", "TASK_RESTORED"] } }
        : category === "milestones"
          ? { action: "LEVEL_REACHED" }
        : {}),
  };
  const includeTaskEvents = true;
  const includeFocusSessions = category === "all" || category === "completions";
  const includeAchievements = category === "all" || category === "milestones";

  const [activities, sessions, achievements, progressionUser] = await Promise.all([
    includeTaskEvents
      ? prisma.taskActivity.findMany({
          where: withCursor(
            taskWhere,
            cursor,
            sourceRanks.activity,
            "createdAt",
          ),
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: PAGE_SIZE + 1,
          select: { id: true, action: true, taskTitle: true, createdAt: true },
        })
      : [],
    includeFocusSessions
      ? prisma.focusSession.findMany({
          where: withCursor(
            {
              userId,
              status: "FINISHED",
              endedAt: { not: null },
              elapsedSeconds: { gt: 0 },
            },
            cursor,
            sourceRanks.focus,
            "endedAt",
          ),
          orderBy: [{ endedAt: "desc" }, { id: "desc" }],
          take: PAGE_SIZE + 1,
          select: {
            id: true,
            endedAt: true,
            elapsedSeconds: true,
            source: true,
            isCompleted: true,
            task: { select: { title: true } },
            project: { select: { title: true } },
          },
        })
      : [],
    includeAchievements
      ? prisma.userAchievement.findMany({
          where: withCursor(
            { userId },
            cursor,
            sourceRanks.achievement,
            "unlockedAt",
          ),
          orderBy: [{ unlockedAt: "desc" }, { id: "desc" }],
          take: PAGE_SIZE + 1,
          select: {
            id: true,
            achievementKey: true,
            unlockedAt: true,
            rewardXp: true,
          },
        })
      : [],
    category === "all" || category === "milestones"
      ? prisma.user.findUnique({
          where: { id: userId },
          select: { level: true, rankTitle: true, currentStreak: true, longestStreak: true, updatedAt: true },
        })
      : null,
  ]);

  const events = [
    ...activities.map(toTimelineActivity),
    ...sessions.map(toTimelineFocusSession),
    ...achievements.map(toTimelineAchievement),
  ].sort(compareEvents);
  const page = events.slice(0, PAGE_SIZE);
  const hasMore = events.length > PAGE_SIZE;
  const lastEvent = page.at(-1);
  const nextCursor =
    hasMore && lastEvent
      ? encodeCursor(lastEvent)
      : null;

  return Response.json({
    activities: page.map(({ rawId, rank, ...event }) => event),
    nextCursor,
    progression: progressionUser
      ? { level: progressionUser.level, rankTitle: progressionUser.rankTitle, currentStreak: progressionUser.currentStreak, longestStreak: progressionUser.longestStreak }
      : null,
  });
}

async function handleGET(request) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to view recent activity." }, { status: 401 });
  }

  const searchParams = new URL(request.url).searchParams;
  if (searchParams.get("view") === "timeline") {
    return handleTimelineGET(userId, searchParams);
  }

  const cutoff = getDeletedTaskCutoff();
  const retainedTasks = await prisma.task.findMany({
    where: {
      userId,
      OR: [{ deletedAt: null }, { deletedAt: { gt: cutoff } }],
    },
    select: { id: true, title: true, createdAt: true },
  });
  const taskTitles = new Map();
  for (const task of retainedTasks) {
    const firstCreatedAt = taskTitles.get(task.title);
    if (!firstCreatedAt || task.createdAt < firstCreatedAt) {
      taskTitles.set(task.title, task.createdAt);
    }
  }

  const legacyTaskActivityFilters = [...taskTitles].map(
    ([taskTitle, createdAt]) => ({
      taskId: null,
      taskTitle,
      createdAt: { gte: createdAt },
    }),
  );
  const activityFilters = [
    ...(retainedTasks.length
      ? [{ taskId: { in: retainedTasks.map(({ id }) => id) } }]
      : []),
    { taskId: null, action: "LEVEL_REACHED" },
    ...legacyTaskActivityFilters,
  ];
  const activities = await prisma.taskActivity.findMany({
    where: {
      userId,
      OR: activityFilters,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 10,
    select: {
      id: true,
      action: true,
      taskTitle: true,
      createdAt: true,
    },
  });

  return Response.json({
    activities: activities.map((activity) => ({
      ...activity,
      createdAt: activity.createdAt.toISOString(),
    })),
  });
}

export const GET = withJsonErrorHandling(handleGET);
