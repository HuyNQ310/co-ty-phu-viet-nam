import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  expect,
  type Locator,
  type Page,
  type TestInfo,
  test,
} from "@playwright/test";
import { defaultSeatAppearance } from "../src/shared/character.js";
import {
  createGame,
  DEFAULT_GAME_CONFIG,
  type PropertyState,
  type PublicState,
  type Seat,
  type SeatInfo,
  toPublic,
} from "../src/shared/engine/index.js";
import {
  PROTOCOL_VERSION,
  RoomConfigSchema,
  type ServerMessage,
} from "../src/shared/protocol/index.js";
import { clickBoardSpace } from "./board-interactions.js";

test.use({ reducedMotion: "reduce" });

const PORTRAIT_VIEWPORTS = [
  { name: "360x740", width: 360, height: 740 },
  { name: "375x667", width: 375, height: 667 },
  { name: "390x844", width: 390, height: 844 },
  { name: "430x932", width: 430, height: 932 },
] as const;

type Box = { x: number; y: number; width: number; height: number };

function shotPath(
  testInfo: TestInfo,
  viewportName: string,
  filename: string,
): string {
  const customDir = process.env.VERIFY_SCREENSHOT_DIR?.trim();
  const target = customDir
    ? join(customDir, viewportName, filename)
    : testInfo.outputPath(viewportName, filename);
  mkdirSync(dirname(target), { recursive: true });
  return target;
}

function overlaps(a: Box, b: Box, tolerance = 1): boolean {
  return (
    a.x < b.x + b.width - tolerance &&
    a.x + a.width - tolerance > b.x &&
    a.y < b.y + b.height - tolerance &&
    a.y + a.height - tolerance > b.y
  );
}

function assertInsideViewport(box: Box, vw: number, vh: number, label: string) {
  expect(box.x, `${label} left`).toBeGreaterThanOrEqual(-0.5);
  expect(box.y, `${label} top`).toBeGreaterThanOrEqual(-0.5);
  expect(box.x + box.width, `${label} right`).toBeLessThanOrEqual(vw + 0.5);
  expect(box.y + box.height, `${label} bottom`).toBeLessThanOrEqual(vh + 0.5);
}

function assertNoPairwiseOverlap(entries: Array<{ label: string; box: Box }>) {
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i];
      const b = entries[j];
      expect(
        overlaps(a.box, b.box),
        `Expected ${a.label} not to overlap ${b.label}`,
      ).toBe(false);
    }
  }
}

async function assertNoHorizontalOverflow(page: Page) {
  const report = await page.evaluate(() => {
    const docOverflow =
      document.documentElement.scrollWidth > window.innerWidth + 1;
    const selectors = [
      ".pause-tabs",
      ".city-card-deed",
      ".room-settings-main",
      ".lobby-seats",
      ".customizer-classic-grid",
    ];
    const offending: string[] = [];
    if (docOverflow) {
      offending.push(
        `document(${document.documentElement.scrollWidth}>${window.innerWidth})`,
      );
    }
    for (const sel of selectors) {
      for (const el of document.querySelectorAll<HTMLElement>(sel)) {
        if (el.offsetParent === null) continue;
        if (el.scrollWidth > el.clientWidth + 2) {
          offending.push(`${sel}(${el.scrollWidth}>${el.clientWidth})`);
        }
      }
    }
    return offending;
  });
  expect(report).toEqual([]);
}

async function assertTouchTarget(
  locator: Locator,
  minWidth = 40,
  minHeight = 40,
) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  expect(box.width).toBeGreaterThanOrEqual(minWidth);
  expect(box.height).toBeGreaterThanOrEqual(minHeight);
}

async function seedVietnamSettings(
  page: Page,
  locale: "vi" | "en" | "fr" = "vi",
  reducedMotion: "on" | "off" = "on",
) {
  await page.addInitScript(
    ({ lang, motion }) => {
      localStorage.setItem(
        "polytour.settings.v1",
        JSON.stringify({
          version: 1,
          locale: lang,
          boardMap: "vietnam",
          graphics: "high",
          boardZoom: 1,
          boardViewLocked: false,
          reducedMotion: motion,
        }),
      );
      localStorage.setItem("polytour.locale", lang);
    },
    { lang: locale, motion: reducedMotion },
  );
}

function buildShowcaseState(): PublicState {
  const now = Date.now();
  const seats: SeatInfo[] = [
    { playerId: "p0", name: "Minh", control: "human", seat: 0 },
    { playerId: "p1", name: "Lan", control: "human", seat: 1 },
    { playerId: "p2", name: "Huy", control: "bot", seat: 2 },
    { playerId: "p3", name: "Linh", control: "bot", seat: 3 },
  ];
  const base = toPublic(
    createGame(
      {
        ...DEFAULT_GAME_CONFIG,
        gameId: "portrait-showcase",
        boardRule: "country",
        economyRule: "reference",
        marketEvents: true,
        decisionSeconds: 60,
        festivalCount: 0,
      },
      seats,
      42,
      { now },
    ).state,
  );

  const ownedByTile = new Map<
    number,
    { owner: Seat; level: PropertyState["level"]; powerCutUntilLap?: number }
  >([
    [1, { owner: 0, level: 4, powerCutUntilLap: 3 }],
    [3, { owner: 0, level: 2 }],
    [6, { owner: 1, level: 4 }],
    [11, { owner: 2, level: 3 }],
    [13, { owner: 3, level: 1 }],
    [14, { owner: 3, level: 0 }],
    [19, { owner: 1, level: 0 }],
  ]);

  const properties = base.properties.map((prop) => {
    const patch = ownedByTile.get(prop.tile);
    if (!patch) return prop;
    return {
      ...prop,
      owner: patch.owner,
      level: patch.level,
      ...(patch.powerCutUntilLap !== undefined
        ? { powerCutUntilLap: patch.powerCutUntilLap }
        : {}),
    };
  });

  const players = base.players.map((player) => {
    const ownTiles = [...ownedByTile.entries()]
      .filter(([, value]) => value.owner === player.seat)
      .map(([tile]) => tile);
    return {
      ...player,
      laps: 1,
      properties: ownTiles,
      ...(player.seat === 0
        ? { heldCards: ["Escape", "Coupon"] as const }
        : {}),
      ...(player.seat === 1
        ? {
            onIsland: true,
            islandTurns: 1,
            position: 8,
            heldCards: ["Guardian Angel"] as const,
          }
        : {}),
    };
  });

  return {
    ...base,
    round: 2,
    activeSeat: 0,
    phase: "roll",
    pending: { kind: "roll", seat: 0, deadline: now + 60_000 },
    players,
    properties,
    worldEvent: {
      kind: "storm",
      tiles: [1, 3],
      transfers: [],
    },
  };
}

