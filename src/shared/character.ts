import { z } from "zod";

export const CHARACTER_SET_IDS = [
  "classic",
  "boss_baby",
  "anya",
  "naruto",
  "goku",
  "luffy",
  "conan",
  "doraemon",
] as const;

export type CharacterSetId = (typeof CHARACTER_SET_IDS)[number];

export const CharacterSetIdSchema = z.enum(CHARACTER_SET_IDS);

export const APPEARANCE_LIMITS = {
  height: { min: 80, max: 125 },
  build: { min: 80, max: 130 },
  headScale: { min: 85, max: 125 },
  classicId: { min: 0, max: 47 },
} as const;

export type BodyProportions = {
  height: number;
  build: number;
  headScale: number;
};

export const SET_PRESETS: Record<CharacterSetId, BodyProportions> = {
  classic: { height: 100, build: 100, headScale: 100 },
  boss_baby: { height: 80, build: 122, headScale: 118 },
  anya: { height: 82, build: 88, headScale: 114 },
  naruto: { height: 110, build: 95, headScale: 98 },
  goku: { height: 120, build: 104, headScale: 95 },
  luffy: { height: 116, build: 88, headScale: 96 },
  conan: { height: 88, build: 86, headScale: 108 },
  doraemon: { height: 92, build: 126, headScale: 112 },
};

export const DEFAULT_CLASSIC_IDS = [4, 1, 10, 15] as const;

export const AppearanceInputSchema = z
  .object({
    set: CharacterSetIdSchema.default("classic"),
    classicId: z
      .number()
      .int()
      .min(APPEARANCE_LIMITS.classicId.min)
      .max(APPEARANCE_LIMITS.classicId.max)
      .default(4),
    height: z
      .number()
      .int()
      .min(APPEARANCE_LIMITS.height.min)
      .max(APPEARANCE_LIMITS.height.max)
      .default(100),
    build: z
      .number()
      .int()
      .min(APPEARANCE_LIMITS.build.min)
      .max(APPEARANCE_LIMITS.build.max)
      .default(100),
    headScale: z
      .number()
      .int()
      .min(APPEARANCE_LIMITS.headScale.min)
      .max(APPEARANCE_LIMITS.headScale.max)
      .default(100),
    showHeadgear: z.boolean().default(true),
  })
  .strict();

export type AppearanceInput = z.infer<typeof AppearanceInputSchema>;

export const SeatAppearanceSchema = AppearanceInputSchema.extend({
  faceVersion: z.number().int().positive().nullable().default(null),
}).strict();

export type SeatAppearance = z.infer<typeof SeatAppearanceSchema>;

export function defaultAppearanceInput(seat = 0): AppearanceInput {
  const classicId = DEFAULT_CLASSIC_IDS[seat % 4] ?? 4;
  return {
    set: "classic",
    classicId,
    ...SET_PRESETS.classic,
    showHeadgear: true,
  };
}

export function defaultSeatAppearance(seat = 0): SeatAppearance {
  return {
    ...defaultAppearanceInput(seat),
    faceVersion: null,
  };
}

export function applySetPreset(
  current: AppearanceInput,
  set: CharacterSetId,
): AppearanceInput {
  return {
    ...current,
    set,
    ...SET_PRESETS[set],
  };
}

export function sanitizeAppearanceInput(
  raw: unknown,
  seat = 0,
): AppearanceInput {
  const parsed = AppearanceInputSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  return defaultAppearanceInput(seat);
}
