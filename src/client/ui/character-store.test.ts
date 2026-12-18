import { describe, expect, it } from "vitest";
import { DEFAULT_CLASSIC_IDS } from "../../shared/character.js";
import { loadAppearances, makeDefaultList } from "./character-store.js";

function memoryStorage(initial: Record<string, string>) {
  return {
    getItem(key: string): string | null {
      return Object.hasOwn(initial, key) ? initial[key] : null;
    },
  };
}

describe("character-store defaults and legacy migrations", () => {
  it("makeDefaultList uses each seat index 0..3 matching DEFAULT_CLASSIC_IDS", () => {
    const defaults = makeDefaultList();
    expect(defaults.map((entry) => entry.classicId)).toEqual([
      ...DEFAULT_CLASSIC_IDS,
    ]);
    for (const entry of defaults) {
      expect(entry.set).toBe("classic");
      expect(entry.showHeadgear).toBe(true);
      expect(entry.faceDataUrl).toBeNull();
    }
  });

  it("migrates polytour.style.v2 preserving exact classicId 0..47 and headgear flag", () => {
    const migrated = loadAppearances(
      memoryStorage({
        "polytour.style.v2": JSON.stringify([7, 23, 41, 2]),
      }),
    );
    expect(migrated.map((entry) => entry.classicId)).toEqual([7, 23, 41, 2]);
    // 7 -> hat=1 (true), 23 -> hat=1 (true), 41 -> hat=2 (true), 2 -> hat=0 (false)
    expect(migrated.map((entry) => entry.showHeadgear)).toEqual([
      true,
      true,
      true,
      false,
    ]);
    for (const entry of migrated) {
      expect(entry.set).toBe("classic");
      expect(entry.faceDataUrl).toBeNull();
    }
  });

  it("migrates polytour.characters.v1 preserving classicId digits 0..3 with showHeadgear false", () => {
    const migrated = loadAppearances(
      memoryStorage({
        "polytour.characters.v1": "3102",
      }),
    );
    expect(migrated.map((entry) => entry.classicId)).toEqual([3, 1, 0, 2]);
    expect(migrated.map((entry) => entry.showHeadgear)).toEqual([
      false,
      false,
      false,
      false,
    ]);
    for (const entry of migrated) {
      expect(entry.set).toBe("classic");
      expect(entry.faceDataUrl).toBeNull();
    }
  });
});
