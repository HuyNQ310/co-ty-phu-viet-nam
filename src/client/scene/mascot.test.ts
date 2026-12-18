import { expect, it } from "vitest";
import { mascot } from "./mascot.js";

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
