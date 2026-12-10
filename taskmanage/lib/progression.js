import { getLocalDateKey } from "@/lib/weekly-work";
import { calculateProjectProgress } from "@/lib/project-goals";

export const achievementCatalog = [
  { key: "first_task", title: "First Steps", rewardXp: 25, hint: "Complete your first task." },
  { key: "streak_7", title: "One Week Strong", rewardXp: 75, hint: "Complete tasks on 7 consecutive days." },
  { key: "streak_30", title: "Monthly Momentum", rewardXp: 200, hint: "Reach a 30-day completion streak." },
  { key: "streak_100", title: "Century Streak", rewardXp: 500, hint: "Reach a 100-day completion streak." },
  { key: "focus_10h", title: "Deep Work", rewardXp: 75, hint: "Log 10 hours of completed Focus time." },
  { key: "focus_50h", title: "Focus Master", rewardXp: 200, hint: "Log 50 hours of completed Focus time." },
  { key: "focus_100h", title: "Unshakable Focus", rewardXp: 500, hint: "Log 100 hours of completed Focus time." },
  { key: "first_goal", title: "Goal Setter", rewardXp: 50, hint: "Create and achieve your first goal." },
  { key: "first_project", title: "Project Finisher", rewardXp: 75, hint: "Complete your first project." },
  { key: "first_challenge", title: "Challenge Accepted", rewardXp: 100, hint: "Complete your first challenge." },
  { key: "task_100", title: "Task Centurion", rewardXp: 250, hint: "Complete 100 tasks." },
  { key: "level_5", title: "Rising Star", rewardXp: 100, hint: "Reach level 5." },
];

export function getLevelForXp(totalXp) {
  let level = 1;
  while (totalXp >= 100 * level * (level + 1) / 2) level += 1;
  return level;
}

export function getRankTitle(level) {
  if (level >= 75) return "Legend";
  if (level >= 50) return "Champion";
  if (level >= 35) return "Master";
  if (level >= 20) return "Expert";
  if (level >= 10) return "Achiever";
  if (level >= 5) return "Apprentice";
  return "Novice";
}

