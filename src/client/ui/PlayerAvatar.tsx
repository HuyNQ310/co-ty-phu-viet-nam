import type { CSSProperties } from "react";
import { useState } from "react";
import type {
  AppearanceInput,
  SeatAppearance,
} from "../../shared/character.js";
import type { Seat } from "../../shared/engine/index.js";
import { PLAYER_COLORS } from "./board-display.js";
import { Portrait } from "./Characters.js";
import { useLocalAppearance } from "./character-store.js";
import "./PlayerAvatar.css";

/** Cosmetic appearance is independent of the player's seat and room role. */
export type AvatarAppearance =
  | { kind: "pawn" }
  | { kind: "portrait"; src: string };

function isLegacyAppearance(
  value: AvatarAppearance | SeatAppearance | AppearanceInput | undefined,
): value is AvatarAppearance {
  return Boolean(value && "kind" in value);
}

export default function PlayerAvatar({
  seat,
  appearance,
  faceSrc,
}: {
  seat: Seat;
  appearance?: AvatarAppearance | SeatAppearance | AppearanceInput;
  faceSrc?: string | null;
}) {
  const [failedPortrait, setFailedPortrait] = useState<string | null>(null);
  const localAppearance = useLocalAppearance(seat);

  const legacy = isLegacyAppearance(appearance) ? appearance : undefined;
  const seatLook =
    appearance && !isLegacyAppearance(appearance)
      ? appearance
      : localAppearance;
  const resolvedFaceSrc =
    faceSrc !== undefined
      ? faceSrc
      : appearance && !isLegacyAppearance(appearance)
        ? null
        : localAppearance.faceDataUrl;

  const portrait = legacy?.kind === "portrait" ? legacy.src : null;
  const showPortrait = Boolean(portrait && portrait !== failedPortrait);

  return (
    <div
      className="player-avatar"
      data-avatar-kind={
        showPortrait ? "portrait" : resolvedFaceSrc ? "face" : "pawn"
      }
      aria-hidden="true"
      style={{ "--player-color": PLAYER_COLORS[seat] } as CSSProperties}
    >
      {showPortrait && portrait ? (
        <img
          className="avatar-portrait"
          src={portrait}
          alt=""
          onError={() => setFailedPortrait(portrait)}
        />
      ) : (
        <Portrait seat={seat} appearance={seatLook} faceSrc={resolvedFaceSrc} />
      )}
    </div>
  );
}
