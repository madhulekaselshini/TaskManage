export const PROJECT_KINDS = [
  { value: "PROJECT", label: "Project" },
  { value: "CHALLENGE", label: "Challenge" },
];

export const PROJECT_COLORS = [
  { value: "blue", label: "Blue", swatchClass: "bg-blue-600", badgeClass: "bg-blue-100 text-blue-800", borderClass: "border-blue-500" },
  { value: "emerald", label: "Emerald", swatchClass: "bg-emerald-600", badgeClass: "bg-emerald-100 text-emerald-800", borderClass: "border-emerald-600" },
  { value: "violet", label: "Violet", swatchClass: "bg-violet-600", badgeClass: "bg-violet-100 text-violet-800", borderClass: "border-violet-600" },
  { value: "amber", label: "Amber", swatchClass: "bg-amber-600", badgeClass: "bg-amber-100 text-amber-800", borderClass: "border-amber-600" },
  { value: "rose", label: "Rose", swatchClass: "bg-rose-600", badgeClass: "bg-rose-100 text-rose-800", borderClass: "border-rose-600" },
  { value: "cyan", label: "Cyan", swatchClass: "bg-cyan-600", badgeClass: "bg-cyan-100 text-cyan-800", borderClass: "border-cyan-600" },
  { value: "orange", label: "Orange", swatchClass: "bg-orange-600", badgeClass: "bg-orange-100 text-orange-800", borderClass: "border-orange-600" },
];

export const PROJECT_ICONS = [
  { value: "folder", label: "Folder" },
  { value: "flame", label: "Flame" },
  { value: "target", label: "Target" },
  { value: "rocket", label: "Rocket" },
  { value: "trophy", label: "Trophy" },
  { value: "book", label: "Book" },
  { value: "code", label: "Code" },
  { value: "sparkles", label: "Sparkles" },
];

export const GOAL_STATUSES = [
  { value: "ACTIVE", label: "Active" },
  { value: "ACHIEVED", label: "Achieved" },
  { value: "PAUSED", label: "Paused" },
];

export const MILESTONE_PERCENTS = [25, 50, 75, 100];

const validKinds = new Set(PROJECT_KINDS.map((item) => item.value));
const validColors = new Set(PROJECT_COLORS.map((item) => item.value));
const validIcons = new Set(PROJECT_ICONS.map((item) => item.value));
const validGoalStatuses = new Set(GOAL_STATUSES.map((item) => item.value));

export const DIFFICULTY_WEIGHTS = {
  EASY: 1,
  MEDIUM: 2,
  HARD: 3,
};

const projectAllowedFields = new Set([
  "title",
  "description",
  "kind",
  "startDate",
  "endDate",
  "targetCompletionPct",
  "color",
  "icon",
  "archived",
  "goalId",
]);

const goalAllowedFields = new Set([
  "title",
  "outcomeDescription",
  "targetDate",
  "status",
  "color",
  "projectIds",
  "taskIds",
]);

function parseOptionalDate(value, label) {
  if (value === null || value === "") {
    return { value: null };
  }
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    ) {
      return { value: parsed };
    }
  }
  return { error: `Enter a valid ${label}.` };
}

function normalizeIdArray(value, label) {
  if (!Array.isArray(value)) {
    return { error: `${label} must be a list of IDs.` };
  }
  const unique = [];
  const seen = new Set();
  for (const item of value) {
    if (typeof item !== "string" || !item.trim() || item.length > 64) {
      return { error: `Invalid ID in ${label}.` };
    }
    const id = item.trim();
    if (!seen.has(id)) {
      seen.add(id);
      unique.push(id);
    }
  }
  return { value: unique };
}

