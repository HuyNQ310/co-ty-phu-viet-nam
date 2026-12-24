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

describe("Grand Jeu softened palette contrast", () => {
  // Mirrors src/client/styles/tokens.css (workerd Vitest strips CSS imports).
  const TOKENS = {
    nuit: "#3a2f63",
    "nuit-soft": "#5f5580",
    edge: "#6e6599",
    sky: "#a9dcf0",
    "sky-ray": "#b7e3f4",
    surface: "#ffffff",
    "surface-soft": "#f1eefb",
    violet: "#6e5cb8",
    "violet-high": "#7a68c8",
    "violet-deep": "#524096",
    yellow: "#ffd977",
    "yellow-high": "#ffe59e",
    "pink-deep": "#b33f6b",
    mint: "#5cc4a3",
    "mint-text": "#27765e",
    "red-text": "#b33b42",
    "red-soft": "#fce8e9",
    off: "#e6e2ee",
    "off-text": "#585073",
  } as const;
  type TokenName = keyof typeof TOKENS;

  it("keeps text pairs at least 4.5:1", () => {
    const pairs: [TokenName, TokenName, string][] = [
      ["nuit", "sky", "nuit on sky"],
      ["nuit", "sky-ray", "nuit on sky-ray"],
      ["nuit", "surface", "nuit on surface"],
      ["nuit", "surface-soft", "nuit on surface-soft"],
      ["nuit", "yellow", "nuit on yellow"],
      ["nuit", "yellow-high", "nuit on yellow-high"],
      ["nuit", "mint", "nuit on mint"],
      ["nuit-soft", "surface", "nuit-soft on surface"],
      ["nuit-soft", "surface-soft", "nuit-soft on surface-soft"],
      ["nuit-soft", "sky", "nuit-soft on sky"],
      ["mint-text", "surface", "mint-text on surface"],
      ["red-text", "surface", "red-text on surface"],
      ["red-text", "red-soft", "red-text on red-soft"],
      ["off-text", "off", "off-text on off"],
    ];
    for (const [fg, bg, label] of pairs) {
      expect(
        contrastRatio(TOKENS[fg], TOKENS[bg]),
        label,
      ).toBeGreaterThanOrEqual(4.5);
    }
    for (const bg of [
      "violet",
      "violet-high",
      "violet-deep",
      "mint-text",
      "red-text",
      "pink-deep",
    ] as const) {
      expect(
        contrastRatio("#ffffff", TOKENS[bg]),
        `#ffffff on ${bg}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps control edge and focus ring pairs at least 3:1", () => {
    const pairs: [TokenName, TokenName, string][] = [
      ["edge", "sky", "edge on sky"],
      ["edge", "sky-ray", "edge on sky-ray"],
      ["edge", "surface", "edge on surface"],
      ["edge", "surface-soft", "edge on surface-soft"],
      ["edge", "yellow", "edge on yellow"],
      ["edge", "off", "edge on off"],
      ["violet", "surface", "violet focus on surface"],
      ["violet", "surface-soft", "violet focus on surface-soft"],
      ["nuit", "sky", "nuit focus on sky"],
      ["nuit", "surface", "nuit focus on surface"],
    ];
    for (const [fg, bg, label] of pairs) {
      expect(
        contrastRatio(TOKENS[fg], TOKENS[bg]),
        label,
      ).toBeGreaterThanOrEqual(3);
    }
  });
});
