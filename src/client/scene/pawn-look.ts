import type { PublicState, Seat } from "../../shared/engine/index.js";

/**
 * Whether a seat's pawn is drawn solid. Only the player in turn is solid,
 * together with anyone who must decide during that turn; everyone else waits
 * as a see-through figure. In previews all are solid, and once a match ends
 * only the winner stays solid.
 */
export function isSolid(
  state: PublicState | null,
  seat: Seat,
  preview = false,
): boolean {
  if (preview || !state) return true;
  if (state.result) return seat === state.result.winner;
  return seat === state.activeSeat || seat === state.pending?.seat;
}
