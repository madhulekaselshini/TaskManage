import assert from "node:assert/strict";
import test from "node:test";
import { validateWorkspaceBackup } from "./workspace-backup.js";

function createBackup() {
  return {
    format: "taskmanage-backup",
    version: 1,
    createdAt: "2026-12-10T07:00:00.000Z",
    profile: {
      name: "Alex",
      timeZone: "Asia/Kolkata",
      preferredFocusDurationMinutes: 30,
      avatarColor: "blue",
      onboardingCompleted: true,
    },
    data: {
      tasks: [
        {
          id: "task-root",
          title: "Read",
          description: null,
          status: "COMPLETED",
          priority: "MEDIUM",
          frequency: "DAILY",
          recurrenceWeekdays: [],
          recurrenceParentId: null,
          dueDate: "2026-12-09",
          reminderSentFor: null,
          emailReminderSentFor: null,
          archived: false,
          difficulty: null,
          targetValue: null,
          unit: null,
          note: null,
          mood: null,
          projectId: "project-1",
          goalId: "goal-1",
          completedAt: "2026-12-09T05:00:00.000Z",
          deletedAt: null,
          createdAt: "2026-12-01T04:00:00.000Z",
          updatedAt: "2026-12-09T05:00:00.000Z",
        },
        {
          id: "task-occurrence",
          title: "Read",
          description: null,
          status: "PENDING",
          priority: "MEDIUM",
          frequency: "DAILY",
          recurrenceWeekdays: [],
          recurrenceParentId: "task-root",
          dueDate: "2026-12-10",
          reminderSentFor: null,
          emailReminderSentFor: null,
          archived: false,
          difficulty: null,
          targetValue: null,
          unit: null,
          note: null,
          mood: null,
          projectId: "project-1",
          goalId: "goal-1",
          completedAt: null,
          deletedAt: null,
          createdAt: "2026-12-09T05:00:00.000Z",
          updatedAt: "2026-12-09T05:00:00.000Z",
        },
      ],
      projects: [
        {
          id: "project-1",
          title: "Reading",
          description: null,
          kind: "PROJECT",
          startDate: null,
          endDate: null,
          targetCompletionPct: 100,
          color: "blue",
          icon: "folder",
          archived: false,
          completionXpAwarded: false,
          completionXp: 0,
          goalId: "goal-1",
          createdAt: "2026-12-01T04:00:00.000Z",
          updatedAt: "2026-12-01T04:00:00.000Z",
        },
      ],
      goals: [
        {
          id: "goal-1",
          title: "Read more",
          outcomeDescription: null,
          targetDate: null,
          status: "ACTIVE",
          color: "violet",
          createdAt: "2026-12-01T04:00:00.000Z",
          updatedAt: "2026-12-01T04:00:00.000Z",
        },
      ],
      completionLogs: [],
      focusSessions: [
        {
          id: "focus-1",
          startedAt: "2026-12-09T05:00:00.000Z",
          endedAt: "2026-12-09T05:30:00.000Z",
          plannedDurationMinutes: 30,
          elapsedSeconds: 1800,
          status: "FINISHED",
          source: "TIMER",
          manualDate: null,
          isCompleted: true,
          xpAwarded: 0,
          taskId: "task-root",
          projectId: "project-1",
          createdAt: "2026-12-09T05:00:00.000Z",
        },
      ],
      taskActivities: [],
      achievements: [],
      savedViews: [],
    },
  };
}

test("accepts a complete backup with valid workspace relationships", () => {
  const result = validateWorkspaceBackup(createBackup());
  assert.equal(result.error, undefined);
  assert.equal(result.backup.data.tasks.length, 2);
});

test("rejects malformed, unsupported, or broken-reference backups", () => {
  assert.match(validateWorkspaceBackup({}).error, /supported TaskManage backup/);

  const backup = createBackup();
  backup.data.focusSessions[0].taskId = "task-from-another-file";
  assert.match(validateWorkspaceBackup(backup).error, /missing workspace records/);
});

test("rejects duplicate IDs, invalid custom schedules, and invalid dates", () => {
  const duplicate = createBackup();
  duplicate.data.tasks.push({ ...duplicate.data.tasks[0] });
  assert.match(validateWorkspaceBackup(duplicate).error, /tasks section is invalid/);

  const custom = createBackup();
  custom.data.tasks[0].frequency = "CUSTOM";
  assert.match(validateWorkspaceBackup(custom).error, /tasks section is invalid/);

  const invalidDate = createBackup();
  invalidDate.data.goals[0].targetDate = "2026-02-30";
  assert.match(validateWorkspaceBackup(invalidDate).error, /goals section is invalid/);

  const invalidAvatarColor = createBackup();
  invalidAvatarColor.profile.avatarColor = "url(javascript:alert(1))";
  assert.match(validateWorkspaceBackup(invalidAvatarColor).error, /supported TaskManage backup/);
});
