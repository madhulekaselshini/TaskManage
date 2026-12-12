import { isValidTimeZone } from "./time-zone.js";

const taskStatuses = new Set(["PENDING", "IN_PROGRESS", "COMPLETED"]);
const taskPriorities = new Set(["LOW", "MEDIUM", "HIGH"]);
const taskFrequencies = new Set(["NONE", "DAILY", "WEEKLY", "MONTHLY", "CUSTOM"]);
const taskDifficulties = new Set(["EASY", "MEDIUM", "HARD"]);
const projectKinds = new Set(["PROJECT", "CHALLENGE"]);
const goalStatuses = new Set(["ACTIVE", "ACHIEVED", "PAUSED"]);
const focusStatuses = new Set(["RUNNING", "PAUSED", "FINISHED"]);
const focusSources = new Set(["TIMER", "MANUAL"]);
const activityActions = new Set([
  "TASK_CREATED",
  "TASK_UPDATED",
  "TASK_COMPLETED",
  "TASK_REOPENED",
  "TASK_RESTORED",
  "TASK_ARCHIVED",
  "TASK_UNARCHIVED",
  "TASK_DELETED",
  "NEXT_OCCURRENCE_CREATED",
  "LEVEL_REACHED",
]);
const avatarColors = new Set(["blue", "green", "violet", "amber", "rose", "slate"]);
const maximumRecords = 20_000;

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isString(value, maximum = 5000, allowEmpty = true) {
  return (
    typeof value === "string" &&
    value.length <= maximum &&
    (allowEmpty || value.trim().length > 0)
  );
}

function isId(value) {
  return isString(value, 128, false);
}

function isDateTime(value, nullable = false) {
  return (
    (nullable && value === null) ||
    (typeof value === "string" &&
      /^\d{4}-\d{2}-\d{2}T/.test(value) &&
      !Number.isNaN(new Date(value).getTime()))
  );
}

