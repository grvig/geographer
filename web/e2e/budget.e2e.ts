import { expect, test, type Page } from "@playwright/test";

// How much script, compressed, a page may load before it is usable. Raise a
// number only for something worth the wait.
const LIBRARY_KB = 150;
const EXPLORER_KB = 430;

async function scriptKb(page: Page) {
  const bytes = await page.evaluate(() => {
    const files = performance.getEntriesByType("resource");
    return files
      .filter((file) => /\/assets\/.*\.js$/.test(file.name))
      .map((file) => (file as PerformanceResourceTiming).encodedBodySize)
      .reduce((sum, size) => sum + size, 0);
  });
  return bytes / 1000;
}

test("the clue library stays light", async ({ page }) => {
  await page.goto("/clues");
  await expect(page.getByRole("heading", { name: "Clues" })).toBeVisible();
  expect(await scriptKb(page)).toBeLessThan(LIBRARY_KB);
});

test("the explorer shows its photo before loading the map", async ({
  page,
}) => {
  // Holds the map's code back, as a slow connection would.
  await page.route(/\/assets\/(Minimap|mapSetup)-.*\.js$/, () => {});
  await page.goto("/explore/fr?image=294251239014355");
  await expect(page.getByRole("button", { name: /In view/ })).toBeVisible({
    timeout: 30000,
  });
  expect(await scriptKb(page)).toBeLessThan(EXPLORER_KB);
});
