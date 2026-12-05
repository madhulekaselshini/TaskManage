const focusTimeZone = "Asia/Kolkata";
const focusUtcOffsetMinutes = 330;
export const MIN_FOCUS_DURATION_MINUTES = 5;
export const MAX_FOCUS_DURATION_MINUTES = 240;

export function validateFocusDuration(value) {
  return (
    Number.isInteger(value) &&
    value >= MIN_FOCUS_DURATION_MINUTES &&
    value <= MAX_FOCUS_DURATION_MINUTES
  );
}

export function getFocusDayRange(now = new Date()) {
  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: focusTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const parts = Object.fromEntries(
    dateParts.map(({ type, value }) => [type, value]),
  );
  const dateKey = `${parts.year}-${parts.month}-${parts.day}`;
  return getFocusDayRangeForDate(dateKey);
}

export function getFocusDayRangeForDate(dateKey) {
  if (typeof dateKey !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return null;
  }

  const [year, month, day] = dateKey.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(utcDate.getTime()) ||
    utcDate.toISOString().slice(0, 10) !== dateKey
  ) {
    return null;
  }

  const start = new Date(
    Date.UTC(year, month - 1, day) - focusUtcOffsetMinutes * 60 * 1000,
  );

  return {
    dateKey,
    start,
    end: new Date(start.getTime() + 24 * 60 * 60 * 1000),
  };
}

export function validateManualFocusDate(dateKey, now = new Date()) {
  const dayRange = getFocusDayRangeForDate(dateKey);
  if (!dayRange) {
    return { error: "Enter a valid work date." };
  }
  if (dayRange.dateKey > getFocusDayRange(now).dateKey) {
    return { error: "A manual session cannot be dated in the future." };
  }

  return {
    data: {
      manualDate: new Date(`${dayRange.dateKey}T00:00:00.000Z`),
    },
  };
}

export function getElapsedFocusSeconds(session, now = new Date()) {
  const activeSeconds =
    session.status === "RUNNING" && session.activeSegmentStartedAt
      ? Math.max(
          0,
          Math.floor(
            (now.getTime() - new Date(session.activeSegmentStartedAt).getTime()) /
              1000,
          ),
        )
      : 0;
  const plannedSeconds = session.plannedDurationMinutes * 60;

  return Math.min(
    plannedSeconds,
    Math.max(0, session.elapsedSeconds + activeSeconds),
  );
}

export function hasFocusSessionExpired(session, now = new Date()) {
  return (
    session.status === "RUNNING" &&
    Boolean(session.activeSegmentStartedAt) &&
    getElapsedFocusSeconds(session, now) >= session.plannedDurationMinutes * 60
  );
}

export function getFocusSessionEndTime(session) {
  if (!session.activeSegmentStartedAt) {
    return null;
  }

  const remainingSeconds = Math.max(
    0,
    session.plannedDurationMinutes * 60 - session.elapsedSeconds,
  );

  return new Date(
    new Date(session.activeSegmentStartedAt).getTime() +
      remainingSeconds * 1000,
  );
}

export function validateFocusAction(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Focus tracker data must be an object." };
  }

  const { action } = input;
  const fieldsByAction = {
    start: ["action", "durationMinutes"],
    "set-preference": ["action", "durationMinutes"],
    "add-manual-block": ["action", "date"],
    pause: ["action"],
    resume: ["action"],
    end: ["action"],
  };
  const allowedFields = fieldsByAction[action];

  if (!Object.hasOwn(fieldsByAction, action)) {
    return { error: "Choose a valid focus tracker action." };
  }
  if (Object.keys(input).some((key) => !allowedFields.includes(key))) {
    return { error: "Focus tracker data contains unsupported fields." };
  }
  if (
    allowedFields.includes("durationMinutes") &&
    !validateFocusDuration(input.durationMinutes)
  ) {
    return {
      error: `Choose a duration between ${MIN_FOCUS_DURATION_MINUTES} and ${MAX_FOCUS_DURATION_MINUTES} minutes.`,
    };
  }

  if (action === "add-manual-block") {
    const dateValidation = validateManualFocusDate(input.date);
    if (dateValidation.error) {
      return dateValidation;
    }

    return { data: { action, date: input.date, ...dateValidation.data } };
  }

  return { data: input };
}
