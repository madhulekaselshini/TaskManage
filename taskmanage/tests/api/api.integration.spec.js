import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  api,
  createWorkspace,
  currentMondayUtc,
  newTestUser,
  registerUser,
  signIn,
  finishOnboarding,
  testPassword,
} from "../helpers/account.js";

const routeMethods = [
  ["GET", "/api/activity"],
  ["GET", "/api/backup"],
  ["POST", "/api/backup"],
  ["GET", "/api/coach"],
  ["POST", "/api/coach"],
  ["GET", "/api/export?format=csv&dataset=tasks"],
  ["GET", "/api/focus"],
  ["POST", "/api/focus"],
  ["GET", "/api/focus/weekly?weekStart=2026-12-07"],
  ["PATCH", "/api/focus/sessions/test-session"],
  ["DELETE", "/api/focus/sessions/test-session"],
  ["GET", "/api/goals"],
  ["POST", "/api/goals"],
  ["GET", "/api/goals/test-goal"],
  ["PATCH", "/api/goals/test-goal"],
  ["DELETE", "/api/goals/test-goal"],
  ["GET", "/api/projects"],
  ["POST", "/api/projects"],
  ["GET", "/api/projects/test-project"],
  ["PATCH", "/api/projects/test-project"],
  ["DELETE", "/api/projects/test-project"],
  ["GET", "/api/progression"],
  ["GET", "/api/push-subscriptions"],
  ["POST", "/api/push-subscriptions"],
  ["DELETE", "/api/push-subscriptions"],
  ["GET", "/api/saved-views"],
  ["POST", "/api/saved-views"],
  ["DELETE", "/api/saved-views/test-view"],
  ["GET", "/api/tasks"],
  ["POST", "/api/tasks"],
  ["GET", "/api/tasks/test-task"],
  ["PATCH", "/api/tasks/test-task"],
  ["DELETE", "/api/tasks/test-task"],
  ["GET", "/api/tasks/deleted"],
  ["POST", "/api/tasks/test-task/restore"],
  ["DELETE", "/api/tasks/test-task/permanent"],
  ["GET", "/api/tasks/test-task/analytics"],
  ["POST", "/api/tasks/bulk"],
  ["POST", "/api/onboarding"],
  ["DELETE", "/api/user/account"],
  ["POST", "/api/user/password"],
  ["GET", "/api/user/profile"],
  ["PATCH", "/api/user/profile"],
  ["POST", "/api/user/time-zone"],
  ["GET", "/api/cron/task-reminders"],
  ["GET", "/api/cron/focus-notifications"],
];

test("protects every authenticated API method and keeps Auth.js session public", async ({
  request,
}) => {
  for (const [method, path] of routeMethods) {
    const response = await request.fetch(path, {
      method,
      ...(method === "GET" ? {} : { data: {} }),
    });
      expect(response.status(), `${method} ${path}`).toBe(401);
  }

  const authSession = await request.get("/api/auth/session");
  expect(authSession.status()).toBe(200);
  expect(await authSession.json()).toBeNull();
});