function buildLobbyMessage(streamer = false): ServerMessage {
  return {
    type: "welcome",
    protocolVersion: PROTOCOL_VERSION,
    you: { seat: 0, member: null },
    seq: 1,
    snapshot: null,
    randomness: null,
    lobby: {
      roomCode: "VNM222",
      hostSeat: 0,
      locked: false,
      waiting: [{ id: "w1", name: "Khách", approved: false, online: true }],
      status: "lobby",
      config: RoomConfigSchema.parse({ decisionSeconds: 60 }),
      boardRule: "country",
      economyRule: DEFAULT_GAME_CONFIG.economyRule,
      hotelPurchaseRule: DEFAULT_GAME_CONFIG.hotelPurchaseRule,
      sellBackPercent: DEFAULT_GAME_CONFIG.sellBackPercent,
      worldTourRule: DEFAULT_GAME_CONFIG.worldTourRule,
      fourResortRent: DEFAULT_GAME_CONFIG.fourResortRent,
      buildAfterBuyout: DEFAULT_GAME_CONFIG.buildAfterBuyout,
      chanceRule: DEFAULT_GAME_CONFIG.chanceRule,
      marketEvents: true,
      resortFestivals: true,
      escapeCard: true,
      startLandingBonus: true,
      seats: [
        {
          seat: 0,
          name: streamer ? "Minh" : "Minh",
          control: "human",
          online: true,
          controller: null,
          appearance: defaultSeatAppearance(0),
        },
        {
          seat: 1,
          name: "Lan",
          control: "human",
          online: true,
          controller: null,
          appearance: defaultSeatAppearance(1),
        },
        {
          seat: 2,
          name: "Huy",
          control: "bot",
          botDifficulty: "medium",
          online: true,
          controller: null,
          appearance: defaultSeatAppearance(2),
        },
        {
          seat: 3,
          name: "",
          control: null,
          online: false,
          controller: null,
          appearance: defaultSeatAppearance(3),
        },
      ],
    },
  };
}

async function mountMockedMatch(
  page: Page,
  options: { flatBoard?: boolean; state?: PublicState } = {},
) {
  let state = options.state ?? buildShowcaseState();
  let seq = 1;
  let socket: { send: (data: string) => void } | null = null;
  let socialSeq = 0;
  const sentMessages: Array<Record<string, unknown>> = [];
  const buildWelcome = (
    snapshot: PublicState,
    messageSeq: number,
  ): ServerMessage => ({
    type: "welcome",
    protocolVersion: PROTOCOL_VERSION,
    you: { seat: 0, member: null },
    seq: messageSeq,
    snapshot,
    randomness: null,
    lobby: {
      roomCode: "VNM222",
      hostSeat: 0,
      locked: false,
      waiting: [],
      status: "playing",
      config: RoomConfigSchema.parse({ decisionSeconds: 60 }),
      boardRule: snapshot.config.boardRule ?? DEFAULT_GAME_CONFIG.boardRule,
      economyRule:
        snapshot.config.economyRule ?? DEFAULT_GAME_CONFIG.economyRule,
      hotelPurchaseRule:
        snapshot.config.hotelPurchaseRule ??
        DEFAULT_GAME_CONFIG.hotelPurchaseRule,
      sellBackPercent:
        snapshot.config.sellBackPercent ?? DEFAULT_GAME_CONFIG.sellBackPercent,
      worldTourRule:
        snapshot.config.worldTourRule ?? DEFAULT_GAME_CONFIG.worldTourRule,
      fourResortRent:
        snapshot.config.fourResortRent ?? DEFAULT_GAME_CONFIG.fourResortRent,
      buildAfterBuyout:
        snapshot.config.buildAfterBuyout ??
        DEFAULT_GAME_CONFIG.buildAfterBuyout,
      chanceRule: snapshot.config.chanceRule ?? DEFAULT_GAME_CONFIG.chanceRule,
      marketEvents: true,
      resortFestivals: true,
      escapeCard: true,
      startLandingBonus: true,
      seats: snapshot.players.map((player) => ({
        seat: player.seat,
        name: player.name,
        control: player.control,
        online: true,
        controller: null,
        appearance: defaultSeatAppearance(player.seat),
      })),
    },
  });

  if (options.flatBoard) {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
        value(this: HTMLCanvasElement, contextId: string, opts?: unknown) {
          return contextId.includes("webgl")
            ? null
            : Reflect.apply(original, this, [contextId, opts]);
        },
      });
    });
  }

  await page.route("**/api/rooms", (route) =>
    route.fulfill({
      status: 201,
      json: {
        roomCode: "VNM222",
        seat: 0,
        token: "mobile-portrait-mock-token",
      },
    }),
  );

  await page.routeWebSocket("**/ws/room/**", (ws) => {
    socket = ws;
    ws.onMessage((raw) => {
      const msg = JSON.parse(String(raw)) as Record<string, unknown>;
      sentMessages.push(msg);
      if (msg.type === "sync") {
        ws.send(JSON.stringify(buildWelcome(state, seq)));
      } else if (msg.type === "reaction") {
        ws.send(
          JSON.stringify({
            type: "reaction",
            id: `reaction-${++socialSeq}`,
            seat: 0,
            target: msg.target,
            kind: msg.kind,
          }),
        );
      } else if (msg.type === "chat") {
        ws.send(
          JSON.stringify({
            type: "chat",
            id: `chat-${++socialSeq}`,
            seat: 0,
            name: "Minh",
            text: msg.text,
            mine: true,
          }),
        );
      }
    });
  });

  await page.goto("/");
  await page.getByLabel("Tên người chơi").fill("Minh");
  await page.locator(".welcome-play").click();
  await expect(page.locator(".game-shell")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".player-card")).toHaveCount(4);
  if (options.flatBoard) {
    await expect(page.locator(".flat-board")).toBeVisible();
  } else {
    await expect(page.locator(".canvas-layer")).toHaveAttribute(
      "data-scene-ready",
      "true",
      { timeout: 20_000 },
    );
  }

  return {
    sentMessages,
    pushState(next: PublicState) {
      state = next;
      seq += 1;
      socket?.send(JSON.stringify(buildWelcome(next, seq)));
    },
    sendChat(line: { id: string; seat: Seat; name: string; text: string }) {
      socket?.send(
        JSON.stringify({
          type: "chat",
          mine: false,
          ...line,
        }),
      );
    },
  };
}

