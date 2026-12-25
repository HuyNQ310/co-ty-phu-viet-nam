import {
  expect,
  type Locator,
  type Page,
  test,
  type WebSocketRoute,
} from "@playwright/test";
import {
  createGame,
  DEFAULT_GAME_CONFIG,
  type GameEvent,
  type PublicState,
  type Seat,
  toPublic,
} from "../src/shared/engine/index.js";
import {
  PROTOCOL_VERSION,
  RoomConfigSchema,
  type ServerMessage,
} from "../src/shared/protocol/index.js";
import { clickBoardSpace } from "./board-interactions.js";

test.use({ reducedMotion: "reduce" });

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
] as const;

async function enterMockMatch(page: Page) {
  const now = Date.now();
  const seatNames = ["Camille", "Milo", "Sora", "Atlas"];
  const initial = toPublic(
    createGame(
      {
        ...DEFAULT_GAME_CONFIG,
        gameId: "decision-layout-fixture",
        decisionSeconds: 60,
      },
      seatNames.map((name, seat) => ({
        playerId: `fixture-${seat}`,
        name,
        control: seat === 0 ? ("human" as const) : ("bot" as const),
        seat: seat as Seat,
      })),
      35,
      { now },
    ).state,
  );
  const snapshot: PublicState = {
    ...initial,
    activeSeat: 0,
    pending: { kind: "roll", seat: 0, deadline: now + 60_000 },
  };
  const lobby = {
    roomCode: "ABCD35",
    hostSeat: 0 as Seat,
    locked: false,
    waiting: [],
    status: "playing" as const,
    config: RoomConfigSchema.parse({ decisionSeconds: 60, capacity: 4 }),
    boardRule: DEFAULT_GAME_CONFIG.boardRule,
    economyRule: DEFAULT_GAME_CONFIG.economyRule,
    hotelPurchaseRule: DEFAULT_GAME_CONFIG.hotelPurchaseRule,
    sellBackPercent: DEFAULT_GAME_CONFIG.sellBackPercent,
    worldTourRule: DEFAULT_GAME_CONFIG.worldTourRule,
    fourResortRent: DEFAULT_GAME_CONFIG.fourResortRent,
    buildAfterBuyout: DEFAULT_GAME_CONFIG.buildAfterBuyout,
    chanceRule: DEFAULT_GAME_CONFIG.chanceRule,
    seats: snapshot.players.map((player) => ({
      seat: player.seat,
      name: player.name,
      control: player.control,
      online: player.seat === 0,
      controller: null,
    })),
  };

  let socket: WebSocketRoute | undefined;
  let sequence = 0;

  await page.route("**/api/health**", (route) => route.abort());
  await page.route("**/api/rooms", (route) =>
    route.fulfill({
      status: 201,
      json: {
        roomCode: "ABCD35",
        seat: 0,
        token: "decision-layout-test-token-not-real",
      },
    }),
  );
  await page.routeWebSocket("**/ws/room/**", (ws) => {
    socket = ws;
    ws.onMessage((raw) => {
      const msg = JSON.parse(String(raw)) as { type: string };
      if (msg.type === "sync") {
        ws.send(
          JSON.stringify({
            type: "welcome",
            protocolVersion: PROTOCOL_VERSION,
            you: { seat: 0, member: null },
            seq: sequence,
            snapshot,
            randomness: null,
            lobby,
          } satisfies ServerMessage),
        );
      }
    });
  });

  await page.goto("/?debug");
  await page.getByLabel("Votre nom de joueur").fill("Camille");
  await page.getByRole("button", { name: "Jouer", exact: true }).click();
  await expect(page.locator(".player-card")).toHaveCount(4);

  return {
    snapshot,
    sendWelcome(next: PublicState) {
      if (!socket) throw new Error("Expected open mock socket");
      sequence += 1;
      socket.send(
        JSON.stringify({
          type: "welcome",
          protocolVersion: PROTOCOL_VERSION,
          you: { seat: 0, member: null },
          seq: sequence,
          snapshot: next,
          randomness: null,
          lobby,
        } satisfies ServerMessage),
      );
    },
    sendEvents(events: GameEvent[]) {
      if (!socket) throw new Error("Expected open mock socket");
      const fromSeq = sequence + 1;
      sequence += events.length;
      socket.send(
        JSON.stringify({ type: "events", fromSeq, toSeq: sequence, events }),
      );
    },
  };
}

