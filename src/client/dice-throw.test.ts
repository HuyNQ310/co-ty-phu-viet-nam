import { describe, expect, it } from "vitest";
import { DECISION_TIMING } from "../shared/board/index.js";
import {
  applyEvent,
  createGame,
  DEFAULT_GAME_CONFIG,
  getProperty,
  toPublic,
} from "../shared/engine/index.js";
import { diceThrow, jolt, lift, travel } from "./dice-throw.js";
import { buildingColor, PLAYER_COLORS, tileColor } from "./ui/board-display.js";
import { throwStrength } from "./ui/RollButton.js";

describe("charged dice throws", () => {
  it.each([
    [0, 1],
    [25, 1],
    [26, 2],
    [50, 2],
    [51, 3],
    [80, 3],
    [81, 4],
    [100, 4],
  ])("uses the correct effects at %i percent", (power, tier) => {
    const m = diceThrow(power);
    expect(m.tier).toBe(tier);
    expect(m.trail).toBe(tier >= 3);
    expect(m.impact).toBe(tier === 4);
    expect(jolt(0.63, m) !== 0).toBe(tier === 4);
    expect(lift(1, m)).toBeCloseTo(0);
    expect(lift(0.73, m) > 0.03).toBe(tier > 1);
    expect(travel(1)).toBe(1);
    expect(jolt(1, m)).toBe(0);
  });
  it("shortens travel and increases linear and angular speed as the charge builds", () => {
    let previous = diceThrow(throwStrength(0));
    expect(previous.duration * 1000).toBeLessThanOrEqual(
      DECISION_TIMING.diceAnimation,
    );
    for (let percent = 1; percent <= 100; percent++) {
      const current = diceThrow(throwStrength(percent * 12));
      expect(current.flight).toBeLessThan(previous.flight);
      expect(current.reach / current.flight).toBeGreaterThan(
        previous.reach / previous.flight,
      );
      expect(current.turns / current.flight).toBeGreaterThan(
        previous.turns / previous.flight,
      );
      expect(current.reveal).toBeGreaterThan(
        current.windUp + current.stagger + current.flight,
      );
      expect(current.duration).toBeLessThan(previous.duration);
      previous = current;
    }
    expect(diceThrow(throwStrength(3000))).toEqual(diceThrow(100));
    expect(diceThrow()).toEqual(diceThrow(55));
  });
});
it("repaints the same level of house on every buyout without recoloring the district", () => {
  let state = toPublic(
    createGame(
      DEFAULT_GAME_CONFIG,
      ["A", "B", "C", "D"].map((name) => ({
        name,
        playerId: name,
        control: "human" as const,
      })),
      11,
      { now: 0 },
    ).state,
  );
  const tile = 3;
  const district = tileColor(tile, state.config);
  expect(buildingColor(tile, null, state.config)).toBe(district);
  state = applyEvent(state, {
    type: "PropertyBought",
    seat: 0,
    tile,
    level: 2,
    amount: 100000,
  });
  for (const seat of [1, 2, 3, 0] as const) {
    const previousOwner = getProperty(state, tile)?.owner;
    if (previousOwner == null) throw new Error("Missing owner");
    state = applyEvent(state, {
      type: "BoughtOut",
      seat,
      previousOwner,
      tile,
      amount: 100000,
    });
    const property = getProperty(state, tile);
    expect(property?.level).toBe(2);
    expect(buildingColor(tile, property?.owner, state.config)).toBe(
      PLAYER_COLORS[seat],
    );
    expect(tileColor(tile, state.config)).toBe(district);
  }
});
