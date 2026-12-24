import { describe, expect, it } from "vitest";
import { getBoard } from "../../shared/board/index.js";
import type { Seat } from "../../shared/engine/index.js";
import { getLocale, setLocale } from "../i18n.js";
import {
  PALETTE,
  PLAYER_COLORS,
  syncColors,
  tileName,
} from "../ui/board-display.js";
import {
  BUILDING_BAND,
  LOT_DEPTH,
  NAME_BAND,
  PAWN_BAND,
  PRICE_BAND,
} from "./board-layout.js";
import {
  contrastRatio,
  INK,
  layoutLotName,
  lotStripStyle,
  mix,
  NAME_BAND_HEIGHT_PX,
  NAME_BAND_WIDTH_PX,
  NAME_FONT_MIN,
  pawnSignTexture,
  powerCutCountdownLabel,
} from "./board-textures.js";

const SEATS: readonly Seat[] = [0, 1, 2, 3, 4, 5, 6, 7];

function darkenToWhiteContrast(color: string): string {
  for (let step = 0; step <= 20; step++) {
    const candidate = step === 0 ? color : mix(color, "#000000", step * 0.03);
    if (contrastRatio(candidate, "#ffffff") >= 4.5) return candidate;
  }
  return mix(color, "#000000", 20 * 0.03);
}

function expectedStripFrom(ownerColor: string): {
  fill: string;
  ink: string;
  badgeOnWhite: string;
} {
  const badgeOnWhite = darkenToWhiteContrast(ownerColor);
  if (contrastRatio("#ffffff", ownerColor) >= 4.5) {
    return { fill: ownerColor, ink: "#ffffff", badgeOnWhite };
  }
  if (contrastRatio("#081722", ownerColor) >= 4.5) {
    return { fill: ownerColor, ink: "#081722", badgeOnWhite };
  }
  return { fill: badgeOnWhite, ink: "#ffffff", badgeOnWhite };
}

/**
 * Deterministic upper-bound advance width for 800-weight uppercase LABEL_FONT
 * ('Segoe UI' / 'Trebuchet MS' / sans-serif) so tests never underestimate width.
 */
function measureBoldUppercase(text: string, fontSize: number): number {
  let em = 0;
  for (const ch of text) {
    if (ch === " " || ch === ".") {
      em += 0.36;
      continue;
    }
    const nfd = ch.normalize("NFD");
    const hasHorn = nfd.includes("\u031b");
    const base = nfd.replace(/\p{Mn}/gu, "");
    if (base === "I") em += 0.42;
    else if (hasHorn) em += 0.94;
    else if (base === "M") em += 0.98;
    else if (base === "W") em += 1.06;
    else if ("FJLPSTZ".includes(base)) em += 0.72;
    else if (/^[A-ZĐ]$/.test(base)) em += 0.86;
    else em += 0.95;
  }
  return em * fontSize;
}

