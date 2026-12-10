import { expect, test } from "@playwright/test";
import { api, createWorkspace } from "../helpers/account.js";

test("covers project, goal, saved-view, profile, export, backup, and Coach APIs", async ({
  page,
}) => {
  await createWorkspace(page, { name: "Workspace API User" });

  const goal = await api(page, "/api/goals", "POST", {
    title: "Integration goal",
    outcomeDescription: "Exercise the goal endpoints",
  });
  expect(goal.status).toBe(201);
  const goalId = goal.body.goal.id;
  expect((await api(page, `/api/goals/${goalId}`)).status).toBe(200);
  expect(
    (await api(page, `/api/goals/${goalId}`, "PATCH", { status: "PAUSED" }))
      .body.goal.status,
  ).toBe("PAUSED");

  const project = await api(page, "/api/projects", "POST", {
    title: "Integration project",
    goalId,
    targetCompletionPct: 80,
  });
  expect(project.status).toBe(201);
  const projectId = project.body.project.id;
  expect((await api(page, `/api/projects/${projectId}`)).status).toBe(200);
  expect(
    (await api(page, `/api/projects/${projectId}`, "PATCH", {
      title: "Updated integration project",
    })).body.project.title,
  ).toBe("Updated integration project");

  const savedView = await api(page, "/api/saved-views", "POST", {
    name: "Integration view",
    filters: {
      statusView: "PENDING",
      priority: "HIGH",
      dueDateFilter: "TODAY",
      sortBy: "due_date",
    },
  });
  expect(savedView.status).toBe(201);
  expect((await api(page, "/api/saved-views")).body.views).toEqual(
    expect.arrayContaining([expect.objectContaining({ id: savedView.body.view.id })]),
  );
  expect(
    (await api(page, `/api/saved-views/${savedView.body.view.id}`, "DELETE"))
      .status,
  ).toBe(204);

  const profile = await api(page, "/api/user/profile");
  expect(profile.status).toBe(200);
  expect(
    (await api(page, "/api/user/profile", "PATCH", {
      name: "Updated API User",
      avatarColor: "slate",
      timeZone: "UTC",
      preferredFocusDurationMinutes: 30,
    })).body.profile.name,
  ).toBe("Updated API User");
  expect((await api(page, "/api/user/time-zone", "POST", { timeZone: "UTC" })).status)
    .toBe(200);
  expect(
    (await api(page, "/api/onboarding", "POST", {})).status,
  ).toBe(409);

  expect((await api(page, "/api/activity")).status).toBe(200);
  expect((await api(page, "/api/progression")).status).toBe(200);
  const backup = await api(page, "/api/backup");
  expect(backup.body.format).toBe("taskmanage-backup");
  expect(backup.body.data.tasks.length).toBeGreaterThan(0);

  const csv = await api(page, "/api/export?format=csv&dataset=tasks");
  expect(csv.status).toBe(200);
  expect(csv.body).toContain('"ID","Title"');
  expect((await api(page, "/api/coach")).body.enabled).toBe(false);
  expect((await api(page, "/api/coach", "POST", { action: "plan" })).status)
    .toBe(403);

  expect((await api(page, `/api/projects/${projectId}`, "DELETE")).status).toBe(204);
  expect((await api(page, `/api/goals/${goalId}`, "DELETE")).status).toBe(204);
});

test("requires current credentials for password change and account deletion", async ({
  page,
}) => {
  const user = await createWorkspace(page, { name: "Account API User" });
  const changedPassword = "taskmanage-e2e-new-password-456";

  expect(
    (await api(page, "/api/user/password", "POST", {
      currentPassword: "wrong-password",
      newPassword: changedPassword,
    })).status,
  ).toBe(403);
  expect(
    (await api(page, "/api/user/password", "POST", {
      currentPassword: user.password,
      newPassword: changedPassword,
    })).status,
  ).toBe(200);
  expect(
    (await api(page, "/api/user/account", "DELETE", {
      password: user.password,
    })).status,
  ).toBe(403);
  expect(
    (await api(page, "/api/user/account", "DELETE", {
      password: changedPassword,
    })).body.deleted,
  ).toBe(true);
});
