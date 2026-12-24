import type { PublicState, Seat } from "../../shared/engine/index.js";

/** Opacity of a waiting pawn that sits clear of lot prints, vs. over a price/name. */
export const SEE_THROUGH = 0.88;
export const READ_THROUGH = 0.62;

/** Returns the target opacity for an active (`solid`) or waiting (`!solid`) pawn. */
export function pawnOpacity(solid: boolean, hiding: boolean): number {
  if (solid) return 1;
  return hiding ? READ_THROUGH : SEE_THROUGH;
}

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

/**
 * Picks the single seat that wears the viewer's "You" sign. When several
 * local players share one device, only the one currently acting wears it;
 * otherwise only the device owner's primary seat wears it.
 */
export function resolveOwnSignSeat(
  ownSeats: readonly Seat[] | undefined,
  customGlbSeats: readonly Seat[] | undefined,
  activeSeat: Seat | null,
): Seat | null {
  const viewerSeats = ownSeats ?? customGlbSeats ?? [];
  if (viewerSeats.length === 0) return null;
  if (activeSeat !== null && viewerSeats.includes(activeSeat))
    return activeSeat;
  return viewerSeats[0];
}
