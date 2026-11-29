import { expect, test } from "@playwright/test";

test("read-only highlights materialize only when needed @readonly-css", async ({ page }) => {
  await page.goto("/controlled.html?library=gigaboard");
  await page.waitForFunction(() => window.__controlledBench__ || window.__controlledError__);
  expect(await page.evaluate(() => window.__controlledError__)).toBeUndefined();
  const cell = page.locator('[data-square="e2"]');
  const contents = () =>
    cell.evaluate((el) => [
      getComputedStyle(el, "::before").content,
      getComputedStyle(el, "::after").content,
    ]);
  await expect.poll(contents).toEqual(["none", "none"]);
  await cell.evaluate((el) => {
    el.setAttribute("data-gb-selection", "selected");
    el.setAttribute("data-gb-last-move", "from");
  });
  await expect.poll(contents).toEqual(['""', '""']);
  await cell.evaluate((el) => {
    el.removeAttribute("data-gb-selection");
    el.removeAttribute("data-gb-last-move");
  });
  await expect.poll(contents).toEqual(["none", "none"]);
  await page
    .locator("[data-gb-view-only]")
    .evaluate((el) => el.removeAttribute("data-gb-view-only"));
  await expect.poll(contents).toEqual(['""', '""']);
  await expect(page.getByRole("grid").getByRole("gridcell")).toHaveCount(64);
});
