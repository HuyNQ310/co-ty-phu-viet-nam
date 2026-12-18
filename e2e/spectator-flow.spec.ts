import { expect, test } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

test("spectator can watch a full room from home or invitation, reload, chat with badge without speech bubbles, and leave", async ({
  browser,
  request,
}) => {
  const created = await request.post("/api/rooms", {
    data: { name: "Host", config: { decisionSeconds: 60 } },
  });
  expect(created.status()).toBe(201);
  const host = (await created.json()) as {
    roomCode: string;
    seat: number;
    token: string;
  };
  for (const playerName of ["P2", "P3", "P4"]) {
    const joined = await request.post(`/api/rooms/${host.roomCode}/join`, {
      data: { name: playerName },
    });
    expect(joined.status()).toBe(200);
  }

  const hostContext = await browser.newContext({
    locale: "en-GB",
    viewport: { width: 1280, height: 720 },
  });
  const specContext = await browser.newContext({
    locale: "en-GB",
    viewport: { width: 1280, height: 720 },
  });
  try {
    const hostPage = await hostContext.newPage();
    await hostPage.goto("/");
    await hostPage.evaluate((session) => {
      sessionStorage.setItem("polytour-room-v1", JSON.stringify(session));
    }, host);
    await hostPage.reload();
    await expect(hostPage.locator(".lobby-connection")).toHaveText(
      "Room connected",
    );
    await expect(hostPage.locator(".lobby-seat.filled.human")).toHaveCount(4);

    // Join as spectator via home code form into an already full 4-player lobby
    const specPage = await specContext.newPage();
    await specPage.goto("/");
    await specPage.getByLabel("Player name").fill("Watcher");
    await specPage.getByLabel("Have a room code?").fill(host.roomCode);
    await specPage.getByRole("button", { name: "Watch", exact: true }).click();

    await expect(specPage.locator(".waiting-notice")).toContainText(
      "You are spectating",
      { timeout: 15_000 },
    );
    await expect(hostPage.locator(".waiting-room")).toContainText("Watcher");
    await expect(hostPage.locator(".waiting-room")).toContainText("Spectator");

    // Reload preserves spectator identity
    await specPage.reload();
    await expect(specPage.locator(".waiting-notice")).toContainText(
      "You are spectating",
      { timeout: 15_000 },
    );

    // Start the 4-player match; spectator sees active game and spectator badge in chat
    await hostPage
      .getByRole("button", { name: "Start game", exact: true })
      .click();
    await expect(hostPage.locator(".game-shell")).toBeVisible({
      timeout: 15_000,
    });
    await expect(specPage.locator(".game-shell")).toBeVisible({
      timeout: 15_000,
    });
    await expect(specPage.locator(".spectator-note")).toContainText(
      "You are watching this game as a spectator.",
    );

    // Spectator opens collapsible match chat and sends a message
    const specToggle = specPage.locator(".chat-game-toggle");
    await expect(specToggle).toBeVisible();
    await specToggle.click();
    await specPage.getByLabel("Message").fill("Good luck all!");
    await specPage.getByRole("button", { name: "Send", exact: true }).click();

    await expect(specPage.locator(".chat-log")).toContainText("Good luck all!");
    await expect(specPage.locator(".chat-role-badge")).toContainText(
      "Spectator",
    );

    // Host receives spectator message inside match chat log with badge, and NO 3D pawn speech bubble
    const hostToggle = hostPage.locator(".chat-game-toggle");
    await expect(hostToggle).toContainText("1");
    await hostToggle.click();
    await expect(hostPage.locator(".chat-log")).toContainText("Good luck all!");
    await expect(hostPage.locator(".chat-role-badge")).toContainText(
      "Spectator",
    );
    await expect(hostPage.locator(".player-speech")).toHaveCount(0);

    // Leaving as spectator returns cleanly to home screen
    await specPage
      .getByRole("button", { name: "Pause menu", exact: true })
      .click();
    await specPage
      .locator(".pause-dialog")
      .getByRole("button", { name: "Leave", exact: true })
      .click();
    await specPage
      .locator(".pause-dialog")
      .getByRole("button", { name: "Leave the game", exact: true })
      .click();
    await expect(
      specPage.getByRole("heading", { name: "New game", exact: true }),
    ).toBeVisible();
  } finally {
    await hostContext.close();
    await specContext.close();
  }
});

test("locked room holds unapproved spectator from invitation link until leader admits", async ({
  browser,
  request,
}) => {
  const created = await request.post("/api/rooms", {
    data: { name: "Leader", bots: 1 },
  });
  expect(created.status()).toBe(201);
  const host = (await created.json()) as {
    roomCode: string;
    seat: number;
    token: string;
  };

  const hostContext = await browser.newContext({ locale: "en-GB" });
  const specContext = await browser.newContext({ locale: "en-GB" });
  try {
    const hostPage = await hostContext.newPage();
    await hostPage.goto("/");
    await hostPage.evaluate((session) => {
      sessionStorage.setItem("polytour-room-v1", JSON.stringify(session));
    }, host);
    await hostPage.reload();
    await expect(hostPage.locator(".lobby-connection")).toHaveText(
      "Room connected",
    );
    await hostPage.getByLabel(/Lock the room/).check();
    await hostPage
      .getByRole("button", { name: "Start game", exact: true })
      .click();
    await expect(hostPage.locator(".game-shell")).toBeVisible({
      timeout: 15_000,
    });

    const specPage = await specContext.newPage();
    await specPage.goto(`/?room=${host.roomCode}`);
    await specPage.getByLabel("Player name").fill("Locked Watcher");
    await specPage.getByRole("button", { name: "Watch", exact: true }).click();

    await expect(specPage.locator(".waiting-notice")).toContainText(
      "needs to let you watch",
      { timeout: 15_000 },
    );
    // Unapproved spectator does NOT enter the game or see chat
    await expect(specPage.locator(".game-shell")).toHaveCount(0);
    await expect(specPage.locator(".room-chat")).toHaveCount(0);

    // Host opens People drawer and admits the spectator without offering bot replacement
    await hostPage.getByRole("button", { name: /Invite players/i }).click();
    const waiting = hostPage.locator(".waiting-room");
    await expect(waiting).toContainText("Locked Watcher");
    await expect(waiting).toContainText("Asks to watch");
    await waiting
      .getByRole("button", { name: "Accept Locked Watcher", exact: true })
      .click();
    await expect(waiting).toContainText("Spectator");
    await expect(waiting).not.toContainText("seat");

    // Admitted spectator enters live match and gets chat
    await expect(specPage.locator(".game-shell")).toBeVisible({
      timeout: 15_000,
    });
    await expect(specPage.locator(".spectator-note")).toContainText(
      "You are watching this game as a spectator.",
    );
    await expect(specPage.locator(".room-chat")).toBeVisible();
  } finally {
    await hostContext.close();
    await specContext.close();
  }
});
