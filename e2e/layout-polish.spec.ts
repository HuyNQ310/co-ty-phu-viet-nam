import { expect, type Locator, type Page, test } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

type Viewport = { width: number; height: number };

type Box = {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
};

async function maybeScreenshot(page: Page, name: string) {
  if (process.env.LAYOUT_SCREENSHOTS === "1") {
    await page.screenshot({ path: `/tmp/layout-check-${name}.png` });
  }
}

async function expectNoHorizontalOverflow(page: Page) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
}

async function expectContainedInViewport(
  locator: Locator,
  vp: Viewport,
  options: { allowScrollY?: boolean } = {},
) {
  const count = await locator.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const item = locator.nth(i);
    if (!(await item.isVisible())) continue;
    const box = await item.boundingBox();
    expect(
      box,
      `Expected boundingBox for ${await item.innerHTML().catch(() => "element")}`,
    ).not.toBeNull();
    if (!box) continue;
    expect(box.x).toBeGreaterThanOrEqual(-0.5);
    expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 0.5);
    expect(box.y).toBeGreaterThanOrEqual(-0.5);
    if (!options.allowScrollY) {
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 0.5);
    }
  }
}

async function collectVisibleBoxes(
  inputs: Locator | readonly Locator[],
): Promise<Box[]> {
  const list = Array.isArray(inputs) ? inputs : [inputs];
  const boxes: Box[] = [];
  for (const loc of list) {
    const count = await loc.count();
    for (let i = 0; i < count; i++) {
      const item = loc.nth(i);
      if (!(await item.isVisible())) continue;
      const box = await item.boundingBox();
      if (!box || box.width <= 0 || box.height <= 0) continue;
      const label = await item.evaluate((el: Element) => {
        const tag = el.tagName.toLowerCase();
        const cls =
          typeof el.className === "string"
            ? el.className.trim().split(/\s+/).slice(0, 2).join(".")
            : "";
        const txt = (el.textContent ?? "")
          .trim()
          .replace(/\s+/g, " ")
          .slice(0, 24);
        return `${tag}${cls ? `.${cls}` : ""}${txt ? `(${txt})` : ""}`;
      });
      boxes.push({ ...box, label });
    }
  }
  return boxes;
}

function measureGap(a: Box, b: Box) {
  const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const overlapY =
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  const dx = Math.max(0, -overlapX);
  const dy = Math.max(0, -overlapY);
  const gap = dx === 0 ? dy : dy === 0 ? dx : Math.hypot(dx, dy);
  return { overlapX, overlapY, gap };
}

async function expectNoOverlap(
  inputs: Locator | readonly Locator[],
  minGapPx = 0,
) {
  const boxes = await collectVisibleBoxes(inputs);
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const { overlapX, overlapY, gap } = measureGap(a, b);
      expect(
        overlapX > 0.5 && overlapY > 0.5,
        `Unexpected overlap between ${a.label} and ${b.label} (${overlapX.toFixed(1)}x${overlapY.toFixed(1)})`,
      ).toBe(false);
      if (minGapPx > 0) {
        expect(
          gap,
          `Expected >= ${minGapPx}px gap between ${a.label} and ${b.label}, got ${gap.toFixed(2)}px`,
        ).toBeGreaterThanOrEqual(minGapPx - 0.5);
      }
    }
  }
}

async function switchLocale(page: Page, locale: "vi" | "en" | "fr") {
  if ((await page.locator("html").getAttribute("lang")) === locale) return;
  await page.locator(".personal-settings-trigger").click();
  const dialog = page.locator(".pause-dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel(/^(Langue|Language|Ngôn ngữ)$/).selectOption(locale);
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).toHaveAttribute("lang", locale);
}

async function switchToVietnamese(page: Page) {
  await switchLocale(page, "vi");
}

async function expectTopbarRightRow(
  page: Page,
  vp: Viewport,
  expectedCount?: number,
) {
  const buttons = page.locator(".topbar-right button");
  if (expectedCount !== undefined) {
    await expect(buttons).toHaveCount(expectedCount);
  }
  await expectNoOverlap(buttons, 4);
  await expectContainedInViewport(buttons, vp);
  const boxes = await collectVisibleBoxes(buttons);
  expect(boxes.length).toBeGreaterThanOrEqual(expectedCount ?? 4);
  const first = boxes[0];
  for (const box of boxes) {
    expect(
      Math.abs(box.y - first.y),
      `Expected ${box.label} on the same row as ${first.label}`,
    ).toBeLessThanOrEqual(2);
    expect(
      box.height,
      `Expected ${box.label} to be at least 40px high, got ${box.height.toFixed(1)}px`,
    ).toBeGreaterThanOrEqual(40);
  }
}

