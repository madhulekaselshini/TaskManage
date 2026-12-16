import assert from "node:assert/strict";
import test from "node:test";
import {
  getTasksDueToday,
  matchesDueDateFilter,
  sortTasks,
  validateSavedFilterViewInput,
} from "./task-organization.js";

test("filters tasks by due-date buckets", () => {
  const today = "2026-12-10";
  const overdue = { dueDate: "2026-12-08", status: "PENDING" };
  const completedLate = { dueDate: "2026-12-08", status: "COMPLETED" };
  const dueToday = { dueDate: "2026-12-10", status: "PENDING" };
  const upcoming = { dueDate: "2026-12-15", status: "PENDING" };
  const undated = { dueDate: "", status: "PENDING" };

  assert.equal(matchesDueDateFilter(overdue, "OVERDUE", today), true);
  assert.equal(matchesDueDateFilter(completedLate, "OVERDUE", today), false);
  assert.equal(matchesDueDateFilter(dueToday, "TODAY", today), true);
  assert.equal(matchesDueDateFilter(upcoming, "UPCOMING", today), true);
  assert.equal(matchesDueDateFilter(undated, "NO_DUE_DATE", today), true);
});

test("sorts tasks by overdue_first, due_date, priority, and newest", () => {
  const today = "2026-12-10";
  const tasks = [
    { id: "a", priority: "LOW", dueDate: "2026-12-12", status: "PENDING", createdAt: "2026-12-01T10:00:00.000Z" },
    { id: "b", priority: "HIGH", dueDate: "", status: "PENDING", createdAt: "2026-12-03T10:00:00.000Z" },
    { id: "c", priority: "MEDIUM", dueDate: "2026-12-09", status: "PENDING", createdAt: "2026-12-02T10:00:00.000Z" },
    { id: "d", priority: "HIGH", dueDate: "2026-12-08", status: "COMPLETED", createdAt: "2026-12-04T10:00:00.000Z" },
  ];

  assert.deepEqual(
    sortTasks(tasks, "overdue_first", today).map((t) => t.id),
    ["c", "a", "b", "d"],
  );
  assert.deepEqual(
    sortTasks(tasks, "due_date", today).map((t) => t.id),
    ["d", "c", "a", "b"],
  );
  assert.deepEqual(
    sortTasks(tasks, "priority", today).map((t) => t.id),
    ["d", "b", "c", "a"],
  );
  assert.deepEqual(
    sortTasks(tasks, "newest", today).map((t) => t.id),
    ["d", "b", "c", "a"],
  );
});

test("validates saved filter view payloads", () => {
  const result = validateSavedFilterViewInput({
    name: "  Overdue high priority  ",
    filters: {
      priority: "HIGH",
      dueDateFilter: "OVERDUE",
      sortBy: "overdue_first",
    },
  });

  assert.equal(result.data.name, "Overdue high priority");
  assert.equal(result.data.filters.priority, "HIGH");
  assert.equal(result.data.filters.dueDateFilter, "OVERDUE");
  assert.equal(result.data.filters.sortBy, "overdue_first");
  assert.match(validateSavedFilterViewInput({ name: "", filters: {} }).error, /between 1 and 60/);
});

test("returns only active tasks due on the current date with incomplete tasks first", () => {
  const today = "2026-12-16";
  const tasks = [
    { id: "past", archived: false, dueDate: "2026-12-15", priority: "HIGH", status: "PENDING", createdAt: "2026-12-10T10:00:00.000Z" },
    { id: "future", archived: false, dueDate: "2026-12-17", priority: "HIGH", status: "PENDING", createdAt: "2026-12-10T10:00:00.000Z" },
    { id: "archived-today", archived: true, dueDate: today, priority: "HIGH", status: "PENDING", createdAt: "2026-12-10T10:00:00.000Z" },
    { id: "done-today", archived: false, dueDate: today, priority: "HIGH", status: "COMPLETED", createdAt: "2026-12-10T10:00:00.000Z" },
    { id: "low-today", archived: false, dueDate: today, priority: "LOW", status: "PENDING", createdAt: "2026-12-10T10:00:00.000Z" },
    { id: "high-today", archived: false, dueDate: today, priority: "HIGH", status: "IN_PROGRESS", createdAt: "2026-12-10T10:00:00.000Z" },
  ];

  assert.deepEqual(
    getTasksDueToday(tasks, today).map((task) => task.id),
    ["high-today", "low-today", "done-today"],
  );
  assert.deepEqual(getTasksDueToday([], today), []);
});
