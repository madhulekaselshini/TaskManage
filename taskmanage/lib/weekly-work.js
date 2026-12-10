function parseDateKey(dateKey) {
  if (typeof dateKey !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return null;
  }

  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);

  if (date.toISOString().slice(0, 10) !== dateKey) {
    return null;
  }

  return date;
}

export function addCalendarDays(dateKey, days) {
  const date = parseDateKey(dateKey);
  if (!date || !Number.isInteger(days)) {
    return null;
  }

  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function getMondayDateKey(dateKey) {
  const date = parseDateKey(dateKey);
  if (!date) {
    return null;
  }

  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  return addCalendarDays(dateKey, -daysSinceMonday);
}

function getFormatter(timeZone, includeTime = false) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(includeTime && {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }),
  });
}

function getDateParts(date, formatter) {
  return Object.fromEntries(
    formatter
      .formatToParts(date)
      .filter(({ type }) => type !== "literal")
      .map(({ type, value }) => [type, Number(value)]),
  );
}

export function getLocalDateKey(value, timeZone) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const parts = getDateParts(date, getFormatter(timeZone));
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

function getLocalMidnightAsUtc(dateKey, timeZone, formatter) {
  const localDate = parseDateKey(dateKey);
  const targetTime = localDate.getTime();
  let timestamp = targetTime;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = getDateParts(new Date(timestamp), formatter);
    const representedLocalTime = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    );
    const offset = representedLocalTime - timestamp;
    const nextTimestamp = targetTime - offset;
    if (nextTimestamp === timestamp) {
      break;
    }

    timestamp = nextTimestamp;
  }

  return new Date(timestamp);
}

export function getLocalDateRange(dateKey, timeZone) {
  if (
    !parseDateKey(dateKey) ||
    typeof timeZone !== "string" ||
    !timeZone.trim()
  ) {
    return null;
  }

  let formatter;
  try {
    formatter = getFormatter(timeZone, true);
  } catch (error) {
    if (error instanceof RangeError) {
      return null;
    }

    throw error;
  }

  const nextDate = addCalendarDays(dateKey, 1);
  return {
    dateKey,
    start: getLocalMidnightAsUtc(dateKey, timeZone, formatter),
    end: getLocalMidnightAsUtc(nextDate, timeZone, formatter),
  };
}

export function getLocalWeekRange(weekStart, timeZone) {
  const startDate = parseDateKey(weekStart);
  if (
    !startDate ||
    startDate.getUTCDay() !== 1 ||
    typeof timeZone !== "string" ||
    !timeZone.trim()
  ) {
    return null;
  }

  const weekEnd = addCalendarDays(weekStart, 7);
  const startDateRange = getLocalDateRange(weekStart, timeZone);
  const endDateRange = getLocalDateRange(weekEnd, timeZone);
  if (!startDateRange || !endDateRange) {
    return null;
  }

  return {
    weekStart,
    weekEnd,
    start: startDateRange.start,
    end: endDateRange.start,
  };
}

export function summarizeWeeklyWork(
  weekStart,
  timeZone,
  sessions,
  completions = [],
) {
  const range = getLocalWeekRange(weekStart, timeZone);
  if (!range || !Array.isArray(sessions) || !Array.isArray(completions)) {
    return null;
  }

  const days = Array.from({ length: 7 }, (_, index) => ({
    date: addCalendarDays(weekStart, index),
    sessions: [],
    totalSeconds: 0,
    completionCount: 0,
  }));
  const daysByDate = new Map(days.map((day) => [day.date, day]));

  for (const session of sessions) {
    const dateKey =
      session.source === "MANUAL"
        ? session.manualDate?.slice(0, 10)
        : getLocalDateKey(session.startedAt, timeZone);
    const day = daysByDate.get(dateKey);
    if (!day) {
      continue;
    }

    day.sessions.push(session);
    if (session.isCompleted && Number.isFinite(session.elapsedSeconds)) {
      day.totalSeconds += Math.max(0, session.elapsedSeconds);
    }
  }

  for (const completion of completions) {
    const dateKey = getLocalDateKey(completion, timeZone);
    const day = daysByDate.get(dateKey);
    if (day) {
      day.completionCount += 1;
    }
  }

  for (const day of days) {
    day.sessions.sort(
      (left, right) =>
        new Date(left.startedAt).getTime() - new Date(right.startedAt).getTime(),
    );
  }

  const totalSeconds = days.reduce((total, day) => total + day.totalSeconds, 0);
  const mostProductiveDay =
    totalSeconds === 0
      ? null
      : days.reduce((mostProductive, day) =>
          day.totalSeconds > mostProductive.totalSeconds ? day : mostProductive,
        days[0]);

  return {
    ...range,
    days,
    totalSeconds,
    averageSeconds: Math.round(totalSeconds / (7 * 60)) * 60,
    mostProductiveDay,
  };
}
