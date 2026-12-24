import { describe, expect, it } from "vitest";
import {
  createGame,
  DEFAULT_GAME_CONFIG,
  type PublicState,
  type Seat,
  toPublic,
} from "../../shared/engine/index.js";
import { isSolid } from "./pawn-look.js";

function makePublic(names: string[], seed = 7): PublicState {
  const { state } = createGame(
    DEFAULT_GAME_CONFIG,
    names.map((name, index) => ({
      playerId: `p${index}`,
      name,
      control: index === 0 ? "human" : "bot",
    })),
    seed,
    { now: 0 },
  );
  return toPublic(state);
}

describe("pawn solidity", () => {
  it("draws every pawn solid in preview or without state", () => {
    const state = makePublic(["An", "Binh"]);
    expect(isSolid(null, 0, false)).toBe(true);
    expect(isSolid(state, 1, true)).toBe(true);
  });

  it("draws only the active seat and any pending responder solid", () => {
    const base = makePublic(["An", "Binh", "Chi"]);
    const active = base.activeSeat;
    const other = ((active + 1) % 3) as Seat;
    expect(isSolid(base, active, false)).toBe(true);
    expect(isSolid(base, other, false)).toBe(false);

    const withPending: PublicState = {
      ...base,
      pending: {
        kind: "roll",
        seat: other,
        deadline: 1000,
      },
    };
    expect(isSolid(withPending, active, false)).toBe(true);
    expect(isSolid(withPending, other, false)).toBe(true);
  });

  it("draws only the winner solid when the game ends", () => {
    const base = makePublic(["An", "Binh"]);
    const finished: PublicState = {
      ...base,
      status: "finished",
      result: {
        winner: 1,
        kind: "last-standing",
        standings: [],
      },
    };
    expect(isSolid(finished, 1, false)).toBe(true);
    expect(isSolid(finished, 0, false)).toBe(false);
  });
});