test("covers task CRUD, recurrence rollover, completion analytics, and timezone-aware insights", async ({
  page,
}) => {
  await createWorkspace(page);
  const today = new Date().toISOString().slice(0, 10);
  const taskTitle = `API task ${randomUUID().slice(0, 8)}`;
  const created = await api(page, "/api/tasks", "POST", {
    title: taskTitle,
    dueDate: today,
    priority: "HIGH",
  });
  expect(created.status).toBe(201);
  const taskId = created.body.task.id;
  const activeTaskTitle = `Active task ${randomUUID().slice(0, 8)}`;
  const activeTask = await api(page, "/api/tasks", "POST", {
    title: activeTaskTitle,
  });
  expect(activeTask.status).toBe(201);

  expect((await api(page, "/api/tasks")).body.tasks.map(({ id }) => id)).toContain(taskId);
  expect((await api(page, `/api/tasks/${taskId}`)).status).toBe(200);
  expect(
    (await api(page, `/api/tasks/${taskId}`, "PATCH", {
      title: `${taskTitle} updated`,
      status: "IN_PROGRESS",
    })).body.task.status,
  ).toBe("IN_PROGRESS");
  expect(
    (await api(page, `/api/tasks/${taskId}`, "PATCH", { status: "COMPLETED" }))
      .body.task.status,
  ).toBe("COMPLETED");
  expect(
    (await api(page, `/api/tasks/${taskId}`, "PATCH", { status: "PENDING" }))
      .body.task.status,
  ).toBe("PENDING");

  const recurring = await api(page, "/api/tasks", "POST", {
    title: `Recurring ${randomUUID().slice(0, 8)}`,
    dueDate: today,
    frequency: "DAILY",
  });
  expect(recurring.status).toBe(201);
  const recurringTaskId = recurring.body.task.id;
  const completed = await api(page, `/api/tasks/${recurringTaskId}`, "PATCH", {
    status: "COMPLETED",
  });
  expect(completed.status).toBe(200);
  expect(completed.body.nextTask.recurrenceParentId).toBe(recurringTaskId);
  expect(completed.body.nextTask.dueDate).not.toBe(today);

  const monday = currentMondayUtc();
  const weekly = await api(
    page,
    `/api/focus/weekly?weekStart=${monday}`,
  );
  expect(weekly.status).toBe(200);
  expect(weekly.body.timeZone).toBe("UTC");
  expect(weekly.body.completions.length).toBeGreaterThan(0);

  const analytics = await api(page, `/api/tasks/${recurringTaskId}/analytics`);
  expect(analytics.status).toBe(200);
  expect(analytics.body.heatmap).toHaveLength(30);

  expect((await api(page, `/api/tasks/${taskId}`, "DELETE")).status).toBe(200);
  const softDeletedActivity = await api(page, "/api/activity");
  expect(
    softDeletedActivity.body.activities,
  ).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        action: "TASK_DELETED",
        taskTitle: `${taskTitle} updated`,
      }),
    ]),
  );
  expect(
    (await api(page, "/api/activity?view=timeline&category=deleted"))
      .body.activities.map(({ action }) => action),
  ).toContain("TASK_DELETED");
  expect((await api(page, `/api/tasks/${taskId}`)).status).toBe(404);
  expect((await api(page, `/api/tasks/${taskId}/restore`, "POST")).status).toBe(200);
  expect((await api(page, `/api/tasks/${taskId}`, "DELETE")).status).toBe(200);
  expect((await api(page, `/api/tasks/${taskId}/permanent`, "DELETE")).status).toBe(204);
  expect((await api(page, `/api/tasks/${taskId}`)).status).toBe(404);
  const remainingActivity = await api(page, "/api/activity");
  expect(remainingActivity.body.activities.map(({ taskTitle }) => taskTitle))
    .not.toContain(`${taskTitle} updated`);
  expect(remainingActivity.body.activities.map(({ taskTitle }) => taskTitle))
    .toContain(activeTaskTitle);
});

test("permanent deletion cascades task logs but preserves active-task activity", async ({
  page,
}) => {
  const activeTaskTitle = "Active task activity survives deletion";
  await createWorkspace(page, { firstTaskTitle: activeTaskTitle });
  const taskTitle = `Activity retention ${randomUUID().slice(0, 8)}`;
  const created = await api(page, "/api/tasks", "POST", { title: taskTitle });
  const taskId = created.body.task.id;

  expect(
    (await api(page, `/api/tasks/${taskId}`, "PATCH", { status: "COMPLETED" }))
      .status,
  ).toBe(200);
  expect((await api(page, `/api/tasks/${taskId}`, "DELETE")).status).toBe(200);

  const softDeletedActivity = await api(page, "/api/activity");
  expect(softDeletedActivity.body.activities).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ action: "TASK_CREATED", taskTitle }),
      expect.objectContaining({ action: "TASK_COMPLETED", taskTitle }),
      expect.objectContaining({ action: "TASK_DELETED", taskTitle }),
    ]),
  );
  expect(
    (await api(page, `/api/tasks/${taskId}/restore`, "POST")).status,
  ).toBe(200);
  expect((await api(page, `/api/tasks/${taskId}`, "DELETE")).status).toBe(200);
  expect((await api(page, `/api/tasks/${taskId}/permanent`, "DELETE")).status)
    .toBe(204);

  const remainingActivity = await api(page, "/api/activity");
  expect(remainingActivity.body.activities.map(({ taskTitle: title }) => title))
    .not.toContain(taskTitle);
  expect(remainingActivity.body.activities).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        action: "TASK_CREATED",
        taskTitle: activeTaskTitle,
      }),
    ]),
  );
});

