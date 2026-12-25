import type { ChanceCard } from "../../shared/engine/index.js";
import CardArt, { type CardArtId } from "./CardArt.js";
import "./SpaceArt.css";

/** Every space without an owner, and the three ways off the island. */
export type SpaceArtKind =
  | "start"
  | "island"
  | "championship"
  | "world-tour"
  | "chance"
  | "tax"
  | "tai-xiu"
  | "roll"
  | "ferry"
  | "escape";

const ACCENTS: Record<SpaceArtKind, string> = {
  start: "var(--mint)",
  island: "var(--sky)",
  championship: "var(--pink)",
  "world-tour": "var(--yellow)",
  chance: "var(--pink)",
  tax: "var(--red)",
  "tai-xiu": "var(--violet)",
  roll: "var(--surface)",
  ferry: "var(--sky)",
  escape: "var(--yellow)",
};

const SURPRISE_CARDS: readonly ChanceCard[] = [
  "Grand Tour",
  "Stranded",
  "Windfall",
];

const CARD_FOR_KIND: Partial<Record<SpaceArtKind, CardArtId>> = {
  start: "Grand Tour",
  island: "Stranded",
  championship: "Stadium Call",
  "world-tour": "Jet Set",
  tax: "Taxes",
  roll: "Roll Again",
  ferry: "Rescue Boat",
  escape: "Escape",
};

/** The colour token of a space's own base, for what frames its picture. */
export function spaceAccent(kind: SpaceArtKind): string {
  return ACCENTS[kind];
}

/**
 * Vector illustrations for non-property spaces and island escape choices.
 * Reuses crisp CardArt graphics instead of external raster assets.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export default function SpaceArt({
  kind,
  className = "",
}: {
  kind: SpaceArtKind;
  className?: string;
}) {
  if (kind === "chance")
    return (
      <span
        className={`space-art space-fan ${className}`}
        aria-hidden="true"
        data-space-art={kind}
      >
        {SURPRISE_CARDS.map((card) => (
          <CardArt key={card} className="card-art" card={card} />
        ))}
        <i>?</i>
      </span>
    );
  if (kind === "tai-xiu")
    return (
      <svg
        className={`space-art ${className}`}
        viewBox="0 0 120 120"
        aria-hidden="true"
        focusable="false"
        data-space-art={kind}
      >
        <rect width="120" height="120" rx="16" fill="var(--violet)" />
        <circle cx="60" cy="60" r="46" fill="var(--surface)" opacity=".16" />
        <rect
          x="20"
          y="34"
          width="34"
          height="34"
          rx="8"
          fill="var(--surface)"
        />
        <circle cx="37" cy="51" r="4.5" fill="var(--red-text)" />
        <rect
          x="66"
          y="34"
          width="34"
          height="34"
          rx="8"
          fill="var(--surface)"
        />
        <circle cx="77" cy="45" r="3.5" fill="var(--nuit)" />
        <circle cx="89" cy="57" r="3.5" fill="var(--nuit)" />
        <rect
          x="43"
          y="64"
          width="34"
          height="34"
          rx="8"
          fill="var(--yellow)"
        />
        <circle cx="53" cy="74" r="3" fill="var(--nuit)" />
        <circle cx="60" cy="81" r="3" fill="var(--nuit)" />
        <circle cx="67" cy="88" r="3" fill="var(--nuit)" />
      </svg>
    );
  return (
    <CardArt
      className={`space-art ${className}`}
      card={CARD_FOR_KIND[kind] ?? "Grand Tour"}
    />
  );
}
