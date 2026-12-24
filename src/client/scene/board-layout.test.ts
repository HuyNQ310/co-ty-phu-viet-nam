import { describe, expect, it } from "vitest";
import { BOARD, getBoard } from "../../shared/board/index.js";
import type { Seat } from "../../shared/engine/index.js";
import {
  BOARD_HALF,
  BUILDING_BAND,
  buildingBandZ,
  faceRotation,
  GLB_BASE_RADIUS,
  INNER_HALF,
  isCorner,
  isCrowded,
  LAWN_CURB,
  LAWN_HALF,
  LOT_DEPTH,
  LOT_GAP,
  LOT_TOP,
  LOT_WIDTH,
  NAME_BAND,
  namedAbove,
  nameLineZ,
  PAWN_BAND,
  PAWN_BASE_RADIUS,
  PRICE_BAND,
  passingSpot,
  pawnBandZ,
  pawnScale,
  pawnSpot,
  priceBandZ,
  reserveAnchor,
  SIDE_STEPS,
  screenPoint,
  screenTop,
  setBoardLength,
  TOWN_HALF,
  TOWN_SCALE,
  tileCenter,
  tilePoint,
  tileRotation,
  tileSize,
  visibleFaces,
} from "./board-layout.js";
import {
  bodyPrintCoverage,
  GLB_BODY,
  hidesPrint,
  MASCOT_BODY,
} from "./pawn-cover.js";

const SEATS: readonly Seat[] = [0, 1, 2, 3, 4, 5, 6, 7];

function screen(index: number) {
  const [x, z] = tileCenter(index);
  return screenPoint(x, LOT_TOP, z);
}

/** World direction of a tile-local axis after a y rotation. */
function rotate(rotation: number, x: number, z: number) {
  return [
    x * Math.cos(rotation) + z * Math.sin(rotation),
    -x * Math.sin(rotation) + z * Math.cos(rotation),
  ] as const;
}

function screenDirection(x: number, z: number) {
  const [ax, ay] = screenPoint(0, 0, 0);
  const [bx, by] = screenPoint(x, 0, z);
  return [bx - ax, by - ay] as const;
}

/** Converts world x/z into tile-local [along, inward] coordinates. */
function toTileLocal(tile: number, wx: number, wz: number) {
  const [cx, cz] = tileCenter(tile);
  const [ax, az] = tilePoint(tile, 1, 0);
  const [ix, iz] = tilePoint(tile, 0, 1);
  return [
    (wx - cx) * (ax - cx) + (wz - cz) * (az - cz),
    (wx - cx) * (ix - cx) + (wz - cz) * (iz - cz),
  ] as const;
}

