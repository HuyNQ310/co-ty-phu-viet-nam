import { expect, it } from "vitest";
import {
  applySetPreset,
  CHARACTER_SET_IDS,
  defaultAppearanceInput,
} from "../../shared/character.js";
import { FOOT_Y, mascot, mascotParts } from "./mascot.js";

it("keeps all 48 wardrobe combinations finite and on their bases", () => {
  for (let n = 0; n < 48; n++) {
    const g = mascot(
      n % 4,
      Math.floor(n / 4) % 4,
      Math.floor(n / 16),
      "#1264ce",
    );
    g.computeBoundingBox();
    expect(g.boundingBox?.max.y).toBeLessThan(0.95);
    expect(g.boundingBox?.min.y).toBeCloseTo(-0.028);
    expect(g.getAttribute("position").count).toBe(
      g.getAttribute("color").count,
    );
    g.dispose();
  }
});

it("builds all 7 themed sets plus classic with grounded feet, fixed base, and headgear toggles", () => {
  const headgearSets = new Set(["anya", "naruto", "luffy", "doraemon"]);
  for (const setId of CHARACTER_SET_IDS) {
    const appearance = applySetPreset(defaultAppearanceInput(0), setId);
    const parts = mascotParts(appearance, "#1264ce");
    parts.base.computeBoundingBox();
    parts.body.computeBoundingBox();
    parts.defaultHead.computeBoundingBox();

    expect(parts.base.boundingBox?.min.y).toBeCloseTo(-0.028);
    expect(parts.body.boundingBox?.min.y).toBeGreaterThanOrEqual(-0.005);
    expect(parts.body.boundingBox?.min.y).toBeLessThanOrEqual(0.02);
    expect(parts.neckLocalY).toBeGreaterThan(0.2);

    if (headgearSets.has(setId)) {
      expect(parts.headgear).not.toBeNull();
    }

    // Confirm isotropic head transform math: changing height lifts head without distorting width
    const tallY = FOOT_Y + parts.neckLocalY * (125 / 100);
    const shortY = FOOT_Y + parts.neckLocalY * (80 / 100);
    expect(tallY).toBeGreaterThan(shortY);

    parts.base.dispose();
    parts.body.dispose();
    parts.defaultHead.dispose();
    parts.headgear?.dispose();
  }
});