async function verifyWelcomeScreen(page: Page, vp: Viewport) {
  await expectNoHorizontalOverflow(page);
  await expect(page.locator(".topbar .brand")).toHaveText("Cờ Tỷ Phú");
  await expectTopbarRightRow(page, vp);

  const mapRow = page.locator(".welcome-copy > div.map-choice");
  const seatRow = page.locator(".welcome-copy > fieldset.map-choice");
  await expect(mapRow).toBeVisible();
  await expect(seatRow).toBeVisible();

  const mapBox = await mapRow.boundingBox();
  const seatBox = await seatRow.boundingBox();
  expect(mapBox).not.toBeNull();
  expect(seatBox).not.toBeNull();
  if (mapBox && seatBox) {
    expect(Math.abs(mapBox.x - seatBox.x)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(mapBox.width - seatBox.width)).toBeLessThanOrEqual(1.5);
    expect(seatBox.y - (mapBox.y + mapBox.height)).toBeGreaterThanOrEqual(6);
  }
  await expectNoOverlap(
    [mapRow.locator("button"), seatRow.locator("button")],
    6,
  );

  const nameInput = page.locator("#player-name");
  const charBtn = page.locator(".welcome-character-btn");
  await expectNoOverlap([nameInput, charBtn], 8);
  const nameBox = await nameInput.boundingBox();
  const charBox = await charBtn.boundingBox();
  expect(nameBox).not.toBeNull();
  expect(charBox).not.toBeNull();
  if (nameBox && charBox) {
    expect(
      Math.abs(nameBox.y + nameBox.height - (charBox.y + charBox.height)),
    ).toBeLessThanOrEqual(2);
  }

  await expectNoOverlap(
    [page.locator(".welcome-play"), page.locator(".join-form")],
    8,
  );

  const isDesktop = vp.width >= 1051;
  await expectContainedInViewport(page.locator(".welcome-copy"), vp, {
    allowScrollY: !isDesktop,
  });
  await expectContainedInViewport(page.locator(".welcome-quick-settings"), vp, {
    allowScrollY: !isDesktop,
  });
  await expectNoOverlap(
    page.locator(
      ".welcome-quick-settings .room-setting, .welcome-quick-settings .room-setting-bots--compact",
    ),
    8,
  );
  await expectNoOverlap(
    page.locator(".welcome-quick-settings .room-setting-pill"),
    4,
  );
  await maybeScreenshot(page, `welcome-${vp.width}x${vp.height}`);
}

async function expectWardrobeUncrowded(dialog: Locator) {
  await expectNoOverlap(
    [dialog.locator(".style-stage-col"), dialog.locator(".wardrobe-groups")],
    8,
  );
  const hasNestedScroll = await dialog
    .locator(".wardrobe-groups")
    .evaluate((el: Element) => {
      const style = getComputedStyle(el);
      return (
        (style.overflowY === "auto" || style.overflowY === "scroll") &&
        el.scrollHeight > el.clientHeight + 1
      );
    });
  expect(hasNestedScroll).toBe(false);
}

async function verifyWelcomeCharacterDialog(page: Page, vp: Viewport) {
  await page.locator(".welcome-character-btn").click();
  const dialog = page.locator("dialog.welcome-character-dialog[open]");
  await expect(dialog).toBeVisible();
  await expectContainedInViewport(dialog, vp);
  await expectNoOverlap(dialog.locator(".seat-looks button"), 4);
  await expectWardrobeUncrowded(dialog);
  await expectNoOverlap(dialog.locator(".wardrobe-chip"), 4);
  await expectContainedInViewport(
    dialog.locator(".welcome-character-footer .button"),
    vp,
  );
  await maybeScreenshot(page, `welcome-char-${vp.width}x${vp.height}`);
  await dialog.locator(".welcome-character-footer .button").click();
  await expect(dialog).toHaveCount(0);
}

/** Compact layouts float the chat trigger over the lobby, so it must not cover anything. */
async function expectChatTriggerClear(
  page: Page,
  vp: Viewport,
  extraNeighbours: readonly Locator[] = [],
) {
  if (vp.width > 1050) return;
  const chatTrigger = page.locator(".lobby-shell .room-chat .chat-trigger");
  await expect(chatTrigger).toBeVisible();
  await expectContainedInViewport(chatTrigger, vp);
  await expectNoOverlap(
    [
      chatTrigger,
      page.locator(".room-lobby-main .lobby-head h1"),
      page.locator(".room-lobby-main .room-lock"),
      page.locator(".lobby-seats"),
      ...extraNeighbours,
    ],
    4,
  );
}

