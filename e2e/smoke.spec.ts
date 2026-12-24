import { expect, test } from "@playwright/test";
import packageMetadata from "../package.json" with { type: "json" };
import { chooseLanguage } from "./language.js";

test.describe("production app shell", () => {
  test("shows the package release version served by the Worker", async ({
    page,
    request,
  }) => {
    const response = await request.get("/api/version");
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toBe("no-store");
    expect(await response.json()).toEqual({ version: packageMetadata.version });
    await page.goto("/");
    const initialLang = await page.locator("html").getAttribute("lang");
    expect(["vi", "fr"]).toContain(initialLang);
    const playButton = page.getByRole("button", {
      name: initialLang === "vi" ? "Chơi" : "Jouer",
      exact: true,
    });
    for (const viewport of [
      { width: 1280, height: 720 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
    ]) {
      await page.setViewportSize(viewport);
      await expect(playButton).toBeInViewport();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
    await chooseLanguage(page, "en");
    await expect(
      page.getByRole("button", { name: "Play", exact: true }),
    ).toBeInViewport();
  });

  test("loads the playable lobby and serves client routes", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");
    const initialLang = await page.locator("html").getAttribute("lang");
    expect(["vi", "fr"]).toContain(initialLang);
    const expectedTitle =
      initialLang === "vi"
        ? "Cờ Tỷ Phú - Trò chơi cờ tỷ phú 3D trực tuyến"
        : "Cờ Tỷ Phú - Jeu de plateau 3D en ligne";
    const playLabel = initialLang === "vi" ? "Chơi" : "Jouer";
    await expect(page).toHaveTitle(expectedTitle);
    await expect(
      page.getByRole("button", { name: playLabel, exact: true }),
    ).toBeVisible();
    const response = await page.goto("/rooms/ABC123");
    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("button", { name: playLabel, exact: true }),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("Worker routing", () => {
  test("keeps API errors separate from the SPA and does not create unknown rooms", async ({
    request,
  }) => {
    const health = await request.get("/api/health");
    expect(health.status()).toBe(200);
    expect(await health.json()).toEqual({ status: "ok" });
    const missing = await request.get("/api/does-not-exist");
    expect(missing.status()).toBe(404);
    expect(await missing.json()).toEqual({ error: "Not found" });
    const room = await request.get("/api/rooms/ZZZZZZ");
    expect(room.status()).toBe(404);
  });
});
