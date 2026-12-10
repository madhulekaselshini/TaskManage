import { prisma } from "@/lib/prisma";
import { getTaskUserId } from "@/lib/task-api";
import { getLevelForXp, getRankTitle, achievementCatalog, refreshProgression } from "@/lib/progression";
import { withJsonErrorHandling } from "@/lib/api-route";
import { getUserTimeZone } from "@/lib/user-time-zone";

async function handleGET() {
  const userId = await getTaskUserId();
  if (!userId) return Response.json({ error: "Sign in to view progression." }, { status: 401 });
  const timeZone = await getUserTimeZone(userId);
  await prisma.$transaction((transaction) => refreshProgression(transaction, userId, timeZone));
  const [user, taskCount, focus, achievedGoals, projects] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        totalXp: true, level: true, rankTitle: true, currentStreak: true, longestStreak: true,
        achievements: { select: { achievementKey: true, unlockedAt: true, rewardXp: true } },
      },
    }),
    prisma.taskCompletionLog.count({ where: { userId } }),
    prisma.focusSession.aggregate({ where: { userId, status: "FINISHED", isCompleted: true }, _sum: { elapsedSeconds: true } }),
    prisma.goal.count({ where: { userId, status: "ACHIEVED" } }),
    prisma.project.findMany({ where: { userId }, select: { kind: true, completionXpAwarded: true } }),
  ]);
  if (!user) return Response.json({ error: "Progression profile not found." }, { status: 404 });

  const projectCount = projects.filter((project) => project.completionXpAwarded && project.kind === "PROJECT").length;
  const challengeCount = projects.filter((project) => project.completionXpAwarded && project.kind === "CHALLENGE").length;
  const focusSeconds = focus._sum.elapsedSeconds || 0;
  const progressValues = {
    first_task: [taskCount, 1], streak_7: [user.longestStreak, 7], streak_30: [user.longestStreak, 30],
    streak_100: [user.longestStreak, 100], focus_10h: [focusSeconds, 36_000], focus_50h: [focusSeconds, 180_000],
    focus_100h: [focusSeconds, 360_000], first_goal: [achievedGoals, 1], first_project: [projectCount, 1],
    first_challenge: [challengeCount, 1], task_100: [taskCount, 100], level_5: [user.level, 5],
  };
  const unlocked = new Map(user.achievements.map((achievement) => [achievement.achievementKey, achievement]));
  const achievements = achievementCatalog.map((achievement) => {
    const [progress, target] = progressValues[achievement.key];
    const unlock = unlocked.get(achievement.key);
    return {
      ...achievement,
      progress: Math.min(progress, target),
      target,
      unlockedAt: unlock?.unlockedAt.toISOString() ?? null,
      unlocked: Boolean(unlock),
    };
  });
  const level = getLevelForXp(user.totalXp);
  const currentLevelXp = 100 * (level - 1) * level / 2;
  const nextLevelXp = 100 * level * (level + 1) / 2;
  return Response.json({
    progression: {
      totalXp: user.totalXp,
      level,
      rankTitle: getRankTitle(level),
      currentLevelXp,
      nextLevelXp,
      xpIntoLevel: Math.max(0, user.totalXp - currentLevelXp),
      xpForNextLevel: nextLevelXp - currentLevelXp,
      currentStreak: user.currentStreak,
      longestStreak: user.longestStreak,
      achievements,
    },
  });
}

export const GET = withJsonErrorHandling(handleGET);
