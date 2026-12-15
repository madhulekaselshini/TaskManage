import { expect, test } from "@playwright/test";
import {
  finishOnboarding,
  newTestUser,
  registerUser,
  signIn,
} from "../helpers/account.js";

test("registers new users, rejects duplicates, and authenticates with credentials", async ({
  page,
}) => {
  const user = newTestUser("Auth Integration User");
  await registerUser(page, user);

  await page.goto("/register");
  await page.getByLabel("Name").fill(user.name);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByLabel("Confirm password").fill(user.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.locator("form").getByRole("alert")).toHaveText(
    "An account with this email already exists.",
  );

  await signIn(page, user, "incorrect-password");
  await expect(page.locator("form").getByRole("alert")).toHaveText(
    "Email or password is incorrect.",
  );

  await signIn(page, user);
  await finishOnboarding(page, user, "Authentication onboarding task");
  await expect(
    page.getByRole("heading", {
      name: "Authentication onboarding task",
      exact: true,
    }),
  ).toBeVisible();
});
