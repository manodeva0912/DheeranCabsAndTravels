import { expect, test } from "@playwright/test";

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

const isolatedReviewStorage = process.env.PLAYWRIGHT_ISOLATED_REVIEWS === "1"
  || (!process.env.PLAYWRIGHT_BASE_URL && process.env.PLAYWRIGHT_REUSE_SERVER !== "1");

test("customer review validates, commits on the server and survives page reload", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "One real submission avoids duplicate test records and rate limits.");
  test.skip(!isolatedReviewStorage, "Only run real review submissions against an explicitly isolated test database.");
  await page.goto("/");
  const form = page.getByRole("form", { name: "Customer review", exact: true });
  await expect(form).toBeVisible();
  await expect(page.getByText("Loading customer reviews…", { exact: true })).toHaveCount(0);
  await page.locator("#reviews").screenshot({ path: testInfo.outputPath("reviews-empty.png") });
  await form.getByRole("button", { name: "Publish review", exact: true }).click();
  await expect(form.getByLabel("Your name", { exact: false })).toHaveAttribute("aria-invalid", "true");
  await expect(form.getByRole("radiogroup", { name: "Your rating" })).toHaveAttribute("aria-invalid", "true");

  const name = `Local browser test ${Date.now()}`;
  const message = "Automated local persistence check. This is test data, not customer feedback.";
  await form.getByLabel("Your name", { exact: false }).fill(name);
  await form.getByRole("radio", { name: "5 stars", exact: true }).check();
  await form.getByLabel("Your review", { exact: false }).fill(message);
  await form.getByRole("checkbox", { name: "I agree to publish my name, rating and review on this website." }).check();
  const savedResponse = page.waitForResponse((response) => response.url().endsWith("/api/reviews") && response.request().method() === "POST");
  await form.getByRole("button", { name: "Publish review", exact: true }).click();
  const response = await savedResponse;
  expect(response.status()).toBe(201);
  const saved = await response.json();
  expect(saved.review).toMatchObject({ name, rating: 5, message });
  await expect(form.getByRole("status")).toContainText("saved and is now visible");
  await expect(page.getByRole("article", { name: `Review by ${name}`, exact: true })).toContainText(message);

  await page.reload();
  const review = page.getByRole("article", { name: `Review by ${name}`, exact: true });
  await expect(review).toContainText(message);
  await expect(review.getByRole("img", { name: "5 out of 5 stars" })).toBeVisible();
  const records = await page.evaluate(async () => {
    const response = await fetch("/api/reviews", { cache: "no-store" });
    return response.json();
  });
  expect(records.reviews.some((record: { id: string }) => record.id === saved.review.id)).toBe(true);
  await page.locator("#reviews").screenshot({ path: testInfo.outputPath("review-persisted-test.png") });
});
