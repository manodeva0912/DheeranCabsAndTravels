import { expect, test, type Page } from "@playwright/test";

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

const pickup = { id: "R:1", label: "Erode railway station, Tamil Nadu, India", latitude: 11.3424, longitude: 77.7282 };
const drop = { id: "R:2", label: "Coimbatore railway station, Tamil Nadu, India", latitude: 10.9958, longitude: 76.9667 };

async function mockMaps(page: Page, routeUnavailable = false) {
  const routeRequests: Array<{ pickup: object; drop: object; roundTrip: boolean }> = [];
  await page.route("**/api/places?*", async (route) => {
    const query = new URL(route.request().url()).searchParams.get("q") || "";
    const place = query.toLowerCase().includes("erode") ? pickup : drop;
    await route.fulfill({ json: { places: [place], attribution: "© OpenStreetMap contributors" } });
  });
  await page.route("**/api/route", async (route) => {
    const request = route.request().postDataJSON();
    routeRequests.push(request);
    if (routeUnavailable) {
      await route.fulfill({ status: 503, json: { error: { code: "MAPS_NOT_CONFIGURED", message: "Route estimates are unavailable. Please request a personal quote." } } });
      return;
    }
    // Mirror the real API's strict DTO validation, rather than hiding extra keys.
    if (Object.keys(request.pickup).sort().join() !== "latitude,longitude" || Object.keys(request.drop).sort().join() !== "latitude,longitude") {
      await route.fulfill({ status: 400, json: { error: { code: "INVALID_ROUTE", message: "Unexpected coordinate fields." } } });
      return;
    }
    await route.fulfill({ json: { oneWayDistanceKm: 100, journeyMultiplier: 1, distanceKm: 100, durationMinutes: 120, attribution: "Test road routing" } });
  });
  return routeRequests;
}

async function chooseRoute(page: Page) {
  const form = page.getByRole("form", { name: "Cab booking enquiry" });
  await form.getByRole("combobox", { name: "Pickup location", exact: true }).fill("Erode railway");
  await page.getByRole("option", { name: pickup.label, exact: true }).click();
  await form.getByRole("combobox", { name: "Drop location", exact: true }).fill("Coimbatore railway");
  // Exercise keyboard selection as well as pointer selection.
  await expect(page.getByRole("option", { name: drop.label, exact: true })).toBeVisible();
  await form.getByRole("combobox", { name: "Drop location", exact: true }).press("ArrowDown");
  await form.getByRole("combobox", { name: "Drop location", exact: true }).press("Enter");
  await expect(form.getByRole("combobox", { name: "Drop location", exact: true })).toHaveValue(drop.label);
  return form;
}

async function prepareEnquiry(page: Page) {
  await page.evaluate(() => {
    Object.defineProperty(window, "__farePopupUrl", { value: "", writable: true });
    window.open = ((url: unknown) => {
      (window as unknown as { __farePopupUrl: unknown }).__farePopupUrl = url;
      return null;
    }) as typeof window.open;
  });
  const form = page.getByRole("form", { name: "Cab booking enquiry" });
  await form.getByLabel("Your name").fill("Browser Test Passenger");
  await form.getByLabel("Mobile number").fill("9629372947");
  await form.getByLabel("Pickup date").fill(new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10));
  await form.getByLabel("Pickup time").fill("09:30");
  return form;
}

test("map-selected distance drives both car prices, waiting and round trips", async ({ page }, testInfo) => {
  const requests = await mockMaps(page);
  await page.goto("/");
  const form = await chooseRoute(page);
  const fare = form.locator('[aria-label="Trip fare estimate"]');
  await expect(fare.locator(".fare-total strong")).toHaveText("₹1,300");
  await expect(fare.locator(".fare-distance")).toContainText("100");
  await form.getByRole("radio", { name: /7 seater/ }).check();
  await expect(fare.locator(".fare-total strong")).toHaveText("₹2,500");
  await form.getByLabel("Expected waiting time").fill("2");
  await expect(fare.locator(".fare-total strong")).toHaveText("₹2,650");
  await page.locator("#booking").screenshot({ path: testInfo.outputPath("booking-estimate.png") });
  await form.getByLabel("Trip type").selectOption("Round Trip");
  await expect(fare.locator(".fare-total strong")).toHaveText("₹5,150");
  await expect(fare).toContainText("100 km one way × 2 = 200 km round trip.");
  expect(requests).toHaveLength(1);
  expect(requests[0].roundTrip).toBe(false);
  for (const request of requests) {
    expect(request.pickup).toEqual({ latitude: pickup.latitude, longitude: pickup.longitude });
    expect(request.drop).toEqual({ latitude: drop.latitude, longitude: drop.longitude });
  }
});

