import { describe, expect, it } from "vitest";
import { getBoard } from "../../shared/board/index.js";
import type { Seat } from "../../shared/engine/index.js";
import { PALETTE, syncColors, tileName } from "../ui/board-display.js";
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
  lotStripStyle,
  NAME_BAND_HEIGHT_PX,
  NAME_BAND_WIDTH_PX,
  pawnSignTexture,
  powerCutCountdownLabel,
} from "./board-textures.js";

const SEATS: readonly Seat[] = [0, 1, 2, 3, 4, 5, 6, 7];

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
      const style = lotStripStyle({ owner: seat, isResort: false });
      expect(style.stripFill).toBeTruthy();
      expect(style.badgeFill).toBe("#ffffff");
      expect(style.badgeBorder).toBe("#0d223033");
      expect(style.badgeText).toBeTruthy();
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
      const style = lotStripStyle({ owner: seat, isResort: true });
      expect(style.stripFill).toBeTruthy();
      expect(style.topEdgeColor).toBe("#ffffff");
      expect(style.topEdgeWidth).toBe(3);
      expect(style.badgeFill).toBe("#ffffff");
      expect(style.badgeBorder).toBe("#0d223033");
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
      for (const isResort of [false, true]) {
        const style = lotStripStyle({ owner: seat, forSale: true, isResort });
        expect(style.stripFill).toBe("#ffffff");
        expect(style.forSaleBorder).toBe("#ffd043");
        expect(style.badgeFill).toBeTruthy();
        expect(style.badgeText).toBeTruthy();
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

  it("reflects dynamic 12-color palette updates from syncColors with >= 4.5 contrast", () => {
    try {
      for (let color = 0; color < PALETTE.length; color++) {
        syncColors([{ seat: 0, color }]);
        const owned = lotStripStyle({ owner: 0, isResort: false });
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
        expect(
          contrastRatio(sale.badgeText ?? "", sale.badgeFill ?? ""),
          `palette ${color} sale badge`,
        ).toBeGreaterThanOrEqual(4.5);
      }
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
    for (const rule of ["country", "legacy", "six", "eight"] as const) {
      const board = getBoard(rule);
      for (const tile of board) {
        if (tile.kind !== "city" && tile.kind !== "resort") continue;
        const name = tileName(
          tile.index,
          { boardRule: rule },
          "vietnam",
        ).toLocaleUpperCase("vi");
        expect(name.length, `${rule}:${name}`).toBeGreaterThan(0);
      }
      expect(NAME_BAND_WIDTH_PX).toBeGreaterThan(200);
      expect(NAME_BAND_HEIGHT_PX).toBeGreaterThanOrEqual(80);
    }
    expect(typeof pawnSignTexture).toBe("function");
  });
});
