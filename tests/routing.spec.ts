import { test, expect } from "@playwright/test";
async function mock(page, role = "Owner", signedIn = true) {
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/me")
      return route.fulfill({
        status: signedIn ? 200 : 401,
        json: { factory: "Test mill" },
      });
    if (path === "/api/login") {
      signedIn = true;
      return route.fulfill({ json: { factory: "Test mill" } });
    }
    if (path === "/api/workspace")
      return route.fulfill({
        json: {
          factory: "Test mill",
          role,
          team: [],
          looms: [{ name: "Loom 1", status: "Ready" }],
        },
      });
    return route.fulfill({ json: [] });
  });
}
test("direct links, refresh, back and forward preserve pages", async ({
  page,
}) => {
  await mock(page);
  await page.goto("/production");
  await expect(
    page.getByRole("heading", { name: "Production", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Shift planner", exact: true }).click();
  await expect(page).toHaveURL(/\/shifts$/);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Shift planner", exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/production$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/shifts$/);
  await expect(
    page.getByRole("link", { name: "Shift planner", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});
test("login returns to requested page and auth screens have routes", async ({
  page,
}) => {
  await mock(page, "Owner", false);
  await page.goto("/production");
  await expect(page).toHaveURL(/\/login$/);
  await page
    .getByRole("button", { name: "Forgot password?", exact: true })
    .click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await page.getByRole("button", { name: "I already have an OTP" }).click();
  await expect(page).toHaveURL(/\/reset-password$/);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Choose a new password" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to sign in" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page
    .getByRole("textbox", { name: "EMAIL", exact: true })
    .fill("test@example.invalid");
  await page
    .getByPlaceholder("At least 10 characters")
    .fill("fictional-test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/production$/);
});
test("restricted and missing pages cannot render protected screens", async ({
  page,
}) => {
  await mock(page, "Worker");
  await page.goto("/team");
  await expect(
    page.getByRole("heading", { name: "Access denied" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to dashboard" }).click();
  await expect(
    page.getByRole("link", { name: "Team", exact: true }),
  ).toHaveCount(0);
  await page.goto("/not-a-page");
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
});
