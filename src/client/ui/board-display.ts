import type { CSSProperties } from "react";
import {
  ECONOMY,
  getBoard,
  getTile,
  getTileLandPrice,
  originalTile,
} from "../../shared/board/index.js";
import {
  boardRule,
  economyRule,
  type GameConfig,
  landPrice,
  type PropertyState,
  type PublicState,
  powerCutActive,
  powerCutRemaining,
  type Seat,
} from "../../shared/engine/index.js";
import { getLocale, translate } from "../i18n.js";

import { getSettings } from "../settings/store.js";

const destinations = [
  "Sa Pa",
  "Hà Giang",
  "Cao Bằng",
  "Hạ Long",
  "Hải Phòng",
  "Hà Nội",
  "Ninh Bình",
  "Thanh Hóa",
  "Vinh",
  "Đồng Hới",
  "Huế",
  "Đà Nẵng",
  "Hội An",
  "Quy Nhơn",
  "Nha Trang",
  "Đà Lạt",
  "Buôn Ma Thuột",
  "Cần Thơ",
  "Vũng Tàu",
  "TP.HCM",
];
const islands = ["Cát Bà", "Hoàng Sa", "Trường Sa", "Phú Quốc"];
function vietnamNames(rule: "legacy" | "country") {
  let city = 0;
  return getBoard(rule).map((tile) =>
    tile.kind === "city"
      ? destinations[city++]
      : tile.kind === "resort"
        ? islands[tile.resort - 1]
        : undefined,
  );
}
const vietnamBoards = {
  legacy: vietnamNames("legacy"),
  country: vietnamNames("country"),
};
export const PALETTE = [
  "#d52935",
  "#1264ce",
  "#8e35cf",
  "#00844d",
  "#b85404",
  "#b31e72",
  "#087783",
  "#585046",
  "#8a6700",
  "#39439e",
  "#5a790e",
  "#933c28",
] as const;

const PLAYER_LIGHT_INK = "#ffffff";
const PLAYER_DARK_INK = "#3a2f63";

function parseHex(hex: string): [number, number, number] {
  const clean = hex.startsWith("#") ? hex.slice(1) : hex;
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, "0");
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

/** WCAG 2.1 relative luminance for a 6-digit sRGB hex color. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.1 contrast ratio between two 6-digit hex colors. */
export function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  const light = Math.max(a, b);
  const dark = Math.min(a, b);
  return (light + 0.05) / (dark + 0.05);
}

/** Readable text color printed on top of a player's fill color. */
export function playerInkFor(hex: string): string {
  const onLight = contrastRatio(PLAYER_LIGHT_INK, hex);
  const onDark = contrastRatio(PLAYER_DARK_INK, hex);
  return onDark > onLight ? PLAYER_DARK_INK : PLAYER_LIGHT_INK;
}

/** Darkened copy of a player's color guaranteed to hit >= 4.5:1 on white/ivory. */
export function playerTextFor(hex: string): string {
  const [r, g, b] = parseHex(hex);
  if (contrastRatio(hex, "#fffaf0") >= 4.5) return hex;
  for (let step = 1; step <= 20; step++) {
    const factor = 1 - step * 0.04;
    const candidate = toHex(r * factor, g * factor, b * factor);
    if (contrastRatio(candidate, "#fffaf0") >= 4.5) return candidate;
  }
  return PLAYER_DARK_INK;
}

/** Darker shade used for chunky button lips and borders. */
export function playerShadeFor(hex: string): string {
  const [r, g, b] = parseHex(hex);
  return toHex(r * 0.68, g * 0.68, b * 0.68);
}

// One active room per client. Both Three.js and React read the same seat colors.
export let PLAYER_COLORS: readonly string[] = PALETTE.slice(0, 8);
export let PLAYER_INKS: readonly string[] = PLAYER_COLORS.map(playerInkFor);
export let PLAYER_TEXTS: readonly string[] = PLAYER_COLORS.map(playerTextFor);
export let PLAYER_SHADES: readonly string[] = PLAYER_COLORS.map(playerShadeFor);

export function syncColors(seats: readonly { seat: number; color?: number }[]) {
  const colors: string[] = PALETTE.slice(0, 8);
  for (const s of seats) {
    colors[s.seat] =
      PALETTE[s.color ?? s.seat] ?? PALETTE[s.seat % PALETTE.length];
  }
  PLAYER_COLORS = colors;
  PLAYER_INKS = colors.map(playerInkFor);
  PLAYER_TEXTS = colors.map(playerTextFor);
  PLAYER_SHADES = colors.map(playerShadeFor);
}

/** CSS custom properties for a seat's fill, ink, text, and chunky shade. */
export function playerColorVars(hex: string): CSSProperties {
  return {
    "--player-color": hex,
    "--player-ink": playerInkFor(hex),
    "--player-text": playerTextFor(hex),
    "--player-shade": playerShadeFor(hex),
  } as CSSProperties;
}

