import { describe, expect, it } from "vitest";
import { BOARD_ELEVATION } from "./board-framing.js";
import { SIDE_STEPS, setBoardLength } from "./board-layout.js";
import { hidesPrint } from "./pawn-cover.js";

const SEATS = [0, 1, 2, 3, 4, 5, 6, 7] as const;
const TABLE = SEATS.slice(0, 4);
const TURN = Math.PI / 2;

describe.each([32, 40, 48] as const)(
  "what a waiting pawn hides (%i tiles)",
  (length) => {
    it("distinguishes front-row and back-row print coverage across all four sides", () => {
      try {
        setBoardLength(length);
        const lots = [
          2,
          SIDE_STEPS + 2,
          SIDE_STEPS * 2 + 2,
          SIDE_STEPS * 3 + 2,
        ];
        for (const tile of lots) {
          expect(
            hidesPrint(0, tile, false, 0, 0, false),
            `${tile} mascot front`,
          ).toBe(false);
          expect(
            hidesPrint(3, tile, false, 0, 0, false),
            `${tile} mascot back`,
          ).toBe(true);
          expect(
            hidesPrint(3, tile, true, 0, 0, true),
            `${tile} glb crowded back`,
          ).toBe(true);
        }
        // Half turn places pawns behind the prices of the same lots.
        for (const seat of TABLE)
          for (const tile of lots)
            expect(hidesPrint(seat, tile, false, Math.PI)).toBe(false);
      } finally {
        setBoardLength(32);
      }
    });

    it("detects corner labels at the top of the screen from every rotation", () => {
      try {
        setBoardLength(length);
        for (const [corner, yaw] of [
          [SIDE_STEPS, -TURN],
          [SIDE_STEPS * 2, 0],
          [SIDE_STEPS * 3, TURN],
        ] as const) {
          const hiding = TABLE.filter((seat) =>
            hidesPrint(seat, corner, false, yaw),
          );
          expect(hiding.length, `corner ${corner}`).toBeGreaterThan(1);
          for (const seat of SEATS)
            expect(hidesPrint(seat, corner, true, yaw + Math.PI)).toBe(false);
        }
      } finally {
        setBoardLength(32);
      }
    });

    it("follows board pitch tilt", () => {
      try {
        setBoardLength(length);
        const lots = [
          2,
          SIDE_STEPS + 2,
          SIDE_STEPS * 2 + 2,
          SIDE_STEPS * 3 + 2,
        ];
        const above = BOARD_ELEVATION.max - BOARD_ELEVATION.default;
        for (const seat of SEATS)
          for (const tile of lots)
            expect(hidesPrint(seat, tile, true, 0, above)).toBe(false);
        const low = BOARD_ELEVATION.min - BOARD_ELEVATION.default;
        for (const tile of lots)
          expect(hidesPrint(0, tile, false, 0, low)).toBe(true);
      } finally {
        setBoardLength(32);
      }
    });
  },
);
