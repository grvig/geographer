import { expect, test } from "@playwright/test";

test.use({
  viewport: { width: 375, height: 740 },
  hasTouch: true,
  isMobile: true,
});

test("keyboard hints are left out on a touch screen", async ({ page }) => {
  await page.goto("/explore/us?image=1010565571011058");
  await expect(page.getByRole("button", { name: "New spot" })).toBeVisible();
  await expect(page.locator("kbd:visible")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Keyboard shortcuts" }),
  ).toBeHidden();
});

test("a tap on an outline opens its card inside the screen", async ({
  page,
}) => {
  // An American photo whose yellow centre line runs to the bottom left.
  await page.goto("/explore/us?image=1010565571011058");
  await expect(page.getByRole("button", { name: /In view/ })).toBeVisible({
    timeout: 30000,
  });
  const card = page.getByRole("region", { name: "Clue card" });
  // The photo sharpens and its outlines appear a moment after the list does.
  await expect(async () => {
    await page.touchscreen.tap(20, 490);
    await expect(card).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 30000 });
  await expect(card).toContainText("Yellow centre line");
  const box = await card.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(375);
  await page.getByRole("button", { name: "Close card" }).click();
  await expect(card).toBeHidden();
});
