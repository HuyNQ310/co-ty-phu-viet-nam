import { describe, expect, it } from "vitest";
import {
  ActionSchema,
  ClientMessageSchema,
  JoinRoomSchema,
  RoomConfigSchema,
} from "./index.js";

describe("Game duration settings", () => {
  it("defaults to 120 minutes and accepts exact durations or explicit unlimited duration", () => {
    expect(RoomConfigSchema.parse({}).timeLimitMinutes).toBe(120);
    for (const timeLimitMinutes of [15, 20, 45, 60, 73, 120, 200, 240, null]) {
      expect(
        RoomConfigSchema.parse({ timeLimitMinutes }).timeLimitMinutes,
      ).toBe(timeLimitMinutes);
    }
    for (const timeLimitMinutes of [0, -1, 14, 20.5, "infinite"]) {
      expect(RoomConfigSchema.safeParse({ timeLimitMinutes }).success).toBe(
        false,
      );
    }
  });
});

describe("Escape card intents", () => {
  it("accepts an island escape intent without trusting client card or fee data", () => {
    expect(ActionSchema.parse({ type: "UseEscapeCard" })).toEqual({
      type: "UseEscapeCard",
    });
    expect(
      ActionSchema.safeParse({ type: "UseEscapeCard", fee: 0 }).success,
    ).toBe(false);
    expect(
      ActionSchema.safeParse({ type: "UseRentCard", card: "Escape" }).success,
    ).toBe(false);
    expect(RoomConfigSchema.safeParse({ escapeCard: true }).success).toBe(
      false,
    );
  });
});

describe("JoinRoomSchema", () => {
  it("accepts default join and optional spectate flag, rejecting wrong types or extra fields", () => {
    expect(JoinRoomSchema.parse({ name: "  Lan  " })).toEqual({ name: "Lan" });
    expect(JoinRoomSchema.parse({ name: "Lan", spectate: true })).toEqual({
      name: "Lan",
      spectate: true,
    });
    expect(JoinRoomSchema.parse({ name: "Lan", spectate: false })).toEqual({
      name: "Lan",
      spectate: false,
    });
    expect(
      JoinRoomSchema.safeParse({ name: "Lan", spectate: "true" }).success,
    ).toBe(false);
    expect(
      JoinRoomSchema.safeParse({ name: "Lan", spectate: true, extra: 1 })
        .success,
    ).toBe(false);
  });
});

describe("Lobby kick schema", () => {
  it("accepts a valid lobby kick operation and rejects invalid seats or extra fields", () => {
    expect(
      ClientMessageSchema.parse({
        type: "lobby",
        id: "kick-1",
        op: { type: "kick", seat: 1 },
      }),
    ).toEqual({
      type: "lobby",
      id: "kick-1",
      op: { type: "kick", seat: 1 },
    });
    expect(
      ClientMessageSchema.safeParse({
        type: "lobby",
        id: "kick-2",
        op: { type: "kick", seat: 4 },
      }).success,
    ).toBe(false);
    expect(
      ClientMessageSchema.safeParse({
        type: "lobby",
        id: "kick-3",
        op: { type: "kick", seat: 1, extra: true },
      }).success,
    ).toBe(false);
  });
});
