import type { CSSProperties } from "react";
import { useState } from "react";
import type { Seat } from "../../shared/engine/index.js";
import { PLAYER_COLORS } from "./board-display.js";
import { Portrait, useCharacter } from "./Characters.js";
import "./PlayerAvatar.css";

/** Cosmetic appearance is independent of the player's seat and room role. */
export type AvatarAppearance =
  | { kind: "pawn" }
  | { kind: "portrait"; src: string };

export default function PlayerAvatar({
  seat,
  appearance,
  look,
  glbId,
  allowCustom,
  previewColor,
}: {
  previewColor?: string;
  seat: Seat;
  look?: number;
  glbId?: string | null;
  allowCustom?: boolean;
  /** Future avatar selections can supply a portrait to this shared renderer. */
  appearance?: AvatarAppearance;
}) {
  const [failedPortrait, setFailedPortrait] = useState<string | null>(null);
  const character = useCharacter(seat, look);
  const portrait = appearance?.kind === "portrait" ? appearance.src : null;
  const showPortrait = Boolean(portrait && portrait !== failedPortrait);
  return (
    <div
      className="player-avatar"
      data-avatar-kind={showPortrait ? "portrait" : "pawn"}
      aria-hidden="true"
      style={
        {
          "--player-color": previewColor ?? PLAYER_COLORS[seat],
        } as CSSProperties
      }
    >
      {showPortrait && portrait ? (
        <img
          className="avatar-portrait"
          src={portrait}
          alt=""
          onError={() => setFailedPortrait(portrait)}
        />
      ) : (
        <Portrait
          previewColor={previewColor}
          seat={seat}
          glbId={glbId}
          allowCustom={allowCustom}
          {...character}
        />
      )}
    </div>
  );
}