describe("board layout", () => {
  it("puts Start in front and the other corners left, back and right", () => {
    const corners = [0, 8, 16, 24].map(screen);
    const [start, island, championship, worldTour] = corners;
    const ys = corners.map(([, y]) => y);
    const xs = corners.map(([x]) => x);
    expect(start[1]).toBe(Math.min(...ys));
    expect(championship[1]).toBe(Math.max(...ys));
    expect(island[0]).toBe(Math.min(...xs));
    expect(worldTour[0]).toBe(Math.max(...xs));
    expect(Math.abs(start[0])).toBeLessThan(1e-9);
  });

  it("leaves Start towards the left and runs clockwise on screen", () => {
    expect(screen(1)[0]).toBeLessThan(screen(0)[0]);
    expect(screen(31)[0]).toBeGreaterThan(screen(0)[0]);
    let area = 0;
    for (let index = 0; index < BOARD.length; index++) {
      const [x1, y1] = screen(index);
      const [x2, y2] = screen((index + 1) % BOARD.length);
      area += x1 * y2 - x2 * y1;
    }
    expect(area).toBeLessThan(0);
  });

  it("divides every lot into building, name, price and pawn bands with no road", () => {
    expect(BUILDING_BAND + NAME_BAND + PRICE_BAND + PAWN_BAND).toBeCloseTo(
      LOT_DEPTH,
      9,
    );
    expect(LAWN_HALF).toBeCloseTo(INNER_HALF - LAWN_CURB, 9);
    expect(TOWN_HALF * TOWN_SCALE).toBeCloseTo(LAWN_HALF, 9);
    for (const tile of BOARD) {
      if (isCorner(tile.index)) continue;
      const [, bandY] = screenPoint(
        tilePoint(tile.index, 0, buildingBandZ(tile.index))[0],
        LOT_TOP,
        tilePoint(tile.index, 0, buildingBandZ(tile.index))[1],
      );
      const [, nameY] = screenPoint(
        tilePoint(tile.index, 0, nameLineZ(tile.index))[0],
        LOT_TOP,
        tilePoint(tile.index, 0, nameLineZ(tile.index))[1],
      );
      const [, priceY] = screenPoint(
        tilePoint(tile.index, 0, priceBandZ(tile.index))[0],
        LOT_TOP,
        tilePoint(tile.index, 0, priceBandZ(tile.index))[1],
      );
      const [, pawnY] = screenPoint(
        tilePoint(tile.index, 0, pawnBandZ(tile.index))[0],
        LOT_TOP,
        tilePoint(tile.index, 0, pawnBandZ(tile.index))[1],
      );
      expect(bandY).toBeGreaterThan(nameY);
      expect(nameY).toBeGreaterThan(priceY);
      expect(priceY).toBeGreaterThan(pawnY);
      expect(Math.abs(pawnBandZ(tile.index)) + PAWN_BAND / 2).toBeCloseTo(
        LOT_DEPTH / 2,
        9,
      );
    }
  });

  it("tiles every lot inside the square without overlaps", () => {
    const rectangles = BOARD.map((tile) => {
      const [x, z] = tileCenter(tile.index);
      const [along, depth] = tileSize(tile.index);
      const [ax, az] = rotate(tileRotation(tile.index), along, depth);
      const halfX = Math.abs(ax) / 2;
      const halfZ = Math.abs(az) / 2;
      return {
        minX: x - halfX,
        maxX: x + halfX,
        minZ: z - halfZ,
        maxZ: z + halfZ,
      };
    });
    let area = 0;
    for (const [index, a] of rectangles.entries()) {
      expect(a.minX).toBeGreaterThanOrEqual(-BOARD_HALF - 1e-9);
      expect(a.maxX).toBeLessThanOrEqual(BOARD_HALF + 1e-9);
      expect(a.minZ).toBeGreaterThanOrEqual(-BOARD_HALF - 1e-9);
      expect(a.maxZ).toBeLessThanOrEqual(BOARD_HALF + 1e-9);
      area += (a.maxX - a.minX) * (a.maxZ - a.minZ);
      for (const b of rectangles.slice(index + 1)) {
        const overlapX = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
        const overlapZ = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
        expect(overlapX <= 1e-9 || overlapZ <= 1e-9).toBe(true);
      }
    }
    expect(area).toBeCloseTo(4 * BOARD_HALF ** 2 - 4 * INNER_HALF ** 2, 9);
  });

  it("prints every face upright and left to right on screen", () => {
    for (const tile of BOARD) {
      const rotation = faceRotation(tile.index);
      const [rightX] = screenDirection(...rotate(rotation, 1, 0));
      const [, upY] = screenDirection(...rotate(rotation, 0, -1));
      expect(rightX).toBeGreaterThan(0);
      expect(upY).toBeGreaterThan(0);
    }
  });

  it("turns facades toward the camera", () => {
    for (const tile of BOARD) {
      const [faceX, faceZ] = visibleFaces(tile.index);
      for (const [x, z] of [
        [faceX, 0],
        [0, faceZ],
      ] as const) {
        const [, depth] = screenDirection(
          ...rotate(tileRotation(tile.index), x, z),
        );
        expect(depth).toBeLessThan(0);
      }
    }
  });

  it("keeps passing pawns directly on lot and corner spots (no inner road)", () => {
    for (const tile of BOARD) {
      for (const seat of SEATS) {
        expect(passingSpot(seat, tile.index, true)).toEqual(
          pawnSpot(seat, tile.index, true),
        );
      }
      for (const seat of SEATS.slice(0, 4)) {
        expect(passingSpot(seat, tile.index, false)).toEqual(
          pawnSpot(seat, tile.index, false),
        );
      }
    }
  });

  it("places You above a pawn on Start only when someone waits in front", () => {
    expect(namedAbove(0, 0, [0], false)).toBe(false);
    expect(namedAbove(0, 0, [0, 3], false)).toBe(true);
    expect(namedAbove(0, 1, [0, 3], false)).toBe(false);
  });

  it("puts each cash reserve beside its corner HUD", () => {
    const [left, right, bottom, top] = [-1, 1, -1, 1];
    const expected: readonly (readonly [number, number])[] = [
      [left, bottom],
      [left, top],
      [right, top],
      [right, bottom],
    ];
    for (const seat of SEATS.slice(0, 4)) {
      const [x, z] = reserveAnchor(seat).position;
      const [sx, sy] = screenPoint(x, 0, z);
      expect(Math.sign(sx)).toBe(expected[seat][0]);
      expect(Math.sign(sy)).toBe(expected[seat][1]);
    }
  });
});