async function expectSpectatorBarStacked(page: Page) {
  const countBox = await page
    .locator(".spectator-controls > span")
    .boundingBox();
  const btn0Box = await page
    .locator(".spectator-controls .button")
    .nth(0)
    .boundingBox();
  const btn1Box = await page
    .locator(".spectator-controls .button")
    .nth(1)
    .boundingBox();
  expect(countBox).not.toBeNull();
  expect(btn0Box).not.toBeNull();
  expect(btn1Box).not.toBeNull();
  if (countBox && btn0Box && btn1Box) {
    expect(countBox.y + countBox.height).toBeLessThanOrEqual(btn0Box.y + 0.5);
    expect(countBox.y + countBox.height).toBeLessThanOrEqual(btn1Box.y + 0.5);
    expect(Math.abs(btn0Box.y - btn1Box.y)).toBeLessThanOrEqual(2);
    expect(btn0Box.x + btn0Box.width).toBeLessThanOrEqual(btn1Box.x + 0.5);
    expect(Math.abs(btn0Box.width - btn1Box.width)).toBeLessThanOrEqual(1.5);
  }
}

async function verifyRoomLobby(page: Page, vp: Viewport) {
  await page.locator("#player-name").fill("An Khang");
  await page.locator(".welcome-play").click();
  await expect(page.locator(".room-lobby")).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator(".lobby-seats .lobby-seat")).toHaveCount(4);
  await expect(
    page.locator('.lobby-connection .connection-dot[data-state="online"]'),
  ).toBeVisible({ timeout: 30_000 });

  // Enable watching if disabled so both "Link xem trận" and "Tắt xem trận" render above seats.
  const watchEnableBtn = page.locator(
    '.spectator-controls .button[aria-pressed="false"]',
  );
  if (await watchEnableBtn.isVisible()) {
    await watchEnableBtn.click();
  }
  await expect(page.locator(".spectator-controls .button")).toHaveCount(2);

  await expectNoHorizontalOverflow(page);
  await expectTopbarRightRow(page, vp, 5);
  if (vp.width <= 640) {
    await expectSpectatorBarStacked(page);
  }
  await expectNoOverlap(
    [page.locator(".spectator-controls"), page.locator(".lobby-seats")],
    8,
  );
  await expectContainedInViewport(page.locator(".room-code-block"), vp, {
    allowScrollY: true,
  });
  await expectContainedInViewport(
    page.locator(".room-code-block .ticket-stub"),
    vp,
    {
      allowScrollY: true,
    },
  );
  await expectNoOverlap(page.locator(".lobby-seat"), 8);

  const filledSeats = page.locator(".lobby-seat.filled");
  const seatCount = await filledSeats.count();
  expect(seatCount).toBe(4);
  for (let i = 0; i < seatCount; i++) {
    const seat = filledSeats.nth(i);
    await expectNoOverlap(
      [
        seat.locator(".seat-name"),
        seat.locator(".seat-status"),
        seat.locator(".seat-choice"),
      ],
      4,
    );
    const statusBox = await seat.locator(".seat-status").boundingBox();
    const choiceBox = await seat.locator(".seat-choice").boundingBox();
    if (statusBox && choiceBox) {
      expect(statusBox.y + statusBox.height).toBeLessThanOrEqual(
        choiceBox.y + 0.5,
      );
    }
    await expectNoOverlap(
      [
        seat.locator(".host-label"),
        seat.locator(".seat-remove"),
        seat.locator(".seat-kick"),
        seat.locator(".seat-promote"),
        seat.locator(".seat-name"),
        seat.locator(".seat-line"),
      ],
      0,
    );
  }

  if (vp.width >= 1051) {
    await expectContainedInViewport(page.locator(".seat-bot-difficulty"), vp);
  }

  const iconActions = page.locator(
    ".lobby-seat .seat-remove, .lobby-seat .seat-kick, .lobby-seat .seat-promote",
  );
  const iconActionCount = await iconActions.count();
  expect(iconActionCount).toBeGreaterThan(0);
  for (let i = 0; i < iconActionCount; i++) {
    const action = iconActions.nth(i);
    if (!(await action.isVisible())) continue;
    const box = await action.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      expect(box.width).toBeGreaterThanOrEqual(35.5);
      expect(box.height).toBeGreaterThanOrEqual(35.5);
    }
  }

  await expectNoOverlap(
    [
      page.locator(".room-lobby-main .welcome-play"),
      page.locator(".settings-trigger"),
    ],
    8,
  );

  await expectChatTriggerClear(page, vp, [
    page.locator(".room-code-block"),
    page.locator(".room-lobby-main .welcome-play"),
    page.locator(".settings-trigger"),
  ]);
  await maybeScreenshot(page, `lobby-${vp.width}x${vp.height}`);
}

