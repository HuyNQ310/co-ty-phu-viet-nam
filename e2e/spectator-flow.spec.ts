import { expect, test } from "@playwright/test";
import type { RoomCredentials } from "../src/shared/protocol/index.js";

test.use({ locale: "en" });

async function createRoom(
  baseURL: string,
  request: import("@playwright/test").APIRequestContext,
): Promise<RoomCredentials> {
  const response = await request.post(`${baseURL}/api/rooms`, {
    headers: { Origin: baseURL },
    data: { name: "Host", bots: 1 },
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as RoomCredentials;
}

test("a viewer joins by link, chats and cheers without a seat", async ({
  page,
  request,
  baseURL,
}) => {
  const room = await createRoom(baseURL ?? "", request);
  await page.goto(`/?watch=${room.roomCode}`);
  await expect(page.locator(".watch-banner")).toBeVisible();
  await expect(page.locator(".spectator-bar")).toBeVisible();
  await page.locator(".chat-trigger").click();
  await page.getByRole("textbox", { name: "Message" }).fill("Go team!");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(
    page.locator(".chat-line", { hasText: "Go team!" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Applause" }).click();
  await expect(page.locator(".cheer-burst")).toBeVisible();
  await expect(page.locator(".cheer-burst")).toHaveCount(0, { timeout: 4500 });
  await expect(page.locator(".audience-chat")).toHaveCount(0, {
    timeout: 5000,
  });
  await expect(
    page.locator(".chat-line", { hasText: "Go team!" }),
  ).toBeVisible();
  // The viewer never took a seat: nothing was saved for a later visit.
  expect(
    await page.evaluate(() => sessionStorage.getItem("polytour-room-v1")),
  ).toBeNull();
});

test("a missing match explains itself and offers the way home", async ({
  page,
}) => {
  await page.goto("/?watch=ABCDEF");
  await expect(page.locator(".watch-gate")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Back to home" }),
  ).toBeVisible();
});

test("a room closed to viewers refuses them", async ({
  page,
  request,
  baseURL,
}) => {
  const room = await createRoom(baseURL ?? "", request);
  // The leader turns viewing off over the room socket.
  await page.goto("/");
  const closed = await page.evaluate(
    async ({ code, token }) =>
      new Promise<boolean>((resolve) => {
        const socket = new WebSocket(
          `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws/room/${code}`,
          ["polytour", `seat.${token}`],
        );
        socket.onopen = () =>
          socket.send(JSON.stringify({ type: "sync", lastSeq: null }));
        socket.onmessage = (event) => {
          const message = JSON.parse(String(event.data)) as { type: string };
          if (message.type === "welcome")
            socket.send(
              JSON.stringify({
                type: "lobby",
                id: "close-viewing",
                op: { type: "spectators", enabled: false },
              }),
            );
          if (message.type === "ack") resolve(true);
        };
      }),
    { code: room.roomCode, token: room.token },
  );
  expect(closed).toBe(true);
  await page.goto(`/?watch=${room.roomCode}`);
  await expect(page.locator(".watch-gate")).toBeVisible();
  await expect(page.locator(".watch-banner")).toHaveCount(0);
});
