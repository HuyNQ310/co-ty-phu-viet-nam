import * as THREE from "three";
import { type BoardRule, ECONOMY, getBoard } from "../../shared/board/index.js";
import type { KeepCard, Seat } from "../../shared/engine/index.js";
import type { Locale } from "../i18n.js";
import { PLAYER_COLORS, tileColor, tileName } from "../ui/board-display.js";
import type { Season, Sky } from "../weather.js";
import {
  BUILDING_BAND,
  LOT_DEPTH,
  LOT_WIDTH,
  NAME_BAND,
  PAWN_BAND,
  PRICE_BAND,
  START_BANK_PRINT,
  screenTop,
  TOWN_HALF,
} from "./board-layout.js";
import {
  AVENUE_HALF_WIDTH,
  AVENUE_START,
  avenuePoint,
  CAROUSEL,
  cornerDirection,
  FERRIS_WHEEL,
  HELIPAD,
  lawnPoint,
  PLAZA_RADIUS,
  PLOT_DEPTH,
  PLOT_WIDTH,
  POND,
  plotInset,
  RING_HALF_WIDTH,
  RING_RADIUS,
  TURNING_CIRCLE,
  TURNING_CIRCLE_PAVED,
  townPlots,
} from "./town-layout.js";
import { vietnamPlaza } from "./vietnam-plaza.js";

// Printed board art, painted once per change into canvas textures. Every
// canvas keeps one density on both axes so letters are never stretched.

const PIXELS_PER_UNIT = 300;
export const INK = "#1d3a46";
export const PAPER = "#fdfaf3";
const DISPLAY_FONT =
  "'Segoe UI Black', 'Arial Black', 'Segoe UI', system-ui, sans-serif";
const LABEL_FONT = "'Segoe UI', 'Trebuchet MS', system-ui, sans-serif";
const PAVEMENT = "#e6e3ea";
const PRINT_SHADOW = "#1d3a4624";
const CHANCE_CARD_COLORS = ["#f6b93b", "#ef5b74", "#3fb5ad"] as const;

type Context = CanvasRenderingContext2D;

