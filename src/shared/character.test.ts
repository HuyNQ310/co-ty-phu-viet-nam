import { describe, expect, it } from "vitest";
import {
  APPEARANCE_LIMITS,
  AppearanceInputSchema,
  applySetPreset,
  CHARACTER_SET_IDS,
  defaultAppearanceInput,
  defaultSeatAppearance,
  SET_PRESETS,
  SeatAppearanceSchema,
  sanitizeAppearanceInput,
} from "./character.js";

describe("character sets and proportions", () => {
  it("defines 7 themed sets plus classic with exact default presets", () => {
    expect(CHARACTER_SET_IDS).toEqual([
      "classic",
      "boss_baby",
      "anya",
      "naruto",
      "goku",
      "luffy",
      "conan",
      "doraemon",
    ]);
    expect(SET_PRESETS.boss_baby).toEqual({
      height: 80,
      build: 122,
      headScale: 118,
    });
    expect(SET_PRESETS.anya).toEqual({
      height: 82,
      build: 88,
      headScale: 114,
    });
    expect(SET_PRESETS.naruto).toEqual({
      height: 110,
      build: 95,
      headScale: 98,
    });
    expect(SET_PRESETS.goku).toEqual({
      height: 120,
      build: 104,
      headScale: 95,
    });
    expect(SET_PRESETS.luffy).toEqual({
      height: 116,
      build: 88,
      headScale: 96,
    });
    expect(SET_PRESETS.conan).toEqual({
      height: 88,
      build: 86,
      headScale: 108,
    });
    expect(SET_PRESETS.doraemon).toEqual({
      height: 92,
      build: 126,
      headScale: 112,
    });
    expect(SET_PRESETS.classic).toEqual({
      height: 100,
      build: 100,
      headScale: 100,
    });
  });

  it("applies preset proportions when switching sets while preserving classicId and headgear", () => {
    const base = {
      ...defaultAppearanceInput(2),
      showHeadgear: false,
    };
    const next = applySetPreset(base, "goku");
    expect(next).toEqual({
      set: "goku",
      classicId: 10,
      height: 120,
      build: 104,
      headScale: 95,
      showHeadgear: false,
    });
  });

  it("validates slider bounds strictly", () => {
    expect(
      AppearanceInputSchema.safeParse({
        set: "luffy",
        classicId: 0,
        height: APPEARANCE_LIMITS.height.min,
        build: APPEARANCE_LIMITS.build.max,
        headScale: APPEARANCE_LIMITS.headScale.min,
        showHeadgear: true,
      }).success,
    ).toBe(true);

    expect(
      AppearanceInputSchema.safeParse({
        set: "luffy",
        classicId: 0,
        height: 79,
        build: 100,
        headScale: 100,
        showHeadgear: true,
      }).success,
    ).toBe(false);

    expect(
      AppearanceInputSchema.safeParse({
        set: "luffy",
        classicId: 0,
        height: 100,
        build: 131,
        headScale: 100,
        showHeadgear: true,
      }).success,
    ).toBe(false);

    expect(
      AppearanceInputSchema.safeParse({
        set: "luffy",
        classicId: 48,
        height: 100,
        build: 100,
        headScale: 100,
        showHeadgear: true,
      }).success,
    ).toBe(false);
  });

  it("builds seat appearance defaults and sanitizes invalid inputs", () => {
    expect(defaultSeatAppearance(1)).toEqual({
      set: "classic",
      classicId: 1,
      height: 100,
      build: 100,
      headScale: 100,
      showHeadgear: true,
      faceVersion: null,
    });
    expect(
      SeatAppearanceSchema.safeParse({
        ...defaultAppearanceInput(0),
        faceVersion: 3,
      }).success,
    ).toBe(true);
    expect(sanitizeAppearanceInput({ set: "unknown" }, 3)).toEqual(
      defaultAppearanceInput(3),
    );
  });
});