function streakStats(dateValues, todayKey) {
  const dates = [...new Set(dateValues.map((value) => typeof value === "string" ? value.slice(0, 10) : value.toISOString().slice(0, 10)))].sort();
  let longestStreak = 0;
  let run = 0;
  let previous = null;
  for (const date of dates) {
    const current = new Date(`${date}T12:00:00.000Z`).getTime();
    run = previous !== null && current - previous === 86_400_000 ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
    previous = current;
  }
  let currentStreak = 0;
  const latest = dates.at(-1);
  const yesterday = new Date(`${todayKey}T12:00:00.000Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  if (latest === todayKey || latest === yesterday.toISOString().slice(0, 10)) {
    let expected = latest;
    for (let index = dates.length - 1; index >= 0; index -= 1) {
      if (dates[index] !== expected) break;
      currentStreak += 1;
      const previousDate = new Date(`${expected}T12:00:00.000Z`);
      previousDate.setUTCDate(previousDate.getUTCDate() - 1);
      expected = previousDate.toISOString().slice(0, 10);
    }
  }
  return { currentStreak, longestStreak };
}

function taskBaseXp(task) {
  const values = { EASY: 10, MEDIUM: 20, HARD: 30, LOW: 10, HIGH: 30 };
  return values[task.difficulty] ?? values[task.priority] ?? 20;
}

export async function awardTaskCompletion(transaction, { userId, task, timeZone, completedAt = new Date() }) {
  return awardTaskCompletions(transaction, { userId, tasks: [task], timeZone, completedAt });
}

export async function awardTaskCompletions(transaction, { userId, tasks, timeZone, completedAt = new Date() }) {
  if (!tasks.length) return null;
  const completionDateKey = getLocalDateKey(completedAt, timeZone);
  const logs = await transaction.taskCompletionLog.findMany({
    where: { userId, reversedAt: null },
    select: { completionDate: true },
  });
  const before = streakStats(logs.map((log) => log.completionDate), completionDateKey);
  const streakMultiplier = 1 + Math.min(before.currentStreak, 10) * 0.05;
  const logDate = new Date(`${completionDateKey}T00:00:00.000Z`);
  let xpDelta = 0;
  for (const task of tasks) {
    const baseXp = taskBaseXp(task);
    const xpAwarded = Math.round(baseXp * streakMultiplier);
    xpDelta += xpAwarded;
    await transaction.taskCompletionLog.create({
      data: { taskId: task.id, taskTitle: task.title, completedAt, completionDate: logDate, baseXp, streakMultiplier, xpAwarded, userId },
    });
  }
  return refreshProgression(transaction, userId, timeZone, { xpDelta });
}

export async function reverseTaskCompletion(transaction, { userId, taskId, timeZone }) {
  const log = await transaction.taskCompletionLog.findFirst({
    where: { userId, taskId, reversedAt: null },
    orderBy: { completedAt: "desc" },
  });
  if (!log) return refreshProgression(transaction, userId, timeZone, { xpDelta: 0 });
  await transaction.taskCompletionLog.update({ where: { id: log.id }, data: { reversedAt: new Date() } });
  return refreshProgression(transaction, userId, timeZone, { xpDelta: -log.xpAwarded });
}

export async function evaluateProjectCompletion(transaction, { userId, projectIds, timeZone }) {
  const ids = [...new Set((projectIds || []).filter(Boolean))];
  if (!ids.length) return null;
  const projects = await transaction.project.findMany({
    where: { userId, id: { in: ids } },
    select: {
      id: true, kind: true, targetCompletionPct: true,
      completionXpAwarded: true, completionXp: true,
      tasks: { select: { status: true, difficulty: true, deletedAt: true } },
    },
  });
  let changed = false;
  let xpDelta = 0;
  for (const project of projects) {
    const meetsTarget = calculateProjectProgress(project, project.tasks).meetsTarget;
    if (meetsTarget && !project.completionXpAwarded) {
      const xp = project.kind === "CHALLENGE" ? 150 : 100;
      await transaction.project.update({ where: { id: project.id }, data: { completionXpAwarded: true, completionXp: xp } });
      xpDelta += xp;
      changed = true;
    } else if (!meetsTarget && project.completionXpAwarded) {
      await transaction.project.update({ where: { id: project.id }, data: { completionXpAwarded: false, completionXp: 0 } });
      xpDelta -= project.completionXp;
      changed = true;
    }
  }
  return changed ? refreshProgression(transaction, userId, timeZone, { xpDelta }) : null;
}

export async function refreshProgression(transaction, userId, timeZone, { xpDelta = 0 } = {}) {
  const [logs, focus, projects, goals, priorAchievements, user] = await Promise.all([
    transaction.taskCompletionLog.findMany({ where: { userId }, select: { completionDate: true, reversedAt: true } }),
    transaction.focusSession.aggregate({ where: { userId, status: "FINISHED", isCompleted: true }, _sum: { elapsedSeconds: true, xpAwarded: true } }),
    transaction.project.findMany({ where: { userId }, select: { kind: true, completionXpAwarded: true, completionXp: true } }),
    transaction.goal.count({ where: { userId, status: "ACHIEVED" } }),
    transaction.userAchievement.findMany({ where: { userId }, select: { achievementKey: true } }),
    transaction.user.findUnique({ where: { id: userId }, select: { totalXp: true, level: true } }),
  ]);
  const activeDates = logs.filter((log) => !log.reversedAt).map((log) => log.completionDate);
  const today = getLocalDateKey(new Date(), timeZone);
  const streak = streakStats(activeDates, today);
  const taskXp = await transaction.taskCompletionLog.aggregate({ where: { userId, reversedAt: null }, _sum: { xpAwarded: true } });
  const projectXp = projects.reduce((sum, project) => sum + (project.completionXpAwarded ? project.completionXp : 0), 0);
  const achievementXp = await transaction.userAchievement.aggregate({ where: { userId }, _sum: { rewardXp: true } });
  const totalXp = (taskXp._sum.xpAwarded || 0) + (focus._sum.xpAwarded || 0) + projectXp + (achievementXp._sum.rewardXp || 0);
  let level = getLevelForXp(totalXp);
  const completedCount = logs.length;
  const focusedSeconds = focus._sum.elapsedSeconds || 0;
  const completedProjects = projects.filter((project) => project.completionXpAwarded);
  const unlocked = new Set(priorAchievements.map((entry) => entry.achievementKey));
  const conditions = {
    first_task: completedCount >= 1,
    streak_7: streak.longestStreak >= 7,
    streak_30: streak.longestStreak >= 30,
    streak_100: streak.longestStreak >= 100,
    focus_10h: focusedSeconds >= 36_000,
    focus_50h: focusedSeconds >= 180_000,
    focus_100h: focusedSeconds >= 360_000,
    first_goal: goals > 0,
    first_project: completedProjects.some((project) => project.kind === "PROJECT"),
    first_challenge: completedProjects.some((project) => project.kind === "CHALLENGE"),
    task_100: completedCount >= 100,
    level_5: level >= 5,
  };
  let newlyUnlocked = achievementCatalog.filter((achievement) => conditions[achievement.key] && !unlocked.has(achievement.key));
  if (newlyUnlocked.length) {
    await transaction.userAchievement.createMany({
      data: newlyUnlocked.map((achievement) => ({ userId, achievementKey: achievement.key, rewardXp: achievement.rewardXp })),
      skipDuplicates: true,
    });
  }
  let newAchievementXp = newlyUnlocked.reduce((sum, achievement) => sum + achievement.rewardXp, 0);
  let finalXp = totalXp + newAchievementXp;
  level = getLevelForXp(finalXp);
  const levelAchievement = achievementCatalog.find((achievement) => achievement.key === "level_5");
  if (level >= 5 && !unlocked.has("level_5") && !newlyUnlocked.some((achievement) => achievement.key === "level_5")) {
    await transaction.userAchievement.create({
      data: { userId, achievementKey: "level_5", rewardXp: levelAchievement.rewardXp },
    });
    newlyUnlocked = [...newlyUnlocked, levelAchievement];
    newAchievementXp += levelAchievement.rewardXp;
    finalXp += levelAchievement.rewardXp;
    level = getLevelForXp(finalXp);
  }
  const rankTitle = getRankTitle(level);
  await transaction.user.update({
    where: { id: userId },
    data: {
      totalXp: finalXp,
      level,
      rankTitle,
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
    },
  });
  const previousLevel = user?.level || 1;
  for (let reachedLevel = previousLevel + 1; reachedLevel <= level; reachedLevel += 1) {
    await transaction.taskActivity.create({
      data: {
        action: "LEVEL_REACHED",
        taskTitle: `Level ${reachedLevel} · ${getRankTitle(reachedLevel)}`,
        userId,
      },
    });
  }
  return {
    xpDelta: xpDelta + newAchievementXp,
    totalXp: finalXp,
    levelBefore: previousLevel,
    level,
    rankTitle,
    levelUp: level > previousLevel,
    newAchievements: newlyUnlocked,
  };
}
