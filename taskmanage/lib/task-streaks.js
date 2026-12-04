const streakTimeZone = "Asia/Kolkata";

function getDateKey(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDateKey(dateKey, days) {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function areConsecutiveDates(previousDate, currentDate) {
  return shiftDateKey(previousDate, 1) === currentDate;
}

export function calculateTaskStreaks(tasks, now = new Date()) {
  const completedDays = new Set(
    tasks
      .filter((task) => task.status === "COMPLETED" && task.completedAt)
      .map((task) => getDateKey(new Date(task.completedAt), streakTimeZone)),
  );
  const sortedDates = [...completedDays].sort();
  const today = getDateKey(now, streakTimeZone);
  const yesterday = shiftDateKey(today, -1);
  let currentDate = completedDays.has(today)
    ? today
    : completedDays.has(yesterday)
      ? yesterday
      : null;
  let currentStreak = 0;

  while (currentDate && completedDays.has(currentDate)) {
    currentStreak += 1;
    currentDate = shiftDateKey(currentDate, -1);
  }

  let bestStreak = 0;
  let runningStreak = 0;
  let previousDate = null;

  for (const date of sortedDates) {
    runningStreak =
      previousDate && areConsecutiveDates(previousDate, date)
        ? runningStreak + 1
        : 1;
    bestStreak = Math.max(bestStreak, runningStreak);
    previousDate = date;
  }

  return { currentStreak, bestStreak };
}
