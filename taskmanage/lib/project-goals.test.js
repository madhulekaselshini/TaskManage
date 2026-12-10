import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateGoalProgress,
  calculateProjectProgress,
  validateGoalInput,
  validateProjectInput,
} from "./project-goals.js";

test("validates project and challenge payloads", () => {
  const valid = validateProjectInput({
    title: " 30-Day Writing Challenge ",
    kind: "CHALLENGE",
    startDate: "2026-12-01",
    endDate: "2026-12-30",
    targetCompletionPct: 80,
    color: "emerald",
    icon: "flame",
  });

  assert.equal(valid.data.title, "30-Day Writing Challenge");
  assert.equal(valid.data.kind, "CHALLENGE");
  assert.equal(valid.data.targetCompletionPct, 80);

  assert.match(
    validateProjectInput({
      title: "Bad dates",
      startDate: "2026-12-10",
      endDate: "2026-12-01",
    }).error,
    /on or after/,
  );
});

test("calculates weighted completion score and milestone markers", () => {
  const project = { targetCompletionPct: 75 };
  const tasks = [
    { id: "1", status: "COMPLETED", difficulty: "HARD", deletedAt: null }, // weight 3
    { id: "2", status: "COMPLETED", difficulty: "EASY", deletedAt: null }, // weight 1
    { id: "3", status: "PENDING", difficulty: "EASY", deletedAt: null }, // weight 1
  ];
  // 4 of 5 = 80%
  const progress = calculateProjectProgress(project, tasks);
  assert.equal(progress.weightedCompletionPct, 80);
  assert.equal(progress.rawCompletionPct, 67);
  assert.equal(progress.meetsTarget, true);
  assert.deepEqual(
    progress.milestones.map((m) => [m.percent, m.reached]),
    [
      [25, true],
      [50, true],
      [75, true],
      [100, false],
    ],
  );
});

test("validates goals and aggregates linked tasks and projects without double counting", () => {
  const validGoal = validateGoalInput({
    title: "Launch Portfolio",
    outcomeDescription: "Ship 3 case studies",
    targetDate: "2027-03-01",
    projectIds: ["p1", "p1"],
    taskIds: ["t1"],
  });
  assert.deepEqual(validGoal.projectIds, ["p1"]);
  assert.deepEqual(validGoal.taskIds, ["t1"]);

  const goal = { id: "g1" };
  const t1 = { id: "t1", status: "COMPLETED", difficulty: "MEDIUM", projectId: "p1", goalId: "g1" };
  const t2 = { id: "t2", status: "PENDING", difficulty: "MEDIUM", projectId: null, goalId: "g1" };
  const progress = calculateGoalProgress(
    goal,
    [{ id: "p1", tasks: [t1] }],
    [t1, t2],
  );
  assert.equal(progress.linkedProjectsCount, 1);
  assert.equal(progress.linkedTasksCount, 2);
  assert.equal(progress.completedTasksCount, 1);
  assert.equal(progress.weightedCompletionPct, 50);
});
