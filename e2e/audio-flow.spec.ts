import { expect, type Page, test } from "@playwright/test";
import {
  audioUrl,
  MUSIC,
  type MusicId,
  SOUND_IDS,
  SOUNDS,
} from "../src/client/audio/catalogue.js";
import { DESKTOP_SIZES } from "./desktop-sizes.js";

type AudioWindow = Window & { gameAudioMedia: HTMLMediaElement[] };

const SETTINGS_KEY = "polytour.settings.v1";

/** Records the music players the page creates; they are never in the DOM. */
async function watchMusic(page: Page) {
  await page.addInitScript(() => {
    const surface = window as unknown as AudioWindow;
    surface.gameAudioMedia = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (!surface.gameAudioMedia.includes(this))
        surface.gameAudioMedia.push(this);
      return play.call(this);
    };
  });
  const files: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/assets/audio/")) files.push(pathname);
  });
  return {
    files,
    audible: () =>
      page.evaluate(() =>
        (window as unknown as AudioWindow).gameAudioMedia
          .filter((media) => !media.paused && media.volume > 0)
          .map((media) => media.src.replace(location.origin, ""))
          .filter((path) => path.startsWith("/assets/audio/")),
      ),
  };
}

test("serves every audio file the game can play", async ({ request }) => {
  for (const id of [...(Object.keys(MUSIC) as MusicId[]), ...SOUND_IDS]) {
    const response = await request.get(audioUrl(id));
    expect(response.status(), id).toBe(200);
    expect(response.headers()["content-type"], id).toMatch(/webm/);
  }
});

test("waits for a first click, changes music with the match and remembers the mute", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const { files, audible } = await watchMusic(page);
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Jouer", exact: true }),
  ).toBeVisible();
  await page.waitForLoadState("load");
  expect(files).toEqual([]);

  const elevator = audioUrl("local-forecast-elevator");
  await page.locator("#player-name").click();
  await expect.poll(audible).toEqual([elevator]);
  await page.locator("#player-name").fill("Ada");
  await page.getByRole("button", { name: "Jouer", exact: true }).click();
  await expect(page.locator(".lobby-seats")).toContainText("Atlas", {
    timeout: 15_000,
  });
  expect(await audible()).toEqual([elevator]);

  await page.getByRole("button", { name: "Démarrer la partie" }).click();
  const matchMusic = (Object.keys(MUSIC) as MusicId[])
    .filter((id) => id !== "local-forecast-elevator")
    .map((id) => audioUrl(id));
  await expect
    .poll(
      async () => {
        const playing = await audible();
        return playing.length === 1 && matchMusic.includes(playing[0] ?? "")
          ? "match"
          : playing;
      },
      { timeout: 20_000 },
    )
    .toBe("match");

  await expect(page.locator(".start-order-dialog[open]")).toHaveCount(0);
  const mute = page.locator(".game-tools .sound-toggle");
  await expect(mute).toHaveAttribute("aria-pressed", "false");
  await mute.dispatchEvent("click");
  await expect(mute).toHaveAttribute("aria-pressed", "true");
  await expect.poll(audible).toEqual([]);

  await page.reload();
  await expect(mute).toHaveAttribute("aria-pressed", "true");
  files.length = 0;
  await page.mouse.click(5, 5);
  await page.waitForTimeout(500);
  expect(files).toEqual([]);
  await mute.dispatchEvent("click");
  await page.mouse.click(5, 5);
  await expect.poll(async () => (await audible()).length).toBe(1);
  expect(errors).toEqual([]);
});

test("resumes a piece where it was, however slowly it starts again", async ({
  page,
}) => {
  await watchMusic(page);
  // The first start is normal. The next ones take longer than the fade-in.
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    let starts = 0;
    HTMLMediaElement.prototype.play = async function () {
      if (this.src.includes("/assets/audio/")) starts += 1;
      if (starts > 1) await new Promise((done) => setTimeout(done, 500));
      return play.call(this);
    };
  });
  const music = () =>
    page.evaluate(() => {
      const media = (window as unknown as AudioWindow).gameAudioMedia.find(
        ({ src }) => src.includes("/assets/audio/"),
      );
      return media
        ? { at: media.currentTime, paused: media.paused, volume: media.volume }
        : { at: 0, paused: true, volume: 0 };
    });
  await page.goto("/");
  await page.locator("#player-name").click();
  // The piece has to download first, which can be slow online.
  await expect
    .poll(async () => (await music()).at, { timeout: 20_000 })
    .toBeGreaterThan(3);
  const { volume } = await music();
  expect(volume).toBeGreaterThan(0);

  const mute = page.locator(".sound-toggle");
  const hide = (hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        value,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  for (const [stop, resume] of [
    [() => mute.click(), () => mute.click()],
    [() => hide(true), () => hide(false)],
  ] as const) {
    await stop();
    await expect.poll(async () => (await music()).paused).toBe(true);
    const { at } = await music();
    await resume();
    await expect
      .poll(async () => (await music()).volume)
      .toBeCloseTo(volume, 2);
    expect((await music()).at).toBeGreaterThan(at);
  }
});

