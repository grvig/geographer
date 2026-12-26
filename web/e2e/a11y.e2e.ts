import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Automatic checks catch only part of what makes a page hard to use, but they
// keep missing names, headings and weak contrast from coming back.
async function expectNoProblems(page: Page) {
  // MapillaryJS draws the photo and its own credit outside our markup.
  const scan = new AxeBuilder({ page }).exclude(".mapillary-interactive");
  const { violations } = await scan.analyze();
  const found = violations.map(
    ({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(", ")}`,
  );
  expect(found).toEqual([]);
}

const PAGES = [
  ["/clues", "Clues"],
  ["/clues/fr-chevron-white-on-blue", "White chevrons on blue"],
  ["/about", "About"],
  ["/no-such-page", "Page not found"],
] as const;

for (const [path, heading] of PAGES) {
  test(`${path} has no accessibility problems`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      heading,
    );
    await expectNoProblems(page);
  });
}

test("exploring has no accessibility problems", async ({ page }) => {
  await page.goto("/explore/fr?image=294251239014355");
  const inView = page.getByRole("button", { name: "In view (3)" });
  await inView.click({ timeout: 30000 });
  await page
    .getByRole("button", { name: /White chevrons on blue/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Menu" }).click();
  await expectNoProblems(page);
});

test("the test has no accessibility problems", async ({ page }) => {
  await page.goto("/test?places=analysed");
  await page.locator(".maplibregl-canvas").waitFor({ timeout: 30000 });
  await expectNoProblems(page);
});