export const playerStyle = (seat: Seat): CSSProperties =>
  ({
    "--player-color": PLAYER_COLORS[seat],
    "--player-ink": PLAYER_INKS[seat],
    "--player-text": PLAYER_TEXTS[seat],
    "--player-shade": PLAYER_SHADES[seat],
  }) as CSSProperties;
export const PLAYER_LABELS = [
  "Corail",
  "Océan",
  "Lavande",
  "Forêt",
  "Ambre",
  "Rose",
  "Lagon",
  "Café",
] as const;
// Six vivid hues spread around the wheel and two muted concrete tones, so
// groups stay apart even as the light tints printed on the board. Look-alike
// pairs (orange and yellow, blue and teal) sit on different sides, yellow
// stays away from the sand of the beaches, and the two concrete regions
// (slate lavender, warm taupe) never read as Japan's pink.
export const REGION_COLORS = {
  A: "#5b8fd9",
  B: "#ec8a3c",
  C: "#5fb56c",
  D: "#8a84ad",
  E: "#a9876f",
  F: "#e6c033",
  G: "#3fb5ad",
  H: "#dc72bd",
} as const;
// One country per colour group, from France to Japan; resorts sit between.
export const TILE_NAMES = [
  "Départ",
  "Lyon",
  "Marseille",
  "Paris",
  "Seychelles",
  "Naples",
  "Milan",
  "Rome",
  "Île paisible",
  "Faro",
  "Porto",
  "Lisbonne",
  "Surprise",
  "Hambourg",
  "Maldives",
  "Berlin",
  "Championnat",
  "Genève",
  "Bora Bora",
  "Zurich",
  "Surprise",
  "Chicago",
  "Los Angeles",
  "New York",
  "Tour du monde",
  "Hawaï",
  "Busan",
  "Séoul",
  "Surprise",
  "Osaka",
  "Impôts",
  "Tokyo",
] as const;
export const LEVEL_NAMES = [
  "Terrain",
  "1 maison",
  "2 maisons",
  "3 maisons",
  "Hôtel",
  "Monument",
] as const;
const ENGLISH_TILE_NAMES = [
  "Start",
  "Lyon",
  "Marseille",
  "Paris",
  "Seychelles",
  "Naples",
  "Milan",
  "Rome",
  "Island",
  "Faro",
  "Porto",
  "Lisbon",
  "Chance",
  "Hamburg",
  "Maldives",
  "Berlin",
  "Championship",
  "Geneva",
  "Bora Bora",
  "Zurich",
  "Chance",
  "Chicago",
  "Los Angeles",
  "New York",
  "World tour",
  "Hawaii",
  "Busan",
  "Seoul",
  "Chance",
  "Osaka",
  "Taxes",
  "Tokyo",
] as const;
const ENGLISH_LEVEL_NAMES = [
  "Land",
  "1 house",
  "2 houses",
  "3 houses",
  "Hotel",
  "Landmark",
] as const;
const LEGACY_TILE_NAMES = [
  "Départ",
  "Roubaix",
  "Saint-Étienne",
  "Surprise",
  "Grenade",
  "Côte d’Azur",
  "Valence",
  "Séville",
  "Île paisible",
  "Porto",
  "Lisbonne",
  "Rome",
  "Chypre",
  "Milan",
  "Surprise",
  "Berlin",
  "Championnat",
  "Prague",
  "Vienne",
  "Surprise",
  "Londres",
  "Dubaï",
  "Montréal",
  "New York",
  "Grand voyage",
  "Sydney",
  "Singapour",
  "Séoul",
  "Bali",
  "Impôts",
  "Osaka",
  "Tokyo",
] as const;
const LEGACY_ENGLISH_TILE_NAMES = [
  "Start",
  "Roubaix",
  "Saint-Étienne",
  "Chance",
  "Granada",
  "French Riviera",
  "Valencia",
  "Seville",
  "Island",
  "Porto",
  "Lisbon",
  "Rome",
  "Cyprus",
  "Milan",
  "Chance",
  "Berlin",
  "Championship",
  "Prague",
  "Vienna",
  "Chance",
  "London",
  "Dubai",
  "Montréal",
  "New York",
  "World tour",
  "Sydney",
  "Singapore",
  "Seoul",
  "Bali",
  "Taxes",
  "Osaka",
  "Tokyo",
] as const;
type BoardConfig = Pick<GameConfig, "boardRule" | "taiXiuTile">;
export function tileName(
  index: number,
  config?: BoardConfig,
  map = getSettings().boardMap,
): string {
  const rule = config?.boardRule;
  if (rule === "six" || rule === "eight") {
    const source = originalTile(index, rule);
    const first = getBoard(rule).findIndex(
      (tile) => originalTile(tile.index, rule) === source,
    );
    if (first !== index) {
      const place = [3, 7, 11, 15, 19, 23, 27, 31].indexOf(source);
      const extra =
        map !== "vietnam"
          ? [
              "Nice",
              "Lille",
              "Pisa",
              "Turin",
              "Braga",
              "Sintra",
              "Bonn",
              "Kiel",
              "Bern",
              "Basel",
              "Austin",
              "Denver",
              "Incheon",
              "Daegu",
              "Kyoto",
              "Kobe",
            ]
          : [
              "Lào Cai",
              "Bắc Kạn",
              "Uông Bí",
              "Hải Dương",
              "Hà Tĩnh",
              "Quảng Trị",
              "Tam Kỳ",
              "Quảng Ngãi",
              "Tuy Hòa",
              "Cam Ranh",
              "Pleiku",
              "Kon Tum",
              "Sóc Trăng",
              "Bạc Liêu",
              "Bến Tre",
              "Mỹ Tho",
            ];
      return extra[place * 2 + index - first - 1];
    }
    return tileName(source, { boardRule: "country" }, map);
  }
  const legacy = config !== undefined && boardRule(config) === "legacy";
  const tile = getBoard(config)[index];
  if (tile?.kind === "tai-xiu")
    return translate("Tai Xiu", "Over / Under", "Tài Xỉu");
  if (map === "vietnam") {
    if (index === 8) return "Nhà tù Hỏa Lò";
    if (index === 16) return "Concert";
    if (index === 24) return "Sân bay Tân Sơn Nhất";
    const place = vietnamBoards[legacy ? "legacy" : "country"][index];
    if (place) return place;
  }
  return translate(
    (legacy ? LEGACY_TILE_NAMES : TILE_NAMES)[index] ?? "",
    (legacy ? LEGACY_ENGLISH_TILE_NAMES : ENGLISH_TILE_NAMES)[index] ?? "",
  );
}
export function levelName(level: number): string {
  return translate(LEVEL_NAMES[level] ?? "", ENGLISH_LEVEL_NAMES[level] ?? "");
}
export const TILE_ICONS: Record<string, string> = {
  start: "↗",
  island: "☀",
  championship: "★",
  "world-tour": "✈",
  chance: "?",
  "tai-xiu": "🎲",
  tax: "¤",
  resort: "☂",
  city: "⌂",
};
// Keep the district on the pavement. Every owned building uses its current seat.
export function buildingColor(
  index: number,
  owner: Seat | null | undefined,
  config?: BoardConfig,
) {
  return owner == null ? tileColor(index, config) : PLAYER_COLORS[owner];
}
export function tileColor(index: number, config?: BoardConfig) {
  const tile = getBoard(config)[index];
  return tile.kind === "city"
    ? REGION_COLORS[tile.country]
    : tile.kind === "resort"
      ? "#52aab8"
      : tile.kind === "chance"
        ? "#e7b24c"
        : tile.kind === "tai-xiu"
          ? "#dc2626"
          : "#78bda7";
}
/** Land price under the match's frozen rules; new rooms use the reference grid. */
export function tilePrice(
  index: number,
  state: Pick<PublicState, "config"> | PublicState | null = null,
) {
  const tile = getBoard(state?.config)[index];
  if (
    state &&
    "properties" in state &&
    (tile.kind === "city" || tile.kind === "resort")
  )
    return landPrice(state, index);
  return tile.kind === "city"
    ? getTileLandPrice(
        tile.index,
        state ? economyRule(state.config) : "reference",
        state ? boardRule(state.config) : "country",
      )
    : tile.kind === "resort"
      ? ECONOMY.resortPrice
      : null;
}
export function tilePosition(index: number): [number, number] {
  const step = 1.08;
  if (index <= 8) return [(index - 4) * step, 4 * step];
  if (index <= 16) return [4 * step, (12 - index) * step];
  if (index <= 24) return [(20 - index) * step, -4 * step];
  return [-4 * step, (index - 28) * step];
}
export function pawnOffset(seat: Seat): [number, number] {
  return [seat % 2 === 0 ? -0.19 : 0.19, seat < 2 ? -0.18 : 0.18];
}
/** Exact amount with grouped digits (1 800 000), for balances players track. */
export function fullMoney(value: number) {
  return new Intl.NumberFormat(
    getLocale() === "vi" ? "vi-VN" : getLocale() === "fr" ? "fr-FR" : "en-GB",
    {
      maximumFractionDigits: 0,
    },
  ).format(value);
}
/**
 * Resorts still collect rent during Blackout Hood in regularRent(), so only
 * city tiles display power-cut/silenced visuals. Engine logic stays untouched.
 */
export function isDisplayedPowerCut(
  state: PublicState,
  property: PropertyState,
): boolean {
  return (
    getTile(property.tile, state.config)?.kind === "city" &&
    powerCutActive(state, property)
  );
}

export function displayedPowerCutRemaining(
  state: PublicState,
  property: PropertyState,
): ReturnType<typeof powerCutRemaining> {
  if (getTile(property.tile, state.config)?.kind !== "city") return null;
  return powerCutRemaining(state, property);
}

export function money(value: number) {
  const locale =
    getLocale() === "vi" ? "vi-VN" : getLocale() === "fr" ? "fr-CH" : "en-GB";
  if (Math.abs(value) >= 1_000_000)
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value / 1_000_000)} M`;
  if (Math.abs(value) >= 1000)
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value / 1000)} k`;
  return new Intl.NumberFormat(locale).format(value);
}
