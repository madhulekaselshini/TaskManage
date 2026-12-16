import { getLocalDateKey } from "@/lib/weekly-work";

function streakStats(dateValues, todayKey) {
  const dates = [
    ...new Set(
      dateValues.map((value) =>
        typeof value === "string"
          ? value.slice(0, 10)
          : value.toISOString().slice(0, 10),
      ),
    ),
  ].sort();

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

/**
 * Record task completion dates for analytics and daily streak calculations.
 */
export async function awardTaskCompletion(
  transaction,
  { userId, task, timeZone, completedAt = new Date() },
) {
  return awardTaskCompletions(transaction, {
    userId,
    tasks: [task],
    timeZone,
    completedAt,
  });
}

export async function awardTaskCompletions(
  transaction,
  { userId, tasks, timeZone, completedAt = new Date() },
) {
  if (!tasks.length) return null;
  const completionDateKey = getLocalDateKey(completedAt, timeZone);
  const logDate = new Date(`${completionDateKey}T00:00:00.000Z`);
  for (const task of tasks) {
    await transaction.taskCompletionLog.create({
      data: {
        taskId: task.id,
        taskTitle: task.title,
        completedAt,
        completionDate: logDate,
        baseXp: 0,
        streakMultiplier: 1,
        xpAwarded: 0,
        userId,
      },
    });
  }
  await refreshProgression(transaction, userId, timeZone);
  return null;
}

export async function reverseTaskCompletion(
  transaction,
  { userId, taskId, timeZone },
) {
  const log = await transaction.taskCompletionLog.findFirst({
    where: { userId, taskId, reversedAt: null },
    orderBy: { completedAt: "desc" },
  });
  if (log) {
    await transaction.taskCompletionLog.update({
      where: { id: log.id },
      data: { reversedAt: new Date() },
    });
  }
  await refreshProgression(transaction, userId, timeZone);
  return null;
}

export async function evaluateProjectCompletion() {
  return null;
}

export async function refreshProgression(transaction, userId, timeZone) {
  const logs = await transaction.taskCompletionLog.findMany({
    where: { userId, reversedAt: null },
    select: { completionDate: true },
  });
  const today = getLocalDateKey(new Date(), timeZone);
  const streak = streakStats(
    logs.map((log) => log.completionDate),
    today,
  );
  await transaction.user.update({
    where: { id: userId },
    data: {
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
    },
  });
  return null;
}