async function assertBoxInsideViewport(
  locator: Locator,
  vp: { width: number; height: number },
) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  expect(box.x).toBeGreaterThanOrEqual(-1);
  expect(box.y).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
}

async function assertNoOverlap(a: Locator, b: Locator) {
  const boxA = await a.boundingBox();
  const boxB = await b.boundingBox();
  expect(boxA).not.toBeNull();
  expect(boxB).not.toBeNull();
  if (!boxA || !boxB) return;
  const separated =
    boxA.x + boxA.width <= boxB.x + 2 ||
    boxB.x + boxB.width <= boxA.x + 2 ||
    boxA.y + boxA.height <= boxB.y + 2 ||
    boxB.y + boxB.height <= boxA.y + 2;
  expect(separated).toBe(true);
}

async function assertPriceTagCoinsClear(container: Locator) {
  const issues = await container.evaluate((root) => {
    const tags = Array.from(
      root.querySelectorAll<HTMLElement>(".price-tag:not([data-free])"),
    );
    const failures: string[] = [];
    for (const tag of tags) {
      const style = getComputedStyle(tag);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const before = getComputedStyle(tag, "::before");
      if (before.content === "none") continue;
      const rect = tag.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;

      const coinLeft = Number.parseFloat(before.left);
      const coinWidth = Number.parseFloat(before.width);
      const coinHeight = Number.parseFloat(before.height);
      const paddingLeft = Number.parseFloat(style.paddingLeft);
      const borderLeft = Number.parseFloat(style.borderLeftWidth);

      if (paddingLeft < coinLeft + coinWidth) {
        failures.push(
          `${tag.textContent?.trim()}: paddingLeft ${paddingLeft.toFixed(1)} < coinRight ${(coinLeft + coinWidth).toFixed(1)}`,
        );
        continue;
      }

      const range = document.createRange();
      range.selectNodeContents(tag);
      const textRect = range.getBoundingClientRect();
      const rotStr = style.rotate;
      const theta = rotStr.endsWith("deg")
        ? (Number.parseFloat(rotStr) * Math.PI) / 180
        : rotStr.endsWith("rad")
          ? Number.parseFloat(rotStr)
          : 0;
      const w = tag.offsetWidth;
      const h = tag.offsetHeight;
      const denom =
        w * Math.abs(Math.cos(theta)) + h * Math.abs(Math.sin(theta));
      const zoom = denom > 0 ? rect.width / denom : 1;
      const cx = rect.left + rect.width / 2;
      const coinRightEdge =
        cx +
        ((borderLeft + coinLeft + coinWidth - w / 2) * Math.cos(theta) +
          (coinHeight / 2) * Math.abs(Math.sin(theta))) *
          zoom;

      if (textRect.width <= 0 || textRect.left < coinRightEdge) {
        failures.push(
          `${tag.textContent?.trim()}: textLeft ${textRect.left.toFixed(1)} < coinRightEdge ${coinRightEdge.toFixed(1)}`,
        );
      }
      if (textRect.left < rect.left || textRect.right > rect.right + 0.5) {
        failures.push(
          `${tag.textContent?.trim()}: text [${textRect.left.toFixed(1)}, ${textRect.right.toFixed(1)}] outside tag [${rect.left.toFixed(1)}, ${rect.right.toFixed(1)}]`,
        );
      }
    }
    return failures;
  });
  expect(issues).toEqual([]);
}

