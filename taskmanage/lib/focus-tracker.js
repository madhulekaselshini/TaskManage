import { DEFAULT_TIME_ZONE } from "./time-zone.js";
import { getLocalDateKey, getLocalDateRange } from "./weekly-work.js";

export const MIN_FOCUS_DURATION_MINUTES = 5;
export const MAX_FOCUS_DURATION_MINUTES = 240;
export const MIN_EDIT_FOCUS_MINUTES = 1;

export function validateFocusDuration(value) {
  return (
    Number.isInteger(value) &&
    value >= MIN_FOCUS_DURATION_MINUTES &&
    value <= MAX_FOCUS_DURATION_MINUTES
  );
}

export function getFocusDayRange(now = new Date(), timeZone = DEFAULT_TIME_ZONE) {
  const dateKey = getLocalDateKey(now, timeZone);
  return dateKey ? getFocusDayRangeForDate(dateKey, timeZone) : null;
}

export function getFocusDayRangeForDate(dateKey, timeZone = DEFAULT_TIME_ZONE) {
  return getLocalDateRange(dateKey, timeZone);
}

export function validateManualFocusDate(
  dateKey,
  now = new Date(),
  timeZone = DEFAULT_TIME_ZONE,
) {
  const dayRange = getFocusDayRangeForDate(dateKey, timeZone);
  if (!dayRange) {
    return { error: "Enter a valid work date." };
  }
  if (dayRange.dateKey > getFocusDayRange(now, timeZone).dateKey) {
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

function normalizeOptionalLinkId(value, label) {
  if (value === null || value === "") {
    return { value: null };
  }
  if (typeof value !== "string" || !value.trim() || value.length > 64) {
    return { error: `Choose a valid ${label}.` };
  }
  return { value: value.trim() };
}

export function validateFocusAction(
  input,
  timeZone = DEFAULT_TIME_ZONE,
  now = new Date(),
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Focus tracker data must be an object." };
  }

  const { action } = input;
  const fieldsByAction = {
    start: ["action", "durationMinutes", "taskId", "projectId"],
    "set-preference": ["action", "durationMinutes"],
    "add-manual-block": ["action", "date", "durationMinutes", "taskId", "projectId"],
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
    action !== "add-manual-block" &&
    allowedFields.includes("durationMinutes") &&
    !validateFocusDuration(input.durationMinutes)
  ) {
    return {
      error: `Choose a duration between ${MIN_FOCUS_DURATION_MINUTES} and ${MAX_FOCUS_DURATION_MINUTES} minutes.`,
    };
  }
  if (
    action === "add-manual-block" &&
    Object.hasOwn(input, "durationMinutes") &&
    input.durationMinutes !== undefined &&
    input.durationMinutes !== null &&
    !validateFocusDuration(input.durationMinutes)
  ) {
    return {
      error: `Choose a duration between ${MIN_FOCUS_DURATION_MINUTES} and ${MAX_FOCUS_DURATION_MINUTES} minutes.`,
    };
  }

  const normalized = { ...input };
  if (Object.hasOwn(input, "taskId")) {
    const taskId = normalizeOptionalLinkId(input.taskId, "task");
    if (taskId.error) return taskId;
    normalized.taskId = taskId.value;
  }
  if (Object.hasOwn(input, "projectId")) {
    const projectId = normalizeOptionalLinkId(input.projectId, "project");
    if (projectId.error) return projectId;
    normalized.projectId = projectId.value;
  }

  if (action === "add-manual-block") {
    const dateValidation = validateManualFocusDate(input.date, now, timeZone);
    if (dateValidation.error) {
      return dateValidation;
    }

    return {
      data: {
        ...normalized,
        action,
        date: input.date,
        ...dateValidation.data,
      },
    };
  }

  return { data: normalized };
}

const patchAllowedFields = new Set([
  "isCompleted",
  "durationMinutes",
  "manualDate",
  "taskId",
  "projectId",
]);

export function validateFocusSessionPatch(
  input,
  session,
  timeZone = DEFAULT_TIME_ZONE,
  now = new Date(),
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Focus session update must be an object." };
  }

  const keys = Object.keys(input);
  if (keys.length === 0) {
    return { error: "Provide at least one field to update." };
  }
  if (keys.some((key) => !patchAllowedFields.has(key))) {
    return { error: "Focus session update contains unsupported fields." };
  }

  const data = {};

  if (Object.hasOwn(input, "isCompleted")) {
    if (typeof input.isCompleted !== "boolean") {
      return { error: "Provide a valid completion status." };
    }
    if (session.status !== "FINISHED") {
      return { error: "Only finished focus sessions can be marked complete." };
    }
    data.isCompleted = input.isCompleted;
  }

  if (Object.hasOwn(input, "durationMinutes")) {
    if (session.status !== "FINISHED") {
      return { error: "Only finished focus sessions can have their duration edited." };
    }
    const minutes = input.durationMinutes;
    const minMinutes =
      session.source === "MANUAL"
        ? MIN_FOCUS_DURATION_MINUTES
        : MIN_EDIT_FOCUS_MINUTES;
    if (
      !Number.isInteger(minutes) ||
      minutes < minMinutes ||
      minutes > MAX_FOCUS_DURATION_MINUTES
    ) {
      return {
        error: `Choose a duration between ${minMinutes} and ${MAX_FOCUS_DURATION_MINUTES} minutes.`,
      };
    }

    data.elapsedSeconds = minutes * 60;
    if (session.source === "MANUAL") {
      data.plannedDurationMinutes = minutes;
    } else {
      data.plannedDurationMinutes = Math.max(
        MIN_FOCUS_DURATION_MINUTES,
        Math.max(session.plannedDurationMinutes, minutes),
      );
    }
  }

  if (Object.hasOwn(input, "manualDate")) {
    if (session.source !== "MANUAL") {
      return { error: "Only manually recorded focus blocks can change work date." };
    }
    const dateValidation = validateManualFocusDate(input.manualDate, now, timeZone);
    if (dateValidation.error) {
      return dateValidation;
    }
    data.manualDate = dateValidation.data.manualDate;
  }

  if (Object.hasOwn(input, "taskId")) {
    const taskId = normalizeOptionalLinkId(input.taskId, "task");
    if (taskId.error) return taskId;
    data.taskId = taskId.value;
  }

  if (Object.hasOwn(input, "projectId")) {
    const projectId = normalizeOptionalLinkId(input.projectId, "project");
    if (projectId.error) return projectId;
    data.projectId = projectId.value;
  }

  return { data };
}
