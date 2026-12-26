import { expect, test } from "@playwright/test";

// A French photo with two chevron signs and a road-line clue, checked by hand.
const SPOT = "/explore/fr?image=294251239014355";

test("opening the site drops you into a spot", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/explore\/[a-z]{2}\?image=\d+/);
  await expect(page.getByRole("button", { name: /In view/ })).toBeVisible({
    timeout: 30000,
  });
});

test("the In view list opens a clue card", async ({ page }) => {
  await page.goto(SPOT);
  const inView = page.getByRole("button", { name: "In view (3)" });
  await inView.click({ timeout: 30000 });
  const item = page
    .getByRole("button", { name: /White chevrons on blue/ })
    .first();
  await item.click();
  await expect(page.getByText(/^Checked by hand ·/)).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open the clue page" }),
  ).toBeVisible();
  // The keyboard moves into the card, and back to the list when it closes.
  await expect(page.getByRole("region", { name: "Clue card" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("link", { name: "Open the clue page" }),
  ).toBeHidden();
  await expect(item).toBeFocused();
});

test("N jumps to another spot and Back returns", async ({ page }) => {
  await page.goto(SPOT);
  await expect(page.getByRole("button", { name: "In view (3)" })).toBeVisible({
    timeout: 30000,
  });
  await page.keyboard.press("n");
  await expect(page).not.toHaveURL(/294251239014355/);
  await expect(page).toHaveURL(/image=\d+/);
  await page.goBack();
  await expect(page).toHaveURL(/294251239014355/);
});

test("a country without photos says so", async ({ page }) => {
  await page.goto("/explore/xx");
  await expect(page.getByRole("alert")).toContainText("no imagery to explore");
});