describe.each([32, 40, 48] as const)("board length %i pawn slots", (length) => {
  it("keeps all 8 pawns strictly inside their lot/corner slabs without base overlap", () => {
    try {
      setBoardLength(length);
      expect(TOWN_HALF * TOWN_SCALE).toBeCloseTo(LAWN_HALF, 9);
      expect(isCrowded(8)).toBe(true);
      if (length > 32) expect(isCrowded(4)).toBe(true);

      const board =
        length === 32
          ? getBoard("country")
          : length === 40
            ? getBoard("six")
            : getBoard("eight");
      const ids = board.map((tile) => tile.index);
      expect(ids.filter(isCorner)).toEqual([
        0,
        SIDE_STEPS,
        SIDE_STEPS * 2,
        SIDE_STEPS * 3,
      ]);

      const halfUsableWidth = (LOT_WIDTH - LOT_GAP) / 2;
      const halfUsableDepth = (LOT_DEPTH - LOT_GAP) / 2;

      for (const crowded of [false, true] as const) {
        const seats = crowded ? SEATS : SEATS.slice(0, 4);
        const scale = pawnScale(crowded);
        // Both mascot and GLB bases must clear each other with zero tolerance.
        const maxBaseR = GLB_BASE_RADIUS * scale;
        const activeR = crowded ? maxBaseR * 1.1 : maxBaseR;
        const minSpacing = maxBaseR * 2;
        const allSpots: {
          seat: Seat;
          tile: number;
          at: readonly [number, number];
        }[] = [];

        for (const tile of ids) {
          const tileSpots = seats.map((seat) => ({
            seat,
            tile,
            at: pawnSpot(seat, tile, crowded),
          }));
          allSpots.push(...tileSpots);

          for (const { seat, at } of tileSpots) {
            expect(at.every(Number.isFinite)).toBe(true);
            const [localAlong, localInward] = toTileLocal(tile, at[0], at[1]);
            for (const baseR of [PAWN_BASE_RADIUS * scale, maxBaseR, activeR]) {
              if (isCorner(tile)) {
                const [cx, cz] = tileCenter(tile);
                expect(Math.abs(at[0])).toBeLessThan(Math.abs(cx));
                expect(Math.abs(at[1])).toBeLessThan(Math.abs(cz));
                expect(
                  Math.abs(localAlong) + baseR,
                  `corner ${tile} seat ${seat} along r=${baseR.toFixed(4)}`,
                ).toBeLessThanOrEqual(halfUsableDepth + 1e-9);
                expect(
                  Math.abs(localInward) + baseR,
                  `corner ${tile} seat ${seat} inward r=${baseR.toFixed(4)}`,
                ).toBeLessThanOrEqual(halfUsableDepth + 1e-9);
              } else {
                // Every resting & active pawn base stays strictly inside its lot slab width.
                expect(
                  Math.abs(localAlong) + baseR,
                  `lot ${tile} seat ${seat} crowded=${crowded} along r=${baseR.toFixed(4)}`,
                ).toBeLessThanOrEqual(halfUsableWidth + 1e-9);
                // Every pawn stays in the screen-bottom pavement band.
                const fromBottom =
                  LOT_DEPTH / 2 + localInward * screenTop(tile);
                expect(
                  fromBottom - baseR,
                  `lot ${tile} seat ${seat} bottom margin r=${baseR.toFixed(4)}`,
                ).toBeGreaterThanOrEqual(LOT_GAP / 2 - 1e-9);
                if (crowded) {
                  expect(
                    fromBottom + baseR,
                    `lot ${tile} seat ${seat} top of PAWN_BAND r=${baseR.toFixed(4)}`,
                  ).toBeLessThanOrEqual(PAWN_BAND + 1e-9);
                } else {
                  expect(
                    fromBottom + baseR,
                    `lot ${tile} seat ${seat} roomy depth r=${baseR.toFixed(4)}`,
                  ).toBeLessThanOrEqual(PAWN_BAND + 0.08);
                }
              }
            }
          }
        }

        // Pairwise check across ALL tiles (same tile AND adjacent lots/corners).
        for (let i = 0; i < allSpots.length; i++) {
          for (let j = i + 1; j < allSpots.length; j++) {
            const a = allSpots[i];
            const b = allSpots[j];
            if (a.tile !== b.tile && a.seat === b.seat) continue;
            const d = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]);
            // Roomy back-row seat 3 sits intentionally tucked behind seat 1
            // (0.295 apart vs 2*0.134 = 0.268 -> clears fully!).
            expect(
              d,
              `L${length} crowded=${crowded} ${a.seat}@${a.tile} vs ${b.seat}@${b.tile}`,
            ).toBeGreaterThanOrEqual(minSpacing - 1e-9);
          }
        }
      }
    } finally {
      setBoardLength(32);
    }
  });

  it("matches the see-through threshold across every ordinary lot", () => {
    try {
      setBoardLength(length);
      const ordinaryLots = Array.from({ length }, (_, i) => i).filter(
        (tile) => !isCorner(tile),
      );
      for (const crowded of [false, true] as const) {
        const seats = crowded ? SEATS : SEATS.slice(0, 4);
        for (const tile of ordinaryLots) {
          for (const [body, isGlb] of [
            [MASCOT_BODY, false],
            [GLB_BODY, true],
          ] as const) {
            for (const seat of seats) {
              const cov = bodyPrintCoverage(seat, tile, crowded, 0, 0, body);
              const hidden = hidesPrint(seat, tile, crowded, 0, 0, isGlb);
              expect(
                hidden,
                `L${length} lot ${tile} seat ${seat} crowded=${crowded} glb=${isGlb}`,
              ).toBe(cov.onPrint > 0.2 || cov.onName > 0.08);
              if (cov.onName > 0.08) {
                expect(
                  hidden,
                  `L${length} lot ${tile} seat ${seat} corner name hidden`,
                ).toBe(true);
              }
            }
          }
        }
      }
    } finally {
      setBoardLength(32);
    }
  });

  it("places all stops and reserves without duplicate positions", () => {
    try {
      setBoardLength(length);
      const ids = Array.from({ length }, (_, i) => i);
      const seats = ids.slice(
        0,
        length === 32 ? 4 : length === 40 ? 6 : 8,
      ) as Seat[];
      expect(new Set(ids.map((i) => tileCenter(i).join())).size).toBe(length);
      expect(
        new Set(seats.map((s) => reserveAnchor(s).position.join())).size,
      ).toBe(seats.length);
    } finally {
      setBoardLength(32);
    }
  });
});
