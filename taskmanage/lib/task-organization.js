export const TASK_SORT_OPTIONS = [
  { value: "overdue_first", label: "Overdue first" },
  { value: "due_date", label: "Due date" },
  { value: "priority", label: "Priority" },
  { value: "newest", label: "Newest" },
];

export const DUE_DATE_FILTER_OPTIONS = [
  { value: "ALL", label: "All due dates" },
  { value: "TODAY", label: "Today" },
  { value: "UPCOMING", label: "Upcoming" },
  { value: "OVERDUE", label: "Overdue" },
  { value: "NO_DUE_DATE", label: "No due date" },
];

export const ARCHIVE_FILTER_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "archived", label: "Archived" },
  { value: "all", label: "All tasks" },
];

const priorityRank = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

const validSortOptions = new Set(TASK_SORT_OPTIONS.map((item) => item.value));
const validDueDateFilters = new Set(
  DUE_DATE_FILTER_OPTIONS.map((item) => item.value),
);
const validArchiveFilters = new Set(
  ARCHIVE_FILTER_OPTIONS.map((item) => item.value),
);
const validStatusViews = new Set([
  "all",
  "dueToday",
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "archived",
]);
const validPriorityFilters = new Set(["ALL", "HIGH", "MEDIUM", "LOW"]);

export function matchesDueDateFilter(task, dueDateFilter, today) {
  if (!dueDateFilter || dueDateFilter === "ALL") {
    return true;
  }
  if (dueDateFilter === "NO_DUE_DATE") {
    return !task.dueDate;
  }
  if (!task.dueDate) {
    return false;
  }
  if (dueDateFilter === "TODAY") {
    return task.dueDate === today;
  }
  if (dueDateFilter === "UPCOMING") {
    return task.dueDate > today;
  }
  if (dueDateFilter === "OVERDUE") {
    return task.dueDate < today && task.status !== "COMPLETED";
  }
  return true;
}

function compareNullableDateAsc(leftDate, rightDate) {
  if (leftDate && rightDate) {
    return leftDate.localeCompare(rightDate);
  }
  if (leftDate) return -1;
  if (rightDate) return 1;
  return 0;
}

function compareCreatedDesc(leftTask, rightTask) {
  return (
    new Date(rightTask.createdAt).getTime() -
    new Date(leftTask.createdAt).getTime()
  );
}

export function sortTasks(tasks, sortBy = "newest", today = "") {
  const list = [...tasks];
  if (sortBy === "newest") {
    return list.sort(compareCreatedDesc);
  }

  if (sortBy === "priority") {
    return list.sort((first, second) => {
      const priorityDiff =
        (priorityRank[first.priority] ?? 9) -
        (priorityRank[second.priority] ?? 9);
      if (priorityDiff !== 0) return priorityDiff;
      const dateDiff = compareNullableDateAsc(first.dueDate, second.dueDate);
      if (dateDiff !== 0) return dateDiff;
      return compareCreatedDesc(first, second);
    });
  }

  if (sortBy === "due_date") {
    return list.sort((first, second) => {
      const dateDiff = compareNullableDateAsc(first.dueDate, second.dueDate);
      if (dateDiff !== 0) return dateDiff;
      const priorityDiff =
        (priorityRank[first.priority] ?? 9) -
        (priorityRank[second.priority] ?? 9);
      if (priorityDiff !== 0) return priorityDiff;
      return compareCreatedDesc(first, second);
    });
  }

  if (sortBy === "overdue_first") {
    return list.sort((first, second) => {
      const firstOverdue =
        Boolean(first.dueDate) &&
        first.dueDate < today &&
        first.status !== "COMPLETED";
      const secondOverdue =
        Boolean(second.dueDate) &&
        second.dueDate < today &&
        second.status !== "COMPLETED";
      if (firstOverdue !== secondOverdue) {
        return firstOverdue ? -1 : 1;
      }

      const firstCompleted = first.status === "COMPLETED";
      const secondCompleted = second.status === "COMPLETED";
      if (firstCompleted !== secondCompleted) {
        return firstCompleted ? 1 : -1;
      }

      const dateDiff = compareNullableDateAsc(first.dueDate, second.dueDate);
      if (dateDiff !== 0) return dateDiff;

      const priorityDiff =
        (priorityRank[first.priority] ?? 9) -
        (priorityRank[second.priority] ?? 9);
      if (priorityDiff !== 0) return priorityDiff;
      return compareCreatedDesc(first, second);
    });
  }

  return list;
}

/**
 * Return active (non-archived) tasks due on `today`, with incomplete tasks
 * ordered before completed ones by priority and recency.
 */
export function getTasksDueToday(tasks, today) {
  if (!Array.isArray(tasks) || !today) {
    return [];
  }

  return sortTasks(
    tasks.filter((task) => !task.archived && task.dueDate === today),
    "overdue_first",
    today,
  );
}

export function validateSavedFilterViewInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Saved filter view data must be an object." };
  }

  if (typeof input.name !== "string") {
    return { error: "Enter a name for this saved view." };
  }
  const name = input.name.trim();
  if (!name || name.length > 60) {
    return { error: "Saved view name must be between 1 and 60 characters." };
  }

  const rawFilters = input.filters;
  if (!rawFilters || typeof rawFilters !== "object" || Array.isArray(rawFilters)) {
    return { error: "Provide valid filter settings." };
  }

  const search = typeof rawFilters.search === "string" ? rawFilters.search.slice(0, 120) : "";
  const statusView = validStatusViews.has(rawFilters.statusView)
    ? rawFilters.statusView
    : "all";
  const priority = validPriorityFilters.has(rawFilters.priority)
    ? rawFilters.priority
    : "ALL";
  const dueDateFilter = validDueDateFilters.has(rawFilters.dueDateFilter)
    ? rawFilters.dueDateFilter
    : "ALL";
  const sortBy = validSortOptions.has(rawFilters.sortBy)
    ? rawFilters.sortBy
    : "newest";
  const archiveFilter = validArchiveFilters.has(rawFilters.archiveFilter)
    ? rawFilters.archiveFilter
    : "active";
  const projectId =
    typeof rawFilters.projectId === "string" && rawFilters.projectId.trim()
      ? rawFilters.projectId.trim().slice(0, 64)
      : "ALL";
  const goalId =
    typeof rawFilters.goalId === "string" && rawFilters.goalId.trim()
      ? rawFilters.goalId.trim().slice(0, 64)
      : "ALL";

  return {
    data: {
      name,
      filters: {
        search,
        statusView,
        priority,
        dueDateFilter,
        sortBy,
        archiveFilter,
        projectId,
        goalId,
      },
    },
  };
}
