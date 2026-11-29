import { test, expect } from "@playwright/test";
test("private routes show sign-in without a registration action", async ({
  page,
}) => {
  await page.goto("/transactions");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Sign up", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await expect(
    page.getByRole("heading", { name: "Recover access" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("owner screens render cloud values and validate transaction entry", async ({
  page,
}) => {
  const uid = "10000000-0000-0000-0000-000000000001";
  const data = {
    preferences: [{ user_id: uid, display_name: "Personal", theme: "system" }],
    categories: [
      {
        id: "c1",
        name: "Food & Dining",
        kind: "expense",
        color: "#116c50",
        icon: "●",
        archived: false,
      },
    ],
    payment_methods: [{ id: "m1", name: "UPI", archived: false }],
    transactions: [],
    budgets: [],
    recurring_rules: [],
    savings_goals: [],
    goal_contributions: [],
  };
  await page.addInitScript(
    ({ uid }) =>
      localStorage.setItem(
        "sb-ledger-test-auth-token",
        JSON.stringify({
          access_token:
            "header." +
            btoa(JSON.stringify({ sub: uid, exp: 4102444800 })) +
            ".sig",
          refresh_token: "test-refresh",
          expires_at: 4102444800,
          expires_in: 3600,
          token_type: "bearer",
          user: {
            id: uid,
            email: "owner@example.test",
            aud: "authenticated",
            role: "authenticated",
          },
        }),
      ),
    { uid },
  );
  await page.route("https://ledger-test.supabase.co/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/workspace_version"))
      return route.fulfill({ json: "test-version" });
    if (path.endsWith("/workspace")) return route.fulfill({ json: data });
    return route.fulfill({ json: [] });
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Overview", exact: true }),
  ).toBeVisible();
  await page.screenshot({path:'test-results/overview-'+test.info().project.name+'.png',fullPage:true});
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByLabel("Amount in INR")).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  for (const [path, title] of [
    ["/transactions", "Transactions"],
    ["/budgets", "Budgets"],
    ["/analytics", "Analytics"],
    ["/recurring", "Recurring Expenses"],
    ["/goals", "Savings Goals"],
    ["/calendar", "Calendar"],
    ["/settings", "Settings"],
  ]) {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});
