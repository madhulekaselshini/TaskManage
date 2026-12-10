import assert from "node:assert/strict";
import test from "node:test";
import { normalizeCoachPlan } from "./coach-plan.js";

const availableTasks = [
  { id: "task-1", title: "Plan the week" },
  { id: "task-2", title: "Review notes" },
];

test("normalizes priorities and only allows proposals tied to live tasks", () => {
  const result = normalizeCoachPlan(
    {
      summary: "Start with the weekly plan.",
      priorities: [{ taskId: "task-1", reason: "It sets direction for the week." }],
      proposals: [
        {
          type: "ADJUST_SCHEDULE",
          taskId: "task-2",
          dueDate: "2026-12-11",
          reason: "Leave time for the higher-priority task today.",
        },
        {
          type: "CREATE_RECURRING_TASK",
          title: "Review weekly goals",
          description: "",
          frequency: "WEEKLY",
          recurrenceWeekdays: [],
          dueDate: "2026-12-14",
          reason: "A weekly review helps keep goals visible.",
        },
      ],
    },
    availableTasks,
  );

  assert.equal(result.error, undefined);
  assert.equal(result.plan.priorities[0].title, "Plan the week");
  assert.equal(result.plan.proposals[0].taskTitle, "Review notes");
  assert.equal(result.plan.proposals[1].frequency, "WEEKLY");
});

test("rejects invented task identifiers and malformed recurrence proposals", () => {
  const inventedTask = normalizeCoachPlan(
    {
      summary: "Summary",
      priorities: [{ taskId: "other-user-task", reason: "Do this first." }],
      proposals: [],
    },
    availableTasks,
  );
  assert.match(inventedTask.error, /invalid task priority/);

  const invalidRecurrence = normalizeCoachPlan(
    {
      summary: "Summary",
      priorities: [],
      proposals: [
        {
          type: "CREATE_RECURRING_TASK",
          title: "Custom routine",
          frequency: "CUSTOM",
          recurrenceWeekdays: [],
          dueDate: null,
          reason: "Keep it regular.",
        },
      ],
    },
    availableTasks,
  );
  assert.match(invalidRecurrence.error, /invalid recurring task proposal/);
});