export function canvasTexture(
  width: number,
  height: number,
  paint: (context: Context) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) {
    context.textAlign = "center";
    context.textBaseline = "middle";
    paint(context);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const mixA = new THREE.Color();
const mixB = new THREE.Color();
export function mix(color: string, other: string, amount: number) {
  return `#${mixA.set(color).lerp(mixB.set(other), amount).getHexString()}`;
}
/** Minimum width left for padding inside each lot's name band. */
export const NAME_BAND_MARGIN = 22;
export const NAME_BAND_HEIGHT_PX = Math.round(NAME_BAND * PIXELS_PER_UNIT);
export const NAME_BAND_WIDTH_PX =
  LOT_WIDTH * PIXELS_PER_UNIT - NAME_BAND_MARGIN;
export const NAME_FONT_MAX = 42;
export const NAME_FONT_MIN = 22;
const NAME_SINGLE_LINE_MIN = 32;
const NAME_FONT_STEP = 2;
const NAME_FONT_WEIGHT = 800;
const NAME_LINE_HEIGHT = 1.15;

export type TextMeasure = (text: string, fontSize: number) => number;

export type LotNameLayout = {
  readonly lines: readonly string[];
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly maxLineWidth: number;
  readonly totalHeight: number;
  readonly fits: boolean;
};

function wrapWords(
  words: readonly string[],
  fontSize: number,
  measure: TextMeasure,
  maxWidth: number,
): readonly string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (!current || measure(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function measureLines(
  lines: readonly string[],
  fontSize: number,
  measure: TextMeasure,
  maxWidth: number,
  maxHeight: number,
): LotNameLayout {
  const lineHeight = fontSize * NAME_LINE_HEIGHT;
  let maxLineWidth = 0;
  for (const line of lines) {
    maxLineWidth = Math.max(maxLineWidth, measure(line, fontSize));
  }
  const totalHeight = lines.length * lineHeight;
  return {
    lines,
    fontSize,
    lineHeight,
    maxLineWidth,
    totalHeight,
    fits: maxLineWidth <= maxWidth && totalHeight <= maxHeight,
  };
}

/**
 * Computes line wrapping and font size for a lot title inside `NAME_BAND`.
 * Prefers a single line down to 32 px before wrapping multi-word names across
 * lines so long Vietnamese city names stay legible without horizontal squishing.
 */
export function layoutLotName(
  name: string,
  measure: TextMeasure,
  maxWidth = NAME_BAND_WIDTH_PX,
  maxHeight = NAME_BAND_HEIGHT_PX,
): LotNameLayout {
  const normalized = name.trim().replace(/\s+/g, " ");
  if (!normalized) {
    return {
      lines: [],
      fontSize: NAME_FONT_MAX,
      lineHeight: NAME_FONT_MAX * NAME_LINE_HEIGHT,
      maxLineWidth: 0,
      totalHeight: 0,
      fits: true,
    };
  }
  for (
    let size = NAME_FONT_MAX;
    size >= NAME_SINGLE_LINE_MIN;
    size -= NAME_FONT_STEP
  ) {
    const single = measureLines(
      [normalized],
      size,
      measure,
      maxWidth,
      maxHeight,
    );
    if (single.fits) return single;
  }
  const words = normalized.split(" ");
  for (
    let size = NAME_FONT_MAX;
    size >= NAME_FONT_MIN;
    size -= NAME_FONT_STEP
  ) {
    const lines = wrapWords(words, size, measure, maxWidth);
    const candidate = measureLines(lines, size, measure, maxWidth, maxHeight);
    if (candidate.fits) return candidate;
  }
  const fallback = wrapWords(words, NAME_FONT_MIN, measure, maxWidth);
  return measureLines(fallback, NAME_FONT_MIN, measure, maxWidth, maxHeight);
}

function drawLotName(
  context: Context,
  name: string,
  centerX: number,
  centerY: number,
  maxWidth: number,
  maxHeight: number,
) {
  const layout = layoutLotName(
    name,
    (text, fontSize) => {
      context.font = `${NAME_FONT_WEIGHT} ${fontSize}px ${LABEL_FONT}`;
      return context.measureText(text).width;
    },
    maxWidth,
    maxHeight,
  );
  if (layout.lines.length === 0) return;
  context.font = `${NAME_FONT_WEIGHT} ${layout.fontSize}px ${LABEL_FONT}`;
  const firstY = centerY - ((layout.lines.length - 1) * layout.lineHeight) / 2;
  for (let i = 0; i < layout.lines.length; i++) {
    context.fillText(
      layout.lines[i],
      centerX,
      firstY + i * layout.lineHeight,
      maxWidth,
    );
  }
}

/** Center avenue paint stays close to the town asphalt so it never competes with the lots. */
const AVENUE_PAINT = mix("#88939b", "#eef1ea", 0.9);

/** Digits of a rent due, and of the price of a free lot, in print pixels. */
export const RENT_SIZE = 124;
const PRICE_SIZE = 96;
/** The unit after a printed amount is smaller, leaving room for digits. */
const UNIT_SCALE = 0.68;
const DARK_STRIP_INK = "#081722";
const WCAG_AA_NORMAL = 4.5;

function relativeLuminance(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number) => {
    const c = ((value >> shift) & 255) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
}

/** WCAG 2.1 contrast ratio between two opaque #rrggbb colors. */
export function contrastRatio(foreground: string, background: string) {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function darkenUntilContrast(color: string, background: string, min: number) {
  let candidate = color;
  for (let step = 1; step <= 20; step++) {
    if (contrastRatio(candidate, background) >= min) return candidate;
    candidate = mix(color, "#000000", step * 0.03);
  }
  return candidate;
}

/** Pick white or dark ink on a player strip, nudging only borderline hues. */
function readableStrip(ownerColor: string): { fill: string; ink: string } {
  if (contrastRatio("#ffffff", ownerColor) >= WCAG_AA_NORMAL)
    return { fill: ownerColor, ink: "#ffffff" };
  if (contrastRatio(DARK_STRIP_INK, ownerColor) >= WCAG_AA_NORMAL)
    return { fill: ownerColor, ink: DARK_STRIP_INK };
  return {
    fill: darkenUntilContrast(ownerColor, "#ffffff", WCAG_AA_NORMAL),
    ink: "#ffffff",
  };
}

/** An amount in large digits followed by its smaller unit, centred on x. */
function figureText(
  context: Context,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  stroke?: { readonly color: string; readonly width: number },
) {
  const unit = /[KM]$/.exec(text)?.[0] ?? "";
  const digits = unit ? text.slice(0, -1) : text;
  const font = (scale: number) => `900 ${scale}px ${DISPLAY_FONT}`;
  const measure = (value: string, scale: number) => {
    context.font = font(scale);
    return context.measureText(value).width;
  };
  const widthAt = (scale: number) =>
    measure(digits, scale) + (unit ? measure(unit, scale * UNIT_SCALE) : 0);
  const measured = widthAt(size);
  const scale =
    measured > 0 ? Math.min(size, (size * maxWidth) / measured) : size;
  const left = x - widthAt(scale) / 2;
  context.save();
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  const baseline = y + scale * 0.355;
  const split = left + measure(digits, scale);
  const draw = (str: string, sx: number, sy: number, sScale: number) => {
    context.font = font(sScale);
    if (stroke) {
      context.lineJoin = "round";
      context.strokeStyle = stroke.color;
      context.lineWidth = stroke.width;
      context.strokeText(str, sx, sy);
    }
    context.fillText(str, sx, sy);
  };
  draw(digits, left, baseline, scale);
  if (unit) draw(unit, split, baseline, scale * UNIT_SCALE);
  context.restore();
}

/** Board prints use the compact amounts of a printed board: 350K, 1,2M. */
export function boardAmount(value: number, locale: Locale) {
  const format = (amount: number, digits: number) =>
    new Intl.NumberFormat(
      locale === "vi" ? "vi-VN" : locale === "fr" ? "fr-CH" : "en-GB",
      {
        maximumFractionDigits: digits,
      },
    ).format(amount);
  if (Math.abs(value) >= 1_000_000) return `${format(value / 1_000_000, 2)}M`;
  if (Math.abs(value) >= 1000) return `${format(value / 1000, 1)}K`;
  return format(value, 0);
}

/** Largest font size up to `size` that fits `text` within `maxWidth`. */
function fitText(
  context: Context,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  weight: number,
  family: string,
  minimum = size * 0.55,
  stroke?: { readonly color: string; readonly width: number },
) {
  let current = size;
  context.font = `${weight} ${current}px ${family}`;
  while (current > minimum && context.measureText(text).width > maxWidth) {
    current -= 2;
    context.font = `${weight} ${current}px ${family}`;
  }
  if (stroke) {
    context.save();
    context.lineJoin = "round";
    context.strokeStyle = stroke.color;
    context.lineWidth = stroke.width;
    context.strokeText(text, x, y, maxWidth);
    context.restore();
  }
  context.fillText(text, x, y, maxWidth);
}

function umbrella(context: Context, x: number, y: number, size: number) {
  context.save();
  context.strokeStyle = "#7b5a3c";
  context.lineWidth = size * 0.07;
  context.beginPath();
  context.moveTo(x, y - size * 0.15);
  context.lineTo(x + size * 0.12, y + size * 0.62);
  context.stroke();
  for (let panel = 0; panel < 4; panel++) {
    context.fillStyle = panel % 2 ? "#fffaf0" : "#ef6a55";
    context.beginPath();
    context.moveTo(x, y - size * 0.15);
    context.arc(
      x,
      y - size * 0.15,
      size * 0.5,
      Math.PI + (panel * Math.PI) / 4,
      Math.PI + ((panel + 1) * Math.PI) / 4,
    );
    context.closePath();
    context.fill();
  }
  context.restore();
}

/** Vivid pennant colors for festival garlands. */
export const FESTIVAL_COLORS = [
  "#ff4a3d",
  "#ffcf26",
  "#1fa8ff",
  "#6fd13a",
  "#ff5fc4",
  "#ff8f1f",
] as const;

/** Seeded noise, so a lot repaints identically whenever its print changes. */
function noise(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fine grain over a smooth surface: concrete, stucco, sand or plaster. */
function speckle(
  context: Context,
  seed: number,
  width: number,
  height: number,
  light: string,
  dark: string,
  y = 0,
) {
  const next = noise(seed);
  const count = Math.round(width * height * 0.005);
  for (let grain = 0; grain < count; grain++) {
    context.fillStyle = next() < 0.5 ? light : dark;
    const size = 1 + next() * 2.4;
    context.fillRect(next() * width, y + next() * height, size, size);
  }
}

/** Light smooth concrete: the price strips and the special squares. */
const CONCRETE = "#eeecf0";

function paintConcrete(
  context: Context,
  seed: number,
  width: number,
  height: number,
  y = 0,
  base = CONCRETE,
) {
  context.fillStyle = base;
  context.fillRect(0, y, width, height);
  speckle(context, seed, width, height, "#fbfafc", "#dedae3", y);
}

type Point = readonly [number, number];

/** A raised paving stone: lit along its top edge, shaded along its lower one. */
function stone(context: Context, path: () => void, face: string) {
  context.save();
  context.fillStyle = mix(face, INK, 0.09);
  context.translate(1.5, 2);
  path();
  context.fill();
  context.fillStyle = mix(face, "#ffffff", 0.32);
  context.translate(-2.5, -3);
  path();
  context.fill();
  context.restore();
  context.fillStyle = face;
  path();
  context.fill();
}

function rect(
  context: Context,
  x: number,
  y: number,
  width: number,
  height: number,
  radius = 3,
) {
  return () => {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
  };
}

function polygon(context: Context, points: readonly Point[]) {
  return () => {
    context.beginPath();
    for (const [x, y] of points) context.lineTo(x, y);
    context.closePath();
  };
}

/**
 * The joints between stones: only a little deeper than the stones, so the
 * pattern stays a texture and never competes with names and prices. Pavements
 * in the lightest colors (orange, yellow, teal, pink) pass a `depth` so their
 * joints read as clearly as the others.
 */
function joint(color: string, depth = 0) {
  return mix(mix(PAPER, color, 0.64 + depth), INK, 0.05 + depth / 2);
}

/** One stone's face in the country's color, varied from stone to stone. */
function face(color: string, next: () => number, light = 0.44, spread = 0.05) {
  return mix(PAPER, color, light + next() * spread);
}

type Pavement = (
  context: Context,
  color: string,
  width: number,
  height: number,
  next: () => number,
) => void;

/**
 * Smooth concrete slabs: flat faces with a fine grain and thin saw-cut joints,
 * offset by `stagger` from one row to the next.
 */
function concreteSlabs(
  slabWidth: number,
  slabHeight: number,
  stagger: number,
): Pavement {
  return (context, color, width, height, next) => {
    const base = mix(PAPER, color, 0.52);
    context.fillStyle = base;
    context.fillRect(0, 0, width, height);
    speckle(
      context,
      Math.floor(next() * 0xffffffff),
      width,
      height,
      mix(base, "#ffffff", 0.24),
      mix(base, INK, 0.08),
    );
    const cut = mix(base, INK, 0.2);
    const lip = mix(base, "#ffffff", 0.45);
    for (let row = 0; row * slabHeight < height; row++) {
      const y = row * slabHeight;
      for (let x = row % 2 ? -stagger : 0; x < width; x += slabWidth) {
        // Each slab is poured a shade apart, as real concrete is.
        context.fillStyle = next() < 0.5 ? "#ffffff12" : "#1d3a460c";
        context.fillRect(x, y, slabWidth, slabHeight);
        context.fillStyle = cut;
        context.fillRect(x - 1, y, 2.5, slabHeight);
        context.fillStyle = lip;
        context.fillRect(x + 1.5, y, 1.5, slabHeight);
      }
      context.fillStyle = cut;
      context.fillRect(0, y - 1, width, 2.5);
      context.fillStyle = lip;
      context.fillRect(0, y + 1.5, width, 1.5);
    }
  };
}

const lawn: Pavement = (context, color, width, height, next) => {
  const base = mix(PAPER, color, 0.56);
  context.fillStyle = base;
  context.fillRect(0, 0, width, height);
  context.fillStyle = mix(base, "#ffffff", 0.08);
  for (let y = 0; y < height; y += 64) context.fillRect(0, y, width, 32);
  context.lineWidth = 2;
  context.lineCap = "round";
  const blades = Math.round((width * height) / 240);
  for (let blade = 0; blade < blades; blade++) {
    const [x, y, length] = [next() * width, next() * height, 4 + next() * 5];
    context.strokeStyle =
      next() < 0.6 ? mix(base, INK, 0.085) : mix(base, "#ffffff", 0.22);
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + (next() - 0.5) * 4, y - length);
    context.stroke();
  }
};

const flagstones: Pavement = (context, color, width, height, next) => {
  context.fillStyle = joint(color, 0.12);
  context.fillRect(0, 0, width, height);
  for (let y = 0; y < height; ) {
    const row = 44 + Math.round(next() * 22);
    for (let x = -Math.round(next() * 50); x < width; ) {
      const length = 56 + Math.round(next() * 60);
      stone(
        context,
        rect(context, x + 2.5, y + 2.5, length - 5, row - 5, 5),
        face(color, next),
      );
      x += length;
    }
    y += row;
  }
};

const mosaic: Pavement = (context, color, width, height) => {
  context.fillStyle = joint(color);
  context.fillRect(0, 0, width, height);
  const [light, dark] = [mix(PAPER, color, 0.4), mix(PAPER, color, 0.62)];
  for (let y = 0; y < height; y += 16)
    for (let x = 0; x < width; x += 16) {
      const wave = (y + 208 + Math.sin((x + 8) / 34) * 20) % 80;
      context.fillStyle = wave < 22 ? dark : light;
      context.fillRect(x + 1.5, y + 1.5, 13, 13);
    }
};

const crazyPaving: Pavement = (context, color, width, height, next) => {
  context.fillStyle = joint(color, 0.12);
  context.fillRect(0, 0, width, height);
  const cell = 74;
  const corners: Point[][] = [];
  for (let row = 0; row * cell <= height + cell; row++)
    corners.push(
      Array.from({ length: Math.ceil(width / cell) + 2 }, (_, column) => [
        (column - 0.5) * cell + (next() - 0.5) * 36,
        (row - 0.5) * cell + (next() - 0.5) * 36,
      ]),
    );
  for (let row = 0; row + 1 < corners.length; row++)
    for (let column = 0; column + 1 < corners[row].length; column++) {
      const quad = [
        corners[row][column],
        corners[row][column + 1],
        corners[row + 1][column + 1],
        corners[row + 1][column],
      ];
      const cx = quad.reduce((sum, [x]) => sum + x, 0) / 4;
      const cy = quad.reduce((sum, [, y]) => sum + y, 0) / 4;
      // Each stone shrinks toward its middle, leaving an even joint.
      const inset = quad.map(([x, y]): Point => {
        const distance = Math.hypot(cx - x, cy - y) || 1;
        return [x + ((cx - x) * 4) / distance, y + ((cy - y) * 4) / distance];
      });
      stone(context, polygon(context, inset), face(color, next));
    }
};

const slate: Pavement = (context, color, width, height, next) => {
  context.fillStyle = joint(color, 0.12);
  context.fillRect(0, 0, width, height);
  for (let row = 0; row * 70 < height; row++)
    for (let x = row % 2 ? -52 : 0; x < width; x += 104)
      stone(
        context,
        rect(context, x + 2.5, row * 70 + 2.5, 99, 65, 4),
        face(color, next, 0.46, 0.04),
      );
};

const deck: Pavement = (context, color, width, height, next) => {
  context.fillStyle = joint(color, 0.12);
  context.fillRect(0, 0, width, height);
  context.lineWidth = 1.2;
  for (let row = 0; row * 40 < height; row++) {
    const butt = 60 + next() * (width - 120);
    for (const [from, to] of [
      [0, butt],
      [butt, width],
    ]) {
      const plank = face(color, next, 0.44);
      stone(
        context,
        rect(context, from + 2.5, row * 40 + 3, to - from - 5, 34, 3),
        plank,
      );
      context.strokeStyle = mix(plank, INK, 0.055);
      for (const offset of [12, 25]) {
        const y = row * 40 + offset + next() * 3;
        context.beginPath();
        context.moveTo(from + 6, y);
        context.bezierCurveTo(
          from + (to - from) * 0.35,
          y - 2,
          from + (to - from) * 0.65,
          y + 2,
          to - 6,
          y,
        );
        context.stroke();
      }
    }
  }
};

// Each country paves its cities its own way, in its own color, as on the
// reference boards: a lawn, flagstones, a wave mosaic, square concrete slabs
// for Germany, long concrete slabs for Switzerland, crazy paving,
// slate and a timber deck.
const COUNTRY_PAVEMENTS: readonly Pavement[] = [
  lawn,
  flagstones,
  mosaic,
  concreteSlabs(100, 100, 0),
  concreteSlabs(150, 74, 75),
  crazyPaving,
  slate,
  deck,
];

/** A tax form with a red stamp, lying on the concrete of the tax office. */
function taxForm(context: Context, x: number, y: number, size: number) {
  const [width, height, fold] = [size * 0.72, size * 0.92, size * 0.17];
  context.save();
  context.translate(x, y);
  context.rotate(-0.14);
  context.fillStyle = "#1d3a4624";
  context.fillRect(-width / 2 + 7, -height / 2 + 9, width, height);
  context.fillStyle = "#ffffff";
  context.beginPath();
  context.moveTo(-width / 2, -height / 2);
  context.lineTo(width / 2 - fold, -height / 2);
  context.lineTo(width / 2, -height / 2 + fold);
  context.lineTo(width / 2, height / 2);
  context.lineTo(-width / 2, height / 2);
  context.closePath();
  context.fill();
  context.fillStyle = "#d9d4de";
  context.beginPath();
  context.moveTo(width / 2 - fold, -height / 2);
  context.lineTo(width / 2 - fold, -height / 2 + fold);
  context.lineTo(width / 2, -height / 2 + fold);
  context.closePath();
  context.fill();
  context.fillStyle = "#c4ccd2";
  for (let line = 0; line < 4; line++)
    context.fillRect(
      -width / 2 + size * 0.08,
      -height / 2 + size * (0.22 + line * 0.13),
      width * (line === 3 ? 0.42 : 0.7),
      size * 0.045,
    );
  context.strokeStyle = "#d8473a";
  context.fillStyle = "#d8473a";
  context.lineWidth = size * 0.045;
  context.beginPath();
  context.arc(width * 0.14, height * 0.24, size * 0.16, 0, Math.PI * 2);
  context.stroke();
  context.font = `900 ${Math.round(size * 0.19)}px ${DISPLAY_FONT}`;
  context.fillText("%", width * 0.14, height * 0.24 + 1);
  context.restore();
}

/**
 * A whole beach, the one lot printed in a single piece: sea at the screen-top
 * end, a foamy shoreline, then grainy sand all the way to the edge.
 */
function paintBeach(
  context: Context,
  index: number,
  width: number,
  height: number,
  band: number,
) {
  const next = noise(index + 7);
  const shore = band * 0.62;
  const sea = context.createLinearGradient(0, 0, 0, shore);
  sea.addColorStop(0, "#41b9d6");
  sea.addColorStop(1, "#8ee0ec");
  context.fillStyle = sea;
  context.fillRect(0, 0, width, shore + 16);
  context.strokeStyle = "#e6fbff";
  context.lineWidth = 5;
  for (const y of [band * 0.18, band * 0.38]) {
    context.beginPath();
    for (let x = 0; x <= width; x += 30)
      context.quadraticCurveTo(x + 15, y - 8, x + 30, y);
    context.stroke();
  }
  // Foam, wet sand and dry sand follow the same wavy shoreline.
  const coast = (offset: number) => {
    context.beginPath();
    context.moveTo(0, height);
    context.lineTo(0, shore + offset);
    for (let x = 0; x < width; x += 30)
      context.quadraticCurveTo(
        x + 15,
        shore + offset + ((x / 30) % 2 ? 7 : -7),
        x + 30,
        shore + offset,
      );
    context.lineTo(width, height);
    context.closePath();
  };
  for (const [offset, fill] of [
    [-4, "#ffffff"],
    [3, "#e3c88b"],
    [15, "#f2dda8"],
  ] as const) {
    coast(offset);
    context.fillStyle = fill;
    context.fill();
  }
  const sand = shore + 22;
  speckle(context, index, width, height - sand, "#fcf0d0", "#dcc187", sand);
  context.strokeStyle = "#e3c991";
  context.lineWidth = 3;
  for (let ripple = 0; ripple < 7; ripple++) {
    const [x, y] = [next() * width, sand + 20 + next() * (height - sand - 30)];
    context.beginPath();
    context.arc(x, y, 14 + next() * 10, Math.PI * 1.15, Math.PI * 1.85);
    context.stroke();
  }
  umbrella(context, width * 0.68, band * 0.58, band * 0.62);
}

/**
 * The city ground at the screen-top end of a lot: its country's pavement or
 * the tax office's concrete. Buildings stand on its top `band` and the name
 * below them. No label repeats ownership or development: the houses already
 * show both, in the owner's color.
 */
function paintGround(
  context: Context,
  index: number,
  width: number,
  height: number,
  band: number,
  boardRule: BoardRule,
) {
  const tile = getBoard(boardRule)[index];
  if (tile.kind === "city") {
    COUNTRY_PAVEMENTS["ABCDEFGH".indexOf(tile.country)](
      context,
      tileColor(index, { boardRule }),
      width,
      height,
      noise(index + 1),
    );
    return;
  }
  if (tile.kind === "tax") {
    paintConcrete(context, index, width, height);
    taxForm(context, width / 2, band * 0.52, band * 0.92);
  }
}

export type LotStripStyle = {
  readonly stripFill: string | null;
  readonly topEdgeColor: string | null;
  readonly topEdgeWidth: number;
  readonly badgeFill: string | null;
  readonly badgeBorder: string | null;
  readonly badgeText: string | null;
  readonly figureColor: string;
  readonly figureStroke: string | null;
  readonly forSaleBorder: string | null;
};

export function lotStripStyle({
  owner,
  forSale = false,
  isResort,
}: {
  owner: Seat | null;
  forSale?: boolean;
  isResort: boolean;
}): LotStripStyle {
  if (owner == null) {
    return {
      stripFill: isResort ? null : CONCRETE,
      topEdgeColor: null,
      topEdgeWidth: 0,
      badgeFill: null,
      badgeBorder: null,
      badgeText: null,
      figureColor: INK,
      figureStroke: null,
      forSaleBorder: null,
    };
  }
  const ownerColor = PLAYER_COLORS[owner];
  const solid = readableStrip(ownerColor);
  const badgeInkOnWhite = darkenUntilContrast(
    ownerColor,
    "#ffffff",
    WCAG_AA_NORMAL,
  );
  if (forSale) {
    return {
      stripFill: "#ffffff",
      topEdgeColor: isResort ? "#ffd043" : null,
      topEdgeWidth: isResort ? 3 : 0,
      badgeFill: solid.fill,
      badgeBorder: null,
      badgeText: solid.ink,
      figureColor: INK,
      figureStroke: null,
      forSaleBorder: "#ffd043",
    };
  }
  return {
    stripFill: solid.fill,
    topEdgeColor: isResort ? "#ffffff" : null,
    topEdgeWidth: isResort ? 3 : 0,
    badgeFill: "#ffffff",
    badgeBorder: "#0d223033",
    badgeText: badgeInkOnWhite,
    figureColor: solid.ink,
    figureStroke: solid.ink === "#ffffff" ? "#0d223055" : null,
    forSaleBorder: null,
  };
}

export type LotPrint = {
  readonly boardMap?: "world" | "vietnam";
  /** Purchase price, or the current rent once someone owns the lot. */
  readonly amount: number | null;
  readonly owner: Seat | null;
  readonly locale: Locale;
  /** Eligible sale lots print their strip white, in the owner's ink. */
  readonly forSale?: boolean;
  readonly boardRule?: BoardRule;
  readonly taiXiuTile?: boolean;
};

function paintPavement(
  context: Context,
  index: number,
  width: number,
  height: number,
  y: number,
) {
  paintConcrete(context, index + 211, width, height, y, PAVEMENT);
  // A curb separating the price strip from the pawns' pavement, then a center slab joint.
  context.fillStyle = "#1d3a4640";
  context.fillRect(0, y - 2, width, 4);
  context.fillStyle = "#ffffffb3";
  context.fillRect(0, y + 2, width, 4);
  context.fillStyle = "#1d3a4617";
  context.fillRect(width / 2 - 1.5, y + 6, 3, height - 6);
  context.fillStyle = "#1d3a461a";
  context.fillRect(0, y + height - 6, width, 6);
}

/** A fan of three drawn Chance cards replacing the old spinner wheel. */
function drawChanceCards(context: Context, centerX: number, centerY: number) {
  const cards = [
    { dx: -44, dy: 12, turn: -0.28, color: CHANCE_CARD_COLORS[2], symbol: "◆" },
    { dx: 44, dy: 12, turn: 0.28, color: CHANCE_CARD_COLORS[1], symbol: "★" },
    { dx: 0, dy: -6, turn: 0, color: CHANCE_CARD_COLORS[0], symbol: "?" },
  ] as const;
  const w = 104;
  const h = 138;
  const border = 8;
  context.save();
  for (const item of cards) {
    context.save();
    context.translate(centerX + item.dx, centerY + item.dy);
    context.rotate(item.turn);
    // Soft shadow under the card.
    context.fillStyle = PRINT_SHADOW;
    context.beginPath();
    context.roundRect(-w / 2 + 5, -h / 2 + 7, w, h, 14);
    context.fill();
    // White card border.
    context.fillStyle = "#ffffff";
    context.beginPath();
    context.roundRect(-w / 2, -h / 2, w, h, 14);
    context.fill();
    // Colored face.
    context.fillStyle = item.color;
    context.beginPath();
    context.roundRect(
      -w / 2 + border,
      -h / 2 + border,
      w - border * 2,
      h - border * 2,
      9,
    );
    context.fill();
    // Pale inner disc matching classic board-card art.
    context.fillStyle = "#ffffff44";
    context.beginPath();
    context.arc(0, 0, w * 0.28, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = INK;
    context.font = `900 ${item.symbol === "?" ? 58 : 44}px ${DISPLAY_FONT}`;
    context.fillText(item.symbol, 0, 3);
    context.restore();
  }
  context.restore();
}

export function lotTexture(index: number, print: LotPrint) {
  const width = LOT_WIDTH * PIXELS_PER_UNIT;
  const height = LOT_DEPTH * PIXELS_PER_UNIT;
  const band = Math.round((BUILDING_BAND / LOT_DEPTH) * height);
  const nameHeight = Math.round((NAME_BAND / LOT_DEPTH) * height);
  const strip = Math.round((PRICE_BAND / LOT_DEPTH) * height);
  const front = Math.round((PAWN_BAND / LOT_DEPTH) * height);
  const ground = height - front - strip;
  const {
    amount,
    owner,
    locale,
    forSale,
    boardRule = "country",
    taiXiuTile,
  } = print;
  return canvasTexture(width, height, (context) => {
    const tile = getBoard({ boardRule, taiXiuTile })[index];
    const name = tileName(
      index,
      { boardRule, taiXiuTile },
      print.boardMap,
    ).toLocaleUpperCase(locale);
    if (tile.kind === "chance" || tile.kind === "tai-xiu") {
      paintConcrete(context, index, width, height);
      paintPavement(context, index, width, front, height - front);
      if (tile.kind === "tai-xiu") {
        context.fillStyle = "#b91c1c";
        context.beginPath();
        context.arc(width / 2, height * 0.29, width * 0.29, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = "#fde047";
        context.lineWidth = 6;
        context.stroke();
        context.fillStyle = "#fef08a";
        fitText(
          context,
          "T / X",
          width / 2,
          height * 0.305,
          width * 0.46,
          50,
          900,
          LABEL_FONT,
        );
      } else {
        drawChanceCards(context, width / 2, height * 0.285);
      }
      context.fillStyle = INK;
      fitText(
        context,
        name,
        width / 2,
        height * 0.59,
        width - 28,
        46,
        900,
        LABEL_FONT,
      );
      return;
    }
    // Beaches are one piece of sand; every other lot has a city ground
    // (building plot + name band), a price/rent strip, then the pawn pavement.
    const beach = tile.kind === "resort";
    const stripStyle = lotStripStyle({ owner, forSale, isResort: beach });
    if (beach) paintBeach(context, index, width, height, band);
    else {
      paintGround(context, index, width, ground, band, boardRule);
      paintPavement(context, index, width, front, ground + strip);
    }
    context.fillStyle = INK;
    drawLotName(
      context,
      name,
      width / 2,
      band + nameHeight / 2,
      NAME_BAND_WIDTH_PX,
      nameHeight,
    );
    if (!beach) {
      if (owner == null || forSale) {
        paintConcrete(
          context,
          index + 101,
          width,
          strip,
          ground,
          stripStyle.stripFill ?? CONCRETE,
        );
      } else if (stripStyle.stripFill) {
        context.fillStyle = stripStyle.stripFill;
        context.fillRect(0, ground, width, strip);
      }
      context.fillStyle = "#1d3a4666";
      context.fillRect(0, ground - 2, width, 4);
      context.fillStyle = owner != null && !forSale ? "#ffffff59" : "#ffffffd9";
      context.fillRect(0, ground + 2, width, 4);
      context.fillStyle = "#1d3a461a";
      context.fillRect(0, ground + strip - 6, width, 6);
    } else if (stripStyle.stripFill) {
      context.fillStyle = stripStyle.stripFill;
      context.fillRect(0, ground, width, strip);
      if (stripStyle.topEdgeColor && stripStyle.topEdgeWidth > 0) {
        context.fillStyle = stripStyle.topEdgeColor;
        context.fillRect(0, ground, width, stripStyle.topEdgeWidth);
      }
      context.fillStyle = "#1d3a461a";
      context.fillRect(0, ground + strip - 6, width, 6);
    }
    const figure =
      tile.kind === "tax"
        ? `${ECONOMY.taxPercent} %`
        : amount === null
          ? ""
          : boardAmount(amount, locale);
    const stripCenterY = ground + strip * 0.5;
    if (owner != null && stripStyle.badgeFill && stripStyle.badgeText) {
      const radius = Math.min(width * 0.088, strip * 0.31);
      const badgeX = width * 0.12;
      context.fillStyle = stripStyle.badgeFill;
      context.beginPath();
      context.arc(badgeX, stripCenterY, radius, 0, Math.PI * 2);
      context.fill();
      if (stripStyle.badgeBorder) {
        context.strokeStyle = stripStyle.badgeBorder;
        context.lineWidth = 3;
        context.stroke();
      }
      context.fillStyle = stripStyle.badgeText;
      fitText(
        context,
        String(owner + 1),
        badgeX,
        stripCenterY + 2,
        radius * 1.45,
        42,
        900,
        DISPLAY_FONT,
      );
      context.fillStyle = stripStyle.figureColor;
      figureText(
        context,
        figure,
        width * 0.595,
        stripCenterY + 3,
        width * 0.72,
        RENT_SIZE,
        stripStyle.figureStroke
          ? { color: stripStyle.figureStroke, width: 5 }
          : undefined,
      );
      if (stripStyle.forSaleBorder) {
        context.strokeStyle = stripStyle.forSaleBorder;
        context.lineWidth = 12;
        context.strokeRect(6, 6, width - 12, height - 12);
      }
    } else {
      context.fillStyle = stripStyle.figureColor;
      figureText(
        context,
        figure,
        width / 2,
        stripCenterY + 3,
        width - 20,
        PRICE_SIZE,
      );
    }
  });
}

/**
 * A small classical bank printed on Start: where salaries come from and where
 * purchases and taxes go. `width` is the facade's full width in pixels.
 */
function drawBank(
  context: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  width: number,
) {
  const unit = width / 100;
  const left = centerX - 50 * unit;
  const top = centerY - 44 * unit;
  const at = (x: number, y: number): [number, number] => [
    left + x * unit,
    top + y * unit,
  ];
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(...at(x, y), w * unit, h * unit, 1.5 * unit);
    context.fill();
    context.stroke();
  };
  context.save();
  context.lineJoin = "round";
  context.lineWidth = 2.4 * unit;
  context.strokeStyle = INK;
  // A soft print shadow keeps the drawing grounded on the paper.
  context.fillStyle = "rgba(29, 58, 70, 0.12)";
  context.beginPath();
  context.ellipse(
    centerX + 3 * unit,
    top + 86 * unit,
    52 * unit,
    7 * unit,
    0,
    0,
    Math.PI * 2,
  );
  context.fill();
  // Steps, body, door and columns.
  box(2, 76, 96, 9, "#e3d3b2");
  box(8, 69, 84, 8, "#efe3c6");
  box(12, 40, 76, 30, "#fff4dd");
  box(43, 50, 14, 20, "#5b4636");
  for (const x of [16, 29, 62, 75]) box(x, 40, 9, 30, "#fffaf0");
  box(8, 33, 84, 8, "#e3d3b2");
  // The pediment, in Start's green, carries a gold coin.
  context.fillStyle = "#2f8a4c";
  context.beginPath();
  context.moveTo(...at(4, 33));
  context.lineTo(...at(50, 4));
  context.lineTo(...at(96, 33));
  context.closePath();
  context.fill();
  context.stroke();
  context.fillStyle = "#ffcf59";
  context.beginPath();
  context.arc(...at(50, 22), 7.5 * unit, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.strokeStyle = "#c98f1c";
  context.lineWidth = 1.6 * unit;
  context.beginPath();
  context.arc(...at(50, 22), 4 * unit, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

/** Corner art; its inner quarter stays plain for the pawns standing there. */
export function cornerTexture(
  index: number,
  locale: Locale,
  salary: number,
  boardRule: BoardRule = "country",
  vietnam = false,
) {
  const size = Math.round(LOT_DEPTH * PIXELS_PER_UNIT);
  // Front corners show their inner quarter top-left, back corners bottom-right.
  const front = screenTop(index) === 1;
  const outer = front ? size * 0.66 : size * 0.34;
  return canvasTexture(size, size, (context) => {
    const kind = getBoard(boardRule)[index].kind;
    if (kind === "start") {
      context.fillStyle = PAPER;
      context.fillRect(0, 0, size, size);
      // The checkered line marks the departure toward the first lot (left).
      const square = size / 14;
      for (let row = 0; row < 14; row++)
        for (let column = 0; column < 2; column++) {
          context.fillStyle = (row + column) % 2 ? "#fffaf0" : INK;
          context.fillRect(column * square, row * square, square, square);
        }
      context.fillStyle = mix(PAPER, "#3a9a57", 0.1);
      context.fillRect(square * 2, 0, size - square * 2, size);
      // Arrow pointing in the direction of play.
      const y = size * 0.76;
      context.fillStyle = "#2f8a4c";
      context.beginPath();
      context.moveTo(size * 0.34, y - size * 0.2);
      context.lineTo(size * 0.34, y - size * 0.095);
      context.lineTo(size * 0.94, y - size * 0.095);
      context.lineTo(size * 0.94, y + size * 0.095);
      context.lineTo(size * 0.34, y + size * 0.095);
      context.lineTo(size * 0.34, y + size * 0.2);
      context.lineTo(size * 0.16, y);
      context.closePath();
      context.fill();
      context.fillStyle = "#fffaf0";
      fitText(
        context,
        tileName(index, { boardRule }).toLocaleUpperCase(locale),
        size * 0.65,
        y + 2,
        size * 0.56,
        58,
        900,
        DISPLAY_FONT,
      );
      drawBank(
        context,
        size * START_BANK_PRINT[0],
        size * START_BANK_PRINT[1],
        size * 0.36,
      );
      // The salary is printed just below the bank it comes from.
      context.fillStyle = "#2f8a4c";
      fitText(
        context,
        `+${boardAmount(salary, locale)}`,
        size * 0.74,
        size * 0.5,
        size * 0.44,
        52,
        900,
        DISPLAY_FONT,
      );
      return;
    }
    if (vietnam && (kind === "island" || kind === "championship")) {
      const concert = kind === "championship";
      context.fillStyle = concert ? "#5d4296" : "#d6b182";
      context.fillRect(0, 0, size, size);
      context.lineWidth = 5;
      context.strokeStyle = concert ? "#ffc6fa" : "#ac7954";
      context.strokeRect(13, 13, size - 26, size - 26);
      if (concert) {
        for (let j = 0; j < 3; j++) {
          context.beginPath();
          context.arc(
            size * 0.5,
            size * 0.5,
            size * (0.18 + 0.09 * j),
            0,
            Math.PI * 2,
          );
          context.stroke();
        }
      } else {
        for (let j = 1; j < 8; j++) {
          context.fillStyle = "#fff3dd44";
          context.fillRect(0, (size * j) / 8, size, 3);
          context.fillRect((size * j) / 8, 0, 3, size);
        }
      }
      return;
    }
    if (kind === "island") {
      const sea = context.createRadialGradient(
        size / 2,
        size / 2,
        size * 0.2,
        size / 2,
        size / 2,
        size * 0.75,
      );
      sea.addColorStop(0, "#7fdcee");
      sea.addColorStop(1, "#2fb0d0");
      context.fillStyle = sea;
      context.fillRect(0, 0, size, size);
      context.fillStyle = "#c7f1f8";
      context.beginPath();
      context.ellipse(
        size * 0.52,
        size * 0.52,
        size * 0.4,
        size * 0.36,
        0.4,
        0,
        Math.PI * 2,
      );
      context.fill();
      context.fillStyle = "#f4dea6";
      context.beginPath();
      context.ellipse(
        size * 0.52,
        size * 0.52,
        size * 0.35,
        size * 0.31,
        0.4,
        0,
        Math.PI * 2,
      );
      context.fill();
      context.fillStyle = "#e8cd86";
      context.beginPath();
      context.ellipse(
        outer,
        outer,
        size * 0.15,
        size * 0.11,
        0.4,
        0,
        Math.PI * 2,
      );
      context.fill();
      context.strokeStyle = "#e6fbff";
      context.lineWidth = 6;
      for (const [x, y] of [
        [0.14, 0.12],
        [0.82, 0.2],
        [0.2, 0.86],
        [0.86, 0.88],
      ]) {
        context.beginPath();
        context.arc(
          size * x,
          size * y,
          size * 0.05,
          Math.PI * 1.1,
          Math.PI * 1.9,
        );
        context.stroke();
      }
      return;
    }
    if (kind === "championship") {
      context.fillStyle = "#7fbf4c";
      context.fillRect(0, 0, size, size);
      for (let stripe = 0; stripe < 7; stripe += 2) {
        context.fillStyle = "#8acb55";
        context.fillRect((stripe * size) / 7, 0, size / 7, size);
      }
      context.strokeStyle = "#f4fbe8";
      context.lineWidth = 7;
      context.strokeRect(size * 0.08, size * 0.08, size * 0.84, size * 0.84);
      context.beginPath();
      context.moveTo(size * 0.08, size * 0.92);
      context.lineTo(size * 0.92, size * 0.08);
      context.stroke();
      context.beginPath();
      context.arc(size / 2, size / 2, size * 0.14, 0, Math.PI * 2);
      context.stroke();
      return;
    }
    // World tour: an apron and a runway leading off the board.
    context.fillStyle = "#a9b3b8";
    context.fillRect(0, 0, size, size);
    context.fillStyle = "#99a4aa";
    for (let row = 0; row < 6; row++)
      context.fillRect(0, (row * size) / 6, size, 3);
    // Laid along the screen's horizontal, so the airliner shows in profile.
    context.save();
    context.translate(outer, outer);
    context.rotate(Math.PI / 4);
    context.fillStyle = "#5c676d";
    context.fillRect(-size, -size * 0.13, size * 2, size * 0.26);
    context.fillStyle = "#f6f7f2";
    for (let dash = -6; dash <= 6; dash++)
      context.fillRect(dash * size * 0.16, -5, size * 0.08, 10);
    context.restore();
  });
}

/** Mown stripes and a chalk circle where the dice land. */
/**
 * The town ground under the middle of the board, painted in world units: a
 * mown park, a paved plaza for the dice, the roundabout and its avenues, and
 * one street of plots per side, each edged in its city's country color.
 */
export function lawnTexture(
  boardRule: BoardRule = "country",
  vietnam = false,
  season: Season = "spring",
) {
  const plots = townPlots(boardRule);
  const size = 1024;
  const unit = size / (TOWN_HALF * 2);
  return canvasTexture(size, size, (context) => {
    const grass = {
      spring: ["#a4d880", "#afe188"],
      summer: ["#75c967", "#82d471"],
      autumn: ["#e7ad59", "#f4bd69"],
      winter: ["#d8eef9", "#edf9ff"],
    }[season];
    context.fillStyle = grass[0];
    context.fillRect(0, 0, size, size);
    const stripes = 12;
    for (let stripe = 0; stripe < stripes; stripe += 2) {
      context.fillStyle = grass[1];
      context.fillRect((stripe * size) / stripes, 0, size / stripes, size);
    }
    // Scatter blossoms, fallen leaves and snow beneath the streets.
    if (season !== "summer") {
      const colors =
        season === "spring"
          ? ["#ffe5ef", "#ff9abb"]
          : season === "autumn"
            ? ["#b94b1e", "#fff095"]
            : ["#ffffff", "#abcfe4"];
      for (let i = 0; i < 340; i++) {
        const x = ((i * 0.75487766) % 1) * size,
          y = ((i * 0.56984029) % 1) * size;
        context.fillStyle = colors[i % 2];
        context.beginPath();
        context.ellipse(
          x,
          y,
          3 + (i % 5),
          2 + (i % 3),
          i * 2.31,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    }
    // Canvas x is world x and canvas y is world z, both in board units.
    context.setTransform(unit, 0, 0, unit, size / 2, size / 2);
    if (vietnam) {
      // Old Quarter brick-paved outer promenade, corner plazas, and roundabout walkway.
      context.strokeStyle = "#dfd0b4";
      context.lineWidth = 0.54;
      context.strokeRect(
        -TOWN_HALF + 0.27,
        -TOWN_HALF + 0.27,
        (TOWN_HALF - 0.27) * 2,
        (TOWN_HALF - 0.27) * 2,
      );
      context.strokeStyle = "#cbb58e";
      context.lineWidth = 0.04;
      context.strokeRect(
        -TOWN_HALF + 0.54,
        -TOWN_HALF + 0.54,
        (TOWN_HALF - 0.54) * 2,
        (TOWN_HALF - 0.54) * 2,
      );
      for (let corner = 0; corner < 4; corner++) {
        const [cx, cz] = avenuePoint(corner, 2.75, 0);
        context.fillStyle = "#e5d5b8";
        context.beginPath();
        context.arc(cx, cz, 0.88, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = "#cbb58e";
        context.lineWidth = 0.04;
        context.stroke();
      }
      context.strokeStyle = "#e5d5b8";
      context.lineWidth = 0.28;
      context.beginPath();
      context.arc(0, 0, RING_RADIUS + 0.26, 0, Math.PI * 2);
      context.stroke();
    }
    const disc = (x: number, z: number, radius: number, fill: string) => {
      context.fillStyle = fill;
      context.beginPath();
      context.arc(x, z, radius, 0, Math.PI * 2);
      context.fill();
    };
    const ring = (radius: number, width: number, stroke: string) => {
      context.strokeStyle = stroke;
      context.lineWidth = width;
      context.beginPath();
      context.arc(0, 0, radius, 0, Math.PI * 2);
      context.stroke();
    };
    const avenue = (
      corner: number,
      from: number,
      to: number,
      halfWidth: number,
      fill: string,
    ) => {
      const [x, z] = cornerDirection(corner);
      context.save();
      context.rotate(Math.atan2(z, x));
      context.fillStyle = fill;
      context.fillRect(from, -halfWidth, to - from, halfWidth * 2);
      context.restore();
    };
    // Footpaths from the board road to the roundabout, between the plots.
    for (let side = 0; side < 4; side++) {
      // A seven-property street has a middle plot instead of a footpath gap.
      if (plots.filter((plot) => plot.side === side).length % 2 !== 0) continue;
      const [ax, az] = lawnPoint(side, 0, 0);
      const [bx, bz] = lawnPoint(side, 0, TOWN_HALF - RING_RADIUS);
      context.strokeStyle = "#eee6d4";
      context.lineWidth = 0.09;
      context.beginPath();
      context.moveTo(ax, az);
      context.lineTo(bx, bz);
      context.stroke();
    }
    if (TOWN_HALF > 3) {
      // Connect each boulevard to the park at the corner of the lawn.
      for (let corner = 0; corner < 4; corner++) {
        avenue(
          corner,
          TURNING_CIRCLE,
          TOWN_HALF * Math.SQRT2,
          0.065,
          "#eee6d4",
        );
      }
    }
    // Avenues with pale sidewalks and a dashed center line.
    for (let corner = 0; corner < 4; corner++) {
      avenue(corner, 1.3, TURNING_CIRCLE, AVENUE_HALF_WIDTH + 0.05, "#ece4d2");
      avenue(corner, 1.3, TURNING_CIRCLE, AVENUE_HALF_WIDTH, "#88939b");
      disc(
        ...avenuePoint(corner, TURNING_CIRCLE, 0),
        TURNING_CIRCLE_PAVED + 0.05,
        "#ece4d2",
      );
      disc(
        ...avenuePoint(corner, TURNING_CIRCLE, 0),
        TURNING_CIRCLE_PAVED,
        "#88939b",
      );
      disc(...avenuePoint(corner, TURNING_CIRCLE, 0), 0.1, "#d9ceb6");
      const [x, z] = cornerDirection(corner);
      context.save();
      context.rotate(Math.atan2(z, x));
      context.strokeStyle = AVENUE_PAINT;
      context.lineWidth = 0.012;
      context.setLineDash([0.07, 0.06]);
      context.beginPath();
      context.moveTo(AVENUE_START + 0.05, 0);
      context.lineTo(TURNING_CIRCLE - TURNING_CIRCLE_PAVED, 0);
      context.stroke();
      context.setLineDash([]);
      context.restore();
    }
    // The roundabout, then the plaza where the dice land.
    disc(0, 0, RING_RADIUS + RING_HALF_WIDTH + 0.05, "#ece4d2");
    disc(0, 0, RING_RADIUS + RING_HALF_WIDTH, "#88939b");
    context.setLineDash([0.07, 0.06]);
    ring(RING_RADIUS, 0.012, AVENUE_PAINT);
    context.setLineDash([]);
    disc(0, 0, PLAZA_RADIUS, "#efe5cf");
    ring(PLAZA_RADIUS - 0.03, 0.035, "#dccdb0");
    ring(1.0, 0.018, "#e3d6bc");
    ring(0.55, 0.018, "#e3d6bc");
    // A faint compass rose, low contrast so the dice stay the subject.
    context.fillStyle = "#e6d8bd";
    for (let point = 0; point < 8; point++) {
      const angle = (point * Math.PI) / 4;
      const length = point % 2 ? 0.42 : 0.9;
      context.beginPath();
      context.moveTo(Math.cos(angle) * length, Math.sin(angle) * length);
      context.lineTo(
        Math.cos(angle + 0.32) * 0.16,
        Math.sin(angle + 0.32) * 0.16,
      );
      context.lineTo(
        Math.cos(angle - 0.32) * 0.16,
        Math.sin(angle - 0.32) * 0.16,
      );
      context.closePath();
      context.fill();
    }
    disc(0, 0, 0.12, "#e3d6bc");
    if (vietnam) vietnamPlaza(context);
    // One paved street of plots facing each side.
    const rounded = (
      x: number,
      z: number,
      halfX: number,
      halfZ: number,
      radius: number,
    ) => {
      context.beginPath();
      context.roundRect(x - halfX, z - halfZ, halfX * 2, halfZ * 2, radius);
    };
    for (let side = 0; side < 4; side++) {
      const [x, z] = lawnPoint(side, 0, plotInset());
      const alongX = side % 2 === 0;
      const halfAlong = Math.max(
        1.38,
        ...plots
          .filter((p) => p.side === side)
          .map((p) => Math.abs(p.position[alongX ? 0 : 1]) + 0.24),
      );
      const halfDepth = PLOT_DEPTH / 2 + 0.07;
      rounded(
        x,
        z,
        alongX ? halfAlong : halfDepth,
        alongX ? halfDepth : halfAlong,
        0.06,
      );
      context.fillStyle = "#e9e0cc";
      context.fill();
    }
    for (const plot of plots) {
      const alongX = plot.side % 2 === 0;
      const halfAlong = PLOT_WIDTH / 2;
      const halfDepth = PLOT_DEPTH / 2;
      rounded(
        plot.position[0],
        plot.position[1],
        alongX ? halfAlong : halfDepth,
        alongX ? halfDepth : halfAlong,
        0.035,
      );
      context.fillStyle = "#f7f1e3";
      context.fill();
      context.strokeStyle = tileColor(plot.tile, { boardRule });
      context.lineWidth = 0.03;
      context.stroke();
    }
    // Fairground, pond and helipad.
    disc(...FERRIS_WHEEL.position, 0.3, "#eedfbd");
    disc(...CAROUSEL.position, 0.27, "#eedfbd");
    disc(...POND.position, POND.radius - 0.01, "#e5d7b8");
    disc(...POND.position, POND.radius - 0.04, "#62c3dc");
    context.strokeStyle = "#9fe0ef";
    context.lineWidth = 0.012;
    for (const radius of [0.09, 0.17]) {
      context.beginPath();
      context.arc(...POND.position, radius, 0.4, 1.6);
      context.stroke();
    }
    disc(...HELIPAD.position, HELIPAD.radius - 0.02, "#8e999f");
    context.strokeStyle = "#fffaf0";
    context.lineWidth = 0.018;
    context.beginPath();
    context.arc(...HELIPAD.position, HELIPAD.radius - 0.06, 0, Math.PI * 2);
    context.stroke();
    context.save();
    context.translate(...HELIPAD.position);
    context.rotate(Math.PI / 4);
    context.fillStyle = "#fffaf0";
    context.fillRect(-0.06, -0.07, 0.025, 0.14);
    context.fillRect(0.035, -0.07, 0.025, 0.14);
    context.fillRect(-0.06, -0.0125, 0.12, 0.025);
    context.restore();
    // Flower beds at the inner corners of the plot streets.
    const flowers = ["#f2a5b8", "#ffd166", "#fffaf0", "#f59f7a"];
    for (let corner = 0; corner < 4; corner++)
      for (const across of [-1, 1])
        for (let petal = 0; petal < 7; petal++) {
          const [x, z] = avenuePoint(
            corner,
            1.78 + (petal % 3) * 0.05,
            across * (0.24 + Math.floor(petal / 3) * 0.045),
          );
          disc(x, z, 0.022, flowers[(petal + corner) % flowers.length]);
        }
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.strokeStyle = "#5f8f3a40";
    context.lineWidth = 14;
    context.strokeRect(7, 7, size - 14, size - 14);
  });
}

/** Asphalt ring with curbs and a dashed center line; the lawn covers its middle. */
// Keep all deposits on the margins of the printed lot, away from names and rents.
export function weatherEdges(
  texture: THREE.CanvasTexture,
  season: Season,
  sky: Sky,
  seed: number,
) {
  const canvas = texture.image as HTMLCanvasElement;
  const ctx = canvas.getContext("2d");
  if (!ctx) return texture;
  const wet = sky === "rain" || sky === "storm";
  const snow = season === "winter";
  const width = canvas.width,
    height = canvas.height;
  ctx.save();
  ctx.resetTransform();
  if ((wet && !snow) || sky === "cloudy") {
    ctx.fillStyle = wet ? "#336ea421" : "#7194b214";
    ctx.fillRect(0, 0, width, height);
  }
  for (let edge = 0; edge < 4; edge++) {
    const len = edge % 2 ? height : width;
    if (snow) {
      ctx.fillStyle = "#eefaffec";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let j = 0; j <= 36; j++) {
        const depth =
          0.035 +
          0.014 * Math.sin(seed + edge * 5 + j * 0.7) +
          0.007 * Math.sin(j * 2.6);
        ctx.lineTo((j * len) / 36, width * depth);
      }
      ctx.lineTo(len, 0);
      ctx.fill();
    } else {
      for (let i = 0; i < 6; i++) {
        const a = i + seed * 7 + edge * 11;
        const x = ((a * 0.618034) % 1) * len,
          y = width * (0.018 + ((a * 0.37) % 1) * 0.035);
        ctx.fillStyle = wet
          ? "#e4f8ffcd"
          : season === "spring"
            ? "#f572a478"
            : season === "autumn"
              ? "#da671a95"
              : "#fff2aeab";
        ctx.beginPath();
        ctx.ellipse(
          x,
          y,
          width * (wet ? 0.029 : 0.016),
          width * 0.007,
          wet ? 0 : a,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    ctx.translate(len, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.restore();
  texture.needsUpdate = true;
  return texture;
}

/** A sign label: bold white letters with a dark outline, like a printed sticker. */
export function labelTexture(text: string) {
  return canvasTexture(640, 150, (context) => {
    context.lineJoin = "round";
    let size = 76;
    context.font = `900 ${size}px ${DISPLAY_FONT}`;
    while (size > 40 && context.measureText(text).width > 590) {
      size -= 2;
      context.font = `900 ${size}px ${DISPLAY_FONT}`;
    }
    context.strokeStyle = INK;
    context.lineWidth = 16;
    context.strokeText(text, 320, 78, 600);
    context.fillStyle = "#fffaf0";
    context.fillText(text, 320, 78, 600);
  });
}

/** The dice total, shown on a small scoreboard above the dice. */
/**
 * Sign attached to a pawn: either the player's own label ("Ban"/"You"/"Vous")
 * placed before its feet (or above its head on Start), or a pointer arrow over
 * the active player's pawn.
 */
export function pawnSignTexture(
  text: string | null,
  seat: Seat,
  playing: boolean,
  below = false,
) {
  return canvasTexture(256, 160, (context) => {
    const sign = new Path2D();
    if (text) sign.roundRect(24, below ? 54 : 14, 208, 88, 40);
    const tip = new Path2D(
      !text
        ? "M58 26h140l-70 108Z"
        : below
          ? "M96 64h64l-32 -46Z"
          : "M96 92h64l-32 46Z",
    );
    context.lineJoin = "round";
    for (const [width, stroke] of [
      [26, INK],
      [16, "#fffaf0"],
    ] as const) {
      context.lineWidth = width;
      context.strokeStyle = stroke;
      context.stroke(tip);
      context.stroke(sign);
    }
    context.fillStyle = playing ? PLAYER_COLORS[seat] : "#fffaf0";
    context.fill(tip);
    context.fill(sign);
    if (!text) return;
    context.fillStyle = playing ? "#ffffff" : PLAYER_COLORS[seat];
    fitText(context, text, 128, below ? 102 : 62, 176, 72, 900, DISPLAY_FONT);
  });
}

export function scoreTexture(total: number, double: boolean) {
  return canvasTexture(160, 160, (context) => {
    context.fillStyle = "#173b4533";
    context.beginPath();
    context.roundRect(14, 20, 136, 132, 26);
    context.fill();
    context.fillStyle = double ? "#ffcf59" : "#fffaf0";
    context.strokeStyle = double ? "#b17d12" : "#2b6f9e";
    context.lineWidth = 9;
    context.beginPath();
    context.roundRect(10, 10, 136, 132, 26);
    context.fill();
    context.stroke();
    context.fillStyle = INK;
    context.font = `900 92px ${DISPLAY_FONT}`;
    context.fillText(String(total), 78, 82);
  });
}

/** A floating "+400K" for money gained on a tile, readable on any lot. */
export function gainTexture(text: string) {
  return canvasTexture(384, 128, (context) => {
    context.font = `900 88px ${DISPLAY_FONT}`;
    context.lineJoin = "round";
    context.lineWidth = 16;
    context.strokeStyle = "#8a5a00";
    context.strokeText(text, 192, 68);
    context.fillStyle = "#fff2a6";
    context.fillText(text, 192, 68);
  });
}

/** The little shield that floats over a protected property. */
export function shieldTexture() {
  return canvasTexture(128, 144, (context) => {
    const outer = new Path2D(
      "M64 8 118 27v43c0 37-23 61-54 68-31-7-54-31-54-68V27Z",
    );
    context.fillStyle = "#2f6fd0";
    context.fill(outer);
    context.lineWidth = 8;
    context.strokeStyle = "#fffdf6";
    context.stroke(outer);
    context.fillStyle = "#bfe3f7";
    context.fill(
      new Path2D("M64 26 100 39v31c0 25-15 43-36 50-21-7-36-25-36-50V39Z"),
    );
    context.lineWidth = 13;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#2f6fd0";
    context.beginPath();
    context.moveTo(44, 74);
    context.lineTo(58, 88);
    context.lineTo(86, 58);
    context.stroke();
  });
}

/** Localized short countdown label for a power-cut marker pill. */
export function powerCutCountdownLabel(
  remaining: number,
  unit: "round" | "lap" = "lap",
  locale: Locale = "en",
): string {
  if (unit === "round") {
    const suffix = locale === "vi" ? "V" : locale === "fr" ? "m" : "R";
    return `${remaining}${suffix}`;
  }
  const suffix = locale === "fr" ? "p" : "L";
  return `${remaining}${suffix}`;
}

/** High-contrast countdown pill shown over a power-cut city. */
export function powerCutTexture(
  remaining: number,
  unit: "round" | "lap" = "lap",
  locale: Locale = "en",
) {
  return canvasTexture(192, 96, (context) => {
    context.fillStyle = "#0d223088";
    context.beginPath();
    context.roundRect(10, 14, 172, 76, 38);
    context.fill();
    context.fillStyle = "#132638";
    context.strokeStyle = "#ffd043";
    context.lineWidth = 7;
    context.beginPath();
    context.roundRect(10, 8, 172, 76, 38);
    context.fill();
    context.stroke();

    // Lightning bolt icon on the left of the pill.
    const bolt = new Path2D("M60 22 34 50h16l-6 22 28-30H56Z");
    context.lineJoin = "round";
    context.lineWidth = 6;
    context.strokeStyle = "#0d2230";
    context.stroke(bolt);
    context.fillStyle = "#ffd043";
    context.fill(bolt);

    // Bold remaining countdown on the right, outlined for mobile legibility.
    const label = powerCutCountdownLabel(remaining, unit, locale);
    context.fillStyle = "#fffdf6";
    fitText(context, label, 126, 48, 84, 44, 900, DISPLAY_FONT, 24, {
      color: "#0d2230",
      width: 10,
    });
  });
}

export function markerTexture(
  text: string,
  background: string,
  foreground: string,
) {
  return canvasTexture(128, 96, (context) => {
    context.fillStyle = background;
    context.fillRect(0, 0, 128, 96);
    context.fillStyle = foreground;
    context.font = `900 62px ${LABEL_FONT}`;
    context.fillText(text, 64, 50);
  });
}

export function noteTexture() {
  return canvasTexture(256, 128, (context) => {
    context.fillStyle = "#b9d98f";
    context.fillRect(0, 0, 256, 128);
    context.strokeStyle = "#689056";
    context.lineWidth = 7;
    context.strokeRect(9, 9, 238, 110);
    context.strokeStyle = "#8db470";
    context.lineWidth = 3;
    context.strokeRect(19, 19, 218, 90);
    for (const x of [42, 214]) {
      context.fillStyle = "#749955";
      context.beginPath();
      context.ellipse(x, 64, 18, 29, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#e4eec7";
      context.fillRect(x - 6, 51, 12, 26);
    }
    context.fillStyle = "#91b66a";
    context.beginPath();
    context.ellipse(128, 64, 39, 34, 0, 0, Math.PI * 2);
    context.fill();
  });
}

/** The face of a kept Chance card lying beside its holder's cash. */
export function heldCardTexture(card: KeepCard) {
  const angel = card === "Guardian Angel";
  const escapeCard = card === "Escape";
  const frame = angel ? "#e0a21c" : escapeCard ? "#2b6f9e" : "#1f8f84";
  return canvasTexture(200, 280, (context) => {
    context.fillStyle = frame;
    context.fillRect(0, 0, 200, 280);
    context.fillStyle = PAPER;
    context.beginPath();
    context.roundRect(16, 16, 168, 248, 12);
    context.fill();
    context.fillStyle = angel ? "#ffd965" : escapeCard ? "#b7edfa" : "#7fd6c8";
    context.beginPath();
    context.roundRect(28, 28, 144, 146, 8);
    context.fill();
    context.strokeStyle = INK;
    context.lineWidth = 5;
    if (angel) {
      context.fillStyle = "#ffffff";
      for (const side of [-1, 1]) {
        context.beginPath();
        context.ellipse(
          100 + side * 34,
          108,
          34,
          18,
          side * -0.5,
          0,
          Math.PI * 2,
        );
        context.fill();
        context.stroke();
      }
      context.fillStyle = "#f6d68a";
      context.beginPath();
      context.arc(100, 104, 18, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.strokeStyle = "#e3a422";
      context.lineWidth = 7;
      context.beginPath();
      context.ellipse(100, 68, 26, 8, 0, 0, Math.PI * 2);
      context.stroke();
    } else if (escapeCard) {
      // An open door marks the retained Island escape card.
      context.strokeRect(68, 54, 64, 100);
      context.beginPath();
      context.moveTo(68, 54);
      context.lineTo(110, 70);
      context.lineTo(110, 150);
      context.lineTo(68, 154);
      context.closePath();
      context.stroke();
      context.fillStyle = INK;
      context.beginPath();
      context.arc(98, 110, 4, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = INK;
      context.font = `900 104px ${DISPLAY_FONT}`;
      context.fillText("%", 100, 104);
    }
    // Printed lines stand in for the card text.
    context.fillStyle = frame;
    for (const [y, width] of [
      [198, 130],
      [222, 112],
      [246, 76],
    ]) {
      context.fillRect(100 - width / 2, y, width, 9);
    }
  });
}
