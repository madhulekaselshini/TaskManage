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
