import { useSyncExternalStore } from "react";
import {
  type AppearanceInput,
  type CharacterSetId,
  defaultAppearanceInput,
  sanitizeAppearanceInput,
} from "../../shared/character.js";
import type { Seat } from "../../shared/engine/index.js";

export type LocalAppearance = AppearanceInput & {
  faceDataUrl: string | null;
};

const STORAGE_KEY = "polytour.appearance.v3";
const LEGACY_STYLE_KEY = "polytour.style.v2";
const LEGACY_CHAR_KEY = "polytour.characters.v1";

function pickAppearanceInput(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const obj = raw as Record<string, unknown>;
  return {
    set: obj.set,
    classicId: obj.classicId,
    height: obj.height,
    build: obj.build,
    headScale: obj.headScale,
    showHeadgear: obj.showHeadgear,
  };
}

function sanitizeFaceDataUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  if (
    !raw.startsWith("data:image/webp;base64,") &&
    !raw.startsWith("data:image/png;base64,")
  ) {
    return null;
  }
  return raw.length <= 65_000 ? raw : null;
}

export function makeDefaultList(): [
  LocalAppearance,
  LocalAppearance,
  LocalAppearance,
  LocalAppearance,
] {
  return [
    { ...defaultAppearanceInput(0), faceDataUrl: null },
    { ...defaultAppearanceInput(1), faceDataUrl: null },
    { ...defaultAppearanceInput(2), faceDataUrl: null },
    { ...defaultAppearanceInput(3), faceDataUrl: null },
  ];
}

const SERVER_DEFAULTS = makeDefaultList();

export function loadAppearances(
  storage: Pick<Storage, "getItem"> | null = typeof localStorage !== "undefined"
    ? localStorage
    : null,
): [LocalAppearance, LocalAppearance, LocalAppearance, LocalAppearance] {
  const result = makeDefaultList();
  if (!storage) return result;
  try {
    const rawV3 = storage.getItem(STORAGE_KEY);
    if (rawV3) {
      const parsed: unknown = JSON.parse(rawV3);
      if (Array.isArray(parsed) && parsed.length === 4) {
        for (let i = 0; i < 4; i += 1) {
          const item = parsed[i];
          const base = sanitizeAppearanceInput(pickAppearanceInput(item), i);
          const faceDataUrl =
            item && typeof item === "object" && "faceDataUrl" in item
              ? sanitizeFaceDataUrl(
                  (item as { faceDataUrl?: unknown }).faceDataUrl,
                )
              : null;
          result[i] = { ...base, faceDataUrl };
        }
        return result;
      }
    }
    const rawV2 = storage.getItem(LEGACY_STYLE_KEY);
    if (rawV2) {
      const parsed: unknown = JSON.parse(rawV2);
      if (
        Array.isArray(parsed) &&
        parsed.length === 4 &&
        parsed.every((v) => Number.isInteger(v) && v >= 0 && v < 48)
      ) {
        for (let i = 0; i < 4; i += 1) {
          const classicId = parsed[i] as number;
          result[i] = {
            ...defaultAppearanceInput(i),
            classicId,
            showHeadgear: Math.floor(classicId / 4) % 4 > 0,
            faceDataUrl: null,
          };
        }
        return result;
      }
    }
    const rawV1 = storage.getItem(LEGACY_CHAR_KEY);
    if (rawV1 && /^[0-3]{4}$/.test(rawV1)) {
      const digits = rawV1.split("").map(Number);
      for (let i = 0; i < 4; i += 1) {
        const classicId = digits[i] ?? 0;
        result[i] = {
          ...defaultAppearanceInput(i),
          classicId,
          showHeadgear: false,
          faceDataUrl: null,
        };
      }
    }
  } catch {
    // Ignore storage read failures.
  }
  return result;
}

let appearances = loadAppearances();
const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function getLocalAppearance(seat: Seat): LocalAppearance {
  return appearances[seat];
}

export function toAppearanceInput(value: LocalAppearance): AppearanceInput {
  return {
    set: value.set,
    classicId: value.classicId,
    height: value.height,
    build: value.build,
    headScale: value.headScale,
    showHeadgear: value.showHeadgear,
  };
}

export function setLocalAppearance(
  seat: Seat,
  next: Partial<LocalAppearance> & AppearanceInput,
): LocalAppearance {
  const sanitized = sanitizeAppearanceInput(pickAppearanceInput(next), seat);
  const entry: LocalAppearance = {
    ...sanitized,
    faceDataUrl:
      next.faceDataUrl !== undefined
        ? sanitizeFaceDataUrl(next.faceDataUrl)
        : appearances[seat].faceDataUrl,
  };
  const updated: [
    LocalAppearance,
    LocalAppearance,
    LocalAppearance,
    LocalAppearance,
  ] = [...appearances] as [
    LocalAppearance,
    LocalAppearance,
    LocalAppearance,
    LocalAppearance,
  ];
  updated[seat] = entry;
  appearances = updated;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appearances));
  } catch {
    // Ignore quota / unavailable storage errors.
  }
  for (const fn of listeners) fn();
  return entry;
}

export function useLocalAppearance(seat: Seat): LocalAppearance {
  return useSyncExternalStore(
    subscribe,
    () => appearances[seat],
    () => SERVER_DEFAULTS[seat],
  );
}

export function dataUrlToBlob(dataUrl: string): Blob | null {
  const match = /^data:(image\/(?:webp|png));base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl,
  );
  if (!match) return null;
  const [, mime, base64] = match;
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not encode blob as data URL"));
    };
    reader.onerror = () =>
      reject(reader.error ?? new Error("FileReader error"));
    reader.readAsDataURL(blob);
  });
}

export function setDisplayName(
  setId: CharacterSetId,
  t: (fr: string, en: string, vi?: string) => string,
): string {
  switch (setId) {
    case "boss_baby":
      return t("Bébé Boss", "Boss Baby", "Nhóc Trùm");
    case "anya":
      return "Anya";
    case "naruto":
      return "Naruto";
    case "goku":
      return "Son Goku";
    case "luffy":
      return "Luffy";
    case "conan":
      return "Conan";
    case "doraemon":
      return "Doraemon";
    case "classic":
      return t("Classique", "Classic", "Cổ điển");
  }
}