async function verifyLobbyChooseLook(page: Page, vp: Viewport) {
  await page.locator('.lobby-seat.filled[data-seat="0"] .seat-choice').click();
  const dialog = page.locator("dialog.look-dialog[open]");
  await expect(dialog).toBeVisible();
  await expectContainedInViewport(dialog, vp);
  await expectNoOverlap(dialog.locator(".customize-tabs button"), 4);
  await expectWardrobeUncrowded(dialog);
  await expectNoOverlap(dialog.locator(".ownership-colors button"), 4);
  await expectNoOverlap(dialog.locator("footer button"), 6);
  await expectContainedInViewport(dialog.locator("footer button"), vp);
  await maybeScreenshot(page, `choose-look-${vp.width}x${vp.height}`);
  await dialog.locator("footer button").first().click();
  await expect(dialog).not.toBeVisible();
}

async function dismissMatchIntros(page: Page) {
  const rotateSkip = page.locator(".mobile-rotate-gate button.secondary");
  if (await rotateSkip.isVisible().catch(() => false)) {
    await rotateSkip.click();
  }
  const startDialog = page.locator(".start-order-dialog");
  const startContinue = startDialog.locator(".start-order-continue");
  if (await startContinue.isVisible().catch(() => false)) {
    try {
      await startContinue.click({ timeout: 5_000 });
    } catch (error) {
      if ((await startDialog.count()) > 0) {
        throw error;
      }
    }
    await expect(startDialog).toHaveCount(0);
  }
}

async function startMatchAndAwaitTurn(page: Page, seats: 4 | 8 = 4) {
  await page.locator(".room-lobby-main .welcome-play").click();
  await expect(page.locator(".game-shell")).toBeVisible();
  await expect(page.locator(".player-card")).toHaveCount(seats);

  await dismissMatchIntros(page);
  // Wait for player 0's turn so Roll/Skill/Bank controls are rendered and measurable.
  await expect
    .poll(
      async () => {
        await dismissMatchIntros(page);
        return page
          .locator(".roll-button")
          .isVisible()
          .catch(() => false);
      },
      { timeout: 75_000 },
    )
    .toBe(true);
}

async function verifyInGame(page: Page, vp: Viewport) {
  await startMatchAndAwaitTurn(page);

  await expectNoHorizontalOverflow(page);
  await expectContainedInViewport(page.locator(".player-card"), vp);
  await expectNoOverlap(page.locator(".player-card"), 4);

  const topCluster: Locator[] = [
    page.locator(".match-topbar"),
    page.locator(".game-tools .game-tool-button"),
    page.locator(".room-chat"),
  ];
  if (await page.locator(".weather-label").isVisible()) {
    topCluster.push(page.locator(".weather-label"));
  }
  await expectNoOverlap(topCluster, 4);

  const actionControls: Locator[] = [page.locator(".roll-button")];
  if (await page.locator(".skill-button").isVisible()) {
    actionControls.push(page.locator(".skill-button"));
  }
  if (await page.locator(".bank-trigger").isVisible()) {
    actionControls.push(page.locator(".bank-trigger"));
  }
  await expectNoOverlap(actionControls, 4);
  await expectContainedInViewport(page.locator(".contextual-action"), vp);

  const hudAndActions: Locator[] = [
    page.locator(".player-card"),
    page.locator(".contextual-action"),
  ];
  if (await page.locator(".room-chat").isVisible()) {
    hudAndActions.push(page.locator(".room-chat"));
  }
  await expectNoOverlap(hudAndActions, 4);

  // Open Reactions menu on the first opponent card.
  const reactionTrigger = page
    .locator(".reaction-avatar[popovertarget]")
    .first();
  await reactionTrigger.click();
  const reactionMenu = page.locator(".reaction-menu:popover-open");
  await expect(reactionMenu).toBeVisible();
  await expectContainedInViewport(reactionMenu, vp);
  await expectNoOverlap(reactionMenu.locator("button"), 4);
  await page.keyboard.press("Escape");
  await expect(reactionMenu).not.toBeVisible();

  // Open HelpDialog from the game tools bar.
  await page.locator('.game-tools button[aria-label="Cách chơi"]').click();
  const helpDialog = page.locator("dialog.help-dialog[open]");
  await expect(helpDialog).toBeVisible();
  await expectContainedInViewport(helpDialog, vp);
  await expectNoOverlap(
    [
      helpDialog.locator(".help-top h2"),
      helpDialog.locator(".help-top .icon-button"),
    ],
    8,
  );
  await expectNoOverlap(
    [helpDialog.locator(".help-top"), helpDialog.locator(".help-body")],
    0,
  );
  await expectContainedInViewport(
    helpDialog.locator(".help-footer .button"),
    vp,
  );
  await maybeScreenshot(page, `ingame-${vp.width}x${vp.height}`);
  await page.keyboard.press("Escape");
  await expect(helpDialog).toHaveCount(0);
}

