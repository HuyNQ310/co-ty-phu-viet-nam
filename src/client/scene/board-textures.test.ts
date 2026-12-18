import { describe, expect, it } from "vitest";
import type { Seat } from "../../shared/engine/index.js";
import { PLAYER_COLORS } from "../ui/board-display.js";
import { INK, lotStripStyle } from "./board-textures.js";

const SEATS: readonly Seat[] = [0, 1, 2, 3];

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
    "colors owned city strip in player %i color with white badge and white text",
    (seat) => {
      const style = lotStripStyle({ owner: seat, isResort: false });
      expect(style.stripFill).toBe(PLAYER_COLORS[seat]);
      expect(style.badgeFill).toBe("#ffffff");
      expect(style.badgeBorder).toBe("#0d223033");
      expect(style.badgeText).toBe(PLAYER_COLORS[seat]);
      expect(style.figureColor).toBe("#ffffff");
      expect(style.figureStroke).toBe("#0d223055");
      expect(style.forSaleBorder).toBeNull();
    },
  );

  it.each(SEATS)(
    "colors owned resort footer strip in player %i color with 3px white top edge",
    (seat) => {
      const style = lotStripStyle({ owner: seat, isResort: true });
      expect(style.stripFill).toBe(PLAYER_COLORS[seat]);
      expect(style.topEdgeColor).toBe("#ffffff");
      expect(style.topEdgeWidth).toBe(3);
      expect(style.badgeFill).toBe("#ffffff");
      expect(style.badgeBorder).toBe("#0d223033");
      expect(style.badgeText).toBe(PLAYER_COLORS[seat]);
      expect(style.figureColor).toBe("#ffffff");
      expect(style.figureStroke).toBe("#0d223055");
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
        expect(style.badgeFill).toBe(PLAYER_COLORS[seat]);
        expect(style.badgeText).toBe("#ffffff");
        expect(style.figureColor).toBe(INK);
        expect(style.figureStroke).toBeNull();
      }
    },
  );
});
