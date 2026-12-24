/// <reference types="node" />
import { readFileSync } from "node:fs";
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
    expect(playerInkFor("#ffd91a")).toBe(TOKENS.nuit);
    expect(playerInkFor("#70e6cf")).toBe(TOKENS.nuit);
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
    expect(vars["--player-ink"]).toBe(TOKENS.nuit);
  });
});

function parseCssHexTokens(css: string): Record<string, string> {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const parsed: Record<string, string> = {};
  for (const match of withoutComments.matchAll(
    /--([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\b/g,
  )) {
    parsed[match[1]] = match[2].toLowerCase();
  }
  return parsed;
}

const REQUIRED_TOKENS = [
  "nuit",
  "nuit-soft",
  "edge",
  "sky",
  "sky-ray",
  "surface",
  "surface-soft",
  "violet",
  "violet-high",
  "violet-deep",
  "yellow",
  "yellow-high",
  "yellow-soft",
  "pink-deep",
  "mint",
  "mint-text",
  "red-text",
  "red-soft",
  "off",
  "off-text",
] as const;
type TokenName = (typeof REQUIRED_TOKENS)[number];

const tokensCss = readFileSync(
  new URL("../styles/tokens.css", import.meta.url),
  "utf8",
);
const RAW_TOKENS = parseCssHexTokens(tokensCss);
const TOKENS = Object.fromEntries(
  REQUIRED_TOKENS.map((name) => [name, RAW_TOKENS[name] ?? ""]),
) as Record<TokenName, string>;

describe("Grand Jeu softened palette contrast", () => {
  it("reads every required hex token from src/client/styles/tokens.css", () => {
    for (const name of REQUIRED_TOKENS) {
      expect(
        TOKENS[name],
        `missing or invalid --${name} in tokens.css`,
      ).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it("keeps text pairs at least 4.5:1", () => {
    const pairs: [TokenName, TokenName, string][] = [
      ["nuit", "sky", "nuit on sky"],
      ["nuit", "sky-ray", "nuit on sky-ray"],
      ["nuit", "surface", "nuit on surface"],
      ["nuit", "surface-soft", "nuit on surface-soft"],
      ["nuit", "yellow", "nuit on yellow (incl. expanded proof-verified)"],
      ["nuit", "yellow-high", "nuit on yellow-high"],
      ["nuit", "yellow-soft", "nuit on yellow-soft"],
      ["nuit", "mint", "nuit on mint"],
      ["nuit-soft", "surface", "nuit-soft on surface (incl. placeholder)"],
      ["nuit-soft", "surface-soft", "nuit-soft on surface-soft"],
      ["nuit-soft", "sky", "nuit-soft on sky"],
      ["mint-text", "surface", "mint-text on surface (proof-verified)"],
      [
        "mint-text",
        "yellow-soft",
        "mint-text on yellow-soft (proof-verified hover)",
      ],
      ["violet", "surface", "violet on surface (travel luck card impact)"],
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
      "nuit",
      "mint-text",
      "red-text",
      "pink-deep",
    ] as const) {
      expect(
        contrastRatio("#ffffff", TOKENS[bg]),
        `#ffffff on ${bg}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
    for (const bg of ["violet", "violet-deep", "nuit"] as const) {
      expect(
        contrastRatio("#fffaf0", TOKENS[bg]),
        `#fffaf0 on ${bg}`,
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
      ["nuit", "mint", "checked toy-switch edge (nuit) on mint"],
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