test("decision panel (buy) fits cleanly across desktop and phone viewports", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const match = await enterMockMatch(page);
  const next: PublicState = {
    ...match.snapshot,
    activeSeat: 0,
    players: match.snapshot.players.map((p) =>
      p.seat === 0 ? { ...p, position: 1, cash: 2_000_000 } : p,
    ),
    pending: {
      kind: "buy",
      seat: 0,
      tile: 1,
      maxLevel: 2,
      deadline: Date.now() + 60_000,
    },
  };
  match.sendWelcome(next);

  const popup = page.locator('.decision-popup[data-kind="buy"][open]');
  await expect(popup).toBeVisible();

  for (const vp of VIEWPORTS) {
    await page.setViewportSize(vp);
    await page.screenshot({
      path: `.local/verification/decision-buy-${vp.width}.png`,
    });
    const docOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(docOverflow).toBe(false);
    const noPopupScroll = await popup.evaluate(
      (el) => el.scrollHeight <= el.clientHeight + 1,
    );
    expect(noPopupScroll).toBe(true);
    if (vp.width <= 1050) {
      await expect(page.locator(".weather-label")).toBeHidden();
    }
    await assertBoxInsideViewport(popup.locator(".decision-confirm"), vp);
    await assertBoxInsideViewport(popup.locator(".decision-decline"), vp);
    await assertNoOverlap(
      popup.locator(".decision-decline"),
      popup.locator(".decision-confirm"),
    );
    await assertNoOverlap(
      page.locator('.player-card[data-seat="0"] .player-name'),
      popup.locator(".decision-popup-inner"),
    );
    await assertNoOverlap(
      page.locator('.player-card[data-seat="0"] .player-cash'),
      popup.locator(".decision-popup-inner"),
    );

    await assertPriceTagCoinsClear(popup);

    const figures = popup.locator(".decision-ledger > div");
    const choices = popup.locator(".choice-card");
    const figureCount = await figures.count();
    const choiceCount = await choices.count();
    expect(figureCount).toBe(3);
    expect(choiceCount).toBe(5);

    const items: Locator[] = [
      popup.locator("#decision-heading"),
      popup.locator(".decision-preview-name"),
      ...Array.from({ length: figureCount }, (_, i) => figures.nth(i)),
      ...Array.from({ length: choiceCount }, (_, i) => choices.nth(i)),
    ];
    for (let i = 0; i < items.length; i++) {
      await assertBoxInsideViewport(items[i], vp);
      for (let j = i + 1; j < items.length; j++) {
        await assertNoOverlap(items[i], items[j]);
      }
    }
  }
});

test("auction modal fits cleanly across desktop and phone viewports", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const match = await enterMockMatch(page);
  match.sendWelcome({
    ...match.snapshot,
    activeSeat: 0,
    pending: {
      kind: "auction",
      seat: 0,
      tile: 1,
      bid: 0,
      leader: null,
      asking: 60_000,
      queue: [0, 1, 2, 3],
      deadline: Date.now() + 10_000,
    },
  });

  const dialog = page.locator(".market-dialog[open]");
  await expect(dialog).toBeVisible();

  for (const vp of VIEWPORTS) {
    await page.setViewportSize(vp);
    await page.screenshot({
      path: `.local/verification/decision-auction-${vp.width}.png`,
    });
    const docOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(docOverflow).toBe(false);
    await assertBoxInsideViewport(dialog, vp);
    await assertBoxInsideViewport(
      dialog.getByRole("button", { name: "Passer", exact: true }),
      vp,
    );
    await assertBoxInsideViewport(
      dialog.getByRole("button", { name: /Enchérir/ }),
      vp,
    );
  }
});

test("forced sale strip fits cleanly across desktop and phone viewports", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const match = await enterMockMatch(page);
  match.sendWelcome({
    ...match.snapshot,
    activeSeat: 0,
    players: match.snapshot.players.map((p) =>
      p.seat === 0 ? { ...p, cash: -120_000, properties: [1] } : p,
    ),
    properties: match.snapshot.properties.map((prop) =>
      prop.tile === 1 ? { ...prop, owner: 0, level: 1 } : prop,
    ),
    pending: {
      kind: "sell",
      seat: 0,
      targets: [1],
      creditor: 1,
      deadline: Date.now() + 60_000,
    },
  });

  const strip = page.locator(".decision-sale");
  await expect(strip).toBeVisible();

  for (const vp of VIEWPORTS) {
    await page.setViewportSize(vp);
    await page.screenshot({
      path: `.local/verification/decision-sale-${vp.width}.png`,
    });
    const docOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(docOverflow).toBe(false);
    if (vp.width <= 1050) {
      await expect(page.locator(".weather-label")).toBeHidden();
    }
    await assertBoxInsideViewport(strip, vp);
    await assertBoxInsideViewport(strip.locator(".sale-confirm"), vp);
    await assertNoOverlap(
      page.locator('.player-card[data-seat="0"] .player-cash'),
      strip,
    );
    if (vp.width <= 1050) {
      const cards = page.locator(".player-card");
      const cardCount = await cards.count();
      for (let i = 0; i < cardCount; i++) {
        await assertNoOverlap(cards.nth(i), strip);
      }
      const tags = page.locator(".player-card .player-tags");
      const tagCount = await tags.count();
      for (let i = 0; i < tagCount; i++) {
        if (await tags.nth(i).isVisible()) {
          await assertNoOverlap(tags.nth(i), strip);
        }
      }
    }
  }
});

