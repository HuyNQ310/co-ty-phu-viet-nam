import type { Seat } from "../../shared/engine/index.js";

const ALL_SEATS: readonly Seat[] = [0, 1, 2, 3, 4, 5, 6, 7];

type SeatPlace = {
  readonly side: "left" | "right";
  readonly edge: "top" | "bottom";
  readonly rank: 0 | 1;
};

/**
 * Corner placement for 4-, 6- and 8-seat matches without requiring a shared
 * seats table. Places 0-3 occupy the four outer corners; 4-7 stack beside
 * opposite corners so 6-seat rooms remain balanced around the board.
 */
const SEAT_PLACES: Readonly<Record<Seat, SeatPlace>> = {
  0: { side: "left", edge: "bottom", rank: 0 },
  1: { side: "left", edge: "top", rank: 0 },
  2: { side: "right", edge: "top", rank: 0 },
  3: { side: "right", edge: "bottom", rank: 0 },
  4: { side: "left", edge: "bottom", rank: 1 },
  5: { side: "right", edge: "top", rank: 1 },
  6: { side: "left", edge: "top", rank: 1 },
  7: { side: "right", edge: "bottom", rank: 1 },
};

/**
 * Where a player's card goes: a corner of the screen, and its rank from that
 * corner. A player alone in a corner always takes the corner itself.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export function cardPlace(seat: Seat, seats: readonly Seat[]) {
  const { side, edge } = SEAT_PLACES[seat];
  const rank = ALL_SEATS.filter(
    (other) =>
      seats.includes(other) &&
      SEAT_PLACES[other].side === side &&
      SEAT_PLACES[other].edge === edge &&
      SEAT_PLACES[other].rank < SEAT_PLACES[seat].rank,
  ).length;
  return { side, edge, rank };
}
