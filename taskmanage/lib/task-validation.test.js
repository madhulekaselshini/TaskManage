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

test("accepts recurring tasks only with a due date", () => {
  assert.deepEqual(
    validateTaskInput({
      title: "Take vitamins",
      frequency: "DAILY",
      dueDate: "2026-12-03",
    }).data.frequency,
    "DAILY",
  );
  assert.match(
    validateTaskInput({ title: "Take vitamins", frequency: "DAILY" }).error,
    /due date for a repeating task/,
  );
  assert.match(
    validateTaskInput({ title: "Task", frequency: "YEARLY" }).error,
    /valid task frequency/,
  );
});