test("editing a selected address clears stale fare and sends a quote enquiry", async ({ page }) => {
  await mockMaps(page);
  await page.goto("/");
  const form = await chooseRoute(page);
  await expect(form.locator(".fare-total strong")).toHaveText("₹1,300");
  await form.getByRole("combobox", { name: "Drop location", exact: true }).fill("Another destination entered manually");
  await expect(form.locator(".fare-total")).toHaveCount(0);
  await expect(form.locator(".fare-placeholder")).toContainText("Select pickup and drop");
  await prepareEnquiry(page);
  await form.getByRole("button", { name: "Enquire on WhatsApp" }).click();
  await expect(form.locator(".form-status")).toBeVisible();
  const link = await page.evaluate(() => (window as unknown as { __farePopupUrl: string }).__farePopupUrl);
  const message = new URL(link).searchParams.get("text")!;
  expect(message).toContain("Another destination entered manually");
  expect(message).toContain("Fare estimate unavailable; please quote.");
  expect(message).not.toContain("Estimated total:");
});

test("map failure shows a usable fallback and never fabricates a fare", async ({ page }) => {
  await mockMaps(page, true);
  await page.goto("/");
  const form = await chooseRoute(page);
  await expect(form.locator(".fare-route-error")).toContainText("Route estimates are unavailable");
  await expect(form.locator(".fare-total")).toHaveCount(0);
  await expect(form.getByRole("button", { name: "Try route again" })).toBeVisible();
  await prepareEnquiry(page);
  await form.getByRole("button", { name: "Enquire on WhatsApp" }).click();
  await expect(form.locator(".form-status")).toBeVisible();
  const link = await page.evaluate(() => (window as unknown as { __farePopupUrl: string }).__farePopupUrl);
  expect(new URL(link).searchParams.get("text")).toContain("Fare estimate unavailable; please quote.");
});

test("a calculated fare is included in the prepared WhatsApp enquiry", async ({ page }) => {
  await mockMaps(page);
  await page.goto("/");
  const form = await chooseRoute(page);
  await form.getByRole("radio", { name: /7 seater/ }).check();
  await form.getByLabel("Expected waiting time").fill("2");
  await expect(form.locator(".fare-total strong")).toHaveText("₹2,650");
  await prepareEnquiry(page);
  await form.getByRole("button", { name: "Enquire on WhatsApp" }).click();
  await expect(form.locator(".form-status")).toBeVisible();
  const link = await page.evaluate(() => (window as unknown as { __farePopupUrl: string }).__farePopupUrl);
  const message = new URL(link).searchParams.get("text")!;
  for (const detail of ["Car type: 7 seater", "Distance rate: ₹25/km", "Estimated journey distance: 100 km", "Waiting hours: 2", "Estimated waiting charge: ₹150", "Estimated total: ₹2,650"]) expect(message).toContain(detail);
});


test("Erode to Guruvareddiyur keeps 42.32 km one way and 84.64 km round trip", async ({ page }) => {
  const origin = { id: "N:314626472", label: "Erode, Tamil Nadu, India", latitude: 11.3306483, longitude: 77.7276519 };
  const destination = { id: "N:5223098103", label: "Guruvareddiyur, Anthiyur, Tamil Nadu, India", latitude: 11.6423077, longitude: 77.6802128 };
  const requests: unknown[] = [];
  await page.route("**/api/places?*", async (route) => {
    const q = new URL(route.request().url()).searchParams.get("q") || "";
    await route.fulfill({ json: { places: [q.toLowerCase().includes("erode") ? origin : destination] } });
  });
  await page.route("**/api/route", async (route) => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ json: { oneWayDistanceKm: 42.32, journeyMultiplier: 1, distanceKm: 42.32, durationMinutes: 39.67 } });
  });
  await page.goto("/");
  await expect(page.locator('#reviews [aria-busy="false"]')).toBeVisible();
  const form = page.getByRole("form", { name: "Cab booking enquiry" });
  await expect(form.locator("#booking-trip-type option")).toHaveText(["One Way", "Round Trip"]);
  await form.getByRole("combobox", { name: "Pickup location", exact: true }).fill("Erode");
  await page.getByRole("option", { name: origin.label, exact: true }).click();
  await form.getByRole("combobox", { name: "Drop location", exact: true }).fill("Guruvareddiyur");
  await page.getByRole("option", { name: destination.label, exact: true }).click();
  await expect(form.locator(".fare-distance > div > strong")).toHaveText("42.32 km");
  await expect(form.locator(".fare-total strong")).toHaveText("₹550.16");
  await form.getByLabel("Trip type").selectOption("Round Trip");
  await expect(form.locator(".fare-distance > div > strong")).toHaveText("84.64 km");
  await expect(form.locator(".fare-total strong")).toHaveText("₹1,100.32");
  await expect(form.locator(".fare-route-note")).toContainText("42.32 km one way × 2 = 84.64 km round trip.");
  await form.getByLabel("Trip type").selectOption("One Way");
  await expect(form.locator(".fare-distance > div > strong")).toHaveText("42.32 km");
  await expect(form.locator(".fare-total strong")).toHaveText("₹550.16");
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({ roundTrip: false });
});