describe("lotStripStyle", () => {
  it("keeps concrete for unowned cities and natural sand for unowned resorts", () => {
    expect(lotStripStyle({ owner: null, isResort: false })).toEqual({
      stripFill: "#eeecf0",
      topEdgeColor: null,
      topEdgeWidth: 0,
      badgeFill: null,
      badgeBorder: null,
      badgeText: null,
      figureColor: INK,
      figureStroke: null,
      forSaleBorder: null,
    });
    expect(lotStripStyle({ owner: null, isResort: true })).toEqual({
      stripFill: null,
      topEdgeColor: null,
      topEdgeWidth: 0,
      badgeFill: null,
      badgeBorder: null,
      badgeText: null,
      figureColor: INK,
      figureStroke: null,
      forSaleBorder: null,
    });
  });

  it.each(SEATS)(
    "colors owned city strip in player %i color with >= 4.5 WCAG contrast",
    (seat) => {
      const expected = expectedStripFrom(PLAYER_COLORS[seat]);
      const style = lotStripStyle({ owner: seat, isResort: false });
      expect(style.stripFill).toBe(expected.fill);
      expect(style.badgeFill).toBe("#ffffff");
      expect(style.badgeBorder).toBe("#0d223033");
      expect(style.badgeText).toBe(expected.badgeOnWhite);
      expect(style.figureColor).toBe(expected.ink);
      expect(style.figureStroke).toBe(
        expected.ink === "#ffffff" ? "#0d223055" : null,
      );
      expect(
        contrastRatio(style.figureColor, style.stripFill ?? ""),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(style.badgeText ?? "", style.badgeFill ?? ""),
      ).toBeGreaterThanOrEqual(4.5);
      expect(style.forSaleBorder).toBeNull();
    },
  );

  it.each(SEATS)(
    "colors owned resort footer strip in player %i color with 3px white top edge and >= 4.5 contrast",
    (seat) => {
      const expected = expectedStripFrom(PLAYER_COLORS[seat]);
      const style = lotStripStyle({ owner: seat, isResort: true });
      expect(style.stripFill).toBe(expected.fill);
      expect(style.topEdgeColor).toBe("#ffffff");
      expect(style.topEdgeWidth).toBe(3);
      expect(style.badgeFill).toBe("#ffffff");
      expect(style.badgeBorder).toBe("#0d223033");
      expect(style.badgeText).toBe(expected.badgeOnWhite);
      expect(style.figureColor).toBe(expected.ink);
      expect(style.figureStroke).toBe(
        expected.ink === "#ffffff" ? "#0d223055" : null,
      );
      expect(
        contrastRatio(style.figureColor, style.stripFill ?? ""),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(style.badgeText ?? "", style.badgeFill ?? ""),
      ).toBeGreaterThanOrEqual(4.5);
      expect(style.forSaleBorder).toBeNull();
    },
  );

  it.each(SEATS)(
    "uses uniform white strip and gold border when player %i selects a city or resort for sale",
    (seat) => {
      const expected = expectedStripFrom(PLAYER_COLORS[seat]);
      for (const isResort of [false, true]) {
        const style = lotStripStyle({ owner: seat, forSale: true, isResort });
        expect(style.stripFill).toBe("#ffffff");
        expect(style.forSaleBorder).toBe("#ffd043");
        expect(style.badgeFill).toBe(expected.fill);
        expect(style.badgeText).toBe(expected.ink);
        expect(
          contrastRatio(style.badgeText ?? "", style.badgeFill ?? ""),
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(style.figureColor, style.stripFill ?? ""),
        ).toBeGreaterThanOrEqual(4.5);
        expect(style.figureColor).toBe(INK);
        expect(style.figureStroke).toBeNull();
      }
    },
  );

  it("assigns distinct strip and badge colors across different owners", () => {
    const cityFills = SEATS.map(
      (seat) => lotStripStyle({ owner: seat, isResort: false }).stripFill,
    );
    const resortFills = SEATS.map(
      (seat) => lotStripStyle({ owner: seat, isResort: true }).stripFill,
    );
    const saleBadges = SEATS.map(
      (seat) =>
        lotStripStyle({ owner: seat, forSale: true, isResort: false })
          .badgeFill,
    );
    expect(new Set(cityFills).size).toBe(SEATS.length);
    expect(new Set(resortFills).size).toBe(SEATS.length);
    expect(new Set(saleBadges).size).toBe(SEATS.length);
  });

  it("reflects dynamic 12-color palette updates from syncColors with >= 4.5 contrast", () => {
    try {
      const derivedStripFills = new Set<string | null>();
      const derivedBadgeTexts = new Set<string | null>();
      for (let color = 0; color < PALETTE.length; color++) {
        const expected = expectedStripFrom(PALETTE[color]);
        syncColors([{ seat: 0, color }]);
        const owned = lotStripStyle({ owner: 0, isResort: false });
        expect(owned.stripFill, `palette ${color} owned stripFill`).toBe(
          expected.fill,
        );
        expect(owned.badgeText, `palette ${color} owned badgeText`).toBe(
          expected.badgeOnWhite,
        );
        expect(owned.figureColor, `palette ${color} owned figureColor`).toBe(
          expected.ink,
        );
        expect(
          contrastRatio(owned.figureColor, owned.stripFill ?? ""),
          `palette ${color} owned strip`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(owned.badgeText ?? "", owned.badgeFill ?? ""),
          `palette ${color} owned badge`,
        ).toBeGreaterThanOrEqual(4.5);
        const sale = lotStripStyle({
          owner: 0,
          forSale: true,
          isResort: false,
        });
        expect(sale.badgeFill, `palette ${color} sale badgeFill`).toBe(
          expected.fill,
        );
        expect(sale.badgeText, `palette ${color} sale badgeText`).toBe(
          expected.ink,
        );
        expect(
          contrastRatio(sale.badgeText ?? "", sale.badgeFill ?? ""),
          `palette ${color} sale badge`,
        ).toBeGreaterThanOrEqual(4.5);
        derivedStripFills.add(owned.stripFill);
        derivedBadgeTexts.add(owned.badgeText);
      }
      expect(derivedStripFills.size).toBe(PALETTE.length);
      expect(derivedBadgeTexts.size).toBe(PALETTE.length);
    } finally {
      syncColors([]);
    }
  });
});