test("city inspection card fits cleanly across desktop and phone viewports", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const match = await enterMockMatch(page);
  match.sendWelcome({
    ...match.snapshot,
    activeSeat: 0,
    properties: match.snapshot.properties.map((prop) =>
      prop.tile === 31 ? { ...prop, owner: 0, level: 3 } : prop,
    ),
  });
  await clickBoardSpace(page, 31);
  const card = page.locator(".city-card-dialog[open]");
  await expect(card).toBeVisible();

  for (const vp of VIEWPORTS) {
    await page.setViewportSize(vp);
    await page.screenshot({
      path: `.local/verification/decision-city-card-${vp.width}.png`,
    });
    const docOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(docOverflow).toBe(false);
    await assertBoxInsideViewport(
      card.getByRole("button", { name: "Fermer l’inspection", exact: true }),
      vp,
    );
    await assertBoxInsideViewport(card.locator("#city-card-title"), vp);
  }
});

test("chance card overlay fits cleanly across desktop and phone viewports", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const match = await enterMockMatch(page);
  const dialog = page.locator(".chance-dialog[open]");

  for (const vp of VIEWPORTS) {
    await page.setViewportSize(vp);
    match.sendWelcome(match.snapshot);

    match.sendEvents([
      { type: "CardDrawn", seat: 0, card: "Windfall", kept: false },
    ]);
    await expect(dialog).toBeVisible();
    await page.screenshot({
      path: `.local/verification/decision-chance-${vp.width}.png`,
    });
    const docOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(docOverflow).toBe(false);
    await assertBoxInsideViewport(dialog.locator("#chance-title"), vp);
    await assertBoxInsideViewport(dialog.locator("#chance-description"), vp);
    await assertBoxInsideViewport(dialog.locator(".chance-continue"), vp);
    await dialog.locator(".chance-continue").click();
    await expect(page.locator(".chance-dialog")).toHaveCount(0);

    match.sendEvents([
      { type: "CardDrawn", seat: 1, card: "Guardian Angel", kept: true },
    ]);
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(".show-player")).toContainText("Milo");
    const opponentOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(opponentOverflow).toBe(false);
    await assertBoxInsideViewport(dialog.locator("#chance-title"), vp);
    await assertBoxInsideViewport(dialog.locator("#chance-description"), vp);
    await assertBoxInsideViewport(dialog.locator(".chance-continue"), vp);
    await dialog.locator(".chance-continue").click();
    await expect(page.locator(".chance-dialog")).toHaveCount(0);
  }
});

