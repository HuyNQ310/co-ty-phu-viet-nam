import { afterEach, describe, expect, it } from "vitest";
import {
  contrastRatio,
  PALETTE,
  PLAYER_COLORS,
  PLAYER_INKS,
  PLAYER_SHADES,
  PLAYER_TEXTS,
  playerColorVars,
  playerInkFor,
  playerShadeFor,
  playerStyle,
  playerTextFor,
  syncColors,
} from "./board-display.js";

afterEach(() => {
  syncColors([]);
});

describe("player contrast colours", () => {
  it("meets at least 4.5:1 contrast for ink on every palette colour and text on white/ivory", () => {
    for (const [index, hex] of PALETTE.entries()) {
      const ink = playerInkFor(hex);
      const text = playerTextFor(hex);
      const shade = playerShadeFor(hex);
      expect(
        contrastRatio(ink, hex),
        `palette[${index}] ink ${ink} on ${hex}`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(text, "#ffffff"),
        `palette[${index}] text ${text} on #ffffff`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(text, "#fffaf0"),
        `palette[${index}] text ${text} on #fffaf0`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(shade).toMatch(/^#[0-9a-f]{6}$/);
      expect(shade).not.toBe(hex);
    }
  });

  it("picks dark ink on bright custom fills and light ink on dark fills", () => {
    expect(playerInkFor("#ffd91a")).toBe("#2a1a5e");
    expect(playerInkFor("#70e6cf")).toBe("#2a1a5e");
    expect(playerInkFor("#21252d")).toBe("#ffffff");
    expect(
      contrastRatio(playerTextFor("#ffd91a"), "#fffaf0"),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps PLAYER_INKS, PLAYER_TEXTS, and PLAYER_SHADES synced with syncColors", () => {
    syncColors([
      { seat: 0, color: 8 },
      { seat: 2, color: 10 },
      { seat: 5, color: 4 },
    ]);
    expect(PLAYER_COLORS[0]).toBe(PALETTE[8]);
    expect(PLAYER_COLORS[2]).toBe(PALETTE[10]);
    expect(PLAYER_COLORS[5]).toBe(PALETTE[4]);
    expect(PLAYER_INKS[0]).toBe(playerInkFor(PALETTE[8]));
    expect(PLAYER_TEXTS[2]).toBe(playerTextFor(PALETTE[10]));
    expect(PLAYER_SHADES[5]).toBe(playerShadeFor(PALETTE[4]));

    const style = playerStyle(0) as Record<string, string>;
    expect(style["--player-color"]).toBe(PALETTE[8]);
    expect(style["--player-ink"]).toBe(PLAYER_INKS[0]);
    expect(style["--player-text"]).toBe(PLAYER_TEXTS[0]);
    expect(style["--player-shade"]).toBe(PLAYER_SHADES[0]);

    const vars = playerColorVars("#ffd91a") as Record<string, string>;
    expect(vars["--player-ink"]).toBe("#2a1a5e");
  });
});