describe("powerCutCountdownLabel", () => {
  it("uses localized short unit suffixes for round and lap", () => {
    expect(powerCutCountdownLabel(2, "round", "en")).toBe("2R");
    expect(powerCutCountdownLabel(2, "lap", "en")).toBe("2L");
    expect(powerCutCountdownLabel(2, "round", "vi")).toBe("2V");
    expect(powerCutCountdownLabel(2, "lap", "vi")).toBe("2L");
    expect(powerCutCountdownLabel(2, "round", "fr")).toBe("2m");
    expect(powerCutCountdownLabel(2, "lap", "fr")).toBe("2p");
  });
});

describe("name band fit for longest Vietnamese names", () => {
  it("keeps the 4 lot bands aligned with LOT_DEPTH", () => {
    expect(BUILDING_BAND + NAME_BAND + PRICE_BAND + PAWN_BAND).toBeCloseTo(
      LOT_DEPTH,
      9,
    );
    expect(NAME_BAND_HEIGHT_PX).toBeGreaterThanOrEqual(84);
  });

  it("fits every Vietnamese tile name across 32, 40 and 48 tiles inside NAME_BAND", () => {
    const previousLocale = getLocale();
    try {
      setLocale("vi");
      for (const rule of ["country", "legacy", "six", "eight"] as const) {
        const board = getBoard(rule);
        for (const tile of board) {
          if (
            tile.kind !== "city" &&
            tile.kind !== "resort" &&
            tile.kind !== "tax"
          )
            continue;
          const name = tileName(
            tile.index,
            { boardRule: rule },
            "vietnam",
          ).toLocaleUpperCase("vi");
          const layout = layoutLotName(name, measureBoldUppercase);
          expect(layout.fits, `${rule}:${name}`).toBe(true);
          expect(layout.lines.length, `${rule}:${name}`).toBeGreaterThan(0);
          expect(layout.fontSize, `${rule}:${name}`).toBeGreaterThanOrEqual(
            NAME_FONT_MIN,
          );
          expect(layout.maxLineWidth, `${rule}:${name}`).toBeLessThanOrEqual(
            NAME_BAND_WIDTH_PX,
          );
          expect(layout.totalHeight, `${rule}:${name}`).toBeLessThanOrEqual(
            NAME_BAND_HEIGHT_PX,
          );
          expect(
            layout.lines.length * layout.fontSize,
            `${rule}:${name}`,
          ).toBeLessThanOrEqual(NAME_BAND_HEIGHT_PX);
          for (const line of layout.lines) {
            expect(
              measureBoldUppercase(line, layout.fontSize),
              `${rule}:${name}:${line}`,
            ).toBeLessThanOrEqual(NAME_BAND_WIDTH_PX);
          }
        }
      }
      const tooLong = layoutLotName(
        "THÀNH PHỐ SIÊU DÀI KHÔNG THỂ NÀO VỪA TRONG Ô NÀY ".repeat(3).trim(),
        measureBoldUppercase,
      );
      expect(tooLong.fits).toBe(false);
      expect(
        tooLong.maxLineWidth > NAME_BAND_WIDTH_PX ||
          tooLong.totalHeight > NAME_BAND_HEIGHT_PX,
      ).toBe(true);
      const unbreakable = layoutLotName(
        "KHÔNGTHỂNÀOVỪATRONGÔCHỮNÀYKHÔNGTHỂNÀOVỪATRONGÔCHỮNÀYKHÔNGTHỂ",
        measureBoldUppercase,
      );
      expect(unbreakable.fits).toBe(false);
      expect(unbreakable.maxLineWidth).toBeGreaterThan(NAME_BAND_WIDTH_PX);
    } finally {
      setLocale(previousLocale);
    }
    expect(typeof pawnSignTexture).toBe("function");
  });
});
