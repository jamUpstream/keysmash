import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

test("PWA manifest and shell cache use the current install icons", async ({ request }) => {
  const manifestResponse = await request.get("/manifest.webmanifest");
  expect(manifestResponse.ok()).toBe(true);
  const manifest = await manifestResponse.json() as {
    icons?: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
  };
  expect(manifest.icons).toEqual([
    { src: "/icons/keysmash-k-v2-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icons/keysmash-k-v2-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ]);

  const workerResponse = await request.get("/sw.js");
  const worker = await workerResponse.text();
  expect(worker).toContain('const CACHE_NAME = "keysmash-shell-v2"');
  expect(worker).toContain("/icons/keysmash-k-v2-192.png");
  expect(worker).toContain("/icons/keysmash-k-v2-512.png");
});

test("guest test shell and security headers load", async ({ page }) => {
  const response = await page.goto("/?mode=words&value=10&seed=4242");

  expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  await expect(page.getByRole("link", { name: "KEYSMASH test" })).toBeVisible();
  await expect(page.getByText("Keyboard needed.")).toBeHidden();
  await expect(page.locator("[class*='wordsViewport']")).toBeVisible();
});

test("mobile test settings use one focused configuration modal", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?mode=time&value=30&seed=4242");
  await page.locator("#keysmash-loader").waitFor({ state: "detached" });

  await expect(page.getByLabel("Test configuration")).toBeHidden();
  const trigger = page.getByRole("button", { name: /test settings/i });
  await expect(trigger).toBeVisible();
  await trigger.click();

  const dialog = page.getByRole("dialog", { name: "Test settings" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "@ punctuation" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "# numbers" })).toBeVisible();
  await dialog.getByRole("button", { name: "@ punctuation" }).click();
  await expect(dialog.getByRole("button", { name: "@ punctuation" })).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "words", exact: true }).click();
  await dialog.getByRole("button", { name: "25", exact: true }).click();
  await dialog.getByRole("button", { name: "done", exact: true }).click();

  await expect(dialog).toBeHidden();
  await expect(trigger).toContainText("words · 25 words");
});

test("guest can finish a words test and keep the result locally", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string) => sessionStorage.setItem("keysmash.e2e-share", text),
      },
    });
  });
  await page.goto("/?mode=words&value=10&seed=4242");
  await page.locator("#keysmash-loader").waitFor({ state: "detached" });
  const words = await page.locator("[class*='wordsTrack'] > [class*='word']").allTextContents();
  const input = page.locator("textarea");
  await input.focus();
  await input.pressSequentially(words.join(" "), { delay: 2 });

  await expect(page).toHaveURL(/\/results\?test=/);
  await expect(page.getByRole("heading", { name: "You smashed it." })).toBeVisible();
  await expect(page.getByText("Saved on this device only.")).toBeVisible();
  await page.getByRole("button", { name: "share result" }).click();
  const shareDialog = page.getByRole("dialog", { name: "Share your smash." });
  await expect(shareDialog).toBeVisible();
  const cardPreview = shareDialog.getByRole("img", { name: /result card/i });
  const shareImageButton = shareDialog.getByRole("button", { name: "share image" });
  await expect(cardPreview).toBeVisible();
  const desktopCardBox = await cardPreview.boundingBox();
  const desktopButtonBox = await shareImageButton.boundingBox();
  expect(desktopButtonBox?.y).toBeGreaterThanOrEqual((desktopCardBox?.y ?? 0) + (desktopCardBox?.height ?? 0));

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileCardBox = await cardPreview.boundingBox();
  const mobileButtonBox = await shareImageButton.boundingBox();
  expect(mobileButtonBox?.y).toBeGreaterThanOrEqual((mobileCardBox?.y ?? 0) + (mobileCardBox?.height ?? 0));

  const downloadPromise = page.waitForEvent("download");
  await shareDialog.getByRole("button", { name: "save photo" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^keysmash-words-\d+wpm\.png$/);
  const downloadPath = await download.path();
  if (!downloadPath) throw new Error("Result card download was not written.");
  expect((await readFile(downloadPath)).subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");

  await shareDialog.getByRole("button", { name: "copy result link" }).click();
  await expect(shareDialog.getByRole("button", { name: "link copied!" })).toBeVisible();
  const shareUrl = await page.evaluate(() => sessionStorage.getItem("keysmash.e2e-share"));
  expect(shareUrl).toContain("/share/");
  expect(new URL(shareUrl ?? "").origin).toBe(new URL(page.url()).origin);

  await page.goto(shareUrl ?? "");
  await page.locator("#keysmash-loader").waitFor({ state: "detached" });
  await expect(page.getByRole("heading", { name: "Someone set the bar." })).toBeVisible();
  await expect(page.getByRole("link", { name: /smash this test/i })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Commands|Login|share result|next test|repeat same/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /next test|repeat same/i })).toHaveCount(0);
});

test("command palette keeps the keyboard selection in view", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Commands/i }).click();
  const search = page.getByPlaceholder("Type a command or setting...");
  await expect(search).toBeFocused();

  for (let index = 0; index < 45; index += 1) await search.press("ArrowDown");

  const active = page.getByRole("option", { selected: true });
  await expect(active).toBeInViewport();
  await expect(active).toBeVisible();
});

test("theme and color choices survive a reload", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Playful", exact: true }).first().click();
  await page.getByRole("button", { name: "Dusk", exact: true }).click();
  await page.reload();

  await expect(page.locator("html")).toHaveAttribute("data-theme", "playful");
  await expect(page.locator("html")).toHaveAttribute("data-variant", "4");
});
