const taskStatuses = new Set(["PENDING", "IN_PROGRESS", "COMPLETED"]);
const taskPriorities = new Set(["LOW", "MEDIUM", "HIGH"]);
const taskFrequencies = new Set(["NONE", "DAILY", "WEEKLY", "MONTHLY", "CUSTOM"]);
const taskDifficulties = new Set(["EASY", "MEDIUM", "HARD"]);
const allowedFields = new Set([
  "title",
  "description",
  "status",
  "priority",
  "frequency",
  "recurrenceWeekdays",
  "dueDate",
  "archived",
  "difficulty",
  "targetValue",
  "unit",
  "note",
  "mood",
  "projectId",
  "goalId",
]);

function normalizeOptionalId(value, label) {
  if (value === null || value === "") {
    return { value: null };
  }
  if (typeof value !== "string" || value.trim().length === 0 || value.length > 64) {
    return { error: `Choose a valid ${label}.` };
  }
  return { value: value.trim() };
}

function normalizeWeekdays(value) {
  if (!Array.isArray(value)) {
    return { error: "Choose at least one weekday for a custom schedule." };
  }
  const unique = new Set();
  for (const day of value) {
    if (!Number.isInteger(day) || day < 0 || day > 6) {
      return { error: "Weekdays must be integers from 0 (Sunday) to 6 (Saturday)." };
    }
    unique.add(day);
  }
  return { value: [...unique].sort((a, b) => a - b) };
}

export function validateTaskInput(input, { partial = false } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Task data must be an object." };
  }

  const keys = Object.keys(input);
  if (keys.some((key) => !allowedFields.has(key))) {
    return { error: "Task data contains unsupported fields." };
  }
  if (partial && keys.length === 0) {
    return { error: "Provide at least one field to update." };
  }

  const data = {};

  if (!partial || Object.hasOwn(input, "title")) {
    if (typeof input.title !== "string") {
      return { error: "Task title must be text." };
    }

    const title = input.title.trim();
    if (!title || title.length > 120) {
      return { error: "Task title must be between 1 and 120 characters." };
    }

    data.title = title;
  }

  if (!partial || Object.hasOwn(input, "description")) {
    const description = input.description ?? "";
    if (typeof description !== "string" || description.length > 1000) {
      return { error: "Task description must be text of at most 1000 characters." };
    }

    data.description = description.trim() || null;
  }

  if (!partial || Object.hasOwn(input, "status")) {
    const status = Object.hasOwn(input, "status")
      ? input.status
      : "PENDING";
    if (!taskStatuses.has(status)) {
      return { error: "Choose a valid task status." };
    }

    data.status = status;
  }

  if (!partial || Object.hasOwn(input, "priority")) {
    const priority = Object.hasOwn(input, "priority")
      ? input.priority
      : "MEDIUM";
    if (!taskPriorities.has(priority)) {
      return { error: "Choose a valid task priority." };
    }

    data.priority = priority;
  }

  if (!partial || Object.hasOwn(input, "frequency")) {
    const frequency = Object.hasOwn(input, "frequency")
      ? input.frequency
      : "NONE";
    if (!taskFrequencies.has(frequency)) {
      return { error: "Choose a valid task frequency." };
    }

    data.frequency = frequency;
  }

  if (Object.hasOwn(input, "recurrenceWeekdays") || (!partial && data.frequency === "CUSTOM")) {
    const weekdayResult = normalizeWeekdays(input.recurrenceWeekdays ?? []);
    if (weekdayResult.error) {
      return { error: weekdayResult.error };
    }
    data.recurrenceWeekdays = weekdayResult.value;
  } else if (!partial) {
    data.recurrenceWeekdays = [];
  }

  if (Object.hasOwn(data, "frequency") && data.frequency !== "CUSTOM") {
    data.recurrenceWeekdays = [];
  }

  if (!partial && data.frequency === "CUSTOM" && data.recurrenceWeekdays.length === 0) {
    return { error: "Select at least one weekday for a custom repeating task." };
  }

  if (!partial || Object.hasOwn(input, "dueDate")) {
    const dueDate = Object.hasOwn(input, "dueDate") ? input.dueDate : null;
    if (dueDate === null || dueDate === "") {
      data.dueDate = null;
    } else if (typeof dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      const parsedDate = new Date(`${dueDate}T00:00:00.000Z`);
      if (
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== dueDate
      ) {
        return { error: "Enter a valid due date." };
      }

      data.dueDate = parsedDate;
    } else {
      return { error: "Enter a valid due date." };
    }
  }

  if (Object.hasOwn(input, "archived")) {
    if (typeof input.archived !== "boolean") {
      return { error: "Archived status must be true or false." };
    }
    data.archived = input.archived;
  }

  if (Object.hasOwn(input, "difficulty")) {
    const difficulty = input.difficulty === "" ? null : input.difficulty;
    if (difficulty !== null && !taskDifficulties.has(difficulty)) {
      return { error: "Choose a valid difficulty (Easy, Medium, or Hard)." };
    }
    data.difficulty = difficulty;
  }

  if (Object.hasOwn(input, "targetValue")) {
    const rawTarget = input.targetValue;
    if (rawTarget === null || rawTarget === "") {
      data.targetValue = null;
    } else {
      const parsed = typeof rawTarget === "number" ? rawTarget : Number(rawTarget);
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 1_000_000) {
        return { error: "Target value must be a positive number." };
      }
      data.targetValue = Math.round(parsed * 100) / 100;
    }
  }

  if (Object.hasOwn(input, "unit")) {
    const unit = input.unit ?? "";
    if (typeof unit !== "string" || unit.length > 40) {
      return { error: "Target unit must be text of at most 40 characters." };
    }
    data.unit = unit.trim() || null;
  }

  if (Object.hasOwn(input, "note")) {
    const note = input.note ?? "";
    if (typeof note !== "string" || note.length > 1000) {
      return { error: "Completion note must be text of at most 1000 characters." };
    }
    data.note = note.trim() || null;
  }

  if (Object.hasOwn(input, "mood")) {
    const rawMood = input.mood;
    if (rawMood === null || rawMood === "") {
      data.mood = null;
    } else {
      const parsedMood = typeof rawMood === "number" ? rawMood : Number(rawMood);
      if (!Number.isInteger(parsedMood) || parsedMood < 1 || parsedMood > 5) {
        return { error: "Mood rating must be a whole number from 1 to 5." };
      }
      data.mood = parsedMood;
    }
  }

  if (Object.hasOwn(input, "projectId")) {
    const result = normalizeOptionalId(input.projectId, "project");
    if (result.error) {
      return { error: result.error };
    }
    data.projectId = result.value;
  }

  if (Object.hasOwn(input, "goalId")) {
    const result = normalizeOptionalId(input.goalId, "goal");
    if (result.error) {
      return { error: result.error };
    }
    data.goalId = result.value;
  }

  return { data };
}
