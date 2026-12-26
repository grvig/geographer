import { expect, test } from "@playwright/test";

test("a round takes a pin, a guess and shows the answer", async ({ page }) => {
  await page.goto("/test?places=analysed");
  await expect(page.getByText("Round 1 of 5")).toBeVisible();
  const map = page.locator(".maplibregl-canvas");
  await map.waitFor({ timeout: 30000 });
  await map.hover();
  await map.click();
  const guess = page.getByRole("button", { name: "Guess", exact: true });
  await expect(guess).toBeEnabled({ timeout: 30000 });
  await guess.click();
  await expect(page.getByText(/^This was /)).toBeVisible();
  await expect(page.getByText(/^Your guess \(green\)/)).toBeVisible();
  await page.getByRole("button", { name: "Next round" }).click();
  await expect(page.getByText("Round 2 of 5")).toBeVisible();
});

test("a round can be played from the keyboard", async ({ page }) => {
  await page.goto("/test?places=analysed");
  const map = page.locator(".maplibregl-canvas");
  await map.waitFor({ timeout: 30000 });
  await map.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  const guess = page.getByRole("button", { name: "Guess", exact: true });
  await expect(guess).toBeEnabled({ timeout: 30000 });
  await page.keyboard.press("Space");
  await expect(page.getByText(/^This was /)).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Round 2 of 5")).toBeVisible();
});

test("the daily test gives everyone the same first photo", async ({
  browser,
}) => {
  const shown = [];
  for (let visitor = 0; visitor < 2; visitor += 1) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const request = page.waitForRequest(/image_ids=/);
    await page.goto("/test?daily");
    shown.push(new URL((await request).url()).searchParams.get("image_ids"));
    await context.close();
  }
  expect(shown[0]).toMatch(/^\d+$/);
  expect(shown[1]).toBe(shown[0]);
});
