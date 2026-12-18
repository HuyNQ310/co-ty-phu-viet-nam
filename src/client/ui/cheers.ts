import type { Cheer } from "../../shared/protocol/index.js";

export type CheerSample = { kind: Cheer; name: string; received: number };
export type CheerGroup = {
  kind: Cheer;
  count: number;
  names: string[];
  /** Receive time of the first cheer in the group. */
  at: number;
};

/**
 * Merge cheers of one kind that arrive within `windowMs` of the group's first
 * cheer, so a crowd pressing at once plays one effect, not thirty.
 */
export function coalesceCheers(
  events: readonly CheerSample[],
  windowMs: number,
): CheerGroup[] {
  const groups: CheerGroup[] = [];
  for (const event of [...events].sort((a, b) => a.received - b.received)) {
    const open = groups.find(
      (group) =>
        group.kind === event.kind && event.received - group.at <= windowMs,
    );
    if (open) {
      open.count += 1;
      open.names.push(event.name);
    } else
      groups.push({
        kind: event.kind,
        count: 1,
        names: [event.name],
        at: event.received,
      });
  }
  return groups;
}

export const CHEER_LABEL: Record<Cheer, readonly [string, string, string]> = {
  applause: ["Applaudir", "Applause", "Vỗ tay"],
  cheer: ["Encourager", "Cheer", "Cổ vũ"],
  confetti: ["Confettis", "Confetti", "Pháo giấy"],
  spotlight: ["Projecteur", "Spotlight", "Đèn sân khấu"],
  gasp: ["Oh !", "Gasp", "Ồ!"],
  boo: ["Huer", "Boo", "La ó"],
};
export const CHEER_ICON: Record<Cheer, string> = {
  applause: "👏",
  cheer: "📣",
  confetti: "🎉",
  spotlight: "🔦",
  gasp: "😮",
  boo: "👎",
};
