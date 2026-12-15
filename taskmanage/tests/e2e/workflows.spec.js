import { expect, test } from "@playwright/test";
import { api, createWorkspace } from "../helpers/account.js";

test("completes a Today task and undoes the completion", async ({ page }) => {
  const taskTitle = "E2E completion and undo";
  await createWorkspace(page, { firstTaskTitle: taskTitle });

  const complete = page.getByRole("checkbox", {
    name: `Complete ${taskTitle}`,
  });
  await expect(complete).toBeVisible();
  await complete.click();
  await expect(
    page.getByRole("checkbox", { name: `Reopen ${taskTitle}` }),
  ).toBeChecked();

  const achievementDialog = page.getByRole("dialog", {
    name: "Achievement unlocked!",
  });
  await achievementDialog.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(
    page.getByRole("checkbox", { name: `Complete ${taskTitle}` }),
  ).not.toBeChecked();
});

test("repeatedly navigates between Profile and workspace routes", async ({
  page,
}) => {
  await createWorkspace(page, { firstTaskTitle: "Profile navigation task" });

  for (let cycle = 0; cycle < 2; cycle += 1) {
    await page.getByRole("button", { name: "Profile", exact: true }).click();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(
      page.getByRole("heading", { name: "Profile", exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Home", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.getByRole("button", { name: "Tasks", exact: true }).click();
    await expect(page).toHaveURL(/\/tasks$/);
    await expect(page.locator("h1")).toHaveText("My Tasks");

    await page.getByRole("button", { name: "Timeline", exact: true }).click();
    await expect(page).toHaveURL(/\/timeline$/);
    await expect(
      page.getByRole("heading", { name: "Activity timeline", exact: true }),
    ).toBeVisible();
  }

  await page.getByRole("button", { name: "Profile", exact: true }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("heading", { name: "Profile", exact: true }))
    .toBeVisible();
});

test("keeps task logs until permanent deletion and then removes them", async ({
  page,
}) => {
  const activeTaskTitle = "Active recent activity item";
  await createWorkspace(page, { firstTaskTitle: activeTaskTitle });
  const task = await api(page, "/api/tasks", "POST", {
    title: "Recoverable recent activity item",
  });
  expect(task.status).toBe(201);
  expect((await api(page, `/api/tasks/${task.body.task.id}`, "DELETE")).status)
    .toBe(200);

  await page.reload();
  const recentActivity = page.locator(".recent-activity");
  const deletedActivity = recentActivity
    .locator(".recent-activity-item")
    .filter({ hasText: "Deleted" })
    .filter({ hasText: "Recoverable recent activity item" });
  await expect(recentActivity.getByRole("heading", { name: "Recent activity" }))
    .toBeVisible();
  await expect(deletedActivity).toHaveCount(1);
  await expect(deletedActivity).toBeVisible();
  await expect(recentActivity.getByText(activeTaskTitle)).toBeVisible();

  expect(
    (await api(page, `/api/tasks/${task.body.task.id}/restore`, "POST")).status,
  ).toBe(200);
  expect((await api(page, `/api/tasks/${task.body.task.id}`, "DELETE")).status)
    .toBe(200);
  expect(
    (await api(page, `/api/tasks/${task.body.task.id}/permanent`, "DELETE"))
      .status,
  ).toBe(204);

  await page.reload();
  await expect(
    recentActivity.getByText("Recoverable recent activity item"),
  ).toHaveCount(0);
  await expect(recentActivity.getByText(activeTaskTitle)).toBeVisible();
});

test("runs the Focus timer lifecycle and changes notification preference", async ({
  page,
}) => {
  const appOrigin = new URL(test.info().project.use.baseURL).origin;
  await page.context().grantPermissions(["notifications"], {
    origin: appOrigin,
  });
  await createWorkspace(page, { firstTaskTitle: "Focus workflow task" });
  expect(new URL(page.url()).origin).toBe(appOrigin);
  await expect
    .poll(() => page.evaluate(() => Notification.permission))
    .toBe("granted");
  await page.getByRole("button", { name: "Focus", exact: true }).click();

  await page.getByRole("button", { name: "Start focus session" }).click();
  await expect(
    page.locator(".focus-tracker").getByText("FOCUS SESSION", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(
    page.locator(".focus-tracker section > p.mt-2.text-sm.text-slate-500"),
  ).toHaveText("Paused");
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(page.getByText("Time remaining", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "End session" }).click();
  await expect(
    page.getByRole("button", { name: "Start focus session" }),
  ).toBeVisible();

  await page.goto("/settings");
  await page.evaluate(() => {
    delete window.PushManager;
  });
  const focusNotifications = page.getByRole("checkbox", {
    name: "Enable focus session notifications",
  });
  await focusNotifications.click();
  await expect(focusNotifications).toBeChecked();
  await expect(
    page.getByText("Browser notifications are on while TaskManage is open."),
  ).toBeVisible();
  await focusNotifications.click();
  await expect(focusNotifications).not.toBeChecked();
});

test("opens Calendar day details and fits desktop, tablet, and mobile viewports", async ({
  page,
}) => {
  const taskTitle = "E2E calendar drawer task";
  await createWorkspace(page, { firstTaskTitle: taskTitle });

  await page.getByRole("button", { name: "Calendar", exact: true }).click();
  const day = page.getByRole("button", { name: /Open .*; 1 task due/ });
  await day.click();
  const drawer = page.getByRole("dialog");
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText(taskTitle)).toBeVisible();
  await drawer.getByRole("button", { name: "Close", exact: true }).click();
  await expect(drawer).not.toBeVisible();

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
    expect(fits, `horizontal overflow at ${viewport.width}px`).toBe(true);
  }

  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveClass(/dark-theme/);
  const contrast = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    const parse = (value) => value.match(/[0-9a-f]{6}/i)?.[0] ?? "";
    const rgb = (hex) =>
      hex.match(/.{2}/g).map((part) => Number.parseInt(part, 16) / 255);
    const luminance = (hex) =>
      rgb(hex)
        .map((channel) =>
          channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
        )
        .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
    const ratio = (foreground, background) => {
      const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
      return (values[0] + 0.05) / (values[1] + 0.05);
    };
    const primary = parse(style.getPropertyValue("--text-primary"));
    const secondary = parse(style.getPropertyValue("--text-secondary"));
    const card = parse(style.getPropertyValue("--bg-card"));
    return {
      primary: ratio(primary, card),
      secondary: ratio(secondary, card),
    };
  });
  expect(contrast.primary).toBeGreaterThanOrEqual(7);
  expect(contrast.secondary).toBeGreaterThanOrEqual(4.5);
});
