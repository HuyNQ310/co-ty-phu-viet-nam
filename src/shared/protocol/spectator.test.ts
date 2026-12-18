import { describe, expect, it } from "vitest";
import {
  CHEER_INTERVAL_MS,
  CheerSchema,
  ClientMessageSchema,
  MAX_SPECTATORS,
  SPECTATOR_PROTOCOL,
} from "./index.js";

describe("Spectator messages", () => {
  it("accepts every cheer kind and nothing else", () => {
    for (const kind of [
      "applause",
      "cheer",
      "confetti",
      "spotlight",
      "gasp",
      "boo",
    ]) {
      expect(
        ClientMessageSchema.safeParse({ type: "cheer", kind }).success,
      ).toBe(true);
      expect(CheerSchema.safeParse(kind).success).toBe(true);
    }
    expect(
      ClientMessageSchema.safeParse({ type: "cheer", kind: "bomb" }).success,
    ).toBe(false);
  });

  it("rejects a cheer with extra fields", () => {
    expect(
      ClientMessageSchema.safeParse({
        type: "cheer",
        kind: "applause",
        target: 1,
      }).success,
    ).toBe(false);
  });

  it("accepts the leader's spectators lobby operation only with a boolean", () => {
    const message = (enabled: unknown) => ({
      type: "lobby",
      id: "op-1",
      op: { type: "spectators", enabled },
    });
    expect(ClientMessageSchema.safeParse(message(true)).success).toBe(true);
    expect(ClientMessageSchema.safeParse(message(false)).success).toBe(true);
    expect(ClientMessageSchema.safeParse(message("yes")).success).toBe(false);
  });

  it("fixes the spectator limits the room enforces", () => {
    expect(SPECTATOR_PROTOCOL).toBe("spectator");
    expect(MAX_SPECTATORS).toBe(30);
    expect(CHEER_INTERVAL_MS).toBe(3000);
  });
});
