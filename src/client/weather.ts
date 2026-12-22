import type { PublicState } from "../shared/engine/index.js";

const seasons = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof seasons)[number];
export function seasonFor(round = 1): Season {
  return seasons[Math.floor(Math.max(0, round - 1) / 4) % 4];
}
export const foliage = {
  spring: ["#ff85b3", "#ffb5c8", "#87cb58", "#ffdae6"],
  summer: ["#359f62", "#75c84a", "#278559", "#8fd343"],
  autumn: ["#f98024", "#db4930", "#ffc634", "#ba3922"],
  winter: ["#badceb", "#effaff", "#89b8cc", "#d8efff"],
} as const;
export type Sky = "clear" | "cloudy" | "rain" | "storm";
export function skyFor(
  state?: Pick<PublicState, "round" | "worldEvent"> | null,
): Sky {
  if (state?.worldEvent?.kind === "hail") return "rain";
  if (
    state?.worldEvent?.kind === "lightning" ||
    state?.worldEvent?.kind === "storm"
  )
    return "storm";
  if (state?.worldEvent?.kind === "flood") return "rain";
  const cycle = ["clear", "cloudy", "rain"] as const;
  return cycle[Math.floor(Math.max(0, (state?.round ?? 1) - 1) / 2) % 3];
}