for (const vp of [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
] as const) {
  test(`layout polish across welcome, lobby, dialogs, and match at ${vp.width}x${vp.height}`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await page.setViewportSize(vp);
    await page.goto("/");
    await switchToVietnamese(page);

    await verifyWelcomeScreen(page, vp);
    await verifyWelcomeCharacterDialog(page, vp);
    await verifyRoomLobby(page, vp);
    await verifyLobbyChooseLook(page, vp);
    await verifyInGame(page, vp);
  });
}

test("6-seat room lobby grid has no overlap on desktop and mobile", async ({
  page,
}) => {
  for (const vp of [
    { width: 1440, height: 900 },
    { width: 1280, height: 720 },
    { width: 390, height: 844 },
  ] as const) {
    await page.setViewportSize(vp);
    await page.goto("/");
    await switchToVietnamese(page);
    await page
      .locator(".welcome-copy > fieldset.map-choice button")
      .nth(1)
      .click();
    await page.locator("#player-name").fill("Sáu Ghế");
    await page.locator(".welcome-play").click();
    await expect(page.locator(".room-lobby")).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator(".lobby-seats .lobby-seat")).toHaveCount(6);
    await expectNoHorizontalOverflow(page);
    await expectNoOverlap(page.locator(".lobby-seat"), 6);
    await expectContainedInViewport(page.locator(".lobby-seat"), vp, {
      allowScrollY: vp.width < 1051 || vp.height < 780,
    });
    await expectChatTriggerClear(page, vp);
    await maybeScreenshot(page, `lobby-6seat-${vp.width}x${vp.height}`);
    // Clear saved credentials before testing the next viewport.
    await page.evaluate(() => sessionStorage.clear());
  }
});

test("8-seat room lobby fits at 1440x900 and scrolls cleanly at 1280x720", async ({
  page,
}) => {
  test.setTimeout(120_000);
  for (const vp of [
    { width: 1440, height: 900 },
    { width: 1280, height: 720 },
  ] as const) {
    await page.setViewportSize(vp);
    await page.goto("/");
    await switchToVietnamese(page);
    await page
      .locator(".welcome-copy > fieldset.map-choice button")
      .nth(2)
      .click();
    await page.locator("#player-name").fill("Tám Ghế");
    await page.locator(".welcome-play").click();
    await expect(page.locator(".room-lobby")).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator(".lobby-seats .lobby-seat")).toHaveCount(8);
    await expect(
      page.locator('.lobby-connection .connection-dot[data-state="online"]'),
    ).toBeVisible({ timeout: 30_000 });
    await expectNoHorizontalOverflow(page);
    await expectNoOverlap(page.locator(".lobby-seat"), 6);
    const filledSeats = page.locator(".lobby-seat.filled");
    const seatCount = await filledSeats.count();
    expect(seatCount).toBe(8);
    for (let i = 0; i < seatCount; i++) {
      const seat = filledSeats.nth(i);
      await expectNoOverlap(
        [
          seat.locator(".seat-name"),
          seat.locator(".seat-status"),
          seat.locator(".seat-choice"),
        ],
        4,
      );
      const statusBox = await seat.locator(".seat-status").boundingBox();
      const choiceBox = await seat.locator(".seat-choice").boundingBox();
      if (statusBox && choiceBox) {
        expect(statusBox.y + statusBox.height).toBeLessThanOrEqual(
          choiceBox.y + 0.5,
        );
      }
      await expectNoOverlap(
        [
          seat.locator(".host-label"),
          seat.locator(".seat-remove"),
          seat.locator(".seat-kick"),
          seat.locator(".seat-promote"),
          seat.locator(".seat-name"),
          seat.locator(".seat-line"),
        ],
        0,
      );
    }
    const targets = page.locator(
      ".lobby-seat .seat-bot-difficulty, .lobby-seat .seat-choice",
    );
    const targetCount = await targets.count();
    expect(targetCount).toBeGreaterThan(0);
    for (let i = 0; i < targetCount; i++) {
      const box = await targets.nth(i).boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.height).toBeGreaterThanOrEqual(31.5);
      }
    }
    const iconActions = page.locator(
      ".lobby-seat .seat-remove, .lobby-seat .seat-kick, .lobby-seat .seat-promote",
    );
    const iconActionCount = await iconActions.count();
    expect(iconActionCount).toBeGreaterThan(0);
    for (let i = 0; i < iconActionCount; i++) {
      const box = await iconActions.nth(i).boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.width).toBeGreaterThanOrEqual(35.5);
        expect(box.height).toBeGreaterThanOrEqual(35.5);
      }
    }
    const allowScrollY = vp.height < 780;
    await expectContainedInViewport(page.locator(".lobby-seat"), vp, {
      allowScrollY,
    });
    await expectContainedInViewport(
      page.locator(".room-lobby-main .welcome-play"),
      vp,
      { allowScrollY },
    );
    await expectContainedInViewport(page.locator(".settings-trigger"), vp, {
      allowScrollY,
    });
    await expectNoOverlap(
      [
        page.locator(".lobby-seats"),
        page.locator(".room-lobby-main .welcome-play"),
        page.locator(".settings-trigger"),
      ],
      6,
    );
    await expectNoOverlap(
      [page.locator(".lobby-seats"), page.locator(".settings-trigger-hint")],
      0,
    );
    await maybeScreenshot(page, `lobby-8seat-${vp.width}x${vp.height}`);
    await page.evaluate(() => sessionStorage.clear());
  }
});