export function validateProjectInput(input, { partial = false } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Project data must be an object." };
  }

  const keys = Object.keys(input);
  if (keys.some((key) => !projectAllowedFields.has(key))) {
    return { error: "Project data contains unsupported fields." };
  }
  if (partial && keys.length === 0) {
    return { error: "Provide at least one field to update." };
  }

  const data = {};

  if (!partial || Object.hasOwn(input, "title")) {
    if (typeof input.title !== "string") {
      return { error: "Project title must be text." };
    }
    const title = input.title.trim();
    if (!title || title.length > 120) {
      return { error: "Project title must be between 1 and 120 characters." };
    }
    data.title = title;
  }

  if (!partial || Object.hasOwn(input, "description")) {
    const description = input.description ?? "";
    if (typeof description !== "string" || description.length > 1000) {
      return { error: "Description must be text of at most 1000 characters." };
    }
    data.description = description.trim() || null;
  }

  if (!partial || Object.hasOwn(input, "kind")) {
    const kind = Object.hasOwn(input, "kind") ? input.kind : "PROJECT";
    if (!validKinds.has(kind)) {
      return { error: "Choose Project or Challenge." };
    }
    data.kind = kind;
  }

  if (!partial || Object.hasOwn(input, "startDate")) {
    const parsed = parseOptionalDate(
      Object.hasOwn(input, "startDate") ? input.startDate : null,
      "start date",
    );
    if (parsed.error) return { error: parsed.error };
    data.startDate = parsed.value;
  }

  if (!partial || Object.hasOwn(input, "endDate")) {
    const parsed = parseOptionalDate(
      Object.hasOwn(input, "endDate") ? input.endDate : null,
      "end date",
    );
    if (parsed.error) return { error: parsed.error };
    data.endDate = parsed.value;
  }

  if (
    data.startDate &&
    data.endDate &&
    data.endDate.getTime() < data.startDate.getTime()
  ) {
    return { error: "End date must be on or after the start date." };
  }

  if (!partial || Object.hasOwn(input, "targetCompletionPct")) {
    const rawPct = Object.hasOwn(input, "targetCompletionPct")
      ? input.targetCompletionPct
      : 100;
    const pct = typeof rawPct === "number" ? rawPct : Number(rawPct);
    if (!Number.isInteger(pct) || pct < 1 || pct > 100) {
      return { error: "Target completion threshold must be a whole number from 1 to 100%." };
    }
    data.targetCompletionPct = pct;
  }

  if (!partial || Object.hasOwn(input, "color")) {
    const color = Object.hasOwn(input, "color") ? input.color : "blue";
    if (!validColors.has(color)) {
      return { error: "Choose a valid project color." };
    }
    data.color = color;
  }

  if (!partial || Object.hasOwn(input, "icon")) {
    const icon = Object.hasOwn(input, "icon") ? input.icon : "folder";
    if (!validIcons.has(icon)) {
      return { error: "Choose a valid project icon." };
    }
    data.icon = icon;
  }

  if (Object.hasOwn(input, "archived")) {
    if (typeof input.archived !== "boolean") {
      return { error: "Archived status must be true or false." };
    }
    data.archived = input.archived;
  }

  if (Object.hasOwn(input, "goalId")) {
    const goalId = input.goalId;
    if (goalId === null || goalId === "") {
      data.goalId = null;
    } else if (typeof goalId === "string" && goalId.trim().length <= 64) {
      data.goalId = goalId.trim();
    } else {
      return { error: "Choose a valid goal." };
    }
  }

  return { data };
}