test("pick strip, tai xiu modal, and roll button fit cleanly across desktop and phone viewports", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const match = await enterMockMatch(page);

  const rollPanel = page.locator('.decision-compact[data-kind="roll"]');
  const rollButton = rollPanel.locator(".roll-button");
  await expect(rollButton).toBeVisible();

  for (const vp of VIEWPORTS) {
    await page.setViewportSize(vp);
    await page.screenshot({
      path: `.local/verification/decision-roll-${vp.width}.png`,
    });
    const docOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(docOverflow).toBe(false);
    await assertBoxInsideViewport(rollButton, vp);
    const strength = rollPanel.locator(".throw-strength");
    if (await strength.isVisible()) {
      await assertBoxInsideViewport(strength, vp);
      await assertNoOverlap(rollButton, strength);
    }
    const cards = page.locator(".player-card");
    const cardCount = await cards.count();
    for (let i = 0; i < cardCount; i++) {
      await assertNoOverlap(cards.nth(i), rollButton);
    }
    const weather = page.locator(".weather-label");
    if (await weather.isVisible()) {
      await assertNoOverlap(weather, rollButton);
    }
  }

  match.sendWelcome({
    ...match.snapshot,
    activeSeat: 0,
    pending: {
      kind: "travel",
      seat: 0,
      fee: 50_000,
      targets: [1, 3, 6],
      deadline: Date.now() + 60_000,
    },
  });

  const pickStrip = page.locator(".decision-pick");
  await expect(pickStrip).toBeVisible();
  await pickStrip.locator("select").selectOption("1");
  await expect(pickStrip.locator(".strip-confirm")).toBeVisible();

  for (const vp of VIEWPORTS) {
    await page.setViewportSize(vp);
    await page.screenshot({
      path: `.local/verification/decision-pick-${vp.width}.png`,
    });
    const docOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(docOverflow).toBe(false);
    if (vp.width <= 1050) {
      await expect(page.locator(".weather-label")).toBeHidden();
    }
    await assertBoxInsideViewport(pickStrip, vp);
    await assertBoxInsideViewport(pickStrip.locator("#decision-heading"), vp);
    await assertBoxInsideViewport(pickStrip.locator(".strip-piece"), vp);
    await assertBoxInsideViewport(pickStrip.locator(".strip-list"), vp);
    await assertBoxInsideViewport(pickStrip.locator(".strip-confirm"), vp);
    await assertNoOverlap(
      pickStrip.locator(".strip-piece"),
      pickStrip.locator(".strip-confirm"),
    );
    await assertNoOverlap(
      pickStrip.locator(".strip-side"),
      pickStrip.locator(".strip-confirm"),
    );
    await assertPriceTagCoinsClear(pickStrip);
    await assertNoOverlap(
      page.locator('.player-card[data-seat="0"] .player-cash'),
      pickStrip,
    );
    if (vp.width <= 1050) {
      const cards = page.locator(".player-card");
      const cardCount = await cards.count();
      for (let i = 0; i < cardCount; i++) {
        await assertNoOverlap(cards.nth(i), pickStrip);
      }
      const tags = page.locator(".player-card .player-tags");
      const tagCount = await tags.count();
      for (let i = 0; i < tagCount; i++) {
        if (await tags.nth(i).isVisible()) {
          await assertNoOverlap(tags.nth(i), pickStrip);
        }
      }
    }
  }

  match.sendWelcome({
    ...match.snapshot,
    activeSeat: 0,
    pending: {
      kind: "tai-xiu",
      seat: 0,
      tile: 20,
      bets: [100_000, 200_000],
      round: 1,
      deadline: Date.now() + 60_000,
    },
  });

  const taiDialog = page.locator('.decision-popup[data-kind="tai-xiu"][open]');
  await expect(taiDialog).toBeVisible();

  for (const vp of VIEWPORTS) {
    await page.setViewportSize(vp);
    await page.screenshot({
      path: `.local/verification/decision-taixiu-${vp.width}.png`,
    });
    const docOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(docOverflow).toBe(false);
    const noPopupScroll = await taiDialog.evaluate(
      (el) => el.scrollHeight <= el.clientHeight + 1,
    );
    expect(noPopupScroll).toBe(true);
    if (vp.width <= 1050) {
      await expect(page.locator(".weather-label")).toBeHidden();
    }
    await assertNoOverlap(
      page.locator('.player-card[data-seat="0"] .player-name'),
      taiDialog.locator(".decision-popup-inner"),
    );
    await assertNoOverlap(
      page.locator('.player-card[data-seat="0"] .player-cash'),
      taiDialog.locator(".decision-popup-inner"),
    );
    if (vp.width <= 1050) {
      const cards = page.locator(".player-card");
      const cardCount = await cards.count();
      for (let i = 0; i < cardCount; i++) {
        await assertNoOverlap(
          cards.nth(i),
          taiDialog.locator(".decision-popup-inner"),
        );
      }
    }
    const items: Locator[] = [
      taiDialog.locator("#decision-heading"),
      taiDialog.locator("#decision-description"),
      taiDialog.locator(".taixiu-top-row"),
      taiDialog.locator(".taixiu-wheel-stage"),
      taiDialog.locator('.taixiu-side-btn[data-side="tai"]'),
      taiDialog.locator('.taixiu-side-btn[data-side="xiu"]'),
      taiDialog.getByRole("button", { name: "Quitter", exact: true }),
      taiDialog.locator(".taixiu-actions-row .button.primary"),
    ];
    for (let i = 0; i < items.length; i++) {
      await assertBoxInsideViewport(items[i], vp);
      for (let j = i + 1; j < items.length; j++) {
        await assertNoOverlap(items[i], items[j]);
      }
    }
  }
});