test("phone spectator bar stacks count and aligns equal buttons at 360px in vi, en, and fr", async ({
  page,
}) => {
  const vp = { width: 360, height: 844 };
  await page.setViewportSize(vp);
  await page.goto("/");
  await switchToVietnamese(page);
  await page.locator("#player-name").fill("Khán Giả");
  await page.locator(".welcome-play").click();
  await expect(page.locator(".room-lobby")).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(
    page.locator('.lobby-connection .connection-dot[data-state="online"]'),
  ).toBeVisible({ timeout: 30_000 });
  const watchEnableBtn = page.locator(
    '.spectator-controls .button[aria-pressed="false"]',
  );
  if (await watchEnableBtn.isVisible()) {
    await watchEnableBtn.click();
  }
  await expect(page.locator(".spectator-controls .button")).toHaveCount(2);

  for (const locale of ["vi", "en", "fr"] as const) {
    await switchLocale(page, locale);
    await expectNoHorizontalOverflow(page);
    await expectContainedInViewport(page.locator(".spectator-controls"), vp, {
      allowScrollY: true,
    });
    await expectSpectatorBarStacked(page);
  }
});

test("landscape 844x390 layout keeps welcome and match controls clean", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const vp = { width: 844, height: 390 };
  await page.setViewportSize(vp);
  await page.goto("/");
  await switchToVietnamese(page);

  await expectNoHorizontalOverflow(page);
  await expectNoOverlap(
    [
      page.locator(".welcome-copy > div.map-choice button"),
      page.locator(".welcome-copy > fieldset.map-choice button"),
    ],
    6,
  );
  await expectNoOverlap(
    [page.locator("#player-name"), page.locator(".welcome-character-btn")],
    8,
  );

  const welcomeWorld = page.locator(".welcome-world");
  await expect(welcomeWorld).toBeVisible();
  const scrolledY = await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    return window.scrollY;
  });
  expect(scrolledY).toBeGreaterThan(0);
  await expectNoHorizontalOverflow(page);
  const worldAfterScroll = await welcomeWorld.boundingBox();
  expect(worldAfterScroll).not.toBeNull();
  if (worldAfterScroll) {
    expect(worldAfterScroll.y).toBeGreaterThanOrEqual(-0.5);
    expect(worldAfterScroll.y + worldAfterScroll.height).toBeLessThanOrEqual(
      vp.height + 0.5,
    );
  }
  await page.evaluate(() => window.scrollTo(0, 0));

  await page.locator("#player-name").fill("Ngang");
  await page.locator(".welcome-play").click();
  await expect(page.locator(".room-lobby")).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator(".lobby-seats .lobby-seat")).toHaveCount(4);
  await expectNoHorizontalOverflow(page);
  await expectTopbarRightRow(page, vp, 5);
  await expectNoOverlap(page.locator(".lobby-seat"), 6);
  await expectContainedInViewport(
    page.locator(".room-code-block .ticket-stub"),
    vp,
    { allowScrollY: true },
  );
  await expectChatTriggerClear(page, vp, [
    page.locator(".room-code-block"),
    page.locator(".room-lobby-main .welcome-play"),
    page.locator(".settings-trigger"),
  ]);
  await startMatchAndAwaitTurn(page);

  await expectNoHorizontalOverflow(page);
  await expectContainedInViewport(page.locator(".player-card"), vp);
  await expectNoOverlap(page.locator(".player-card"), 4);
  await expectNoOverlap(
    [
      page.locator(".match-topbar"),
      page.locator(".game-tools"),
      page.locator(".room-chat"),
    ],
    4,
  );
  await expectContainedInViewport(page.locator(".contextual-action"), vp);
  await expectNoOverlap(
    [page.locator(".player-card"), page.locator(".contextual-action")],
    4,
  );

  await page.locator('.game-tools button[aria-label="Cách chơi"]').click();
  const helpDialog = page.locator("dialog.help-dialog[open]");
  await expect(helpDialog).toBeVisible();
  await expectContainedInViewport(helpDialog, vp);
  await page.keyboard.press("Escape");

  await page.locator('.game-tools button[aria-label="Menu tạm dừng"]').click();
  const pauseDialog = page.locator("dialog.pause-dialog[open]");
  await expect(pauseDialog).toBeVisible();
  await expect(page.locator(".scoreboard .match-paused")).toBeVisible();
  await expectNoOverlap(
    [
      page.locator(".match-topbar"),
      page.locator(".game-tools"),
      page.locator(".room-chat"),
    ],
    4,
  );
  await page.keyboard.press("Escape");
  await expect(pauseDialog).toHaveCount(0);
  await maybeScreenshot(page, `ingame-${vp.width}x${vp.height}`);
});