export function validateGoalInput(input, { partial = false } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Goal data must be an object." };
  }

  const keys = Object.keys(input);
  if (keys.some((key) => !goalAllowedFields.has(key))) {
    return { error: "Goal data contains unsupported fields." };
  }
  if (partial && keys.length === 0) {
    return { error: "Provide at least one field to update." };
  }

  const data = {};

  if (!partial || Object.hasOwn(input, "title")) {
    if (typeof input.title !== "string") {
      return { error: "Goal title must be text." };
    }
    const title = input.title.trim();
    if (!title || title.length > 120) {
      return { error: "Goal title must be between 1 and 120 characters." };
    }
    data.title = title;
  }

  if (!partial || Object.hasOwn(input, "outcomeDescription")) {
    const outcomeDescription = input.outcomeDescription ?? "";
    if (typeof outcomeDescription !== "string" || outcomeDescription.length > 1500) {
      return { error: "Outcome description must be text of at most 1500 characters." };
    }
    data.outcomeDescription = outcomeDescription.trim() || null;
  }

  if (!partial || Object.hasOwn(input, "targetDate")) {
    const parsed = parseOptionalDate(
      Object.hasOwn(input, "targetDate") ? input.targetDate : null,
      "target date",
    );
    if (parsed.error) return { error: parsed.error };
    data.targetDate = parsed.value;
  }

  if (!partial || Object.hasOwn(input, "status")) {
    const status = Object.hasOwn(input, "status") ? input.status : "ACTIVE";
    if (!validGoalStatuses.has(status)) {
      return { error: "Choose a valid goal status." };
    }
    data.status = status;
  }

  if (!partial || Object.hasOwn(input, "color")) {
    const color = Object.hasOwn(input, "color") ? input.color : "violet";
    if (!validColors.has(color)) {
      return { error: "Choose a valid goal color." };
    }
    data.color = color;
  }

  let projectIds;
  if (Object.hasOwn(input, "projectIds")) {
    const parsed = normalizeIdArray(input.projectIds, "linked projects");
    if (parsed.error) return { error: parsed.error };
    projectIds = parsed.value;
  }

  let taskIds;
  if (Object.hasOwn(input, "taskIds")) {
    const parsed = normalizeIdArray(input.taskIds, "linked tasks");
    if (parsed.error) return { error: parsed.error };
    taskIds = parsed.value;
  }

  return { data, projectIds, taskIds };
}

export function getTaskDifficultyWeight(task) {
  return DIFFICULTY_WEIGHTS[task?.difficulty] ?? DIFFICULTY_WEIGHTS.MEDIUM;
}

export function calculateProjectProgress(project, tasks = []) {
  const activeTasks = tasks.filter((task) => !task.deletedAt);
  const totalTasks = activeTasks.length;
  const completedTasks = activeTasks.filter(
    (task) => task.status === "COMPLETED",
  ).length;
  const inProgressTasks = activeTasks.filter(
    (task) => task.status === "IN_PROGRESS",
  ).length;

  let totalWeight = 0;
  let completedWeight = 0;
  for (const task of activeTasks) {
    const weight = getTaskDifficultyWeight(task);
    totalWeight += weight;
    if (task.status === "COMPLETED") {
      completedWeight += weight;
    }
  }

  const weightedCompletionPct =
    totalWeight === 0 ? 0 : Math.round((completedWeight / totalWeight) * 100);
  const rawCompletionPct =
    totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);
  const targetPct = project?.targetCompletionPct ?? 100;

  return {
    totalTasks,
    completedTasks,
    inProgressTasks,
    totalWeight,
    completedWeight,
    weightedCompletionPct,
    rawCompletionPct,
    targetCompletionPct: targetPct,
    meetsTarget: totalTasks > 0 && weightedCompletionPct >= targetPct,
    milestones: MILESTONE_PERCENTS.map((percent) => ({
      percent,
      reached: totalTasks > 0 && weightedCompletionPct >= percent,
    })),
  };
}

export function calculateGoalProgress(goal, projects = [], tasks = []) {
  const linkedProjectIds = new Set(projects.map((project) => project.id));
  const combinedTaskMap = new Map();

  for (const project of projects) {
    for (const task of project.tasks ?? []) {
      if (!task.deletedAt) {
        combinedTaskMap.set(task.id, task);
      }
    }
  }
  for (const task of tasks) {
    if (
      !task.deletedAt &&
      (task.goalId === goal.id || linkedProjectIds.has(task.projectId))
    ) {
      combinedTaskMap.set(task.id, task);
    }
  }

  const combinedTasks = [...combinedTaskMap.values()];
  const progress = calculateProjectProgress(
    { targetCompletionPct: 100 },
    combinedTasks,
  );

  return {
    linkedProjectsCount: projects.length,
    linkedTasksCount: combinedTasks.length,
    completedTasksCount: progress.completedTasks,
    weightedCompletionPct: progress.weightedCompletionPct,
    rawCompletionPct: progress.rawCompletionPct,
    milestones: progress.milestones,
  };
}
