import { expect, test, type Page } from "@playwright/test";

async function openHome(page: Page) {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // Completion of this client-side load establishes that React has hydrated
  // before exercising a form that is present in the server-rendered HTML.
  await expect(page.locator('#reviews [aria-busy="true"]')).toHaveCount(0);
}

test("navigation and real business contact links", async ({
  page,
}) => {
  await openHome(page);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "YOUR JOURNEY.",
  );
  await expect(
    page.locator('a[href="tel:+919629372947"]').first(),
  ).toBeAttached();
  await expect(
    page.locator('a[href="tel:+917845869115"]').first(),
  ).toBeAttached();

  const internalTargets = await page
    .locator('a[href^="#"]')
    .evaluateAll((links) => [
      ...new Set(
        links.map((link) => link.getAttribute("href")).filter(Boolean),
      ),
    ]);
  for (const target of internalTargets) {
    expect(target).not.toBe("#");
    await expect(page.locator(target!)).toHaveCount(1);
  }
});

test("the approved logo loads and business hours are visible", async ({ page }) => {
  await openHome(page);
  for (const region of ["banner", "contentinfo"] as const) {
    const logo = page
      .getByRole(region)
      .getByRole("img", { name: "Dheeran Cab & Travels" });
    await logo.scrollIntoViewIfNeeded();
    await expect(logo).toBeVisible();
    await expect(logo).toHaveAttribute("src", "/images/dheeran-logo.webp");
    await expect
      .poll(() =>
        logo.evaluate(
          (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
        ),
      )
      .toBe(true);
  }
  await expect(
    page.locator("#contact").getByText("9:00 AM–6:00 PM IST"),
  ).toBeVisible();
  await expect(
    page.getByRole("contentinfo").getByText("9:00 AM–6:00 PM IST"),
  ).toBeVisible();
});

test("booking rejects an empty form and focuses the first invalid field", async ({
  page,
}) => {
  await openHome(page);
  const form = page.getByRole("form", { name: "Cab booking enquiry" });
  await form.getByRole("button", { name: "Enquire on WhatsApp" }).click();
  await expect(form.getByRole("alert")).toContainText(
    "check the highlighted fields",
  );
  await expect(form.getByLabel("Your name")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(form.getByLabel("Your name")).toBeFocused();
  await expect(form.getByLabel("Mobile number")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(form.getByRole("combobox", { name: "Pickup location", exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(form.getByLabel("Pickup date")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(form.locator(".form-status")).toHaveCount(0);
});

test("destination filters and quote buttons preselect the enquiry", async ({
  page,
}) => {
  await openHome(page);
  const gallery = page.locator("#destinations");
  await expect(gallery.locator(".destination-card")).toHaveCount(6);
  await gallery.getByRole("button", { name: "Temple trails" }).click();
  await expect(gallery.locator(".destination-card")).toHaveCount(2);
  await expect(
    gallery.getByRole("heading", { name: "Palani", exact: true }),
  ).toBeVisible();
  await expect(
    gallery.getByRole("heading", { name: "Ooty", exact: true }),
  ).toHaveCount(0);
  await gallery
    .getByRole("link", { name: "Request a quote for Palani", exact: true })
    .click();

  const form = page.getByRole("form", { name: "Cab booking enquiry" });
  await expect(form.getByLabel("Trip type")).toHaveValue("One Way");
  await expect(form.getByRole("combobox", { name: "Drop location", exact: true })).toHaveValue("Palani");

  await gallery.getByRole("button", { name: "Hill escapes" }).click();
  await expect(gallery.locator(".destination-card")).toHaveCount(4);
  await gallery.getByRole("button", { name: "All destinations" }).click();
  await expect(gallery.locator(".destination-card")).toHaveCount(6);
});

test("all seven service cards preselect their trip type", async ({ page }) => {
  await openHome(page);
  const selections = [
    ["Local Trips", "One Way"],
    ["Outstation Trips", "One Way"],
    ["Corporate Trips", "One Way"],
    ["Temple Visits", "One Way"],
    ["Marriage Trips", "One Way"],
    ["Tour Packages", "One Way"],
    ["Holiday Trips", "One Way"],
  ];
  const form = page.getByRole("form", { name: "Cab booking enquiry" });
  for (const [service, tripType] of selections) {
    const card = page
      .locator("#services article")
      .filter({
        has: page.getByRole("heading", { name: service, exact: true }),
      });
    await expect(card).toHaveCount(1);
    await card.getByRole("link").click();
    await expect(form.getByLabel("Trip type")).toHaveValue(tripType);
    await expect(form.locator('input[name="serviceName"]')).toHaveValue(service);
  }
});

test("booking prepares all details for WhatsApp without sending or confirming a ride", async ({
  page,
}) => {
  await openHome(page);
  // Capture the popup locally. This test never contacts WhatsApp or a phone number.
  await page.evaluate(() => {
    Object.defineProperty(window, "__enquiryPopupCalls", {
      value: [],
      writable: true,
    });
    window.open = ((...args: unknown[]) => {
      (
        window as unknown as { __enquiryPopupCalls: unknown[][] }
      ).__enquiryPopupCalls.push(args);
      return null;
    }) as typeof window.open;
  });
  const form = page.getByRole("form", { name: "Cab booking enquiry" });
  await form.getByLabel("Your name").fill("Meena Kumar");
  await form.getByLabel("Mobile number").fill("+91 78458 69115");
  await form.getByRole("combobox", { name: "Pickup location", exact: true }).fill("Erode railway station");
  await form.getByRole("combobox", { name: "Drop location", exact: true }).fill("Ooty & Coonoor");
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  await form.getByLabel("Pickup date").fill(tomorrow);
  await form.getByLabel("Pickup time").fill("09:30");
  await form.getByLabel("Trip type").selectOption("Round Trip");
  await form.getByLabel("Passengers").fill("3");
  await form
    .getByLabel("Anything else?")
    .fill("தமிழில் பேசவும். One child + two adults.");
  await form.getByRole("button", { name: "Enquire on WhatsApp" }).click();
  await expect(form.locator(".form-status")).toContainText("confirm availability");

  const calls = await page.evaluate(
    () =>
      (window as unknown as { __enquiryPopupCalls: string[][] })
        .__enquiryPopupCalls,
  );
  expect(calls).toHaveLength(1);
  const url = new URL(calls[0][0]);
  expect(url.origin).toBe("https://wa.me");
  expect(url.pathname).toBe("/919629372947");
  const message = url.searchParams.get("text")!;
  for (const detail of [
    "Meena Kumar",
    "+917845869115",
    "Erode railway station",
    "Ooty & Coonoor",
    "09:30 IST",
    "Round Trip",
    "Passengers: 3",
    "தமிழில் பேசவும். One child + two adults.",
  ]) {
    expect(message).toContain(detail);
  }
  await expect(
    form.getByRole("link", { name: "Continue in WhatsApp" }),
  ).toHaveAttribute("href", calls[0][0]);
  await form.getByRole("combobox", { name: "Drop location", exact: true }).fill("Coimbatore");
  await expect(form.locator(".form-status")).toHaveCount(0);
});

test("contact enquiry validates then hands off the customer's message", async ({
  page,
}) => {
  await openHome(page);
  await page.evaluate(() => {
    Object.defineProperty(window, "__contactPopupUrl", {
      value: "",
      writable: true,
    });
    window.open = ((url: unknown) => {
      (window as unknown as { __contactPopupUrl: unknown }).__contactPopupUrl =
        url;
      return null;
    }) as typeof window.open;
  });
  const form = page.getByRole("form", { name: "Contact enquiry" });
  await form.getByRole("button", { name: "Send enquiry on WhatsApp" }).click();
  await expect(form.getByRole("alert")).toBeVisible();
  await form.getByLabel("Your name").fill("Arun Kumar");
  await form.getByLabel("Mobile number").fill("9629372947");
  await form
    .getByLabel("How can we help?")
    .fill("Please help arrange a corporate journey from Erode.");
  await form.getByRole("button", { name: "Send enquiry on WhatsApp" }).click();
  await expect(form.getByRole("status")).toContainText("ready to send");
  const link = await page.evaluate(
    () =>
      (window as unknown as { __contactPopupUrl: string }).__contactPopupUrl,
  );
  expect(new URL(link).searchParams.get("text")).toContain(
    "Please help arrange a corporate journey from Erode.",
  );
});

test("mobile navigation closes after selection and on Escape", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "The navigation toggle is mobile only.");
  await openHome(page);
  const toggle = page.getByRole("button", { name: "Open navigation" });
  const navigation = page.getByRole("navigation", { name: "Main navigation" });
  await toggle.click();
  await expect(
    page.getByRole("button", { name: "Close navigation" }),
  ).toHaveAttribute("aria-expanded", "true");
  await navigation
    .getByRole("link", { name: "Our Fleet", exact: true })
    .click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(page).toHaveURL(/#fleet$/);
  await toggle.click();
  await page.keyboard.press("Escape");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toBeFocused();
});

test("layout remains within 360, 390, 768 and 1440 pixel viewports", async ({
  page,
}, testInfo) => {
  await openHome(page);
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(150);
    const dimensions = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
    }));
    expect(dimensions.document, `overflow at ${width}px`).toBeLessThanOrEqual(
      dimensions.viewport,
    );
    if (testInfo.project.name === "desktop-chromium") {
      await page.evaluate(() =>
        window.scrollTo({ top: 0, behavior: "instant" }),
      );
      await page.screenshot({ path: testInfo.outputPath(`hero-${width}.png`) });
    }
  }
  if (testInfo.project.name === "desktop-chromium") {
    // Bring each photograph into view so lazy images appear in the saved review.
    for (const image of await page.locator("main img").all()) {
      await image.scrollIntoViewIfNeeded();
      await expect(image).toHaveJSProperty("complete", true);
      await expect(image).not.toHaveJSProperty("naturalWidth", 0);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({
      path: testInfo.outputPath("desktop.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({
      path: testInfo.outputPath("mobile.png"),
      fullPage: true,
    });
  }
});
