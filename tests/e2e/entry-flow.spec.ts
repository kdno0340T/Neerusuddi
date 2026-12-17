import { expect, test } from "@playwright/test";

test.describe("Resident Entry Flow & City Map", () => {
  test.setTimeout(60_000);

  test("landing choice cards route to /find and /admin/login", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Track municipal water/i })
    ).toBeVisible();

    await page.getByRole("link", { name: /I'm a resident/i }).click();
    await expect(page).toHaveURL(/\/find$/);

    await page.goto("/");
    await page.getByRole("link", { name: /I'm an area administrator/i }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
  });

  test("/find detects nearest area with mocked Mangaluru geolocation and supports Change area", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      geolocation: { latitude: 12.8897, longitude: 74.8501 },
      permissions: ["geolocation"],
    });
    const page = await context.newPage();

    await page.goto("/find");
    await page.getByRole("button", { name: "Allow location" }).click();

    await expect(
      page.getByText(/Nearest service area: Kadri/i)
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Kadri" })
    ).toBeVisible();
    await expect(
      page.getByRole("main").getByRole("link", { name: "File a complaint" })
    ).toBeVisible();

    await page.getByRole("button", { name: "Change area" }).first().click();
    await page.getByRole("button", { name: "Bejai" }).click();
    await expect(
      page.getByRole("heading", { name: "Bejai" })
    ).toBeVisible();

    await context.close();
  });

  test("/find shows manual picker when outside Mangaluru coverage or when geolocation is denied", async ({
    browser,
  }) => {
    // Outside Mangaluru coverage (Bengaluru coordinates)
    const outsideCtx = await browser.newContext({
      geolocation: { latitude: 12.9716, longitude: 77.5946 },
      permissions: ["geolocation"],
    });
    const outsidePage = await outsideCtx.newPage();
    await outsidePage.goto("/find");
    await outsidePage.getByRole("button", { name: "Allow location" }).click();
    await expect(
      outsidePage.getByText(/outside the Mangaluru pilot coverage area/i)
    ).toBeVisible();
    await outsidePage.getByRole("button", { name: "Kankanady" }).click();
    await expect(
      outsidePage.getByRole("heading", { name: "Kankanady" })
    ).toBeVisible();
    await outsideCtx.close();

    // Denied geolocation
    const deniedCtx = await browser.newContext();
    const deniedPage = await deniedCtx.newPage();
    await deniedPage.goto("/find");
    await deniedPage.getByRole("button", { name: "Allow location" }).click();
    await expect(
      deniedPage.getByText(/Location access was denied or unavailable/i)
    ).toBeVisible();
    await deniedPage
      .getByLabel("Select Mangaluru area")
      .selectOption({ label: "Surathkal" });
    await expect(
      deniedPage.getByRole("heading", { name: "Surathkal" })
    ).toBeVisible();
    await deniedCtx.close();
  });

  test("/city renders hotspot map and severity ranking with zero console errors", async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    await page.goto("/city");
    await expect(
      page.getByRole("heading", { name: "Mangaluru City Hotspot Map" })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Area Severity Ranking" })
    ).toBeVisible();
    await page.waitForTimeout(2000);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
