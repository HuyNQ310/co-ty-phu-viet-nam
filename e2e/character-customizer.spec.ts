import { join } from "node:path";
import { expect, type Page, type TestInfo, test } from "@playwright/test";

function screenshotPath(testInfo: TestInfo, filename: string): string {
  const customDir = process.env.VERIFY_SCREENSHOT_DIR;
  return customDir ? join(customDir, filename) : testInfo.outputPath(filename);
}

async function seedVi(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "polytour.settings.v1",
      JSON.stringify({
        version: 1,
        locale: "vi",
        boardMap: "vietnam",
        graphics: "high",
        boardZoom: 1,
        boardViewLocked: false,
        reducedMotion: "on",
      }),
    );
    localStorage.setItem("polytour.locale", "vi");
  });
}

// 120x120 synthetic PNG portrait with clear oval head silhouette for upload tests.
async function makeSamplePortraitPng(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 120;
    c.height = 120;
    const ctx = c.getContext("2d");
    if (!ctx) return "";
    ctx.fillStyle = "#bfe6f2";
    ctx.fillRect(0, 0, 120, 120);
    // Hair + head + eyes + smile + shirt
    ctx.fillStyle = "#2b1e16";
    ctx.beginPath();
    ctx.arc(60, 46, 32, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#f7c79b";
    ctx.beginPath();
    ctx.ellipse(60, 56, 26, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1b1d26";
    ctx.beginPath();
    ctx.arc(49, 52, 3.5, 0, Math.PI * 2);
    ctx.arc(71, 52, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8a3a2f";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(60, 62, 10, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.fillStyle = "#2b5f8a";
    ctx.fillRect(28, 88, 64, 32);
    return c.toDataURL("image/png").split(",")[1];
  });
  return Buffer.from(base64, "base64");
}

test("welcome button, settings separation, 7 sets, live proportions, AI/Oval face, persistence, 2-client sync, and mobile landscape", async ({
  browser,
}, testInfo) => {
  const hostContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const guestContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const hostPage = await hostContext.newPage();
  const guestPage = await guestContext.newPage();

  const hostErrors: string[] = [];
  const externalAiRequests: string[] = [];
  hostPage.on("pageerror", (err) => hostErrors.push(err.message));
  hostPage.on("request", (req) => {
    const url = req.url();
    if (
      (url.includes("mediapipe") ||
        url.includes("tflite") ||
        url.includes("wasm")) &&
      !url.startsWith("http://127.0.0.1") &&
      !url.startsWith("http://localhost")
    ) {
      externalAiRequests.push(url);
    }
  });

  try {
    await seedVi(hostPage);
    await seedVi(guestPage);

    await hostPage.goto("/");
    const welcomeCharBtn = hostPage.locator(".welcome-character-btn");
    await expect(welcomeCharBtn).toBeVisible();
    await expect(welcomeCharBtn).toContainText("Nhân vật");

    // Verify Settings does NOT contain old CharacterPicker
    await hostPage.locator(".personal-settings-trigger").click();
    const settingsDialog = hostPage.locator(".pause-dialog");
    await expect(settingsDialog).toBeVisible();
    await expect(settingsDialog).not.toContainText("Nhân vật trên máy này");
    await settingsDialog.getByRole("button", { name: "Đóng" }).click();
    await expect(settingsDialog).not.toBeVisible();

    await hostPage.screenshot({
      path: screenshotPath(testInfo, "01-welcome-button-desktop.png"),
    });

    // Open standalone Character Customizer from Welcome
    await welcomeCharBtn.click();
    const modal = hostPage.locator("dialog.character-customizer");
    await expect(modal).toBeVisible();
    await expect(
      modal.locator("[data-testid='customizer-stage'] canvas"),
    ).toBeVisible();

    // Pick Boss Baby -> auto-applies 80 / 122 / 118
    await modal.locator('[data-set-id="boss_baby"]').click();
    await expect(modal.locator(".customizer-stats")).toContainText(
      "Nhóc Trùm · 80% · 122% · 118%",
    );
    await hostPage.waitForTimeout(250);
    await hostPage.screenshot({
      path: screenshotPath(testInfo, "02-customizer-boss-baby-3d.png"),
    });

    // Pick Goku -> auto-applies 120 / 104 / 95
    await modal.locator('[data-set-id="goku"]').click();
    await expect(modal.locator(".customizer-stats")).toContainText(
      "Son Goku · 120% · 104% · 95%",
    );

    // Drag height slider & reset via Default button
    const heightSlider = modal.getByLabel("Chiều cao");
    await heightSlider.fill("125");
    await expect(modal.locator(".customizer-stats")).toContainText("125%");
    await modal.getByRole("button", { name: "Mặc định" }).click();
    await expect(modal.locator(".customizer-stats")).toContainText(
      "Son Goku · 120% · 104% · 95%",
    );

    // Drag 3D stage horizontally 360 deg
    const stageBox = await modal
      .locator("[data-testid='customizer-stage']")
      .boundingBox();
    expect(stageBox).not.toBeNull();
    if (stageBox) {
      await hostPage.mouse.move(
        stageBox.x + stageBox.width / 2,
        stageBox.y + stageBox.height / 2,
      );
      await hostPage.mouse.down();
      await hostPage.mouse.move(
        stageBox.x + stageBox.width / 2 + 140,
        stageBox.y + stageBox.height / 2,
        { steps: 6 },
      );
      await hostPage.mouse.move(
        stageBox.x + stageBox.width / 2 + 20,
        stageBox.y + stageBox.height / 2,
        { steps: 6 },
      );
      await hostPage.mouse.up();
    }

    // Switch to Luffy & upload sample portrait (triggers self-hosted AI or clean Oval fallback)
    await modal.locator('[data-set-id="luffy"]').click();
    const pngBuffer = await makeSamplePortraitPng(hostPage);
    await modal.locator("#customizer-face-file").setInputFiles({
      name: "portrait.png",
      mimeType: "image/png",
      buffer: pngBuffer,
    });
    // Wait until analyzing finishes and face tools appear
    await expect(modal.locator(".customizer-face-tools")).toBeVisible({
      timeout: 30_000,
    });
    await hostPage.waitForTimeout(300);
    await hostPage.screenshot({
      path: screenshotPath(testInfo, "03-customizer-custom-face-luffy-3d.png"),
    });

    // Apply & verify persistence across reload
    await modal.getByRole("button", { name: "Áp dụng" }).click();
    await expect(modal).not.toBeVisible();
    await expect(welcomeCharBtn).toContainText("Luffy");
    await hostPage.reload();
    await expect(hostPage.locator(".welcome-character-btn")).toContainText(
      "Luffy",
    );

    // Create a room with Host -> avatar auto-uploads & renders in Lobby
    await hostPage.getByLabel("Tên người chơi").fill("HostLuffy");
    await hostPage.locator(".welcome-play").click();
    await expect(hostPage.locator(".room-lobby")).toBeVisible();
    const codeText =
      (
        await hostPage.locator(".room-code-block strong").textContent()
      )?.trim() ?? "";
    expect(codeText).toMatch(/^[A-Z0-9]{6}$/);

    // Guest joins & customizes own seat in Lobby -> syncs to Host
    await guestPage.goto("/");
    await guestPage.getByLabel("Tên người chơi").fill("GuestAnya");
    await guestPage.getByLabel("Bạn có mã phòng?").fill(codeText);
    await guestPage.locator(".join-form .button.ink").click();
    await expect(guestPage.locator(".room-lobby")).toBeVisible();

    // Guest opens customizer directly from own Lobby seat card button
    const guestEditBtn = guestPage.locator(
      '.lobby-seat[data-seat="1"] .seat-customize',
    );
    await expect(guestEditBtn).toBeVisible();
    await guestEditBtn.click();

    const guestModal = guestPage.locator("dialog.character-customizer");
    await expect(guestModal).toBeVisible();
    await guestModal.locator('[data-set-id="anya"]').click();
    await guestModal.getByRole("button", { name: "Áp dụng" }).click();
    await expect(guestModal).not.toBeVisible();

    // Both Host and Guest Lobby cards render synced avatars (Luffy image + Anya)
    await expect(
      hostPage.locator('.lobby-seat[data-seat="0"] .player-avatar image'),
    ).toHaveCount(1, { timeout: 10_000 });
    await expect(
      guestPage.locator('.lobby-seat[data-seat="0"] .player-avatar image'),
    ).toHaveCount(1, { timeout: 10_000 });

    await hostPage.waitForTimeout(300);
    await hostPage.screenshot({
      path: screenshotPath(testInfo, "04-lobby-2clients-synced.png"),
    });

    // Start game & verify 3D board pawns render cleanly with custom sets/faces
    await hostPage.locator(".welcome-play").click();
    await expect(hostPage.locator(".match-topbar")).toBeVisible({
      timeout: 15_000,
    });
    await expect(hostPage.locator(".board-stage canvas")).toBeVisible({
      timeout: 15_000,
    });
    const startOrderBtn = hostPage.getByRole("button", {
      name: "Bắt đầu chơi",
    });
    if (await startOrderBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await startOrderBtn.click();
    }
    await hostPage.waitForTimeout(700);
    await hostPage.screenshot({
      path: screenshotPath(testInfo, "05-board-3d-pawns-heights-faces.png"),
    });

    // Mobile landscape responsiveness for Character Customizer on a clean session
    const mobileContext = await browser.newContext({
      viewport: { width: 844, height: 390 },
    });
    const mobilePage = await mobileContext.newPage();
    try {
      await seedVi(mobilePage);
      for (const vp of [
        { width: 667, height: 375 },
        { width: 844, height: 390 },
        { width: 915, height: 412 },
      ]) {
        await mobilePage.setViewportSize(vp);
        await mobilePage.goto("/");
        await mobilePage.locator(".welcome-character-btn").click();
        const mobModal = mobilePage.locator("dialog.character-customizer");
        await expect(mobModal).toBeVisible();
        const overflow = await mobilePage.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflow).toBe(false);
        if (vp.width === 844) {
          await mobilePage.waitForTimeout(250);
          await mobilePage.screenshot({
            path: screenshotPath(
              testInfo,
              "06-customizer-mobile-landscape-844x390.png",
            ),
          });
        }
        await mobModal.getByRole("button", { name: "Hủy" }).click();
      }
    } finally {
      await mobileContext.close();
    }

    expect(externalAiRequests).toEqual([]);
    expect(hostErrors).toEqual([]);
  } finally {
    await hostContext.close();
    await guestContext.close();
  }
});
