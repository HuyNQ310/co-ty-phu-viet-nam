import { expect, type Page, test } from "@playwright/test";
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

const LANDSCAPE_VIEWPORTS = [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 915, height: 412 },
] as const;

type Box = { x: number; y: number; width: number; height: number };

function overlaps(a: Box, b: Box): boolean {
  return (
    a.x < b.x + b.width - 1 &&
    a.x + a.width - 1 > b.x &&
    a.y < b.y + b.height - 1 &&
    a.y + a.height - 1 > b.y
  );
}

async function seedVietnamSettings(
  page: Page,
  locale: "vi" | "en" | "fr" = "vi",
) {
  await page.addInitScript(
    ({ lang }) => {
      localStorage.setItem(
        "polytour.settings.v1",
        JSON.stringify({
          version: 1,
          locale: lang,
          boardMap: "vietnam",
          graphics: "high",
          boardZoom: 1,
          boardViewLocked: false,
          reducedMotion: "on",
        }),
      );
      localStorage.setItem("polytour.locale", lang);
    },
    { lang: locale },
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
        gameId: "batch2-showcase",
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

  // Tile assignments across Vietnam properties (seats 0..3, levels 0..4, plus Power Cut)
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
      ...(player.seat === 1
        ? { onIsland: true, islandTurns: 1, position: 8 }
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
      config: RoomConfigSchema.parse({
        decisionSeconds: 60,
      }),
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
        token: "mobile-landscape-mock-token",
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
    sendChat(line: {
      id: string;
      seat: Seat | null;
      spectator?: boolean;
      name: string;
      text: string;
    }) {
      socket?.send(
        JSON.stringify({
          type: "chat",
          mine: false,
          ...line,
        } satisfies ServerMessage),
      );
    },
    pushState(next: PublicState) {
      state = next;
      seq += 1;
      socket?.send(JSON.stringify(buildWelcome(next, seq)));
    },
  };
}

test("host can kick a guest from the lobby in mobile landscape and clears guest credentials", async ({
  browser,
  request,
}) => {
  const created = await request.post("/api/rooms", {
    data: { name: "ChuPhong", config: { decisionSeconds: 60 } },
  });
  expect(created.status()).toBe(201);
  const host = (await created.json()) as {
    roomCode: string;
    seat: number;
    token: string;
  };
  const joined = await request.post(`/api/rooms/${host.roomCode}/join`, {
    data: { name: "KhachMoi" },
  });
  expect(joined.status()).toBe(200);
  const guest = (await joined.json()) as {
    roomCode: string;
    seat: number;
    token: string;
  };

  const hostContext = await browser.newContext({
    locale: "vi-VN",
    viewport: { width: 844, height: 390 },
  });
  const guestContext = await browser.newContext({
    locale: "vi-VN",
    viewport: { width: 844, height: 390 },
  });

  try {
    const hostPage = await hostContext.newPage();
    await seedVietnamSettings(hostPage, "vi");
    await hostPage.goto("/");
    await hostPage.evaluate((session) => {
      sessionStorage.setItem("polytour-room-v1", JSON.stringify(session));
    }, host);
    await hostPage.reload();
    await expect(hostPage.locator(".lobby-connection")).toContainText(
      "Đã kết nối phòng",
      { timeout: 15_000 },
    );

    const guestPage = await guestContext.newPage();
    await seedVietnamSettings(guestPage, "vi");
    await guestPage.goto("/");
    await guestPage.evaluate((session) => {
      sessionStorage.setItem("polytour-room-v1", JSON.stringify(session));
    }, guest);
    await guestPage.reload();
    await expect(guestPage.locator(".lobby-connection")).toContainText(
      "Đã kết nối phòng",
      { timeout: 15_000 },
    );

    // Host adds a bot on seat 2 and a local player on seat 3 to verify kick visibility rules
    await hostPage.getByRole("button", { name: "Thêm máy vào ghế 3" }).click();
    await expect(hostPage.locator(".lobby-seat").nth(2)).toContainText("Bot");
    await hostPage
      .getByRole("button", { name: "Thêm người chơi cùng máy vào ghế 4" })
      .click();
    await hostPage.locator("#local-player-3").fill("BanCungMay");
    await hostPage
      .locator(".lobby-seat")
      .nth(3)
      .getByRole("button", { name: "Thêm", exact: true })
      .click();
    await expect(hostPage.locator(".lobby-seat").nth(3)).toContainText(
      "BanCungMay",
    );

    await expect(
      hostPage.locator(".lobby-seat").nth(1).locator(".seat-kick"),
    ).toBeVisible();
    await expect(
      hostPage.locator(".lobby-seat").nth(0).locator(".seat-kick"),
    ).toHaveCount(0);
    await expect(
      hostPage.locator(".lobby-seat").nth(2).locator(".seat-kick"),
    ).toHaveCount(0);
    await expect(
      hostPage.locator(".lobby-seat").nth(3).locator(".seat-kick"),
    ).toHaveCount(0);

    const lobbyOverflow = await hostPage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(lobbyOverflow).toBe(false);

    await hostPage.screenshot({
      path: ".local/verification/mobile-landscape/02-lobby-kick-844x390.png",
    });

    // Host clicks Kick on guest seat 1
    await hostPage.locator(".lobby-seat").nth(1).locator(".seat-kick").click();

    // Guest returns to home form with removal alert and cleared credentials
    await expect(
      guestPage.locator(".welcome-copy .error-message"),
    ).toContainText("Bạn đã bị chủ phòng mời ra khỏi phòng chờ.", {
      timeout: 15_000,
    });
    const storedAfterKick = await guestPage.evaluate(() =>
      sessionStorage.getItem("polytour-room-v1"),
    );
    expect(storedAfterKick).toBeNull();

    // Reloading guest does NOT reconnect to the room
    await guestPage.reload();
    await expect(guestPage.locator(".welcome-copy")).toBeVisible();
    await expect(guestPage.locator(".room-lobby")).toHaveCount(0);

    // Host lobby remains healthy with guest removed
    await expect(hostPage.locator(".lobby-seat .seat-kick")).toHaveCount(0);
    await expect(hostPage.locator(".room-lobby")).not.toContainText("KhachMoi");
  } finally {
    await hostContext.close();
    await guestContext.close();
  }
});

test("welcome and help dialog fit mobile landscape and desktop without overflow", async ({
  page,
}) => {
  await seedVietnamSettings(page, "vi");

  for (const viewport of LANDSCAPE_VIEWPORTS) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page.locator(".welcome-play")).toBeInViewport();
    await expect(page.locator(".join-form .button.ink")).toBeInViewport();
    await expect(page.locator(".join-spectate")).toBeInViewport();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);

    if (viewport.width === 844) {
      await page.screenshot({
        path: ".local/verification/mobile-landscape/01-welcome-844x390.png",
      });

      await page.locator(".help-button").click();
      const help = page.locator(".help-dialog");
      await expect(help).toBeVisible();
      await expect(help).toContainText(/Đấu giá|Mức thuê|Ngân hàng|Sự kiện/);
      await page.screenshot({
        path: ".local/verification/mobile-landscape/06-help-dialog-vi-844x390.png",
      });
      await help.getByRole("button", { name: "Đã hiểu", exact: true }).click();
      await expect(help).not.toBeVisible();
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.locator(".help-button").click();
  const helpDesktop = page.locator(".help-dialog");
  await expect(helpDesktop).toBeVisible();
  await expect(helpDesktop).toContainText("Đấu giá");
  await expect(helpDesktop).toContainText("Ngân hàng");
  await page.screenshot({
    path: ".local/verification/help-dialog-vi-1440x900.png",
  });
});

