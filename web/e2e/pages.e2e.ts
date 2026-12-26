import { expect, test } from "@playwright/test";

test("the clue library lists clues and filters them", async ({ page }) => {
  await page.goto("/clues");
  await expect(page.getByRole("heading", { name: "Clues" })).toBeVisible();
  const tiles = page.locator("main li");
  const all = await tiles.count();
  await page.getByLabel("Country").selectOption("IN");
  await expect(page).toHaveURL(/country=IN/);
  await expect.poll(() => tiles.count()).toBeLessThan(all);
  await page.getByLabel("Search").fill("nothing looks like this");
  await expect(page.getByText("No clues match these filters.")).toBeVisible();
});

test("a tile opens its clue page", async ({ page }) => {
  await page.goto("/clues");
  const tile = page.locator("main li a").first();
  const title = await tile.locator("p").first().innerText();
  await tile.click();
  await expect(page).toHaveURL(/\/clues\/[a-z-]+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page.getByText("Where it points")).toBeVisible();
});

test("an unknown clue and an unknown page say so", async ({ page }) => {
  await page.goto("/clues/no-such-clue");
  await expect(page.getByText("Clue not found")).toBeVisible();
  await page.goto("/no-such-page");
  await expect(page.getByRole("main")).toContainText("Page not found");
});

test("the review page is left out of the production build", async ({
  page,
}) => {
  await page.goto("/curate");
  await expect(page.getByRole("main")).toContainText("Page not found");
});
