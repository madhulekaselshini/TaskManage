import assert from "node:assert/strict";
import test from "node:test";
import { calculateTaskStreaks } from "./task-streaks.js";

test("counts completed days in IST and counts multiple completions only once", () => {
  const tasks = [
    { status: "COMPLETED", completedAt: "2026-12-03T19:00:00.000Z" },
    { status: "COMPLETED", completedAt: "2026-12-04T05:00:00.000Z" },
    { status: "COMPLETED", completedAt: "2026-12-02T19:00:00.000Z" },
    { status: "PENDING", completedAt: "2026-12-01T19:00:00.000Z" },
  ];

  assert.deepEqual(
    calculateTaskStreaks(tasks, new Date("2026-12-04T06:00:00.000Z"), "Asia/Kolkata"),
    { currentStreak: 2, bestStreak: 2 },
  );
});

test("keeps yesterday's streak alive for today and resets after a missed day", () => {
  const tasks = [
    { status: "COMPLETED", completedAt: "2026-12-01T19:00:00.000Z" },
    { status: "COMPLETED", completedAt: "2026-12-02T19:00:00.000Z" },
    { status: "COMPLETED", completedAt: "2026-12-04T19:00:00.000Z" },
  ];

  assert.deepEqual(
    calculateTaskStreaks(tasks, new Date("2026-12-05T05:00:00.000Z"), "Asia/Kolkata"),
    { currentStreak: 1, bestStreak: 2 },
  );
  assert.deepEqual(
    calculateTaskStreaks(tasks, new Date("2026-12-07T05:00:00.000Z"), "Asia/Kolkata"),
    { currentStreak: 0, bestStreak: 2 },
  );
});

test("starts with zero streaks when no completion dates are tracked", () => {
  assert.deepEqual(
    calculateTaskStreaks([], new Date("2026-12-04T06:00:00.000Z"), "Asia/Kolkata"),
    { currentStreak: 0, bestStreak: 0 },
  );
});