test("welcome, invitation, character customizer, and help dialog fit all mobile portrait viewports", async ({
  page,
}, testInfo) => {
  await seedVietnamSettings(page, "vi");

  for (const vp of PORTRAIT_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/");

    await assertNoHorizontalOverflow(page);
    await assertTouchTarget(page.locator(".streamer-toggle"), 44, 44);
    await assertTouchTarget(page.locator(".personal-settings-trigger"), 44, 44);
    await assertTouchTarget(page.locator(".help-button"), 44, 44);
    await assertTouchTarget(page.locator(".welcome-play"), 44, 44);
    await assertTouchTarget(page.locator(".join-form .button.ink"), 44, 44);
    await assertTouchTarget(page.locator(".join-spectate"), 44, 44);
    await assertTouchTarget(page.locator(".welcome-character-btn"), 44, 44);

    const welcomeLayout = await page.evaluate(() => {
      const nameInput =
        document.querySelector<HTMLInputElement>("#player-name");
      const preview = document.querySelector<HTMLElement>(
        ".welcome-board-preview",
      );
      const charBtn = document.querySelector<HTMLElement>(
        ".welcome-character-btn",
      );
      const brand = document.querySelector<HTMLElement>(".brand");
      const topbarRight = document.querySelector<HTMLElement>(".topbar-right");
      return {
        inputWidth: nameInput?.getBoundingClientRect().width ?? 0,
        inputFontSize: nameInput
          ? Number.parseFloat(getComputedStyle(nameInput).fontSize)
          : 0,
        previewHeight: preview?.getBoundingClientRect().height ?? 0,
        charRect: charBtn?.getBoundingClientRect() ?? null,
        brandRect: brand?.getBoundingClientRect() ?? null,
        rightRect: topbarRight?.getBoundingClientRect() ?? null,
      };
    });
    expect(welcomeLayout.inputWidth).toBeGreaterThanOrEqual(120);
    expect(welcomeLayout.inputFontSize).toBeGreaterThanOrEqual(16);
    expect(welcomeLayout.previewHeight).toBeGreaterThanOrEqual(160);
    if (welcomeLayout.brandRect && welcomeLayout.rightRect) {
      expect(
        overlaps(welcomeLayout.brandRect, welcomeLayout.rightRect, 0),
      ).toBe(false);
    }

    await expect(
      page.locator(".welcome-board-preview .canvas-layer"),
    ).toHaveAttribute("data-scene-ready", "true", { timeout: 20_000 });
    await page.screenshot({
      path: shotPath(testInfo, vp.name, "01-welcome.png"),
      fullPage: true,
    });

    // Help dialog + sticky close button after scrolling
    await page.locator(".help-button").click();
    const helpDialog = page.locator(".help-dialog");
    await expect(helpDialog).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await helpDialog.evaluate((el) => {
      el.scrollTop = Math.floor(el.scrollHeight / 2);
    });
    const helpClose = helpDialog.locator(".help-top .icon-button");
    await expect(helpClose).toBeInViewport();
    await assertTouchTarget(helpClose, 44, 44);
    await page.screenshot({
      path: shotPath(testInfo, vp.name, "09-help-dialog.png"),
    });
    await helpClose.click();
    await expect(helpDialog).not.toBeVisible();

    // Character customizer + sticky 3D stage box when scrolling down to sliders
    await page.locator(".welcome-character-btn").click();
    const customizer = page.locator("dialog.character-customizer[open]");
    await expect(customizer).toBeVisible();
    await customizer.locator('[data-set-id="classic"]').click();
    await assertNoHorizontalOverflow(page);
    await customizer.locator('[data-set-id="naruto"]').click();
    const body = customizer.locator(".customizer-body");
    await body.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    const customizerBoxes = await page.evaluate(() => {
      const header = document
        .querySelector(".customizer-header")
        ?.getBoundingClientRect();
      const stage = document
        .querySelector(".customizer-stage-box")
        ?.getBoundingClientRect();
      const cancel = document
        .querySelector(".customizer-footer .button.secondary")
        ?.getBoundingClientRect();
      const apply = document
        .querySelector(".customizer-footer .button.primary")
        ?.getBoundingClientRect();
      return { header, stage, cancel, apply };
    });
    expect(customizerBoxes.stage).not.toBeNull();
    expect(customizerBoxes.header).not.toBeNull();
    if (customizerBoxes.stage && customizerBoxes.header) {
      expect(customizerBoxes.stage.height).toBeGreaterThanOrEqual(120);
      expect(customizerBoxes.stage.top).toBeGreaterThanOrEqual(
        customizerBoxes.header.bottom - 2,
      );
      assertInsideViewport(
        customizerBoxes.stage,
        vp.width,
        vp.height,
        "customizer-stage-box",
      );
    }
    if (customizerBoxes.cancel && customizerBoxes.apply) {
      assertInsideViewport(
        customizerBoxes.cancel,
        vp.width,
        vp.height,
        "customizer-cancel",
      );
      assertInsideViewport(
        customizerBoxes.apply,
        vp.width,
        vp.height,
        "customizer-apply",
      );
    }
    await page.screenshot({
      path: shotPath(testInfo, vp.name, "03-character-customizer.png"),
    });
    await customizer.locator(".customizer-footer .button.secondary").click();
    await expect(customizer).not.toBeVisible();

    // InvitationEntry + topbar Leave button
    await page.goto("/?room=ABCD23");
    await expect(page.locator(".invitation-entry")).toBeVisible();
    await assertNoHorizontalOverflow(page);
    const invTopbar = await page.evaluate(() => {
      const brand = document.querySelector(".brand")?.getBoundingClientRect();
      const right = document
        .querySelector(".topbar-right")
        ?.getBoundingClientRect();
      const input = document.querySelector<HTMLInputElement>("#player-name");
      return {
        brand,
        right,
        fontSize: input
          ? Number.parseFloat(getComputedStyle(input).fontSize)
          : 0,
      };
    });
    expect(invTopbar.fontSize).toBeGreaterThanOrEqual(16);
    if (invTopbar.brand && invTopbar.right) {
      assertInsideViewport(invTopbar.brand, vp.width, vp.height, "inv-brand");
      assertInsideViewport(invTopbar.right, vp.width, vp.height, "inv-right");
      expect(overlaps(invTopbar.brand, invTopbar.right, 0)).toBe(false);
    }
    await page.screenshot({
      path: shotPath(testInfo, vp.name, "02-invitation.png"),
      fullPage: true,
    });
  }
});