for (const locale of ["en", "fr"] as const) {
  test(`home and lobby fit cleanly in ${locale} across desktop and mobile sizes`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    for (const vp of [
      { width: 1280, height: 720 },
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
      { width: 844, height: 390 },
    ] as const) {
      await page.setViewportSize(vp);
      await page.goto("/");
      await switchLocale(page, locale);
      await verifyWelcomeScreen(page, vp);
      await verifyRoomLobby(page, vp);
      await page.evaluate(() => sessionStorage.clear());
    }
  });
}

test("waiting room and chat trigger do not overlap at 1024x768", async ({
  page,
  browser,
}) => {
  const vp = { width: 1024, height: 768 };
  await page.setViewportSize(vp);
  await page.goto("/");
  await switchToVietnamese(page);
  await page.locator("#player-name").fill("Chủ Phòng");
  await page.locator(".welcome-play").click();
  await expect(page.locator(".room-lobby")).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(
    page.locator('.lobby-connection .connection-dot[data-state="online"]'),
  ).toBeVisible({ timeout: 30_000 });
  await expectTopbarRightRow(page, vp, 5);

  await page.locator(".room-lock input").check();
  await expect(page.locator(".lobby-seat .seat-remove").first()).toBeEnabled();
  await expect(page.locator(".room-lock input")).toBeChecked();
  const code = (
    await page.locator(".room-code-block strong").innerText()
  ).trim();

  const guestContext = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    reducedMotion: "reduce",
  });
  try {
    const guest = await guestContext.newPage();
    await guest.goto(`/?room=${code}`);
    await guest.locator("#player-name").fill("Khách Chờ");
    await guest.locator(".welcome-play").click();

    const waitingRoom = page.locator(".waiting-room");
    await expect(waitingRoom).toBeVisible({ timeout: 15_000 });
    await expectNoHorizontalOverflow(page);
    await expectNoOverlap(
      [page.locator(".lobby-shell .room-chat .chat-trigger"), waitingRoom],
      4,
    );
    await expectChatTriggerClear(page, vp, [
      waitingRoom,
      page.locator(".room-code-block"),
      page.locator(".room-lobby-main .welcome-play"),
      page.locator(".settings-trigger"),
    ]);
  } finally {
    await guestContext.close();
  }
  await switchLocale(page, "fr");
  await expectTopbarRightRow(page, vp, 5);
});

