import { expect, test } from "@playwright/test";

test("user can start and pause a session", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Stillpoint" })).toBeVisible();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByText("In progress")).toBeVisible();
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByText("Paused")).toBeVisible();
});