test("mobile landscape match HUD avoids overlaps across 667x375, 844x390, and 915x412", async ({
  page,
}) => {
  await seedVietnamSettings(page, "vi");
  await page.setViewportSize({ width: 844, height: 390 });
  const mock = await mountMockedMatch(page);

  await expect(
    page.locator('.player-card[data-seat="1"] .player-prison-badge'),
  ).toContainText("2/3");

  for (const viewport of LANDSCAPE_VIEWPORTS) {
    await page.setViewportSize(viewport);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);

    const boxes = await page.evaluate(() => {
      const boxOf = (selector: string) => {
        const el = document.querySelector<HTMLElement>(selector);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      };
      return {
        cards: [0, 1, 2, 3].map((seat) =>
          boxOf(`.player-card[data-seat="${seat}"]`),
        ),
        topbar: boxOf(".match-topbar"),
        tools: boxOf(".game-tools"),
        roll: boxOf(".roll-button"),
        worldNotice: boxOf(".world-notice"),
        chatForm: boxOf('.room-chat[data-game="true"] form'),
        chatToggle: boxOf('.room-chat[data-game="true"] .chat-game-toggle'),
      };
    });

    const { topbar, tools, roll, worldNotice, chatToggle, chatForm } = boxes;
    if (!topbar || !tools || !roll || !worldNotice || !chatToggle) {
      throw new Error("Expected HUD landmarks to be rendered");
    }

    for (const card of boxes.cards) {
      if (!card) throw new Error("Expected player card to be rendered");
      expect(card.x).toBeGreaterThanOrEqual(0);
      expect(card.x + card.width).toBeLessThanOrEqual(viewport.width);
      expect(card.y).toBeGreaterThanOrEqual(0);
      expect(card.y + card.height).toBeLessThanOrEqual(viewport.height);
      expect(overlaps(card, topbar)).toBe(false);
      expect(overlaps(card, tools)).toBe(false);
      expect(overlaps(card, roll)).toBe(false);
      expect(overlaps(card, worldNotice)).toBe(false);
      expect(overlaps(card, chatToggle)).toBe(false);
      if (chatForm) expect(overlaps(card, chatForm)).toBe(false);
    }

    expect(overlaps(tools, worldNotice)).toBe(false);
    expect(overlaps(roll, chatToggle)).toBe(false);

    if (viewport.width === 844) {
      await page.screenshot({
        path: ".local/verification/mobile-landscape/03-match-vietnam-owners-powercut-844x390.png",
      });
    }
    if (viewport.width === 667) {
      await page.screenshot({
        path: ".local/verification/mobile-landscape/04-match-667x375.png",
      });
    }
  }

  // Open match chat across landscape viewports (667x375, 844x390, 915x412)
  // and verify panel does not cover corner cards/Roll and quick emojis do not overflow
  mock.sendChat({
    id: "m1",
    seat: 1,
    name: "Lan",
    text: "Cúp điện Phú Quốc rồi!",
  });
  await page.locator(".chat-game-toggle").click();
  const chatPanel = page.locator("#room-chat-panel");
  await expect(chatPanel).toBeVisible();
  await expect(chatPanel).toContainText("Cúp điện Phú Quốc rồi!");

  for (const viewport of LANDSCAPE_VIEWPORTS) {
    await page.setViewportSize(viewport);
    const openBoxes = await page.evaluate(() => {
      const boxOf = (selector: string) => {
        const el = document.querySelector<HTMLElement>(selector);
        if (!el) throw new Error(`Missing element ${selector}`);
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      };
      const quick = document.querySelector<HTMLElement>(
        '.room-chat[data-game="true"] .chat-quick',
      );
      if (!quick) throw new Error("Missing .chat-quick");
      return {
        chatPanel: boxOf("#room-chat-panel"),
        seat2: boxOf('.player-card[data-seat="2"]'),
        seat3: boxOf('.player-card[data-seat="3"]'),
        roll: boxOf(".roll-button"),
        quickScrollWidth: quick.scrollWidth,
        quickClientWidth: quick.clientWidth,
      };
    });
    expect(overlaps(openBoxes.chatPanel, openBoxes.seat2)).toBe(false);
    expect(overlaps(openBoxes.chatPanel, openBoxes.seat3)).toBe(false);
    if (viewport.width >= 844) {
      expect(overlaps(openBoxes.chatPanel, openBoxes.roll)).toBe(false);
    }
    expect(openBoxes.quickScrollWidth).toBeLessThanOrEqual(
      openBoxes.quickClientWidth + 1,
    );

    const quickButtons = page.locator(
      '.room-chat[data-game="true"] .chat-quick button',
    );
    await expect(quickButtons).toHaveCount(6);
    const emoji = viewport.width === 915 ? "👏" : "😂";
    const beforeCount = mock.sentMessages.filter(
      (m) => m.type === "chat",
    ).length;
    const emojiBtn = quickButtons.filter({ hasText: emoji });
    await expect(emojiBtn).toBeVisible();
    await emojiBtn.click();
    await expect
      .poll(
        () =>
          mock.sentMessages.filter((m) => m.type === "chat").length -
          beforeCount,
      )
      .toBe(1);
    expect(mock.sentMessages.filter((m) => m.type === "chat").at(-1)).toEqual({
      type: "chat",
      text: emoji,
    });
    await expect(chatPanel).toContainText(emoji);

    if (viewport.width === 844) {
      await page.screenshot({
        path: ".local/verification/mobile-landscape/05-match-chat-open-844x390.png",
      });
    }
  }
});

