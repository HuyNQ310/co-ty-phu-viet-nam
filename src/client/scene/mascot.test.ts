import { expect, it } from "vitest";
import { mascot } from "./mascot.js";

it("keeps all 1782 wardrobe combinations, 6 skin tones, and 7 hairstyles finite and on their bases", () => {
  for (let n = 0; n < 1782; n++) {
    const g = mascot(
      n % 11,
      Math.floor(n / 11) % 6,
      Math.floor(n / 66) % 3,
      "#1264ce",
      Math.floor(n / 198) % 9,
      n % 6,
      n % 7,
    );
    g.computeBoundingBox();
    expect(g.boundingBox?.max.y).toBeLessThan(0.95);
    expect(g.boundingBox?.min.y).toBeCloseTo(-0.028);
    expect(g.getAttribute("position").count).toBe(
      g.getAttribute("color").count,
    );
    g.dispose();
  }
}, 15_000);
