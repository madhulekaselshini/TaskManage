import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";

export const testPassword = "taskmanage-e2e-password-123";

export function newTestUser(name = "E2E User") {
  return {
    name,
    email: `e2e-${randomUUID()}@example.test`,
    password: testPassword,
  };
}

export async function registerUser(page, user) {
  await page.goto("/register");
  await page.getByLabel("Name").fill(user.name);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByLabel("Confirm password").fill(user.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/login\?registered=1$/);
}

export async function signIn(page, user, password = user.password) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function finishOnboarding(page, user, firstTaskTitle) {
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Display name").fill(user.name);
  await page.getByLabel("Timezone").selectOption("UTC");
  await page.getByLabel("Minutes").selectOption("25");
  await page.getByLabel(/Task 1/).fill(firstTaskTitle);
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ })).toBeVisible();
}

export async function createWorkspace(page, options = {}) {
  const user = newTestUser(options.name);
  await registerUser(page, user);
  await signIn(page, user);
  await finishOnboarding(
    page,
    user,
    options.firstTaskTitle || `Today's task ${randomUUID().slice(0, 8)}`,
  );
  return user;
}

export async function api(page, path, method = "GET", body) {
  return page.evaluate(
    async ({ requestPath, requestMethod, requestBody }) => {
      const response = await fetch(requestPath, {
        method: requestMethod,
        ...(requestBody === undefined
          ? {}
          : {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(requestBody),
            }),
      });
      const text = await response.text();
      let responseBody = text;
      try {
        responseBody = JSON.parse(text);
      } catch {
        // CSV and no-content endpoints are intentionally returned as text.
      }
      return { status: response.status, body: responseBody };
    },
    { requestPath: path, requestMethod: method, requestBody: body },
  );
}

export function currentMondayUtc() {
  const monday = new Date();
  monday.setUTCHours(0, 0, 0, 0);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return monday.toISOString().slice(0, 10);
}