test("enforces focus timer transitions, push preferences, and consent response codes", async ({
  page,
}) => {
  await createWorkspace(page);
  const start = await api(page, "/api/focus", "POST", {
    action: "start",
    durationMinutes: 15,
  });
  expect(start.status).toBe(201);
  const sessionId = start.body.session.id;
  expect((await api(page, "/api/focus", "POST", {
    action: "start",
    durationMinutes: 15,
  })).status).toBe(409);

  expect((await api(page, "/api/focus", "POST", { action: "pause" })).body.session.status)
    .toBe("PAUSED");
  expect((await api(page, "/api/focus", "POST", { action: "pause" })).status).toBe(409);
  expect((await api(page, "/api/focus", "POST", { action: "resume" })).body.session.status)
    .toBe("RUNNING");
  expect((await api(page, "/api/focus", "POST", { action: "end" })).body.session.status)
    .toBe("FINISHED");

  expect(
    (await api(page, `/api/focus/sessions/${sessionId}`, "PATCH", {
      isCompleted: true,
    })).status,
  ).toBe(200);
  expect(
    (await api(page, `/api/focus/weekly?weekStart=${currentMondayUtc()}`)).status,
  ).toBe(200);
  expect((await api(page, `/api/focus/sessions/${sessionId}`, "DELETE")).status).toBe(204);

  const endpoint = `https://fcm.googleapis.com/fcm/send/${randomUUID()}`;
  const subscription = {
    endpoint,
    keys: { p256dh: "test-p256dh-key", auth: "test-auth-key" },
  };
  const enabled = await api(page, "/api/push-subscriptions", "POST", {
    channel: "tasks",
    subscription,
  });
  expect(enabled.status).toBe(201);
  expect(enabled.body.taskRemindersEnabled).toBe(true);
  expect(
    (await api(
      page,
      `/api/push-subscriptions?endpoint=${encodeURIComponent(endpoint)}`,
    )).body.taskRemindersEnabled,
  ).toBe(true);
  expect(
    (await api(page, "/api/push-subscriptions", "POST", {
      channel: "tasks",
      subscription: { ...subscription, endpoint: "https://127.0.0.1/private" },
    })).status,
  ).toBe(400);
  expect(
    (await api(page, "/api/push-subscriptions", "DELETE", {
      endpoint,
      channel: "tasks",
    })).body.retained,
  ).toBe(false);

  expect(
    (await api(page, "/api/coach", "POST", { action: "plan" })).status,
  ).toBe(403);
});

test("isolates task and focus resources between two authenticated users", async ({
  page,
  browser,
}) => {
  await createWorkspace(page, { name: "Owner A" });
  const ownerTask = await api(page, "/api/tasks", "POST", {
    title: `Private task ${randomUUID().slice(0, 8)}`,
    dueDate: new Date().toISOString().slice(0, 10),
  });
  const ownerTaskId = ownerTask.body.task.id;
  const ownerSession = await api(page, "/api/focus", "POST", {
    action: "start",
    durationMinutes: 15,
  });
  const ownerSessionId = ownerSession.body.session.id;

  const otherContext = await browser.newContext();
  const otherPage = await otherContext.newPage();
  const otherUser = newTestUser("Owner B");
  await registerUser(otherPage, otherUser);
  await signIn(otherPage, otherUser);
  await finishOnboarding(otherPage, otherUser, "Other user's task");

  expect((await api(otherPage, "/api/tasks")).body.tasks.map(({ id }) => id))
    .not.toContain(ownerTaskId);
  expect((await api(otherPage, `/api/tasks/${ownerTaskId}`)).status).toBe(404);
  expect(
    (await api(otherPage, `/api/tasks/${ownerTaskId}`, "PATCH", {
      title: "Attempted cross-user update",
    })).status,
  ).toBe(404);
  expect(
    (await api(otherPage, `/api/focus/sessions/${ownerSessionId}`, "PATCH", {
      isCompleted: true,
    })).status,
  ).toBe(404);
  expect((await api(otherPage, "/api/focus")).body.activeSession).toBeNull();

  const linkedTask = await api(otherPage, "/api/tasks", "POST", {
    title: "Invalid foreign project link",
    projectId: ownerTask.body.task.projectId || "foreign-project-id",
  });
  expect(linkedTask.status).toBe(400);
  await otherContext.close();
});
