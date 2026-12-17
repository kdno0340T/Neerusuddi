import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

test.describe("Super Admin & Password Flows", () => {
  test.setTimeout(90_000);

  let createdAreaSlug: string | null = null;
  let createdAdminCode: string | null = null;

  test.afterAll(async () => {
    if (createdAdminCode) {
      await prisma.admin.deleteMany({
        where: { adminCode: createdAdminCode },
      });
    }
    if (createdAreaSlug) {
      await prisma.area.deleteMany({
        where: { slug: createdAreaSlug },
      });
    }
    await prisma.$disconnect();
  });

  test("super admin creates area & admin -> forced password change on first login -> password reset -> deactivate blocks login", async ({
    browser,
  }) => {
    const suffix = String(Date.now()).slice(-5);
    const areaName = `Derebail ${suffix}`;
    const areaSlug = `derebail-${suffix}`;
    const adminCode = `MNG-T${suffix}`;
    createdAreaSlug = areaSlug;
    createdAdminCode = adminCode;
    const tempPassword = "TempPass@2026";
    const newPassword = "NewPass@2026";
    const resetPassword = "ResetPass@2026";

    const superCtx = await browser.newContext();
    const superPage = await superCtx.newPage();

    // 1. Super Admin logs in
    await superPage.goto("/admin/login");
    await superPage.getByLabel("Admin ID").fill("MNG-SUP-01");
    await superPage.getByLabel("Password").fill("Neeru@2026");
    await superPage.getByRole("button", { name: "Sign in" }).click();
    await expect(superPage).toHaveURL(/\/super$/);

    // 2. Create area
    await superPage.getByLabel("Area Name").fill(areaName);
    await superPage.getByLabel("URL Slug").fill(areaSlug);
    await superPage.getByLabel("Centroid Latitude").fill("12.9125");
    await superPage.getByLabel("Centroid Longitude").fill("74.8390");
    await superPage.getByRole("button", { name: "Create area" }).click();
    await expect(superPage.getByText(`Area ${areaName} created.`)).toBeVisible();

    // 3. Create area admin with temporary password
    await superPage.getByLabel("Admin ID").fill(adminCode);
    await superPage.getByLabel("Assigned Area").selectOption({ label: areaName });
    await superPage.getByLabel("Full Name").fill("Test Area Admin");
    await superPage.getByLabel("Mobile Phone").fill("9845077665");
    await superPage.getByLabel("Temporary Password").fill(tempPassword);
    await superPage.getByRole("button", { name: "Create administrator" }).click();
    await expect(superPage.getByText(`Admin ${adminCode} created.`)).toBeVisible();

    // 4. New admin logs in -> forced password change on first login
    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();

    await adminPage.goto("/admin/login");
    await adminPage.getByLabel("Admin ID").fill(adminCode);
    await adminPage.getByLabel("Password").fill(tempPassword);
    await adminPage.getByRole("button", { name: "Sign in" }).click();

    await expect(adminPage).toHaveURL(/\/admin\/settings\?forcePasswordChange=1/);
    await expect(
      adminPage.getByText("You are using a temporary password.")
    ).toBeVisible();

    await adminPage.getByLabel("Current Password").fill(tempPassword);
    await adminPage.getByLabel("New Password", { exact: true }).fill(newPassword);
    await adminPage.getByLabel("Confirm New Password").fill(newPassword);
    await adminPage.getByRole("button", { name: "Update password" }).click();

    await expect(adminPage).toHaveURL(/\/admin$/);
    await adminCtx.close();

    // 5. Super Admin resets password and then deactivates the admin
    const adminRow = superPage.locator("tr", { hasText: adminCode });
    await adminRow.getByRole("button", { name: "Reset password" }).click();
    await adminRow.getByPlaceholder("Temp password").fill(resetPassword);
    await adminRow.getByRole("button", { name: "Save" }).click();
    await expect(
      superPage.getByText("Temporary password set. Admin must change it on next login.")
    ).toBeVisible();

    await adminRow.getByRole("button", { name: "Deactivate" }).click();
    await expect(superPage.getByText(`${adminCode} deactivated.`)).toBeVisible();
    await expect(adminRow.getByText("Inactive")).toBeVisible();

    await superCtx.close();

    // 6. Deactivated admin cannot log in
    const blockedCtx = await browser.newContext();
    const blockedPage = await blockedCtx.newPage();
    await blockedPage.goto("/admin/login");
    await blockedPage.getByLabel("Admin ID").fill(adminCode);
    await blockedPage.getByLabel("Password").fill(resetPassword);
    await blockedPage.getByRole("button", { name: "Sign in" }).click();

    await expect(
      blockedPage.getByText("Admin ID or password is incorrect.")
    ).toBeVisible();
    await expect(blockedPage).toHaveURL(/\/admin\/login/);
    await blockedCtx.close();
  });
});