test("BoardFallback and CityCard display ownership strip, level badge, power cut, prison badge, and forced-sale highlight at 1440x900", async ({
  page,
}) => {
  await seedVietnamSettings(page, "vi");
  await page.setViewportSize({ width: 1440, height: 900 });
  const base = buildShowcaseState();
  const sellState: PublicState = {
    ...base,
    pending: {
      kind: "sell",
      seat: 0,
      targets: [1, 3],
      creditor: null,
      deadline: Date.now() + 60_000,
    },
  };
  const mock = await mountMockedMatch(page, {
    flatBoard: true,
    state: sellState,
  });

  await expect(
    page.locator('.player-card[data-seat="1"] .player-prison-badge'),
  ).toContainText("2/3");
  await expect(page.locator(".flat-board .flat-lot-strip")).toHaveCount(7);
  await expect(page.locator(".flat-board .flat-level")).toHaveCount(5);
  await expect(page.locator(".flat-board .flat-power-cut")).toContainText("2");
  await expect(
    page.locator('.flat-board button[data-sale="true"]'),
  ).toHaveCount(2);

  await page.screenshot({
    path: ".local/verification/board-vietnam-owners-level4-powercut-1440x900.png",
  });

  // Switch back to normal turn so clicking tile 1 opens CityCard showing Power Cut
  mock.pushState(base);
  await expect(
    page.locator('.flat-board button[data-sale="true"]'),
  ).toHaveCount(0);
  await clickBoardSpace(page, 1);
  const cityCard = page.locator(".city-card-dialog");
  await expect(cityCard).toBeVisible();
  await expect(cityCard.locator(".city-card-power-cut")).toBeVisible();
  await page.screenshot({
    path: ".local/verification/citycard-powercut-vi-1440x900.png",
  });
});