function isDateOnly(value, nullable = false) {
  if (nullable && value === null) {
    return true;
  }
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isNullableString(value, maximum = 128) {
  return value === null || isString(value, maximum);
}

function isNullableId(value) {
  return value === null || isId(value);
}

function isIntegerInRange(value, minimum, maximum) {
  return Number.isInteger(value) && value >= minimum && value <= maximum;
}

function hasUniqueIds(records) {
  const ids = new Set();
  for (const record of records) {
    if (!isObject(record) || !isId(record.id) || ids.has(record.id)) {
      return false;
    }
    ids.add(record.id);
  }
  return true;
}

function validateProfile(profile) {
  return (
    isObject(profile) &&
    isNullableString(profile.name, 120) &&
    isValidTimeZone(profile.timeZone) &&
    (profile.preferredFocusDurationMinutes === null ||
      isIntegerInRange(profile.preferredFocusDurationMinutes, 5, 240)) &&
    avatarColors.has(profile.avatarColor) &&
    typeof profile.onboardingCompleted === "boolean"
  );
}

function validateTask(task) {
  return (
    isId(task.id) &&
    isString(task.title, 120, false) &&
    isNullableString(task.description, 1000) &&
    taskStatuses.has(task.status) &&
    taskPriorities.has(task.priority) &&
    taskFrequencies.has(task.frequency) &&
    Array.isArray(task.recurrenceWeekdays) &&
    task.recurrenceWeekdays.every((day) => isIntegerInRange(day, 0, 6)) &&
    new Set(task.recurrenceWeekdays).size === task.recurrenceWeekdays.length &&
    (task.frequency !== "CUSTOM" || task.recurrenceWeekdays.length > 0) &&
    isNullableId(task.recurrenceParentId) &&
    isDateOnly(task.dueDate, true) &&
    isDateOnly(task.reminderSentFor, true) &&
    (task.emailReminderSentFor === undefined ||
      isDateOnly(task.emailReminderSentFor, true)) &&
    isDateTime(task.completedAt, true) &&
    task.archived !== undefined &&
    typeof task.archived === "boolean" &&
    (task.difficulty === null || taskDifficulties.has(task.difficulty)) &&
    (task.targetValue === null ||
      (typeof task.targetValue === "number" &&
        Number.isFinite(task.targetValue) &&
        task.targetValue > 0 &&
        task.targetValue <= 1_000_000)) &&
    isNullableString(task.unit, 40) &&
    isNullableString(task.note, 1000) &&
    (task.mood === null || isIntegerInRange(task.mood, 1, 5)) &&
    isNullableId(task.projectId) &&
    isNullableId(task.goalId) &&
    isDateTime(task.deletedAt, true) &&
    isDateTime(task.createdAt) &&
    isDateTime(task.updatedAt)
  );
}

function validateProject(project) {
  return (
    isId(project.id) &&
    isString(project.title, 120, false) &&
    isNullableString(project.description, 1000) &&
    projectKinds.has(project.kind) &&
    isDateOnly(project.startDate, true) &&
    isDateOnly(project.endDate, true) &&
    isIntegerInRange(project.targetCompletionPct, 1, 100) &&
    isString(project.color, 40, false) &&
    isString(project.icon, 40, false) &&
    typeof project.archived === "boolean" &&
    typeof project.completionXpAwarded === "boolean" &&
    isIntegerInRange(project.completionXp, 0, 10_000_000) &&
    isNullableId(project.goalId) &&
    isDateTime(project.createdAt) &&
    isDateTime(project.updatedAt)
  );
}

function validateGoal(goal) {
  return (
    isId(goal.id) &&
    isString(goal.title, 120, false) &&
    isNullableString(goal.outcomeDescription, 1000) &&
    isDateOnly(goal.targetDate, true) &&
    goalStatuses.has(goal.status) &&
    isString(goal.color, 40, false) &&
    isDateTime(goal.createdAt) &&
    isDateTime(goal.updatedAt)
  );
}

function validateCompletionLog(log) {
  return (
    isId(log.id) &&
    isId(log.taskId) &&
    isString(log.taskTitle, 120, false) &&
    isDateTime(log.completedAt) &&
    isDateOnly(log.completionDate) &&
    isIntegerInRange(log.baseXp, 0, 10_000_000) &&
    typeof log.streakMultiplier === "number" &&
    Number.isFinite(log.streakMultiplier) &&
    log.streakMultiplier >= 1 &&
    log.streakMultiplier <= 100 &&
    isIntegerInRange(log.xpAwarded, 0, 10_000_000) &&
    isDateTime(log.reversedAt, true)
  );
}

function validateFocusSession(session) {
  return (
    isId(session.id) &&
    isDateTime(session.startedAt) &&
    isDateTime(session.endedAt, true) &&
    isIntegerInRange(session.plannedDurationMinutes, 1, 1440) &&
    isIntegerInRange(session.elapsedSeconds, 0, 86_400_000) &&
    focusStatuses.has(session.status) &&
    focusSources.has(session.source) &&
    isDateOnly(session.manualDate, true) &&
    typeof session.isCompleted === "boolean" &&
    isIntegerInRange(session.xpAwarded, 0, 10_000_000) &&
    (session.source !== "MANUAL" || isDateOnly(session.manualDate)) &&
    isNullableId(session.taskId) &&
    isNullableId(session.projectId) &&
    isDateTime(session.createdAt)
  );
}

function validateTaskActivity(activity) {
  return (
    isId(activity.id) &&
    activityActions.has(activity.action) &&
    isString(activity.taskTitle, 500, false) &&
    isNullableId(activity.taskId) &&
    isDateTime(activity.createdAt)
  );
}

function validateAchievement(achievement) {
  return (
    isId(achievement.id) &&
    isString(achievement.achievementKey, 100, false) &&
    isDateTime(achievement.unlockedAt) &&
    isIntegerInRange(achievement.rewardXp, 0, 10_000_000)
  );
}

function validateSavedView(view) {
  return (
    isId(view.id) &&
    isString(view.name, 80, false) &&
    isObject(view.filters) &&
    isDateTime(view.createdAt) &&
    isDateTime(view.updatedAt)
  );
}

function allRelationsExist(records, ids) {
  return records.every((record) => record === null || ids.has(record));
}

export function validateWorkspaceBackup(input) {
  if (
    !isObject(input) ||
    input.format !== "taskmanage-backup" ||
    input.version !== 1 ||
    !isDateTime(input.createdAt) ||
    !validateProfile(input.profile) ||
    !isObject(input.data)
  ) {
    return { error: "This is not a supported TaskManage backup." };
  }

  const collectionValidators = {
    tasks: validateTask,
    projects: validateProject,
    goals: validateGoal,
    completionLogs: validateCompletionLog,
    focusSessions: validateFocusSession,
    taskActivities: validateTaskActivity,
    achievements: validateAchievement,
    savedViews: validateSavedView,
  };
  for (const [collection, validateRecord] of Object.entries(collectionValidators)) {
    const records = input.data[collection];
    if (
      !Array.isArray(records) ||
      records.length > maximumRecords ||
      !hasUniqueIds(records) ||
      !records.every(validateRecord)
    ) {
      return { error: `The ${collection} section is invalid.` };
    }
  }

  const tasksById = new Map(input.data.tasks.map((task) => [task.id, task]));
  const taskIds = new Set(tasksById.keys());
  const projectIds = new Set(input.data.projects.map((project) => project.id));
  const goalIds = new Set(input.data.goals.map((goal) => goal.id));
  if (
    input.data.tasks.some(
      (task) =>
        (task.projectId && !projectIds.has(task.projectId)) ||
        (task.goalId && !goalIds.has(task.goalId)) ||
        (task.recurrenceParentId &&
          (!taskIds.has(task.recurrenceParentId) ||
            task.recurrenceParentId === task.id ||
            tasksById.get(task.recurrenceParentId).recurrenceParentId !== null)),
    ) ||
    input.data.projects.some(
      (project) => project.goalId && !goalIds.has(project.goalId),
    ) ||
    input.data.focusSessions.some(
      (session) =>
        (session.taskId && !taskIds.has(session.taskId)) ||
        (session.projectId && !projectIds.has(session.projectId)),
    )
  ) {
    return { error: "The backup contains references to missing workspace records." };
  }

  const achievementKeys = new Set();
  if (
    input.data.achievements.some((achievement) => {
      if (achievementKeys.has(achievement.achievementKey)) {
        return true;
      }
      achievementKeys.add(achievement.achievementKey);
      return false;
    })
  ) {
    return { error: "The backup contains duplicate achievement entries." };
  }

  return { backup: input };
}
