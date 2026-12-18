import { describe, expect, it } from "vitest";
import { extractHeadMask, releaseFaceSession } from "./face-segmenter.js";

describe("extractHeadMask", () => {
  it("keeps primary face, hair, and eyewear while removing background, neck body-skin, and clothes", () => {
    const w = 32;
    const h = 32;
    const mask = new Uint8Array(w * h); // 0: background

    const fill = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      cls: number,
    ) => {
      for (let y = y0; y <= y1; y += 1) {
        for (let x = x0; x <= x1; x += 1) {
          mask[y * w + x] = cls;
        }
      }
    };

    // Hair on top
    fill(10, 4, 21, 9, 1);
    // Primary face-skin
    fill(11, 10, 20, 19, 3);
    // Glasses inside face
    fill(12, 13, 19, 14, 5);
    // Neck (body-skin) & shirt (clothes) below chin
    fill(13, 20, 18, 23, 2);
    fill(8, 24, 23, 31, 4);
    // Stray background face-skin in top-left corner + stray clothes accessory
    fill(0, 0, 2, 2, 3);
    fill(28, 28, 30, 30, 5);

    const res = extractHeadMask(mask, w, h);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    // Face center & hair & glasses kept at full alpha
    expect(res.alpha[16 * w + 15]).toBe(255); // face interior
    expect(res.alpha[6 * w + 15]).toBe(255); // hair interior
    expect(res.alpha[13 * w + 15]).toBe(255); // glasses interior

    // Body-skin neck, clothes, background corner, and disconnected tiny face dropped
    expect(res.alpha[22 * w + 15]).toBe(0); // lower neck body-skin
    expect(res.alpha[27 * w + 15]).toBe(0); // clothes
    expect(res.alpha[1 * w + 1]).toBe(0); // stray corner face
    expect(res.alpha[29 * w + 29]).toBe(0); // stray corner class 5

    // Feathered border pixel has intermediate alpha (0 < alpha < 255)
    expect(res.alpha[4 * w + 15]).toBeGreaterThan(0);
    expect(res.alpha[4 * w + 15]).toBeLessThan(255);

    // Bounding box encloses hair & chin tightly without clothes
    expect(res.box.minY).toBeLessThanOrEqual(4);
    expect(res.box.maxY).toBeLessThanOrEqual(21);
  });

  it("returns no-face when there is no sufficient face-skin region", () => {
    const w = 32;
    const h = 32;
    const mask = new Uint8Array(w * h); // only background (0) and clothes (4)
    for (let y = 10; y < 25; y += 1) {
      for (let x = 8; x < 24; x += 1) {
        mask[y * w + x] = 4;
      }
    }
    // Only 2 stray face pixels -> below threshold
    mask[5 * w + 5] = 3;
    mask[5 * w + 6] = 3;

    const res = extractHeadMask(mask, w, h);
    expect(res).toEqual({ ok: false, reason: "no-face" });
  });
});

describe("releaseFaceSession", () => {
  it("zeroes backing canvas dimensions and clears cutoutCanvas reference", () => {
    const originalCanvas = { width: 512, height: 512 } as HTMLCanvasElement;
    const cutoutCanvas = { width: 512, height: 512 } as HTMLCanvasElement;
    const session = {
      width: 512,
      height: 512,
      originalCanvas,
      cutoutCanvas,
      aiAvailable: true,
      fallbackReason: null,
      defaultAdjustments: {
        mode: "ai" as const,
        offsetX: 0,
        offsetY: 0,
        zoom: 1,
        rotationDeg: 0,
      },
    };
    releaseFaceSession(session);
    expect(originalCanvas.width).toBe(0);
    expect(originalCanvas.height).toBe(0);
    expect(cutoutCanvas.width).toBe(0);
    expect(cutoutCanvas.height).toBe(0);
    expect(session.cutoutCanvas).toBeNull();
  });
});
