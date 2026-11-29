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
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "save image" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^keysmash-words-\d+wpm\.png$/);
  const downloadPath = await download.path();
  if (!downloadPath) throw new Error("Result card download was not written.");
  expect((await readFile(downloadPath)).subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");

  await page.getByRole("button", { name: "share card" }).click();
  await expect(page.getByRole("button", { name: "link copied!" })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("keysmash.e2e-share"))).toContain("KEYSMASH");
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