test("respects saved sound and music toggles without unnecessary downloads", async ({
  page,
}) => {
  const { files, audible } = await watchMusic(page);
  await page.goto("/");
  await page.evaluate((key) => {
    localStorage.setItem(
      key,
      JSON.stringify({
        version: 1,
        graphics: "high",
        boardZoom: 1,
        boardViewLocked: false,
        reducedMotion: "system",
        locale: "fr",
        sound: false,
        music: false,
      }),
    );
  }, SETTINGS_KEY);

  await page.reload();
  files.length = 0;
  await expect(page.locator(".sound-toggle")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator("#player-name").click();
  await page.waitForTimeout(500);
  expect(files).toEqual([]);
  expect(await audible()).toEqual([]);

  await page.evaluate((key) => {
    localStorage.setItem(
      key,
      JSON.stringify({
        version: 1,
        graphics: "high",
        boardZoom: 1,
        boardViewLocked: false,
        reducedMotion: "system",
        locale: "fr",
        sound: true,
        music: false,
      }),
    );
  }, SETTINGS_KEY);

  await page.reload();
  files.length = 0;
  await expect(page.locator(".sound-toggle")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.locator("#player-name").click();
  await page.waitForTimeout(500);
  expect(files.filter((path) => path.includes("/music-"))).toEqual([]);
  expect(await audible()).toEqual([]);
});

test("sets both volumes, shows credits in all languages, and fits desktop sizes", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page.locator(".personal-settings-trigger").click();
  await page.getByRole("tab", { name: "Audio", exact: true }).click();
  const panel = page.getByRole("tabpanel");
  const music = panel.getByRole("slider", { name: "Musique", exact: true });
  const effects = panel.getByRole("slider", { name: "Bruitages", exact: true });
  await expect(music).toHaveValue("0.5");
  await expect(effects).toHaveValue("0.7");
  await music.press("ArrowLeft");
  await effects.press("End");
  await expect(music).toHaveAttribute("aria-valuetext", "45 %");
  await expect(effects).toHaveAttribute("aria-valuetext", "100 %");
  await panel
    .getByRole("checkbox", { name: "Couper le son", exact: true })
    .check();
  await expect(music).toBeDisabled();
  await expect(effects).toBeDisabled();

  await panel.getByText("Crédits audio", { exact: true }).click();
  const allCredits = [
    ...Object.values(MUSIC),
    ...SOUND_IDS.map((sound) => SOUNDS[sound]),
  ];
  const expectCredits = async (modifiedText: string) => {
    await expect(panel).toContainText("Kevin MacLeod (incompetech.com)");
    await expect(
      panel.getByRole("link", {
        name: /Creative Commons: By Attribution 4\.0/,
      }),
    ).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");
    await expect(panel).toContainText(modifiedText);
    for (const { title } of allCredits)
      await expect(panel).toContainText(title);
  };

  await expectCredits(
    'Fichiers modifiés : découpés, volume égalisé et recompressés en Opus. "Bassa Island Game Loop" est répété quatre fois.',
  );

  for (const viewport of DESKTOP_SIZES.slice(0, 3)) {
    await page.setViewportSize(viewport);
    const layout = await page.locator(".pause-dialog").evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const body = element.querySelector(".pause-dialog-body");
      return {
        top: rect.top,
        bottom: rect.bottom,
        pageWidth: document.documentElement.scrollWidth,
        overflow: (body?.scrollWidth ?? 0) - (body?.clientWidth ?? 0),
      };
    });
    expect(layout.top).toBeGreaterThanOrEqual(0);
    expect(layout.bottom).toBeLessThanOrEqual(viewport.height);
    expect(layout.pageWidth).toBe(viewport.width);
    expect(layout.overflow).toBe(0);
    await page.screenshot({
      path: `.local/verification/audio-${testInfo.project.name}-${viewport.width}.png`,
    });
  }

  const language = page
    .locator(".pause-dialog")
    .getByLabel(/^(Langue|Language|Ngôn ngữ)$/);
  await language.selectOption("en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expectCredits(
    'Files modified: trimmed, loudness normalized and re-encoded as Opus. "Bassa Island Game Loop" is repeated four times.',
  );

  await language.selectOption("vi");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await expectCredits(
    'Các tệp đã được chỉnh sửa: cắt gọn, cân bằng âm lượng và mã hóa lại sang Opus. "Bassa Island Game Loop" được lặp lại bốn lần.',
  );
  await page.setViewportSize(DESKTOP_SIZES[1]);
  await page.screenshot({
    path: ".local/verification/audio-vi-1440.png",
  });

  await language.selectOption("fr");
  await page.reload();
  await page.locator(".personal-settings-trigger").click();
  await page.getByRole("tab", { name: "Audio", exact: true }).click();
  await expect(
    panel.getByRole("checkbox", { name: "Couper le son", exact: true }),
  ).toBeChecked();
  await expect(music).toHaveValue("0.45");
  await expect(effects).toHaveValue("1");
});