test("lobby seats, streamer mode, chat button, and settings rules tab fit all portrait viewports", async ({
  page,
}, testInfo) => {
  await seedVietnamSettings(page, "vi");

  await page.route("**/api/rooms", (route) =>
    route.fulfill({
      status: 201,
      json: {
        roomCode: "VNM222",
        seat: 0,
        token: "mobile-portrait-lobby-token",
      },
    }),
  );

  await page.routeWebSocket("**/ws/room/**", (ws) => {
    ws.onMessage((raw) => {
      const msg = JSON.parse(String(raw)) as { type: string };
      if (msg.type === "sync") {
        ws.send(JSON.stringify(buildLobbyMessage()));
      }
    });
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByLabel("Tên người chơi").fill("Minh");
  await page.locator(".welcome-play").click();
  await expect(page.locator(".room-lobby")).toBeVisible({ timeout: 15_000 });

  // Enable streamer mode once to test masked room code wrap
  await page.locator(".streamer-toggle").click();

  for (const vp of PORTRAIT_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.evaluate(() => window.scrollTo(0, 0));
    await assertNoHorizontalOverflow(page);

    const lobbyCheck = await page.evaluate(() => {
      const hostLabel = document
        .querySelector(".host-label")
        ?.getBoundingClientRect();
      const hostAvatar = document
        .querySelector('.lobby-seat[data-seat="0"] .player-avatar')
        ?.getBoundingClientRect();
      const promote = document
        .querySelector(".seat-promote")
        ?.getBoundingClientRect();
      const kick = document
        .querySelector(".seat-kick")
        ?.getBoundingClientRect();
      const codeBlock = document
        .querySelector(".room-code-block")
        ?.getBoundingClientRect();
      const chatTrigger = document
        .querySelector(".room-chat .chat-trigger")
        ?.getBoundingClientRect();
      const connection = document
        .querySelector(".lobby-connection")
        ?.getBoundingClientRect();
      return {
        hostLabel,
        hostAvatar,
        promote,
        kick,
        codeBlock,
        chatTrigger,
        connection,
      };
    });

    if (lobbyCheck.hostLabel && lobbyCheck.hostAvatar) {
      expect(overlaps(lobbyCheck.hostLabel, lobbyCheck.hostAvatar, 0)).toBe(
        false,
      );
    }
    if (lobbyCheck.promote && lobbyCheck.kick) {
      expect(overlaps(lobbyCheck.promote, lobbyCheck.kick, 0)).toBe(false);
    }
    if (lobbyCheck.codeBlock) {
      assertInsideViewport(
        lobbyCheck.codeBlock,
        vp.width,
        vp.height,
        "room-code-block",
      );
    }
    await page.locator(".lobby-connection").scrollIntoViewIfNeeded();
    const bottomCheck = await page.evaluate(() => ({
      chatTrigger: document
        .querySelector(".room-chat .chat-trigger")
        ?.getBoundingClientRect(),
      connection: document
        .querySelector(".lobby-connection")
        ?.getBoundingClientRect(),
    }));
    if (bottomCheck.chatTrigger && bottomCheck.connection) {
      expect(overlaps(bottomCheck.chatTrigger, bottomCheck.connection, 0)).toBe(
        false,
      );
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await assertTouchTarget(page.locator(".seat-customize"), 40, 40);
    await assertTouchTarget(page.locator(".seat-promote"), 40, 40);
    await assertTouchTarget(page.locator(".seat-kick"), 40, 40);
    await assertTouchTarget(page.locator(".seat-bot-difficulty"), 40, 40);
    await assertTouchTarget(page.locator(".seat-remove"), 40, 40);

    await page.screenshot({
      path: shotPath(testInfo, vp.name, "04-lobby.png"),
      fullPage: true,
    });

    // Open rules / settings dialog and verify tabs + 1-column rules
    await page.locator(".settings-trigger").click();
    const pauseDialog = page.locator(".pause-dialog");
    await expect(pauseDialog).toBeVisible();
    await assertNoHorizontalOverflow(page);
    const tabBoxes = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>(".pause-tabs button"))
        .filter((el) => el.offsetParent !== null)
        .map((el) => ({
          label: el.textContent?.trim() ?? "tab",
          box: el.getBoundingClientRect().toJSON() as Box,
        })),
    );
    for (const tab of tabBoxes) {
      assertInsideViewport(tab.box, vp.width, vp.height, `tab:${tab.label}`);
    }
    assertNoPairwiseOverlap(tabBoxes);
    await page.screenshot({
      path: shotPath(testInfo, vp.name, "10-settings-rules.png"),
    });
    await pauseDialog.locator(".pause-close").click();
    await expect(pauseDialog).not.toBeVisible();
  }
});

test("match HUD, 3D board framing, decisions, chat, and CityCard fit all mobile portrait viewports", async ({
  page,
}, testInfo) => {
  await seedVietnamSettings(page, "vi");
  await page.setViewportSize({ width: 390, height: 844 });
  const base = buildShowcaseState();
  const mock = await mountMockedMatch(page, { state: base });

  for (const vp of PORTRAIT_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    mock.pushState(base);
    await expect(page.locator(".roll-button")).toBeVisible();
    await expect(page.locator(".world-notice")).toBeVisible();
    await expect(page.locator(".bank-trigger")).toBeVisible();
    await assertNoHorizontalOverflow(page);

    const hudCheck = await page.evaluate(() => {
      const boxOf = (selector: string): Box | null => {
        const el = document.querySelector<HTMLElement>(selector);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      };
      const cashClips = Array.from(
        document.querySelectorAll<HTMLElement>(".player-card .player-cash"),
      ).filter((el) => el.scrollWidth > el.clientWidth + 1).length;
      const reactionAvatarBoxes = Array.from(
        document.querySelectorAll<HTMLElement>(".player-card .reaction-avatar"),
      ).map((el) => {
        const r = el.getBoundingClientRect();
        return { width: r.width, height: r.height };
      });
      return {
        cards: [0, 1, 2, 3].map((seat) => ({
          label: `player-${seat}`,
          box: boxOf(`.player-card[data-seat="${seat}"]`),
        })),
        topbar: boxOf(".match-topbar"),
        tools: boxOf(".game-tools"),
        roll: boxOf(".roll-button"),
        bank: boxOf(".bank-trigger"),
        worldNotice: boxOf(".world-notice"),
        roomChat: boxOf('.room-chat[data-game="true"]'),
        cashClips,
        reactionAvatarBoxes,
      };
    });

    expect(hudCheck.cashClips).toBe(0);
    expect(hudCheck.reactionAvatarBoxes).toHaveLength(3);
    for (const ra of hudCheck.reactionAvatarBoxes) {
      expect(ra.width).toBeGreaterThanOrEqual(28);
      expect(ra.height).toBeGreaterThanOrEqual(28);
    }

    // Open reaction menu for all opponent seats (1 top-left, 2 top-right, 3 bottom-right)
    for (const targetSeat of [1, 2, 3] as const) {
      const trigger = page.locator(
        `.player-card[data-seat="${targetSeat}"] .reaction-avatar`,
      );
      await trigger.click();
      const menu = page.locator(`.reaction-menu[data-target="${targetSeat}"]`);
      await expect(menu).toBeVisible();
      await expect(menu.locator("button[data-reaction]")).toHaveCount(8);
      const menuBox = await menu.boundingBox();
      expect(menuBox).not.toBeNull();
      if (menuBox) {
        assertInsideViewport(
          menuBox,
          vp.width,
          vp.height,
          `reaction-menu-${targetSeat}`,
        );
        const cardBox = hudCheck.cards[targetSeat]?.box;
        if (cardBox) {
          expect(
            overlaps(menuBox, cardBox, 0),
            `reaction-menu-${targetSeat} must not overlap player-${targetSeat}`,
          ).toBe(false);
        }
      }
      if (vp.name === "360x740" && targetSeat === 1) {
        await page.screenshot({
          path: shotPath(testInfo, vp.name, "05b-reaction-menu.png"),
        });
      }
      await page.keyboard.press("Escape");
      await expect(menu).not.toBeVisible();
    }

    const entries: Array<{ label: string; box: Box }> = [];
    for (const c of hudCheck.cards) {
      expect(c.box).not.toBeNull();
      if (c.box) entries.push({ label: c.label, box: c.box });
    }
    for (const [label, box] of [
      ["topbar", hudCheck.topbar],
      ["tools", hudCheck.tools],
      ["roll", hudCheck.roll],
      ["bank", hudCheck.bank],
      ["worldNotice", hudCheck.worldNotice],
      ["roomChat", hudCheck.roomChat],
    ] as const) {
      expect(box, `missing ${label}`).not.toBeNull();
      if (box) entries.push({ label, box });
    }
    for (const entry of entries) {
      assertInsideViewport(entry.box, vp.width, vp.height, entry.label);
    }
    assertNoPairwiseOverlap(entries);

    const seat0 = hudCheck.cards[0].box;

    await page.screenshot({
      path: shotPath(testInfo, vp.name, "05-match-hud-roll.png"),
    });

    // Open & close match chat
    await page.locator(".chat-game-toggle").click();
    const chatPanel = page.locator("#room-chat-panel");
    await expect(chatPanel).toBeVisible();
    const chatBox = await chatPanel.boundingBox();
    expect(chatBox).not.toBeNull();
    if (chatBox) {
      assertInsideViewport(chatBox, vp.width, vp.height, "chat-panel");
    }
    await page.locator(".chat-game-toggle").click();
    await expect(chatPanel).not.toBeVisible();

    // DecisionPanel: buy modal + minimize -> decision-resume
    const buyState: PublicState = {
      ...base,
      phase: "resolve",
      pending: {
        kind: "buy",
        seat: 0,
        tile: 5,
        maxLevel: 1,
        deadline: Date.now() + 60_000,
      },
    };
    mock.pushState(buyState);
    const buyDialog = page.locator("dialog.decision-popup");
    await expect(buyDialog).toBeVisible();
    await assertNoHorizontalOverflow(page);
    const buyConfirm = buyDialog.locator(".decision-confirmation");
    await expect(buyConfirm).toBeInViewport();
    await page.screenshot({
      path: shotPath(testInfo, vp.name, "06-decision-buy.png"),
    });

    await buyDialog.locator(".decision-minimize").click();
    const resumeBtn = page.locator(".decision-resume");
    await expect(resumeBtn).toBeVisible();
    const resumeBox = await resumeBtn.boundingBox();
    expect(resumeBox).not.toBeNull();
    if (resumeBox) {
      expect(resumeBox.x).toBeGreaterThanOrEqual(11);
      expect(resumeBox.x + resumeBox.width).toBeLessThanOrEqual(vp.width - 11);
      assertInsideViewport(resumeBox, vp.width, vp.height, "decision-resume");
      if (hudCheck.roomChat) {
        expect(overlaps(resumeBox, hudCheck.roomChat)).toBe(false);
      }
      if (seat0) expect(overlaps(resumeBox, seat0)).toBe(false);
    }

    // DecisionPanel: decision-pick (travel / airport)
    mock.pushState({
      ...base,
      phase: "resolve",
      pending: {
        kind: "travel",
        seat: 0,
        fee: 50_000,
        targets: [1, 3, 6, 11],
        deadline: Date.now() + 60_000,
      },
    });
    const pickPanel = page.locator(".contextual-action:has(.decision-pick)");
    await expect(pickPanel).toBeVisible();
    await pickPanel.locator(".pick-list").selectOption({ index: 1 });
    await assertNoHorizontalOverflow(page);
    const pickBox = await pickPanel.boundingBox();
    expect(pickBox).not.toBeNull();
    if (pickBox) {
      expect(pickBox.width).toBeGreaterThanOrEqual(280);
      assertInsideViewport(pickBox, vp.width, vp.height, "decision-pick");
      if (hudCheck.roomChat) {
        expect(overlaps(pickBox, hudCheck.roomChat)).toBe(false);
      }
      for (const c of hudCheck.cards) {
        if (c.box) expect(overlaps(pickBox, c.box)).toBe(false);
      }
    }
    const summaryBox = await pickPanel.locator(".pick-summary").boundingBox();
    const actionsBox = await pickPanel.locator(".pick-actions").boundingBox();
    expect(summaryBox).not.toBeNull();
    expect(actionsBox).not.toBeNull();
    if (summaryBox && actionsBox) {
      expect(overlaps(summaryBox, actionsBox, 0)).toBe(false);
    }
    await assertTouchTarget(pickPanel.locator(".decision-confirm"), 44, 44);
    await page.screenshot({
      path: shotPath(testInfo, vp.name, "07a-decision-pick.png"),
    });

    // DecisionPanel: decision-sale
    mock.pushState({
      ...base,
      phase: "resolve",
      players: base.players.map((p) =>
        p.seat === 0 ? { ...p, cash: -150_000 } : p,
      ),
      pending: {
        kind: "sell",
        seat: 0,
        targets: [1, 3],
        creditor: null,
        deadline: Date.now() + 60_000,
      },
    });
    const salePanel = page.locator(".contextual-action:has(.decision-sale)");
    await expect(salePanel).toBeVisible();
    await assertNoHorizontalOverflow(page);
    const saleBox = await salePanel.boundingBox();
    expect(saleBox).not.toBeNull();
    if (saleBox) {
      assertInsideViewport(saleBox, vp.width, vp.height, "decision-sale");
      if (hudCheck.roomChat) {
        expect(overlaps(saleBox, hudCheck.roomChat)).toBe(false);
      }
      for (const c of hudCheck.cards) {
        if (c.box) expect(overlaps(saleBox, c.box)).toBe(false);
      }
    }
    await assertTouchTarget(
      salePanel.locator(".sale-confirmation .button").first(),
      44,
      44,
    );
    const saleTile1Box = await page
      .locator('.sale-tile-quote[data-tile="1"]')
      .boundingBox();
    expect(saleTile1Box).not.toBeNull();
    if (saleTile1Box) {
      assertInsideViewport(saleTile1Box, vp.width, vp.height, "sale-tile-1");
      if (hudCheck.worldNotice) {
        expect(saleTile1Box.y).toBeGreaterThanOrEqual(
          hudCheck.worldNotice.y + hudCheck.worldNotice.height - 2,
        );
      }
      if (seat0) {
        expect(saleTile1Box.y + saleTile1Box.height).toBeLessThanOrEqual(
          seat0.y + 2,
        );
      }
    }
    await page.screenshot({
      path: shotPath(testInfo, vp.name, "07b-decision-sale.png"),
    });

    // Auction dialog
    mock.pushState({
      ...base,
      phase: "resolve",
      pending: {
        kind: "auction",
        seat: 0,
        tile: 5,
        asking: 120_000,
        leader: null,
        bid: 0,
        queue: [0, 1, 2, 3],
        deadline: Date.now() + 60_000,
      },
    });
    const marketDialog = page.locator("dialog.market-dialog");
    await expect(marketDialog).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await expect(
      marketDialog.locator(".auction-actions button").first(),
    ).toBeInViewport();
  }
});

test("city card dialog fits mobile portrait viewports without horizontal overflow", async ({
  page,
}, testInfo) => {
  await seedVietnamSettings(page, "vi");
  await page.setViewportSize({ width: 390, height: 844 });
  const base = buildShowcaseState();
  await mountMockedMatch(page, { flatBoard: true, state: base });

  for (const vp of PORTRAIT_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await clickBoardSpace(page, 1);
    const cityCard = page.locator(".city-card-dialog");
    await expect(cityCard).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await assertTouchTarget(cityCard.locator(".city-card-close"), 44, 44);
    await page.screenshot({
      path: shotPath(testInfo, vp.name, "08-city-card.png"),
    });
    await cityCard.locator(".city-card-close").click();
    await expect(cityCard).not.toBeVisible();
  }
});

test.describe("interactive reaction and chat quick emoji flows", () => {
  test.use({ reducedMotion: "no-preference" });

  test("clicking reaction icons and quick chat emojis works on mobile portrait and desktop", async ({
    page,
  }) => {
    await seedVietnamSettings(page, "vi", "off");
    await page.setViewportSize({ width: 360, height: 740 });
    const base = buildShowcaseState();
    const mock = await mountMockedMatch(page, { flatBoard: true, state: base });

    for (const vp of [
      { name: "360x740", width: 360, height: 740 },
      { name: "390x844", width: 390, height: 844 },
    ] as const) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      // 1) Real click on Reaction icon (tomato -> seat 1)
      const beforeReactionCount = mock.sentMessages.filter(
        (m) => m.type === "reaction",
      ).length;
      await page
        .locator('.player-card[data-seat="1"] .reaction-avatar')
        .click();
      const menu = page.locator('.reaction-menu[data-target="1"]');
      await expect(menu).toBeVisible();
      await menu.locator('button[data-reaction="tomato"]').click();
      await expect(menu).not.toBeVisible();

      await expect
        .poll(
          () =>
            mock.sentMessages.filter((m) => m.type === "reaction").length -
            beforeReactionCount,
        )
        .toBe(1);
      expect(
        mock.sentMessages.filter((m) => m.type === "reaction").at(-1),
      ).toEqual({
        type: "reaction",
        target: 1,
        kind: "tomato",
      });

      const flight = page
        .locator('.reaction-flight[data-kind="tomato"]')
        .last();
      await expect(flight).toBeVisible();
      const flightBox = await flight.boundingBox();
      expect(flightBox).not.toBeNull();
      if (flightBox) {
        assertInsideViewport(
          flightBox,
          vp.width,
          vp.height,
          `${vp.name}-flight`,
        );
      }

      const impact = page
        .locator('.reaction-impact[data-target="1"][data-kind="tomato"]')
        .last();
      await expect(impact).toBeAttached();
      const hitArt = impact.locator(".reaction-hit-art");
      await expect(hitArt).toBeVisible({ timeout: 3000 });

      const impactCheck = await page.evaluate(() => {
        const card = document
          .querySelector('.player-card[data-seat="1"]')
          ?.getBoundingClientRect();
        const hit = Array.from(
          document.querySelectorAll(
            '.reaction-impact[data-target="1"][data-kind="tomato"] .reaction-hit-art',
          ),
        )
          .at(-1)
          ?.getBoundingClientRect();
        const impactOrigin = Array.from(
          document.querySelectorAll(
            '.reaction-impact[data-target="1"][data-kind="tomato"]',
          ),
        )
          .at(-1)
          ?.getBoundingClientRect();
        return { card, hit, impactOrigin };
      });
      expect(impactCheck.card).not.toBeNull();
      expect(impactCheck.hit).not.toBeNull();
      expect(impactCheck.impactOrigin).not.toBeNull();
      if (impactCheck.card && impactCheck.hit && impactCheck.impactOrigin) {
        expect(impactCheck.impactOrigin.x).toBeGreaterThan(0);
        expect(impactCheck.impactOrigin.y).toBeGreaterThan(0);
        const cx = impactCheck.hit.x + impactCheck.hit.width / 2;
        const cy = impactCheck.hit.y + impactCheck.hit.height / 2;
        expect(cx).toBeGreaterThanOrEqual(impactCheck.card.x - 2);
        expect(cx).toBeLessThanOrEqual(
          impactCheck.card.x + impactCheck.card.width + 2,
        );
        expect(cy).toBeGreaterThanOrEqual(impactCheck.card.y - 2);
        expect(cy).toBeLessThanOrEqual(
          impactCheck.card.y + impactCheck.card.height + 2,
        );
      }

      await expect(impact).toHaveCount(0, { timeout: 5000 });

      // 2) Real click on Chat Quick Emoji when match chat panel is open
      const beforeChatCount = mock.sentMessages.filter(
        (m) => m.type === "chat",
      ).length;
      const toggle = page.locator(".chat-game-toggle");
      if ((await toggle.getAttribute("aria-expanded")) !== "true") {
        await toggle.click();
      }
      await expect(page.locator("#room-chat-panel")).toBeVisible();
      const quickButtons = page.locator(
        '.room-chat[data-game="true"] .chat-quick button',
      );
      await expect(quickButtons).toHaveCount(6);
      const laughBtn = quickButtons.filter({ hasText: "😂" });
      await expect(laughBtn).toBeVisible();
      await laughBtn.click();

      await expect
        .poll(
          () =>
            mock.sentMessages.filter((m) => m.type === "chat").length -
            beforeChatCount,
        )
        .toBe(1);
      expect(mock.sentMessages.filter((m) => m.type === "chat").at(-1)).toEqual(
        {
          type: "chat",
          text: "😂",
        },
      );
      await expect(page.locator("#room-chat-panel .chat-log")).toContainText(
        "😂",
      );
      await expect(
        page.locator('.player-card[data-seat="0"] .player-speech'),
      ).toContainText("😂");
      const inputFocused = await page
        .locator('.room-chat[data-game="true"] form input')
        .evaluate((el) => document.activeElement === el);
      expect(inputFocused).toBe(false);

      await toggle.click();
      await expect(page.locator("#room-chat-panel")).not.toBeVisible();
    }

    // 3) Fallback test when .player-avatar has 0x0 rect (targets .player-card instead of (0,0))
    await page.locator('.player-card[data-seat="2"] .reaction-avatar').click();
    const menu2 = page.locator('.reaction-menu[data-target="2"]');
    await expect(menu2).toBeVisible();
    const hideAvatarStyle = await page.addStyleTag({
      content:
        ".player-card .player-avatar { width: 0 !important; height: 0 !important; border: 0 !important; }",
    });
    await menu2.locator('button[data-reaction="egg"]').click();
    const impact2 = page.locator(
      '.reaction-impact[data-target="2"][data-kind="egg"]',
    );
    await expect(impact2).toBeAttached();
    await expect(impact2.locator(".reaction-hit-art")).toBeVisible({
      timeout: 3000,
    });
    const fallbackCheck = await page.evaluate(() => {
      const card = document
        .querySelector('.player-card[data-seat="2"]')
        ?.getBoundingClientRect();
      const origin = Array.from(
        document.querySelectorAll(
          '.reaction-impact[data-target="2"][data-kind="egg"]',
        ),
      )
        .at(-1)
        ?.getBoundingClientRect();
      return { card, origin };
    });
    expect(fallbackCheck.card).not.toBeNull();
    expect(fallbackCheck.origin).not.toBeNull();
    if (fallbackCheck.card && fallbackCheck.origin) {
      expect(fallbackCheck.origin.x).toBeCloseTo(
        fallbackCheck.card.x + fallbackCheck.card.width / 2,
        1,
      );
      expect(fallbackCheck.origin.y).toBeCloseTo(
        fallbackCheck.card.y + fallbackCheck.card.height / 2,
        1,
      );
    }
    await expect(impact2).toHaveCount(0, { timeout: 5000 });
    await hideAvatarStyle.evaluate((el) => (el as HTMLStyleElement).remove());

    // 4) Desktop (1440x900) focus-within quick emoji click + reaction click
    await page.setViewportSize({ width: 1440, height: 900 });
    const beforeDesktopChat = mock.sentMessages.filter(
      (m) => m.type === "chat",
    ).length;
    const chatInput = page.locator('.room-chat[data-game="true"] form input');
    await chatInput.click();
    const clapBtn = page
      .locator('.room-chat[data-game="true"] .chat-quick button')
      .filter({ hasText: "👏" });
    await expect(clapBtn).toBeVisible();
    await clapBtn.click();
    await expect
      .poll(
        () =>
          mock.sentMessages.filter((m) => m.type === "chat").length -
          beforeDesktopChat,
      )
      .toBe(1);
    expect(mock.sentMessages.filter((m) => m.type === "chat").at(-1)).toEqual({
      type: "chat",
      text: "👏",
    });
    await expect(
      page.locator('.player-card[data-seat="0"] .player-speech'),
    ).toContainText("👏");

    await page.locator('.player-card[data-seat="1"] .reaction-avatar').click();
    const desktopMenu = page.locator('.reaction-menu[data-target="1"]');
    await expect(desktopMenu).toBeVisible();
    await desktopMenu.locator('button[data-reaction="bomb"]').click();
    await expect(
      page.locator('.reaction-flight[data-kind="bomb"]'),
    ).toBeVisible();
    await expect(
      page.locator('.reaction-impact[data-target="1"] .reaction-hit-art'),
    ).toBeVisible({ timeout: 3000 });
  });
});
