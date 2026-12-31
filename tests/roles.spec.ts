import { test, expect } from "@playwright/test";
const publicPages = ["/dashboard", "/shifts", "/production"];
const ownerPages = [
  "/team",
  "/customers",
  "/orders",
  "/inventory",
  "/payroll",
  "/expenses",
  "/reports",
  "/activity",
];
for (const role of ["Owner", "Manager", "Supervisor", "Worker"]) {
  test(`${role}: direct routes, navigation and editing controls`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.route("**/api/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      const json =
        path === "/api/me"
          ? { factory: "Role test" }
          : path === "/api/workspace"
            ? {
                factory: "Role test",
                role,
                team: [],
                looms: [{ name: "Loom 1", status: "Ready" }],
              }
            : path === "/api/books"
              ? {
                  version: 0,
                  customers: [],
                  orders: [],
                  stock: [],
                  expenses: [],
                  attendance: [],
                }
              : path === "/api/audit"
                ? []
                : [{ slot: 0, job: "Sample job", metres: 100 }];
      return route.fulfill({ json });
    });
    const allowed = [
      ...publicPages,
      ...(role === "Owner" ? ownerPages : []),
      ...(["Owner", "Manager"].includes(role) ? ["/factory"] : []),
    ];
    for (const path of [...publicPages, "/factory", ...ownerPages]) {
      await page.goto(path);
      if (allowed.includes(path)) {
        await expect(page.locator("aside")).toBeVisible();
        await expect(page.locator(`aside a[href="${path}"]`)).toHaveAttribute(
          "aria-current",
          "page",
        );
      } else {
        await expect(
          page.getByRole("heading", { name: "Access denied" }),
        ).toBeVisible();
        await expect(page.locator("aside")).toHaveCount(0);
      }
    }
    await page.goto("/dashboard");
    await expect(page.locator("aside a")).toHaveCount(allowed.length);
    await page.goto("/production");
    await expect(page.getByText("100 m woven", { exact: false })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Save output", exact: true }),
    ).toHaveCount(role === "Worker" ? 0 : 1);
    await page.goto("/shifts");
    const booking = page.getByRole("button", {
      name: "Loom 1 14–22",
      exact: true,
    });
    if (role === "Worker") await expect(booking).toBeDisabled();
    else await expect(booking).toBeEnabled();
    if (["Owner", "Manager"].includes(role)) {
      await page.goto("/factory");
      await expect(
        page.getByRole("button", { name: "Add loom", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Rename factory", exact: true }),
      ).toHaveCount(role === "Owner" ? 1 : 0);
    }
  });
}
