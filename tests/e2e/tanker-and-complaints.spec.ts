import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

test.describe("Neerusuddi core flows", () => {
  test.setTimeout(120_000);

  let createdTripId: string | null = null;
  const createdTickets: string[] = [];

  test.afterAll(async () => {
    if (createdTickets.length > 0) {
      await prisma.complaint.deleteMany({
        where: { ticketNo: { in: createdTickets } },
      });
    }
    if (createdTripId) {
      await prisma.tankerTrip.deleteMany({
        where: { id: createdTripId },
      });
    }
    await prisma.$disconnect();
  });

  test("admin logs trip, updates ETA & status -> consumer sees update within 5s -> complaints via /find and /complaints/new appear only in MNG-KDR-01 inbox", async ({
    browser,
  }) => {
    const adminContext = await browser.newContext();
    const otherAdminContext = await browser.newContext();
    const consumerContext = await browser.newContext({
      geolocation: { latitude: 12.8897, longitude: 74.8501 },
      permissions: ["geolocation"],
    });

    const adminPage = await adminContext.newPage();
    const otherAdminPage = await otherAdminContext.newPage();
    const consumerPage = await consumerContext.newPage();

    // 1. Consumer opens Kadri area page
    await consumerPage.goto("/area/kadri");
    await expect(consumerPage.getByRole("heading", { name: "Kadri" })).toBeVisible();

    // 2. Admin logs in as Kadri admin (MNG-KDR-01)
    await adminPage.goto("/admin/login");
    await adminPage.getByLabel("Admin ID").fill("MNG-KDR-01");
    await adminPage.getByLabel("Password").fill("Neeru@2026");
    await adminPage.getByRole("button", { name: "Sign in" }).click();
    await expect(adminPage).toHaveURL(/\/admin$/);

    // 3. Admin logs a new trip via /admin/trips/new
    await adminPage.goto("/admin/trips/new");
    await expect(adminPage.getByLabel("Tanker")).toBeVisible();
    await adminPage.getByRole("button", { name: "Log trip" }).click();
    await expect(adminPage).toHaveURL(/\/admin\/trips\/(?!new).+/, {
      timeout: 15_000,
    });

    const tripId = adminPage.url().split("/admin/trips/")[1]!;
    createdTripId = tripId;

    // 4. Update ETA (+2h), set status to DELAYED with reason, then DISPATCHED + live location
    const futureEta = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, "0");
    const etaLocalStr = `${futureEta.getFullYear()}-${pad(futureEta.getMonth() + 1)}-${pad(futureEta.getDate())}T${pad(futureEta.getHours())}:${pad(futureEta.getMinutes())}`;

    await adminPage.getByLabel("Status").selectOption("DELAYED");
    await adminPage.getByLabel("Estimated Arrival (ETA)").fill(etaLocalStr);
    await adminPage.getByLabel("Reason").fill("Valve check at Bendoor");
    await adminPage.getByRole("button", { name: "Save update" }).click();
    await expect(adminPage.getByText("Trip updated.")).toBeVisible();

    // Consumer page updates via SSE within 5s without reload
    await expect(
      consumerPage.getByText("Delayed: Valve check at Bendoor")
    ).toBeVisible({ timeout: 5000 });

    await adminPage.getByLabel("Status").selectOption("DISPATCHED");
    await adminPage.getByRole("button", { name: "Save update" }).click();
    await expect(adminPage.getByText("Trip updated.")).toBeVisible();

    const locRes = await adminPage.request.post(
      `/api/admin/trips/${tripId}/location`,
      {
        data: { lat: 12.8891, lng: 74.8562 },
      }
    );
    expect(locRes.ok()).toBe(true);

    await expect(consumerPage.getByText("Dispatched").first()).toBeVisible({
      timeout: 5000,
    });

    // 5a. Resident files complaint #1 via /find -> File a complaint
    await consumerPage.goto("/find");
    await consumerPage.getByRole("button", { name: "Allow location" }).click();
    await expect(consumerPage.getByRole("heading", { name: "Kadri" })).toBeVisible();
    await consumerPage
      .getByRole("main")
      .getByRole("link", { name: "File a complaint" })
      .click();
    await expect(consumerPage).toHaveURL(/\/complaints\/new\?area=kadri/);

    await consumerPage
      .getByLabel("Description")
      .fill("Complaint via /find: low pressure at Kadri Park.");
    await consumerPage.getByLabel("Your Name").fill("Ananya Pai");
    await consumerPage.getByLabel("Mobile Number").fill("9845099887");
    await consumerPage.getByRole("button", { name: "Submit complaint" }).click();

    const ticket1Text = await consumerPage
      .locator("text=/WL-2026-\\d{6}/")
      .textContent();
    const ticket1 = ticket1Text?.match(/WL-2026-\d{6}/)?.[0];
    expect(ticket1).toBeTruthy();
    createdTickets.push(ticket1!);

    // 5b. Resident files complaint #2 directly via /complaints/new
    await consumerPage.goto("/complaints/new?area=kadri");
    await consumerPage
      .getByLabel("Description")
      .fill("Complaint via /complaints/new: tanker missed Mallikatte stop.");
    await consumerPage.getByLabel("Your Name").fill("Karthik Prabhu");
    await consumerPage.getByLabel("Mobile Number").fill("9845099888");
    await consumerPage.getByRole("button", { name: "Submit complaint" }).click();

    const ticket2Text = await consumerPage
      .locator("text=/WL-2026-\\d{6}/")
      .textContent();
    const ticket2 = ticket2Text?.match(/WL-2026-\d{6}/)?.[0];
    expect(ticket2).toBeTruthy();
    createdTickets.push(ticket2!);

    // 6. Kankanady admin (MNG-KNK-01) does NOT see Kadri complaints
    await otherAdminPage.goto("/admin/login");
    await otherAdminPage.getByLabel("Admin ID").fill("MNG-KNK-01");
    await otherAdminPage.getByLabel("Password").fill("Neeru@2026");
    await otherAdminPage.getByRole("button", { name: "Sign in" }).click();
    await expect(otherAdminPage).toHaveURL(/\/admin$/);

    await otherAdminPage.goto("/admin/complaints");
    await expect(
      otherAdminPage.getByRole("heading", { name: /Complaints Inbox — Kankanady/i })
    ).toBeVisible();
    await otherAdminPage.getByLabel("Ticket Search").fill(ticket1!);
    await expect(
      otherAdminPage.getByText(/No complaints in Kankanady match your filters/i)
    ).toBeVisible();

    // 7. Kadri admin sees BOTH complaints in MNG-KDR-01 inbox and resolves ticket1
    await adminPage.goto("/admin/complaints");
    await expect(
      adminPage.getByRole("heading", { name: /Complaints Inbox — Kadri/i })
    ).toBeVisible();
    await expect(adminPage.getByText(ticket1!)).toBeVisible();
    await expect(adminPage.getByText(ticket2!)).toBeVisible();

    await adminPage.getByLabel("Ticket Search").fill(ticket1!);
    await adminPage.getByRole("link", { name: "Open" }).first().click();
    await expect(adminPage).toHaveURL(/\/admin\/complaints\/.+/);
    const complaintId = adminPage.url().split("/admin/complaints/")[1]!;

    await adminPage.getByLabel("Update Status").selectOption("RESOLVED");
    await adminPage
      .getByLabel("Public Note (visible to resident)")
      .fill("Additional tanker dispatched to Kadri Park.");
    await adminPage.getByRole("button", { name: "Update complaint" }).click();
    await expect(adminPage.getByText("Complaint updated.")).toBeVisible();

    // 8. Cross-area isolation: Kankanady admin cannot read or change Kadri's complaint or trip
    const readForeignComplaint = await otherAdminPage.request.get(
      `/api/admin/complaints/${complaintId}`
    );
    expect([403, 404]).toContain(readForeignComplaint.status());

    const patchForeignComplaint = await otherAdminPage.request.patch(
      `/api/admin/complaints/${complaintId}`,
      {
        data: { status: "REJECTED", publicNote: "Unauthorized" },
      }
    );
    expect([403, 404]).toContain(patchForeignComplaint.status());

    const readForeignTrip = await otherAdminPage.request.get(
      `/api/admin/trips/${tripId}`
    );
    expect([403, 404]).toContain(readForeignTrip.status());

    const patchForeignTrip = await otherAdminPage.request.patch(
      `/api/admin/trips/${tripId}`,
      {
        data: { status: "CANCELLED", delayReason: "Unauthorized" },
      }
    );
    expect([403, 404]).toContain(patchForeignTrip.status());

    // 9. Resident tracks complaint with ticket + phone and sees resolution note
    await consumerPage.goto(`/complaints/track?ticket=${ticket1}`);
    await consumerPage.getByLabel("Mobile Number").fill("9845099887");
    await consumerPage.getByRole("button", { name: "Check status" }).click();
    await expect(
      consumerPage.getByText("Resolution note: Additional tanker dispatched to Kadri Park.")
    ).toBeVisible();

    await adminContext.close();
    await otherAdminContext.close();
    await consumerContext.close();
  });
});
