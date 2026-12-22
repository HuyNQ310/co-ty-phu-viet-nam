import type { Reaction } from "../shared/protocol/index.js";
export const partyIcon: Partial<Record<Reaction, string>> = {
  slipper: "🩴",
  stink: "💩",
  frog: "🐸",
  bolt: "⚡",
  chickens: "🐔",
  ice: "🧊",
  dance: "🪩",
  shield: "🛡️",
};
export function partyDuration(k: Reaction) {
  return k === "frog"
    ? 10000
    : k === "shield"
      ? 5000
      : k === "dance"
        ? 4000
        : partyIcon[k]
          ? 2600
          : 1750;
}

export const impacts = {
  bomb: ["💥", "#ff6827", "#ffe164"],
  egg: ["🍳", "#ffbf12", "#fffdee"],
  tomato: ["🍅", "#f72e35", "#ff8050"],
  water: ["💦", "#29bafa", "#bcfaff"],
  beer: ["🍻", "#ffb61e", "#fff4d0"],
  flowers: ["💐", "#ff4fa2", "#ffd3ec"],
  kiss: ["💋", "#ff386c", "#ff91be"],
  brick: ["🧱", "#ad3f21", "#ff9862"],
  frog: ["🐸", "#8edd39", "#fcff7a"],
  dance: ["🪩", "#ae49ff", "#2dfaff"],
  chickens: ["🐔", "#ffcb48", "#fff4e0"],
  slipper: ["🩴", "#ffb52d", "#fff8bd"],
  bolt: ["⚡", "#fff352", "#daf5ff"],
  stink: ["💩", "#74b819", "#cefa5c"],
  ice: ["🧊", "#37d8ff", "#edffff"],
  shield: ["🛡️", "#00cef5", "#a3fffc"],
} satisfies Record<Reaction, [string, string, string]>;
export type PartyImpact = { kind: Reaction; reduced: boolean; at: number };