for (const seats of [4, 8] as const) {
  test(`in-match HUD layout (${seats} seats) across desktop and mobile sizes`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await switchToVietnamese(page);
    await page
      .locator(".welcome-copy > fieldset.map-choice button")
      .nth(seats === 8 ? 2 : 0)
      .click();
    await page.locator("#player-name").fill("An Khang");
    await page.locator(".welcome-play").click();
    await expect(page.locator(".room-lobby")).toBeVisible();
    await expect(
      page.locator('.lobby-connection .connection-dot[data-state="online"]'),
    ).toBeVisible({ timeout: 30_000 });
    await startMatchAndAwaitTurn(page, seats);

    for (const vp of [
      { width: 1440, height: 900 },
      { width: 1024, height: 768 },
      { width: 390, height: 844 },
      { width: 844, height: 390 },
    ] as const) {
      await page.setViewportSize(vp);

      await expectNoHorizontalOverflow(page);
      await expectContainedInViewport(page.locator(".player-card"), vp);
      await expectNoOverlap(page.locator(".player-card"));

      const orderBadges = page.locator(".player-card .player-order");
      await expect(orderBadges).toHaveCount(seats);
      for (let i = 0; i < seats; i++) {
        await expect(orderBadges.nth(i)).toBeVisible();
        await expect(orderBadges.nth(i)).toHaveAccessibleName(/Thứ tự lượt:/);
      }

      const toolButtons = page.locator(".game-tools .game-tool-button");
      const toolCount = await toolButtons.count();
      expect(toolCount).toBe(9);
      for (let i = 0; i < toolCount; i++) {
        const btn = toolButtons.nth(i);
        await expect(btn).toBeVisible();
        const box = await btn.boundingBox();
        expect(box).not.toBeNull();
        if (!box) continue;
        const cx = box.x + box.width / 2;
        const cy = box.y + box.height / 2;
        const uncovered = await btn.evaluate(
          (el, { x, y }) => {
            const hit = document.elementFromPoint(x, y);
            return hit !== null && (el === hit || el.contains(hit));
          },
          { x: cx, y: cy },
        );
        expect(
          uncovered,
          `Toolbar button ${i} centre (${cx.toFixed(1)}, ${cy.toFixed(1)}) is covered at ${vp.width}x${vp.height}`,
        ).toBe(true);
      }
      await expectNoOverlap([
        page.locator(".match-topbar"),
        page.locator(".game-tools .game-tool-button"),
      ]);

      const weather = page.locator(".weather-label");
      await expect(weather).toBeVisible();
      await expectContainedInViewport(weather, vp);
      const weatherBox = await weather.boundingBox();
      expect(weatherBox).not.toBeNull();
      if (weatherBox) {
        expect(weatherBox.height).toBeLessThanOrEqual(60);
      }
      await expectNoOverlap([weather, page.locator(".player-card")]);

      const ownCard = page.locator(".player-card[data-own]");
      const ownMedallion = ownCard.locator(".player-medallion");
      await expect(ownCard).toBeVisible();
      await expect(ownMedallion).toBeVisible();
      const ownCardBox = await ownCard.boundingBox();
      const ownMedallionBox = await ownMedallion.boundingBox();
      expect(ownCardBox).not.toBeNull();
      expect(ownMedallionBox).not.toBeNull();
      if (ownCardBox && ownMedallionBox) {
        expect(ownMedallionBox.height).toBeLessThanOrEqual(
          ownCardBox.height * 1.25,
        );
      }
      await expectNoOverlap([
        ownMedallion,
        page.locator(".player-card:not([data-own])"),
        page.locator(".game-tools"),
      ]);

      const skillCard = page.locator(".skill-slot-card");
      await expect(skillCard).toBeVisible();
      await expectContainedInViewport(skillCard, vp);
      await expectNoOverlap([
        skillCard,
        page.locator(".player-card .player-name"),
        page.locator(".room-chat"),
      ]);
      await expectNoOverlap([
        skillCard,
        page.locator(".player-card .player-cash"),
      ]);
      await expectNoOverlap(
        [
          page.locator(".player-card .player-name"),
          page.locator(".player-card .player-money"),
        ],
        0,
      );

      const chat = page.locator(".room-chat");
      await expect(chat).toBeVisible();
      await expectContainedInViewport(chat, vp);
      await expectNoOverlap([chat, page.locator(".player-card")]);

      await expectNoOverlap([
        page.locator(".player-card .player-money"),
        page.locator(".player-card .player-tags"),
      ]);
      await maybeScreenshot(
        page,
        `match-${seats}seat-${vp.width}x${vp.height}`,
      );
    }
  });
}
