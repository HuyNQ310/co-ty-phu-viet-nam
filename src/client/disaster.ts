import type { WorldEvent } from "../shared/engine/index.js";
export function disasterIcon(kind: WorldEvent["kind"]) {
  switch (kind) {
    case "lightning":
      return "⚡";
    case "hail":
      return "🧊";
    case "quake":
      return "🫨";
    default:
      return "";
  }
}
