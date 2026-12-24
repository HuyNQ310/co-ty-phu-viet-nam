import { describe, expect, it } from "vitest";
import {
  createGame,
  DEFAULT_GAME_CONFIG,
  type PublicState,
  type Seat,
  toPublic,
} from "../../shared/engine/index.js";
import { isCorner, setBoardLength } from "./board-layout.js";
import { hidesPrint } from "./pawn-cover.js";
import {
  isSolid,
  pawnOpacity,
  READ_THROUGH,
  resolveOwnSignSeat,
  SEE_THROUGH,
} from "./pawn-look.js";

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

describe("resolveOwnSignSeat", () => {
  it("falls back to customGlbSeats when ownSeats is omitted", () => {
    expect(resolveOwnSignSeat(undefined, [2], 0)).toBe(2);
    expect(resolveOwnSignSeat(undefined, [], 0)).toBeNull();
  });

  it("uses ownSeats independently of customGlbSeats", () => {
    expect(resolveOwnSignSeat([1], [0, 3], 3)).toBe(1);
    expect(resolveOwnSignSeat([], [0, 1], 0)).toBeNull();
  });

  it("shows the sign only on the active local seat, otherwise on the device owner", () => {
    const local = [1, 3] as const;
    expect(resolveOwnSignSeat(local, undefined, 3)).toBe(3);
    expect(resolveOwnSignSeat(local, undefined, 1)).toBe(1);
    expect(resolveOwnSignSeat(local, undefined, 2)).toBe(1);
    expect(resolveOwnSignSeat(local, undefined, null)).toBe(1);
  });
});

describe("pawnOpacity", () => {
  it("uses 0.62 when hiding a price/name, 0.88 otherwise, and 1 when solid", () => {
    expect(READ_THROUGH).toBe(0.62);
    expect(SEE_THROUGH).toBe(0.88);
    expect(pawnOpacity(true, false)).toBe(1);
    expect(pawnOpacity(true, true)).toBe(1);
    expect(pawnOpacity(false, true)).toBe(0.62);
    expect(pawnOpacity(false, false)).toBe(0.88);
  });

  it("never drops any resting pawn below 0.6 opacity", () => {
    for (const length of [32, 40, 48] as const) {
      try {
        setBoardLength(length);
        const seats: readonly Seat[] = [0, 1, 2, 3, 4, 5, 6, 7];
        for (const crowded of [false, true]) {
          const table = crowded ? seats : seats.slice(0, 4);
          for (let tile = 0; tile < length; tile++) {
            if (isCorner(tile)) continue;
            for (const glb of [false, true]) {
              for (const seat of table) {
                const hiding = hidesPrint(seat, tile, crowded, 0, 0, glb);
                expect(
                  pawnOpacity(false, hiding),
                  `L${length} tile ${tile} seat ${seat} crowded=${crowded} glb=${glb}`,
                ).toBeGreaterThanOrEqual(0.6);
              }
            }
          }
        }
      } finally {
        setBoardLength(32);
      }
    }
  });
});
