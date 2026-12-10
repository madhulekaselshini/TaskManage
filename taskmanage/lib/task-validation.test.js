import assert from "node:assert/strict";
import test from "node:test";
import { validateTaskInput } from "./task-validation.js";

test("validates and normalizes a new task", () => {
  const result = validateTaskInput({
    title: "  Prepare report  ",
    description: "",
    dueDate: "2026-12-02",
  });

  assert.deepEqual(result, {
    data: {
      title: "Prepare report",
      description: null,
      status: "PENDING",
      priority: "MEDIUM",
      frequency: "NONE",
      recurrenceWeekdays: [],
      dueDate: new Date("2026-12-02T00:00:00.000Z"),
    },
  });
});

test("rejects user-supplied ownership and invalid calendar dates", () => {
  assert.match(
    validateTaskInput({ title: "Task", userId: "another-user" }).error,
    /unsupported fields/,
  );
  assert.match(
    validateTaskInput({ title: "Task", dueDate: "2026-02-30" }).error,
    /valid due date/,
  );
});

test("validates partial updates and rejects empty updates", () => {
  assert.deepEqual(validateTaskInput({ status: "COMPLETED" }, { partial: true }), {
    data: { status: "COMPLETED" },
  });
  assert.match(validateTaskInput({}, { partial: true }).error, /at least one field/);
});

test("allows recurring tasks without an initial due date and validates custom weekdays", () => {
  assert.deepEqual(
    validateTaskInput({
      title: "Take vitamins",
      frequency: "DAILY",
    }).data.dueDate,
    null,
  );
  assert.deepEqual(
    validateTaskInput({
      title: "Gym",
      frequency: "CUSTOM",
      recurrenceWeekdays: [5, 1, 3, 1],
    }).data.recurrenceWeekdays,
    [1, 3, 5],
  );
  assert.match(
    validateTaskInput({
      title: "Gym",
      frequency: "CUSTOM",
      recurrenceWeekdays: [],
    }).error,
    /Select at least one weekday/,
  );
  assert.match(
    validateTaskInput({ title: "Task", frequency: "YEARLY" }).error,
    /valid task frequency/,
  );
});

test("validates difficulty, quantitative targets, archiving, mood, and note", () => {
  const result = validateTaskInput({
    title: "Read book",
    difficulty: "HARD",
    targetValue: "10",
    unit: " pages ",
    archived: true,
    mood: 5,
    note: " Great chapter ",
    projectId: "proj_1",
    goalId: "goal_1",
  });

  assert.equal(result.data.difficulty, "HARD");
  assert.equal(result.data.targetValue, 10);
  assert.equal(result.data.unit, "pages");
  assert.equal(result.data.archived, true);
  assert.equal(result.data.mood, 5);
  assert.equal(result.data.note, "Great chapter");
  assert.equal(result.data.projectId, "proj_1");
  assert.equal(result.data.goalId, "goal_1");

  assert.match(
    validateTaskInput({ title: "Task", mood: 6 }).error,
    /from 1 to 5/,
  );
  assert.match(
    validateTaskInput({ title: "Task", targetValue: -2 }).error,
    /positive number/,
  );
  assert.match(
    validateTaskInput({ title: "Task", difficulty: "EXTREME" }).error,
    /valid difficulty/,
  );
});
